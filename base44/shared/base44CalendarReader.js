import { InternalError } from './internalAuthorization.js';
import { assertOwner, assertActiveAccount } from './domainSecurity.js';
import { DOMAIN_SCHEMAS, physicalName } from './domainSchemas.js';
import { CALENDAR_HISTORY_LIMIT } from './calendarCalculation.js';
import { validateCalendarAccess, validateCalendarHealth, calendarRevision } from './calendarState.js';
import { assertPrivacyAccess } from './privacyPolicy.js';
import { validTimezone } from './onboardingValidation.js';

const fail = code => { throw new InternalError(code, 409); };
const accessFields = { user_profile: ['user_id', 'account_status'], user_preferences: ['user_id', 'timezone'] };
// Read-only SDK boundary; two reads detect some races, not snapshot isolation.
export function calendarReader(client, principal, requestTimezone = null) {
  const owner = principal.id;
  const needsPreferences = !validTimezone(requestTimezone);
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
  const activeProfile = async () => {
    const profile = await one('user_profile');
    assertActiveAccount(owner, profile);
    return profile;
  };
  const pendingDeletion = () => read('health_data_deletion_job', 1, 0, { job_status: { $ne: 'COMPLETED' } });
  const grantEvents = grantedAt => read('user_health_consent_event', 3, 0, { occurred_at: { $gte: grantedAt } });
  const domainAccess = async () => {
    const profile = await activeProfile();
    const [consent, jobs] = await Promise.all([one('user_health_consent'), pendingDeletion()]);
    // Read only history relevant to the current grant; past withdrawal history is
    // valid after reconsent and must not be mistaken for duplicate current grants.
    const events = consent?.consent_status === 'GRANTED' ? await grantEvents(consent.granted_at) : [];
    const state = { profile, consent, jobs, events };
    validateCalendarAccess(state, owner);
    return state;
  };
  const access = async () => {
    if (client.shinkaNative) await assertPrivacyAccess(client, owner, { health: true });
    return domainAccess();
  };
  const ownerAccess = async () => {
    if (client.shinkaAssertCalendarOwner) {
      // This fresh Calendar actor check already includes health privacy.
      await client.shinkaAssertCalendarOwner(owner);
      return domainAccess();
    }
    const actor = await client.auth.me();
    if (actor?.id !== owner) throw new InternalError('OWNER_REQUIRED', 403);
    return access();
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
  // Timezone is the sole Calendar preference. An explicit valid zone takes
  // precedence and no preference field contributes to the concurrency revision.
  const preferences = () => needsPreferences ? one('user_preferences') : null;
  const readData = async state => {
    if (!validateCalendarAccess(state, owner)) return { ...state, preferences: await preferences(), periods: [], settings: null, predictions: [], phases: [] };
    // Only after owner/ACTIVE/privacy/consent admission. Independent read-only
    // collections overlap (max three); pagination and both confirmation passes
    // remain sequential. No cache, weaker guard or snapshot-isolation claim.
    const [resolvedPreferences, all, settings] = await Promise.all([
      preferences(), periods(), one('user_cycle_settings'),
    ]);
    return { ...state, preferences: resolvedPreferences, periods: all, settings, predictions: [], phases: [] };
  };
  const confirmAccess = async (state, freshAccess = access) => {
    const fresh = await freshAccess();
    for (const key of ['profile','consent','jobs','events']) {
      if (JSON.stringify(state[key]) !== JSON.stringify(fresh[key])) fail('CONSENT_STATE_CHANGED');
    }
    return fresh;
  };
  // A single admitted observation. Callers using it directly must confirm
  // access again before any mutation or disclosure.
  const observe = async (expectedGrantAt = null, initial = access) => {
    const admitted = await initial();
    if (expectedGrantAt !== null &&
        (admitted.consent?.consent_status !== 'GRANTED' || admitted.consent.granted_at !== expectedGrantAt)) {
      fail('CONSENT_STATE_CHANGED');
    }
    const data = await readData(admitted);
    validateCalendarHealth(data, owner);
    return data;
  };
  const snapshot = async () => {
    const data = await observe();
    if (data.consent?.consent_status === 'GRANTED') await confirmAccess(data);
    return data;
  };
  const recheckVerifiedGrant = async grantedAt => {
    await assertPrivacyAccess(client, owner, { health: true });
    const profile = await activeProfile();
    const [jobs, events] = await Promise.all([pendingDeletion(), grantEvents(grantedAt)]);
    const consent = await one('user_health_consent');
    if (consent?.granted_at !== grantedAt) fail('CONSENT_STATE_CHANGED');
    const state = { profile, consent, jobs, events };
    validateCalendarAccess(state, owner);
    return state;
  };
  // Mutation callers complete this pair with a fresh domain check inside
  // their write. Native full reads check ownerAccess after the journal read.
  const repeatObservation = async (first, { ordinaryRead = false, afterAdmission = false } = {}) => {
    const knownGrant = ordinaryRead && first.consent?.consent_status === 'GRANTED';
    // The first verified grant only supplies the event window. Its freshly
    // observed event and exact consent must still match before any health read.
    const middle = await confirmAccess(first, knownGrant ? () => recheckVerifiedGrant(first.consent.granted_at) : afterAdmission ? domainAccess : access);
    // Writes and receipt checks retain their independent post-event lookup.
    if (!knownGrant && middle.consent?.consent_status === 'GRANTED' &&
        JSON.stringify(middle.consent) !== JSON.stringify(await one('user_health_consent'))) fail('CONSENT_STATE_CHANGED');
    const second = await readData(middle);
    validateCalendarHealth(second, owner);
    if (await calendarRevision(first) !== await calendarRevision(second)) fail('CALENDAR_STATE_CHANGED');
    return second;
  };
  const confirmObservation = async first => {
    const second = await repeatObservation(first);
    if (second.consent?.consent_status === 'GRANTED') await confirmAccess(second);
    return second;
  };
  return {
    access,
    ownerAccess,
    observe,
    // Only directly after entry or the period writer's fresh post-admission.
    observeEntry: (grantAt = null) => observe(grantAt, client.shinkaAssertCalendarOwner ? domainAccess : access),
    repeatObservation,
    confirmObservation,
    // The specialized write wrapper has just checked native actor and privacy.
    // Verify the exact grant, profile, jobs and events at its SDK write boundary.
    confirmWriteDomain: state => confirmAccess(state, domainAccess),
    confirmAccess: state => confirmAccess(state),
    preferences,
    snapshot,
    // Best-effort detection of read races, NOT a native snapshot transaction.
    async confirmedSnapshot() {
      return confirmObservation(await observe());
    },
  };
}
