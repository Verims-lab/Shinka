import { InternalError } from './internalAuthorization.js';
import { assertOwner, assertActiveAccount } from './domainSecurity.js';
import { DOMAIN_SCHEMAS, physicalName } from './domainSchemas.js';
import { CALENDAR_HISTORY_LIMIT } from './calendarCalculation.js';
import { validateCalendarAccess, validateCalendarHealth, calendarRevision } from './calendarState.js';
import { assertPrivacyAccess } from './privacyPolicy.js';

const fail = code => { throw new InternalError(code, 409); };
const accessFields = { user_profile: ['user_id', 'account_status'], user_preferences: ['user_id', 'timezone'] };
// Read-only SDK boundary; two reads detect some races, not snapshot isolation.
export function calendarReader(client, principal) {
  const owner = principal.id;
  const read = async (entity, limit, offset = 0, filter = {}, sort = 'id') => {
    const fields = accessFields[entity] ?? Object.keys(DOMAIN_SCHEMAS[entity].properties);
    const rows = await client.asServiceRole.entities[physicalName(entity)].filter({ ...filter, user_id: owner }, sort, limit, offset, ['id', ...fields]);
    if (!Array.isArray(rows) || rows.length > limit) fail('CALENDAR_READ_FAILED');
    return rows.map(row => {
      assertOwner(principal, row);
      return Object.fromEntries(['id', ...fields].map(key => [key, row[key] ?? null]));
    });
  };
  const one = async entity => {
    const rows = await read(entity, 2);
    if (rows.length > 1) fail('DUPLICATE_OWNER_STATE');
    return rows[0] || null;
  };
  const access = async () => {
    if (client.shinkaNative) await assertPrivacyAccess(client, owner, { health: true });
    const profile = await one('user_profile');
    assertActiveAccount(owner, profile);
    const [consent, jobs] = await Promise.all([
      one('user_health_consent'),
      read('health_data_deletion_job', 1, 0, { job_status: { $ne: 'COMPLETED' } }),
    ]);
    // Read only history relevant to the current grant; past withdrawal history is
    // valid after reconsent and must not be mistaken for duplicate current grants.
    const events = consent?.consent_status === 'GRANTED' ? await read('user_health_consent_event', 3, 0, { occurred_at: { $gte: consent.granted_at } }) : [];
    const state = { profile, consent, jobs, events };
    validateCalendarAccess(state, owner);
    return state;
  };
  const periods = async () => {
    const rows = [];
    for (let offset = 0; offset <= CALENDAR_HISTORY_LIMIT; offset += 100) {
      const page = await read('user_period_record', 100, offset, {}, 'period_start_date');
      rows.push(...page);
      if (rows.length > CALENDAR_HISTORY_LIMIT) fail('CALENDAR_HISTORY_LIMIT');
      if (page.length < 100) return rows;
    }
    fail('CALENDAR_HISTORY_LIMIT');
  };
  const readData = async state => {
    if (!validateCalendarAccess(state, owner)) return { ...state, preferences: await one('user_preferences'), periods: [], settings: null, predictions: [], phases: [] };
    // Only after owner/ACTIVE/privacy/consent admission. Independent read-only
    // collections overlap (max three); pagination and both confirmation passes
    // remain sequential. No cache, weaker guard or snapshot-isolation claim.
    const [preferences, all, settings] = await Promise.all([
      one('user_preferences'), periods(), one('user_cycle_settings'),
    ]);
    return { ...state, preferences, periods: all, settings, predictions: [], phases: [] };
  };
  const confirmAccess = async state => {
    const fresh = await access();
    if (JSON.stringify(state) !== JSON.stringify(fresh)) fail('CONSENT_STATE_CHANGED');
    return fresh;
  };
  const snapshot = async () => {
    const first = await access(), data = await readData(first);
    if (first.consent?.consent_status === 'GRANTED') {
      await confirmAccess(first);
      validateCalendarHealth(data, owner);
    }
    return data;
  };
  return {
    access,
    preferences: () => one('user_preferences'),
    snapshot,
    // Best-effort detection of read races, NOT a native snapshot transaction.
    async confirmedSnapshot() {
      const initial = await access(), first = await readData(initial);
      let second;
      if (initial.consent?.consent_status === 'GRANTED') {
        // The boundary after pass one also admits pass two. Re-read the consent
        // row after its event lookup, before reading any more health data.
        const middle = await confirmAccess(initial);
        validateCalendarHealth(first, owner);
        if (JSON.stringify(middle.consent) !== JSON.stringify(await one('user_health_consent'))) fail('CONSENT_STATE_CHANGED');
        second = await readData(middle);
        await confirmAccess(middle);
        validateCalendarHealth(second, owner);
      } else {
        second = await snapshot();
      }
      if (await calendarRevision(first) !== await calendarRevision(second)) fail('CALENDAR_STATE_CHANGED');
      return second;
    },
  };
}
