import { createCalendarClient } from '../../../base44/shared/nativeCalendarClient.js';
import { calendarOperation } from '../../../base44/shared/calendarOperation.js';
import { DELETE_STEPS } from '../../../base44/shared/adminTestPolicy.js';
import { TERMS_URL } from '../../../base44/shared/termsAcceptance.js';
import { seedLegacyReset } from './historicalResetFixture';
import { nativeFixture } from './nativeFixture';
import { check, rejects } from './dataModelTests';

function boundary(granted = true) {
  const f = nativeFixture({ granted });
  const version = 'current';
  let actor = 'ownerA', authReads = 0;
  for (const id of ['ownerA', 'ownerB', 'adminA']) f.tables.UserTermsAcceptance.push({
    id: 'terms-' + id, user_id: id, terms_version: version, status: 'ACCEPTED',
    intent_id: crypto.randomUUID(), document_url: TERMS_URL, accepted_at: f.now().toISOString(),
  });
  const raw = f.raw();
  raw.auth.me = async () => { authReads++; return { id: actor, role: 'untrusted' }; };
  const newClient = () => createCalendarClient(raw, null, () => version);
  const client = newClient();
  const store = client.asServiceRole.entities;
  const change = () => store.UserHealthConsentEvent.create({ user_id: 'ownerA', event_type: 'GRANTED',
    consent_version: 'health-consent-v1.0', occurred_at: f.now().toISOString() });
  const run = (body, stage = (_name) => {}) => calendarOperation(newClient(), { timezone: 'Europe/Istanbul', ...body }, { now: f.now, native: true, stage });
  return { f, client, store, change, run, authCount: () => authReads, switchTo: id => { actor = id; } };
}

