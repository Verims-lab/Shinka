import { calendarOperation } from '../../../base44/shared/calendarOperation.js';
import { createCalendarClient } from '../../../base44/shared/nativeCalendarClient.js';
import { TERMS_URL } from '../../../base44/shared/termsAcceptance.js';
import { check, rejects } from './dataModelTests';
import { nativeFixture } from './nativeFixture';

/** @type {import('./testTypes').FoundationTest[]} */
export const CALENDAR_RECOVERY_READ_BUDGET_TESTS = [
  ['RC28', 'Calendar checks one admitted observation against a frozen receipt, then resumes with independent pre-write and post-write period observations within bounded SDK calls', async () => {
    const f = nativeFixture();
    const raw = f.raw(), originalMe = raw.auth.me;
    let authReads = 0;
    raw.auth.me = () => { authReads++; return originalMe(); };
    f.tables.UserTermsAcceptance.push({ id: 'terms', user_id: 'ownerA', terms_version: 'fixture',
      status: 'ACCEPTED', document_url: TERMS_URL, intent_id: crypto.randomUUID(), accepted_at: f.now().toISOString() });
    const run = body => calendarOperation(createCalendarClient(raw, null, () => 'fixture'),
      { month: '2026-10', timezone: 'Europe/Istanbul', ...body }, { native: true, now: f.now });
    const period = { id: 'test-period', user_id: 'ownerA', period_start_date: '2026-10-01' };
    f.tables.UserPeriodRecord.push(period);
    const revision = (await run({ action: 'read' })).revision;
    const intent = { action_id: crypto.randomUUID(), revision };
    f.once('after', call => call.name === 'UserCalendarAction' && call.method === 'create');
    await rejects(() => run({ action: 'edit', period_id: period.id, date: '2026-10-02', ...intent }));
    const receipt = f.tables.UserCalendarAction[0];
    check(receipt.status === 'PENDING' && period.period_start_date === '2026-10-01');
    // A pending rival may have a different base revision from this intent.
    f.tables.UserCalendarAction.push({ ...receipt, id: 'other', action_id: crypto.randomUUID(), base_revision: 'a'.repeat(64) });
    const competing = f.state.calls.length;
    check((await run({ action: 'read', ...intent })).checkedAction.status === 'CONFLICT');
    await rejects(() => run({ action: 'resume', ...intent }), 'CALENDAR_ACTION_CONFLICT');
    const isRead = call => call.method === 'filter' || call.name === 'User' && call.method === 'get';
    check(f.state.calls.slice(competing).every(isRead));
    f.tables.UserCalendarAction.pop();
    // Budgets include raw auth.me. One-page, explicit-zone, approved Terms
    // and grant, one current edit receipt, no competing or historical peers.
    // 098 on this fixture used Check 41 and Continue 158, plus two writes.
    for (const [action, budget] of Object.entries({ read: 23, resume: 79 })) {
      const start = f.state.calls.length, startAuth = authReads;
      const result = await run({ action, ...(action === 'read' ? { status_only: true } : {}), ...intent });
      const calls = f.state.calls.slice(start), reads = calls.filter(isRead);
      const auth = authReads - startAuth, physicalReads = reads.length + auth;
      check(reads.filter(call => call.name === 'User' && call.method === 'get').length === auth);
      check(physicalReads <= budget, `${action}: ${physicalReads} raw reads exceeds ${budget}`);
      check(reads.some(call => call.name === 'UserTermsAcceptance') && reads.some(call => call.name === 'OwnerRestriction'));
      check(!reads.some(call => call.name === 'UserPreferences'), 'explicit timezone still fetched ignored preferences');
      if (action === 'read') {
        check(calls.length === reads.length && result.checkedAction.status === 'PENDING');
        check(reads.filter(call => call.name === 'UserPeriodRecord').length === 1 && 'view' in result && result.view === 'RECEIPT_STATUS');
      } else {
        const mutations = calls.filter(call => !isRead(call));
        const [claim, ...writes] = mutations;
        check(mutations.length === 3 && claim.name === 'UserCalendarAction' && claim.method === 'updateMany' &&
          claim.args[0].id === receipt.id && claim.args[0].status === 'PENDING' && claim.args[0].recovery_started === false &&
          claim.args[1].$set.recovery_started === true && receipt.recovery_started === true);

        check(writes.length === 2 && writes.every(call => call.method === 'updateMany') &&
          writes[0].name === 'UserPeriodRecord' && writes[1].name === 'UserCalendarAction');
        const periodWrite = calls.indexOf(writes[0]), receiptWrite = calls.indexOf(writes[1]);
        const periodReads = window => window.filter(call => call.name === 'UserPeriodRecord' && call.method === 'filter').length;
        check(periodReads(calls.slice(0, periodWrite)) === 2 && periodReads(calls.slice(periodWrite + 1, receiptWrite)) === 2);
        check(result.mutationConfirmed && receipt.status === 'APPLIED' && receipt.action_id === intent.action_id &&
          f.tables.UserPeriodRecord.length === 1 && period.id === receipt.period_id && period.period_start_date === '2026-10-02');
      }
    }

    for (const pass of [1, 2]) {
      const changed = nativeFixture();
      let periodPass = 0;
      changed.state.after = call => {
        if (call.name === 'UserPeriodRecord' && call.method === 'filter' && ++periodPass === pass) {
          Object.assign(changed.tables.UserHealthConsent[0], { consent_status: 'WITHDRAWN', withdrawn_at: changed.now().toISOString() });
        }
      };
      await rejects(() => changed.cal(), 'CONSENT_STATE_CHANGED');
      check(periodPass === pass && changed.state.calls.every(call => call.method === 'filter'));
    }
    const midGrant = nativeFixture();
    let eventReads = 0;
    midGrant.state.after = call => {
      if (call.name === 'UserHealthConsentEvent' && call.method === 'filter' && ++eventReads === 2) {
        midGrant.tables.UserHealthConsent[0].consent_status = 'WITHDRAWN';
      }
    };
    await rejects(() => midGrant.cal(), 'CONSENT_STATE_CHANGED');
    check(midGrant.state.calls.filter(call => call.name === 'UserPeriodRecord').length === 1, 'second pass read health after withdrawal');
    const denied = nativeFixture({ granted: false });
    check((await denied.cal()).state === 'CONSENT_REQUIRED');
    check(!denied.state.calls.some(call => ['UserPeriodRecord', 'UserCycleSettings'].includes(call.name)));
  }],
];