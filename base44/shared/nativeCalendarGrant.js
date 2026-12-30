import { InternalError } from './internalAuthorization.js';
import { assertActiveAccount } from './domainSecurity.js';
import { validateDomainRecord } from './domainValidation.js';
import { validatedOnboardingGrant, onboardingGrantEvent } from './onboardingConsent.js';
import { DOMAIN_SCHEMAS } from './domainSchemas.js';
import { HEALTH_CONSENT_VERSION } from './onboardingDependencies.js';
import { HEALTH_CLEANUP, assertPrivacyAccess } from './privacyPolicy.js';

const fail = code => { throw new InternalError(code, 409); };
// Only an explicit add+consent with a persisted owner receipt can enter here.
export async function completeCalendarGrant(client, owner, receipt, observation, assertDate, assertReceipt, stage = (_name) => {}, consecutive = false) {
  const store = client.asServiceRole.entities;
  const one = async (name, query = {}) => {
    const fields = name === 'UserProfile' ? ['id', 'user_id', 'account_status']
      : name === 'HealthDataDeletionJob' ? ['id', 'user_id', 'job_status'] : undefined;
    const rows = await store[name].filter({ user_id: owner, ...query }, 'id', 3, 0, fields);
    if (!Array.isArray(rows) || rows.length > 1 || rows.some(row => row.user_id !== owner)) fail('DUPLICATE_OWNER_STATE');
    return rows[0] || null;
  };
  const guard = async (actorAdmitted = false) => {
    await assertDate();
    if (!actorAdmitted && client.shinkaAssertCalendarOwner) await client.shinkaAssertCalendarOwner(owner);
    else if (!actorAdmitted) {
      if (client.shinkaNative) await assertPrivacyAccess(client, owner, { health: true });
      await client.auth.me();
      await client.shinkaAssertWritable?.();
    }
    assertActiveAccount(owner, await one('UserProfile'));
    if (await one('HealthDataDeletionJob', { job_status: { $ne: 'COMPLETED' } })) fail('HEALTH_DELETION_PENDING');
  };
  const writeCalendarGrant = async (name, method, args, verify, after = null, nextWrite = null) => {
    const before = async admitted => { await guard(admitted); await assertReceipt(); await verify(); };
    if (client.shinkaCalendarWrite) return client.shinkaCalendarWrite(name, method, args,
      () => before(true), after ? () => after(true) : null, nextWrite);
    await before(false);
    const result = await store[name][method](...args);
    if (after) await after(false);
    return result;
  };
  const grant = { user_id: owner, consent_status: 'GRANTED', consent_version: HEALTH_CONSENT_VERSION, granted_at: receipt.grant_at, withdrawn_at: null };
  validateDomainRecord('user_health_consent', grant);
  // The previous admitted observation selects a plan only. An incomplete-event
  // observation can plan only the append; it cannot create or replace consent.
  const observedConsent = observation?.consent;
  const hadConfirmedEvent = observedConsent?.consent_status === 'GRANTED';
  // This branch creates consent only after a fresh write-boundary check finds
  // no grant, event or period. Later event and period writers independently
  // recheck absence at their own boundaries; this is never recovery proof.
  const createdFreshGrant = !!observation && observedConsent === null;
  // Only a brand-new receipt with an explicit timezone reaches all three
  // writes unconditionally. The event preflight independently confirms the
  // just-created grant and the period preflight does the same for its event.
  const chained = consecutive && createdFreshGrant && !!client.shinkaCalendarWrite;
  const assertCurrentGrant = current => {
    validatedOnboardingGrant(current, HEALTH_CONSENT_VERSION);
    if (current.granted_at !== grant.granted_at) fail('CONSENT_STATE_CHANGED');
  };
  const confirm = async (actorAdmitted = false) => {
    await guard(actorAdmitted);
    assertCurrentGrant(await one('UserHealthConsent'));
  };
  const noResidualData = async names => {
    for (const name of names) {
      if (name === 'UserCalendarAction') {
        const others = await store.UserCalendarAction.filter({ user_id: owner, id: { $ne: receipt.id } }, 'id', 1, 0, ['id']);
        if (!Array.isArray(others) || others.length) fail('HEALTH_DELETION_UNCONFIRMED');
      } else if (await one(name)) fail('HEALTH_DELETION_UNCONFIRMED');
    }
  };
  stage('CALENDAR_GRANT_CONSENT');
  if (observedConsent?.consent_status === 'WITHDRAWN') {
    const withdrawn = observedConsent;
    const verify = async () => {
      const current = await one('UserHealthConsent');
      if (!current || ['id','consent_status','consent_version','granted_at','withdrawn_at'].some(key => current[key] !== withdrawn[key])) fail('CONSENT_STATE_CHANGED');
      validateDomainRecord('user_health_consent', { user_id: owner, consent_status: current.consent_status, consent_version: current.consent_version, granted_at: current.granted_at, withdrawn_at: current.withdrawn_at });
      const completed = await store.HealthDataDeletionJob.filter({ user_id: owner, job_status: 'COMPLETED', requested_at: { $gte: current.withdrawn_at } }, '-completed_at', 1);
      const job = completed[0];
      if (job) validateDomainRecord('health_data_deletion_job', Object.fromEntries(Object.keys(DOMAIN_SCHEMAS.health_data_deletion_job.properties).map(key => [key, job[key]])));
      if (!job || job.user_id !== owner || !job.completed_at || job.completed_at < job.requested_at) fail('HEALTH_DELETION_UNCONFIRMED');
      if (!await one('UserHealthConsentEvent', { event_type: 'WITHDRAWN', occurred_at: current.withdrawn_at, consent_version: current.consent_version })) fail('CONSENT_EVENT_UNCONFIRMED');
      await noResidualData(HEALTH_CLEANUP);
      if (receipt.grant_at <= current.withdrawn_at) fail('CONSENT_STATE_CHANGED');
    };
    const result = await writeCalendarGrant('UserHealthConsent', 'updateMany', [{ id: withdrawn.id, user_id: owner, consent_status: 'WITHDRAWN', withdrawn_at: withdrawn.withdrawn_at }, { $set: grant }], verify, confirm);
    if (result?.success !== true || result.updated !== 1 || result.has_more !== false) fail('CONSENT_WRITE_UNCONFIRMED');
  } else if (observedConsent === null) {
    await writeCalendarGrant('UserHealthConsent', 'create', [grant], async () => {
      if (await one('UserHealthConsent')) fail('CONSENT_STATE_CHANGED');
      for (const name of ['UserHealthConsentEvent', 'UserCycleSettings', 'UserPeriodRecord']) if (await one(name)) fail('CONSENT_STATE_CHANGED');
    }, chained ? null : confirm, chained ? 'UserHealthConsentEvent' : null);
  } else if (observedConsent) {
    assertCurrentGrant(observedConsent);
  }
  stage('CALENDAR_GRANT_EVENT');
  const event = onboardingGrantEvent(grant);
  const readEvent = () => one('UserHealthConsentEvent', { occurred_at: { $gte: grant.granted_at } });
  let savedEvent = hadConfirmedEvent ? observation.events[0] : null, eventNeedsVerification = false;
  if (observation && !hadConfirmedEvent && !createdFreshGrant) savedEvent = await readEvent();
  if (!savedEvent) {
    const created = await writeCalendarGrant('UserHealthConsentEvent', 'create', [event], async () => {
      assertCurrentGrant(await one('UserHealthConsent'));
      if (await readEvent()) fail('CONSENT_EVENT_UNCONFIRMED');
    }, null, chained ? 'UserPeriodRecord' : null);
    // The period writer independently rereads the event at its write boundary.
    // An acknowledged ID only selects the expected event; it grants no access.
    eventNeedsVerification = typeof created?.id === 'string' && !!created.id;
    savedEvent = eventNeedsVerification ? { ...event, id: created.id } : await readEvent();
  }
  if (!savedEvent || Object.entries(event).some(([key, value]) => savedEvent[key] !== value)) fail('CONSENT_EVENT_UNCONFIRMED');
  stage('CALENDAR_GRANT_PERIOD');
  if (hadConfirmedEvent && observation.periods.length > 1) fail('DUPLICATE_OWNER_STATE');
  const period = hadConfirmedEvent ? observation.periods[0] : createdFreshGrant ? null : await one('UserPeriodRecord');
  if (period && period.period_start_date !== receipt.desired_date) fail('CALENDAR_STATE_CHANGED');
  if (!period) {
    const record = { user_id: owner, period_start_date: receipt.desired_date };
    const verify = async () => {
      // writeCalendarGrant() has just checked ACTIVE profile, deletion and receipt.
      assertCurrentGrant(await one('UserHealthConsent'));
      const latest = await readEvent();
      if (!latest || latest.id !== savedEvent.id || Object.entries(event).some(([key,value]) => latest[key] !== value)) fail('CONSENT_EVENT_UNCONFIRMED');
      if (await one('UserPeriodRecord')) fail('CALENDAR_STATE_CHANGED');
    };
    // The first independent Calendar readback immediately checks the active
    // profile, deletion state and exact grant after the writer's post-admission.
    await writeCalendarGrant('UserPeriodRecord', 'create', [record], verify);
  } else {
    // With no period write there is no boundary verification; independently read it here.
    if (eventNeedsVerification) {
      const latest = await readEvent();
      if (!latest || latest.id !== savedEvent.id || Object.entries(event).some(([key,value]) => latest[key] !== value)) fail('CONSENT_EVENT_UNCONFIRMED');
    }
    await confirm();
  }
}
