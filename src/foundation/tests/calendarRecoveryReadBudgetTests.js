import { calendarOperation } from '../../../base44/shared/calendarOperation.js';
import { withNativeWriteChecks } from '../../../base44/shared/nativeWriteChecks.js';
import { TERMS_URL, withTermsAdmission } from '../../../base44/shared/termsAcceptance.js';
import { withUserLifecycle } from '../../../base44/shared/userLifecycle.js';
import { check, rejects } from './dataModelTests';
import { nativeFixture } from './nativeFixture';

/** @type {import('./testTypes').FoundationTest[]} */
export const CALENDAR_RECOVERY_READ_BUDGET_TESTS = [
  ['RC28', 'A pending native edit checks and resumes within its read budget; both period passes, access boundaries and competing receipts remain enforced', async () => {
    const f = nativeFixture();
    const raw = f.raw(), originalMe = raw.auth.me;
    let authReads = 0;
    raw.auth.me = () => { authReads++; return originalMe(); };
    f.tables.UserTermsAcceptance.push({ id: 'terms', user_id: 'ownerA', terms_version: 'fixture',
      status: 'ACCEPTED', document_url: TERMS_URL, intent_id: crypto.randomUUID(), accepted_at: f.now().toISOString() });
    const client = withNativeWriteChecks(withTermsAdmission(withUserLifecycle(raw), () => 'fixture'));
    const run = body => calendarOperation(client, { month: '2026-10', timezone: 'Europe/Istanbul', ...body }, { native: true, now: f.now });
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
    check(f.state.calls.slice(competing).every(call => call.method === 'filter'));
    f.tables.UserCalendarAction.pop();
    // 097 on this exact approved-terms fixture used 45 and 176 physical
    // reads, respectively (native auth calls are included).
    for (const [action, budget] of Object.entries({ read: 41, resume: 158 })) {
      const start = f.state.calls.length, startAuth = authReads;
      const result = await run({ action, ...intent });
      const calls = f.state.calls.slice(start), gets = calls.filter(call => call.method === 'filter');
      const physicalReads = gets.length + authReads - startAuth;
      check(physicalReads <= budget, `${action}: ${physicalReads} raw reads exceeds ${budget}`);
      check(gets.some(call => call.name === 'UserTermsAcceptance') && gets.some(call => call.name === 'AdminTestOperation'));
      if (action === 'read') {
        check(calls.length === gets.length && result.checkedAction.status === 'PENDING');
        check(gets.filter(call => call.name === 'UserPeriodRecord').length === 2);
      } else {
        const writes = calls.filter(call => call.method !== 'filter');
        check(writes.length === 2 && writes.every(call => call.method === 'updateMany') &&
          writes[0].name === 'UserPeriodRecord' && writes[1].name === 'UserCalendarAction');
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
