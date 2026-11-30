import { isCalendarDate } from './onboardingValidation.js';
import { InternalError } from './internalAuthorization.js';
import { assertActiveAccount } from './domainSecurity.js';
import { validatedOnboardingGrant } from './onboardingConsent.js';
import { HEALTH_CONSENT_VERSION } from './onboardingDependencies.js';
import { calendarHistoryMatches, calendarBusinessFingerprint } from './calendarReceiptHistory.js';
import { hashToolValue } from './adminTestPolicy.js';
import { validateDomainRecord } from './domainValidation.js';
import { assertPrivacyAccess } from './privacyPolicy.js';
// Read-only recovery projection. One unambiguous durable intent may resume;
// competing intents stay visible as a conflict, never bulk-cancelled or erased.
export async function readCalendarPending(client, owner) {
  const rows = await client.asServiceRole.entities.UserCalendarAction.filter({ user_id: owner, status: 'PENDING' }, 'id', 3);
  if (!Array.isArray(rows) || rows.length > 3 || rows.some(row => row.user_id !== owner || row.status !== 'PENDING')) throw new InternalError('CALENDAR_ACTION_CONFLICT', 409);
  return rows;
}
export function calendarRecoveryIntent(row) {
  const date = row.desired_date ?? row.previous_date;
  if (!/^[a-zA-Z0-9_-]{16,80}$/.test(row.action_id || '') || !/^[a-f0-9]{64}$/.test(row.base_revision || '') ||
    !['add','edit','delete'].includes(row.operation) || !isCalendarDate(date) ||
    (row.operation !== 'add' && (typeof row.period_id !== 'string' || !row.period_id))) throw new InternalError('CALENDAR_ACTION_CONFLICT', 409);
  return { action_id: row.action_id, revision: row.base_revision, operation: row.operation, date,
    ...(row.period_id ? { period_id: row.period_id } : {}) };
}
export async function verifyInitialGrantReceipt(client, owner, row) {
  if (!row?.id || row.user_id !== owner || row.status !== 'PENDING' || row.initial_grant !== true ||
      row.operation !== 'add' || row.period_id != null || row.previous_date != null || !isCalendarDate(row.desired_date) ||
      calendarBusinessFingerprint(row.fingerprint) !== await hashToolValue(['add', null, row.desired_date, true])) {
    throw new InternalError('CALENDAR_ACTION_CONFLICT', 409);
  }
  // Validate the intended timestamp without treating a receipt as a consent row.
  validateDomainRecord('user_health_consent', { user_id: owner, consent_status: 'GRANTED',
    consent_version: HEALTH_CONSENT_VERSION, granted_at: row.grant_at, withdrawn_at: null });
  if (!await calendarHistoryMatches(client.asServiceRole.entities.UserCalendarAction, row)) throw new InternalError('CALENDAR_ACTION_CONFLICT', 409);
  return calendarRecoveryIntent(row);
}

export async function nativeCalendarRecovery(client, owner) {
  const e = client.asServiceRole.entities;
  const rows = await readCalendarPending(client, owner);
  if (rows.length !== 1 || !rows[0].initial_grant) throw new InternalError('CONSENT_EVENT_UNCONFIRMED', 409);
  const receipt = rows[0], intent = await verifyInitialGrantReceipt(client, owner, receipt);
  // CONSENT_EVENT_UNCONFIRMED covers both a missing event and invalid or
  // duplicate evidence. Only the missing append for this exact grant can resume.
  if (client.shinkaAssertCalendarOwner) await client.shinkaAssertCalendarOwner(owner);
  else {
    if ((await client.auth.me())?.id !== owner) throw new InternalError('OWNER_REQUIRED', 403);
    if (client.shinkaNative) await assertPrivacyAccess(client, owner, { health: true });
  }
  const profiles = await e.UserProfile.filter({ user_id: owner }, 'id', 2, 0, ['id', 'user_id', 'account_status']);
  if (!Array.isArray(profiles) || profiles.length !== 1) throw new InternalError('ACTIVE_ACCOUNT_REQUIRED', 403);
  assertActiveAccount(owner, profiles[0]);
  const [consents, jobs] = await Promise.all([
    e.UserHealthConsent.filter({ user_id: owner }, 'id', 2, 0, ['id', 'user_id', 'consent_status', 'consent_version', 'granted_at', 'withdrawn_at']),
    e.HealthDataDeletionJob.filter({ user_id: owner, job_status: { $ne: 'COMPLETED' } }, 'id', 1, 0, ['id']),
  ]);
  if (!Array.isArray(jobs) || jobs.length || !Array.isArray(consents) || consents.length !== 1 ||
      consents[0].user_id !== owner || consents[0].granted_at !== receipt.grant_at) throw new InternalError('CONSENT_STATE_CHANGED', 409);
  validatedOnboardingGrant(consents[0], HEALTH_CONSENT_VERSION);
  const events = await e.UserHealthConsentEvent.filter({ user_id: owner, occurred_at: { $gte: receipt.grant_at } }, 'id', 1, 0, ['id']);
  if (!Array.isArray(events) || events.length) throw new InternalError('CONSENT_EVENT_UNCONFIRMED', 409);
  return intent;
}
