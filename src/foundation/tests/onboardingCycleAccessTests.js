import { sdkOnboardingFixture } from './base44OnboardingFixture';
import { onboardingOperation } from '../../../base44/shared/onboardingOperations.js';
import { assertOnboardingSnapshot } from '@/services/onboardingService';
import { onboardingCycleAccess } from '../../../base44/shared/onboardingCycleAccess.js';
import { TERMS_URL } from '../../../base44/shared/termsAcceptance.js';
import { HEALTH_CONSENT_VERSION } from '../../../base44/shared/onboardingDependencies.js';
import { nativeFixture } from './nativeFixture';
import { seedLegacyReset } from './historicalResetFixture';
import { check, rejects } from './dataModelTests';

function setup() {
  const f = nativeFixture({ granted: false });
  const state = { owner: 'ownerA', terms: 'v1', authReads: 0 };
  const raw = f.raw();
  raw.auth.me = async () => {
    state.authReads++;
    return state.owner ? { id: state.owner, role: 'admin' } : null;
  };
  f.tables.UserTermsAcceptance.push({
    id: 'terms', user_id: 'ownerA', status: 'ACCEPTED', document_url: TERMS_URL,
    accepted_at: f.now().toISOString(), terms_version: 'v1', intent_id: crypto.randomUUID(),
  });
  const access = onboardingCycleAccess(raw, () => state.terms);
  const record = { user_id: 'ownerA', consent_status: 'GRANTED', consent_version: HEALTH_CONSENT_VERSION,
    granted_at: f.now().toISOString(), withdrawn_at: null };
  const write = (beforeWrite = () => {}) => access.shinkaWriteOnboardingCycle('UserHealthConsent', 'create', [record], beforeWrite);
  return { f, state, access, write };
}

/** @type {import('./testTypes').FoundationTest[]} */
export const ONBOARDING_CYCLE_ACCESS_TESTS = [
  ['NA37', 'Initialization returns a snapshot only after preference readback, fresh admission and final profile observation', async () => {
    for (const scenario of ['new', 'profile', 'switched', 'terms', 'lost']) {
      const { f, state, access } = setup();
      const sdk = sdkOnboardingFixture();
      const client = { ...sdk.client, ...access };
      const store = client.asServiceRole.entities.UserPreferences;
      const read = store.filter;
      let verifiedRead = false;
      store.filter = async (...args) => {
        const rows = await read(...args);
        if (rows.length) {
          verifiedRead = true;
          if (scenario === 'switched') state.owner = 'ownerB';
          if (scenario === 'terms') state.terms = 'v2';
        }
        return rows;
      };
      // A profile can appear while the fresh admission is still in flight.
      f.state.after = call => {
        if (scenario === 'profile' && call.name === 'UserPrivacyRequest') {
          sdk.rows.user_profile.push(structuredClone(f.tables.UserProfile[0]));
        }
      };
      if (scenario === 'lost') sdk.failWrite('user_preferences', true);
      const initialize = () => onboardingOperation(client, {
        action:'initialize', action_id:'initialize-snapshot-37', language_code:'tr', timezone:'Europe/Istanbul',
      }, {now:f.now});
      if (scenario === 'lost') await rejects(initialize, 'ONBOARDING_WRITE_UNCONFIRMED');
      else if (scenario === 'switched') await rejects(initialize, 'OWNER_REQUIRED');
      else if (scenario === 'terms') await rejects(initialize, 'TERMS_REQUIRED');
      else {
        const result = await initialize();
        check(verifiedRead && state.authReads === 1 && result.persisted);
        if (scenario === 'profile') check(sdk.rows.user_profile.length === 1 && result.snapshot === undefined);
        else {
          const snapshot = assertOnboardingSnapshot(result.snapshot);
          check(snapshot.state === 'AUTHENTICATED_NAME_REQUIRED' && snapshot.profile === null && snapshot.completionReady === false);
          check(snapshot.preferences.id === sdk.rows.user_preferences[0].id && snapshot.preferences.user_id === 'ownerA');
          check(snapshot.preferences.language_code === 'tr' && snapshot.preferences.timezone === 'Europe/Istanbul');
        }
      }
      check(sdk.rows.user_preferences.length === 1 && sdk.calls.filter(call => call.method === 'upsert').length === 1);
    }
  }],
  ['NA35', 'Only the current owner can write one native Cycle row, with fresh auth, User, Terms, lifecycle and privacy on both sides', async () => {
    const { f, state, access, write } = setup();
    await write();
    check(state.authReads === 2 && f.tables.UserHealthConsent.length === 1);
    const phases = f.state.calls.map(call => call.name + '.' + call.method);
    const admission = ['User.filter', 'UserTermsAcceptance.filter', 'AdminTestOperation.filter', 'UserPrivacyRequest.filter'];
    check(JSON.stringify(phases) === JSON.stringify([...admission, 'UserHealthConsent.create', ...admission]));
    for (const args of [
      ['UserProfile', 'create', [{ user_id: 'ownerA' }]],
      ['UserPeriodRecord', 'upsert', [[{ user_id: 'ownerA' }], { key: ['period_start_date'] }]],
      ['UserHealthConsent', 'create', [{ user_id: 'ownerA', id: 'existing' }]],
    ]) await rejects(() => access.shinkaWriteOnboardingCycle(args[0], args[1], args[2], () => {}), 'WRITE_TARGET_REQUIRED');
    state.owner = 'adminA';
    await rejects(write, 'OWNER_REQUIRED');
    check(f.tables.UserHealthConsent.length === 1 && f.state.calls.filter(call => call.method !== 'filter').length === 1);
  }],
  ['NA36', 'Session, Terms, deletion, legacy reset and withdrawal changes reject late Cycle admission and remain denied on retry', async () => {
    const rotating = setup();
    await rejects(() => rotating.write(() => { rotating.state.terms = 'v2'; }), 'TERMS_VERSION_CHANGED');
    await rejects(rotating.write, 'TERMS_REQUIRED');
    check(!rotating.f.tables.UserHealthConsent.length);
    for (const [transition, code] of [['signout', 'AUTH_REQUIRED'], ['switch', 'OWNER_REQUIRED'], ['terms', 'TERMS_REQUIRED']]) {
      const { f, state, write } = setup();
      f.state.after = call => {
        if (call.method !== 'create') return;
        if (transition === 'terms') state.terms = 'v2';
        else state.owner = transition === 'switch' ? 'adminA' : '';
      };
      await rejects(write, code);
      await rejects(write, code);
      check(f.tables.UserHealthConsent.length === 1 && f.state.calls.filter(call => call.method === 'create').length === 1);
    }
    for (const [change, code] of [['DELETE_USER', 'ACCOUNT_DELETION_IN_PROGRESS'], ['RESET_ONBOARDING', 'TEST_TARGET_BUSY'], ['WITHDRAW_HEALTH', 'HEALTH_DELETION_PENDING']]) {
      const { f, write } = setup();
      f.state.after = call => {
        if (call.name !== 'UserTermsAcceptance') return;
        f.state.after = null;
        if (change === 'WITHDRAW_HEALTH') {
          f.tables.UserPrivacyRequest.push({ id: 'request', user_id: 'ownerA', request_key: 'test', kind: change, status: 'IN_PROGRESS', requested_at: f.now().toISOString() });
        } else {
          seedLegacyReset(f, change === 'DELETE_USER' ? { operation: change, status: 'RUNNING', stage: 'START' } : {});
        }
      };
      await rejects(write, code);
      await rejects(write, code);
      check(!f.tables.UserHealthConsent.length && !f.state.calls.some(call => call.method !== 'filter'));
    }
  }],
];