/** @type {import('./testTypes').FoundationTest[]} */
export const CALENDAR_OWNER_BOUNDARY_TESTS = [
  ['CW01', 'Calendar owner-only writes admit once per side and reject stale identity, Terms, withdrawal, deletion and reset', async () => {
    const ok = boundary();
    await ok.change();
    check(ok.authCount() === 2);
    const scope = ['User', 'UserPrivacyRequest', 'AdminTestOperation', 'UserTermsAcceptance'];
    const order = ok.f.state.calls.map(call => call.name);
    check(JSON.stringify(order) === JSON.stringify([...scope, 'UserPrivacyRequest', 'UserHealthConsentEvent', ...scope]), 'physical write admission changed');

    for (const position of ['before', 'after']) {
      for (const reason of ['identity', 'nativeUser', 'terms', 'withdraw', 'deletion', 'reset', 'tombstone']) {
        const b = boundary();
        await b.client.auth.me();
        const invalidate = () => {
          if (reason === 'identity') b.switchTo('ownerB');
          if (reason === 'nativeUser') b.f.tables.User = b.f.tables.User.filter(user => user.id !== 'ownerA');
          if (reason === 'terms') b.f.tables.UserTermsAcceptance.length = 0;
          if (reason === 'reset') seedLegacyReset(b.f);
          if (reason === 'tombstone') seedLegacyReset(b.f, { operation: 'DELETE_USER', status: 'COMPLETED',
            stage: 'VERIFY', completed_at: b.f.now().toISOString(), checkpoints: [...DELETE_STEPS] });
          if (reason === 'deletion' || reason === 'withdraw') b.f.tables.UserPrivacyRequest.push({
            id: 'request', user_id: 'ownerA', request_key: 'synthetic', status: 'IN_PROGRESS',
            kind: reason === 'deletion' ? 'DELETE_ACCOUNT' : 'WITHDRAW_HEALTH', requested_at: b.f.now().toISOString(),
          });
        };
        if (position === 'before') invalidate();
        else b.f.state.after = call => { if (call.name === 'UserHealthConsentEvent' && call.method === 'create') invalidate(); };
        const code = { identity: 'AUTH_REQUIRED', nativeUser: 'AUTH_REQUIRED', terms: 'TERMS_REQUIRED',
          reset: 'ONBOARDING_RESTART_REQUIRED', tombstone: 'ACCOUNT_DELETION_IN_PROGRESS',
          withdraw: 'HEALTH_DELETION_PENDING', deletion: 'ACCOUNT_DELETION_IN_PROGRESS' }[reason];
        await rejects(b.change, code);
        check(b.f.tables.UserHealthConsentEvent.length === (position === 'before' ? 1 : 2), 'uncertain write must not replay or claim rollback');
      }
    }

    const foreign = boundary();
    foreign.switchTo('adminA');
    await rejects(foreign.change, 'OWNER_REQUIRED');
    const predicate = { user_id: 'adminA', id: 'test-id' };
    await rejects(() => foreign.store.UserPeriodRecord.updateMany(predicate, { $set: { user_id: 'ownerA' } }), 'WRITE_TARGET_CONFLICT');
    await rejects(() => foreign.store.UserPeriodRecord.deleteMany({ user_id: 'adminA' }), 'WRITE_TARGET_REQUIRED');
    await rejects(() => foreign.store.UserProfile.deleteMany(predicate), 'WRITE_TARGET_REQUIRED');
    check(foreign.f.state.calls.every(call => call.method === 'filter' || call.name === 'User' && call.method === 'get'));
  }],
  ['CW02', 'Missing consent hides normal receipt data; only the exact pending initial grant with an absent event may recover', async () => {
    const normal = boundary(), revision = (await normal.run({ action: 'read' })).revision;
    normal.f.once('after', c => c.name === 'UserCalendarAction' && c.method === 'create');
    const intent = { action_id: crypto.randomUUID(), revision };
    await rejects(() => normal.run({ action: 'add', date: '2026-10-01', ...intent }));
    normal.f.tables.UserHealthConsent.length = 0;
    const denied = await normal.run({ action: 'read', status_only: true, ...intent });
    check(denied.state === 'CONSENT_REQUIRED' && !denied.recovery && !denied.starts.length &&
      JSON.stringify(denied.checkedAction) === JSON.stringify({ action_id: intent.action_id, status: 'CONFLICT' }));

    const fresh = boundary(false), grant = { action_id: crypto.randomUUID(), revision: (await fresh.run({ action: 'read' })).revision };
    const checked = () => fresh.run({ action: 'read', status_only: true, ...grant });
    const resume = () => fresh.run({ action: 'resume', ...grant });
    fresh.f.once('before', c => c.name === 'UserHealthConsent' && c.method === 'create');
    await rejects(() => fresh.run({ action: 'add', health_consent: true, date: '2026-10-01', ...grant }));
    check((await checked()).checkedAction?.status === 'PENDING' && !fresh.f.tables.UserHealthConsent.length);
    const receipt = fresh.f.tables.UserCalendarAction[0], digest = receipt.fingerprint;
    receipt.fingerprint = 'f'.repeat(64);
    await rejects(checked, 'CALENDAR_ACTION_CONFLICT');
    receipt.fingerprint = digest;
    fresh.f.once('before', c => c.name === 'UserHealthConsentEvent' && c.method === 'create');
    await rejects(resume);
    const consent = fresh.f.tables.UserHealthConsent[0], timestamp = consent.granted_at;
    check((await checked()).state === 'RECOVERY_REQUIRED' && !fresh.f.tables.UserPeriodRecord.length);
    const event = { id: 'e1', user_id: 'ownerA', event_type: 'GRANTED', occurred_at: timestamp, consent_version: consent.consent_version };
    const events = fresh.f.tables.UserHealthConsentEvent;
    events.push(event, { ...event, id: 'e2' });
    await rejects(checked, 'CONSENT_EVENT_UNCONFIRMED');
    events.splice(0, 2, { ...event, event_type: 'WITHDRAWN' });
    await rejects(checked, 'CONSENT_EVENT_UNCONFIRMED');
    events.length = 0;
    fresh.f.state.after = c => {
      if (c.name === 'UserCalendarAction' && c.method === 'filter') {
        fresh.f.state.after = null;
        fresh.f.tables.UserHealthConsent.length = 0;
      }
    };
    await rejects(checked, 'CONSENT_STATE_CHANGED');
    fresh.f.tables.UserHealthConsent.push(consent);
    await resume();
    check(receipt.status === 'APPLIED' && fresh.f.tables.UserHealthConsent[0].granted_at === timestamp &&
      events.length === 1 && fresh.f.tables.UserPeriodRecord.length === 1);
  }],
  ['CW03', 'Native Calendar rechecks current health and privacy after Terms, before period and receipt writes', async () => {
    for (const at of ['CALENDAR_PERIOD_WRITE', 'CALENDAR_RECEIPT_FINISH']) {
      for (const reason of ['consent', 'profile', 'job', 'deletion', 'withdrawal']) {
        const b = boundary();
        const row = { id: 'observed', user_id: 'ownerA', period_start_date: '2026-10-01' };
        b.f.tables.UserPeriodRecord.push(row);
        const intent = { action_id: crypto.randomUUID(), revision: (await b.run({ action: 'read' })).revision };
        b.f.once('after', c => c.name === 'UserCalendarAction' && c.method === 'create');
        await rejects(() => b.run({ action: 'edit', period_id: row.id, date: '2026-10-02', ...intent }));
        let stage, boundaryReached = false, sent = false;
        b.f.state.after = c => {
          if (boundaryReached && c.method !== 'filter') sent = true;
          if (boundaryReached || stage !== at || c.name !== 'UserTermsAcceptance' || c.method !== 'filter') return;
          boundaryReached = true;
          if (reason === 'consent') b.f.tables.UserHealthConsent[0].consent_status = 'WITHDRAWN';
          if (reason === 'profile') b.f.tables.UserProfile[0].account_status = 'INACTIVE';
          if (reason === 'job') b.f.tables.HealthDataDeletionJob.push({ id: 'job', user_id: 'ownerA', job_status: 'PROCESSING' });
          if (reason === 'deletion' || reason === 'withdrawal') b.f.tables.UserPrivacyRequest.push({
            id: 'request', user_id: 'ownerA', request_key: 'synthetic', status: 'IN_PROGRESS',
            kind: reason === 'deletion' ? 'DELETE_ACCOUNT' : 'WITHDRAW_HEALTH', requested_at: b.f.now().toISOString(),
          });
        };
        await rejects(() => b.run({ action: 'resume', ...intent }, next => { stage = next; }));
        check(boundaryReached && !sent && b.f.tables.UserCalendarAction[0].status === 'PENDING', at + '/' + reason);
        check(row.period_start_date === (at === 'CALENDAR_PERIOD_WRITE' ? '2026-10-01' : '2026-10-02'));
      }
    }
  }],
];