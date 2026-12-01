import { InternalError } from './internalAuthorization.js';
import { assertActiveAccount } from './domainSecurity.js';
import { validateDomainRecord } from './domainValidation.js';
import { validatedOnboardingGrant, onboardingGrantEvent } from './onboardingConsent.js';
import { DOMAIN_SCHEMAS } from './domainSchemas.js';
import { HEALTH_CONSENT_VERSION } from './onboardingDependencies.js';
import { HEALTH_CLEANUP, assertPrivacyAccess } from './privacyPolicy.js';

const fail = code => { throw new InternalError(code, 409); };
// Only an explicit add+consent with a persisted owner receipt can enter here.
export async function completeCalendarGrant(client, owner, receipt, assertDate, assertReceipt, stage = (_name) => {}) {
  const store = client.asServiceRole.entities;
  const one = async (name, query = {}) => {
    const rows = await store[name].filter({ user_id: owner, ...query }, 'id', 3);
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
  // Planning is owner-admitted. Each physical write below re-admits and then
  // verifies current domain/receipt evidence after the asynchronous Terms read.
  await guard();
  const writeCalendarGrant = async (name, method, args, verify, after = null) => {
    const before = async admitted => { await guard(admitted); await assertReceipt(); await verify(); };
    if (client.shinkaCalendarWrite) return client.shinkaCalendarWrite(name, method, args,
      () => before(true), after ? () => after(true) : null);
    await before(false);
    const result = await store[name][method](...args);
    if (after) await after(false);
    return result;
  };
  const grant = { user_id: owner, consent_status: 'GRANTED', consent_version: HEALTH_CONSENT_VERSION, granted_at: receipt.grant_at, withdrawn_at: null };
  validateDomainRecord('user_health_consent', grant);
  let current = await one('UserHealthConsent');
  const confirm = async (actorAdmitted = false) => {
    await guard(actorAdmitted);
    current = await one('UserHealthConsent');
    validatedOnboardingGrant(current, HEALTH_CONSENT_VERSION);
    if (current.granted_at !== grant.granted_at) fail('CONSENT_STATE_CHANGED');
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
  if (current?.consent_status === 'WITHDRAWN') {
    const withdrawn = current;
    const verify = async () => {
      current = await one('UserHealthConsent');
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
  } else if (!current) {
    await writeCalendarGrant('UserHealthConsent', 'create', [grant], async () => {
      if (await one('UserHealthConsent')) fail('CONSENT_STATE_CHANGED');
      for (const name of ['UserHealthConsentEvent', 'UserCycleSettings', 'UserPeriodRecord', 'UserCyclePrediction', 'UserCyclePhaseDay']) if (await one(name)) fail('CONSENT_STATE_CHANGED');
    }, confirm);
  } else {
    // Planning only: validate the value just read under entry admission.
    // Every later write and the final response independently re-admit.
    validatedOnboardingGrant(current, HEALTH_CONSENT_VERSION);
    if (current.granted_at !== grant.granted_at) fail('CONSENT_STATE_CHANGED');
  }
  stage('CALENDAR_GRANT_EVENT');
  const event = onboardingGrantEvent(grant);
  let savedEvent = await one('UserHealthConsentEvent', { occurred_at: { $gte: grant.granted_at } });
  if (!savedEvent) await writeCalendarGrant('UserHealthConsentEvent', 'create', [event], async () => {
    // The writer has just checked actor/lifecycle/current Terms/privacy.
    // Re-read the grant and event absence at that boundary, not before it.
    const latest = await one('UserHealthConsent');
    validatedOnboardingGrant(latest, HEALTH_CONSENT_VERSION);
    if (latest.granted_at !== grant.granted_at) fail('CONSENT_STATE_CHANGED');
    if (await one('UserHealthConsentEvent', { occurred_at: { $gte: grant.granted_at } })) fail('CONSENT_EVENT_UNCONFIRMED');
  });
  savedEvent = await one('UserHealthConsentEvent', { occurred_at: { $gte: grant.granted_at } });
  if (!savedEvent || Object.entries(event).some(([key, value]) => savedEvent[key] !== value)) fail('CONSENT_EVENT_UNCONFIRMED');
  stage('CALENDAR_GRANT_PERIOD');
  const period = await one('UserPeriodRecord');
  if (period && period.period_start_date !== receipt.desired_date) fail('CALENDAR_STATE_CHANGED');
  if (!period) {
    const record = { user_id: owner, period_start_date: receipt.desired_date };
    const verify = async () => {
      // writeCalendarGrant() has just checked ACTIVE profile, deletion and receipt.
      const latestConsent = await one('UserHealthConsent');
      validatedOnboardingGrant(latestConsent, HEALTH_CONSENT_VERSION);
      if (latestConsent.granted_at !== grant.granted_at) fail('CONSENT_STATE_CHANGED');
      const latest = await one('UserHealthConsentEvent', { occurred_at: { $gte: grant.granted_at } });
      if (!latest || latest.id !== savedEvent.id || Object.entries(event).some(([key,value]) => latest[key] !== value)) fail('CONSENT_EVENT_UNCONFIRMED');
      if (await one('UserPeriodRecord')) fail('CALENDAR_STATE_CHANGED');
    };
    await writeCalendarGrant('UserPeriodRecord', 'create', [record], verify, confirm);
  } else await confirm();
}
