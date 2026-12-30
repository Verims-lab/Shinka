import { InternalError, requireAuthenticatedUser } from './internalAuthorization.js';
import { guardSelfReadOwner } from './nativeDomainGuard.js';
import { healthReadDiagnostic } from './healthReadDiagnostics.js';
import { responseRetryDelay } from './healthReadRetry.js';
import { assertOwner, SYSTEM_AUTHORITIES, assertProtectedRecordMutationAllowed } from './domainSecurity.js';
import { DOMAIN_SCHEMAS, physicalName } from './domainSchemas.js';
import { normalizeDomainRead, validateDomainRecord } from './domainValidation.js';

export const profileFields = Object.freeze(['display_name', 'birth_date', 'birth_time', 'birthplace_geonames_id', 'birthplace_name', 'birthplace_country_code', 'birthplace_region_name', 'birthplace_latitude', 'birthplace_longitude', 'sun_sign_code']);
export const preferenceFields = Object.freeze(['language_code', 'notifications_enabled', 'notification_time', 'timezone', 'theme_code']);
export const pickFields = (row, fields) => Object.fromEntries(fields.map(key => [key, row[key] ?? null]));
export const sameFields = (row, expected) => Object.entries(expected).every(([key, value]) => (row[key] ?? null) === value);
export async function youRevision(row, fields) {
  const bytes = new TextEncoder().encode(JSON.stringify([row.id, row.updated_at, pickFields(row, fields)]));
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), byte => byte.toString(16).padStart(2, '0')).join('');
}
// The fresh principal, owner profile and privacy/lifecycle checks apply at
// each boundary. The initial principal can only be reused in the first phase.
export async function admitYouOwner(client, owner, { principal = undefined, writing = false } = {}) {
  const current = principal ?? await requireAuthenticatedUser(client);
  if (current.id !== owner) throw new InternalError('AUTH_REQUIRED', 401);
  const profile = await guardSelfReadOwner(client, owner, ['id','user_id','account_status','created_date','updated_date', ...profileFields]);
  if (writing) {
    const jobs = await client.asServiceRole.entities.HealthDataDeletionJob.filter({ user_id: owner, job_status: { $ne: 'COMPLETED' } }, 'id', 1);
    if (!Array.isArray(jobs)) throw new InternalError('YOU_READ_FAILED', 503);
    if (jobs.length) throw new InternalError('HEALTH_DELETION_PENDING', 409);
  }
  return profile;
}

export function youWriteUnconfirmed(error) {
  const diagnostic = healthReadDiagnostic(error, { stage: 'YOU_WRITE' });
  const status = diagnostic.httpStatus === 429 ? 429 : 503;
  return Object.assign(new InternalError('YOU_WRITE_UNCONFIRMED', status), {
    diagnostic, retryAfterMs: error?.retryAfterMs ?? responseRetryDelay(error), writeUnconfirmed: true,
  });
}

export function youRepository(client, principal) {
  const store = client.asServiceRole.entities, owner = principal.id;
  const normalize = (entity, raw) => {
    assertOwner(principal, raw);
    const row = normalizeDomainRead(entity, raw);
    validateDomainRecord(entity, pickFields(row, Object.keys(DOMAIN_SCHEMAS[entity].properties)));
    if (!row.id) throw new InternalError('YOU_READ_FAILED', 503);
    return row;
  };
  const read = async entity => {
    const rows = await store[physicalName(entity)].filter({ user_id: owner }, 'id', 2);
    if (!Array.isArray(rows)) throw new InternalError('YOU_READ_FAILED', 503);
    rows.forEach(row => assertOwner(principal, row));
    if (rows.length > 1) throw new InternalError('DUPLICATE_OWNER_STATE', 409);
    return rows.length ? normalize(entity, rows[0]) : null;
  };
  const update = async (entity, before, desired, stage) => {
    assertProtectedRecordMutationAllowed(entity, 'update', SYSTEM_AUTHORITIES.PROFILE);
    // Filtered native update plus exact readback detects observable races. This
    // is not a transaction or a documented linearizable compare-and-swap.
    const fields = entity === 'user_profile' ? profileFields : preferenceFields;
    /** @type {Record<string, any>} */
    const query = { id: before.id, user_id: owner, ...pickFields(before, fields) };
    if (entity === 'user_profile') query.account_status = 'ACTIVE';
    if (before.updated_at != null) query.updated_date = before.updated_at;
    stage('YOU_WRITE');
    let result;
    if (client.shinkaUpdateYou) {
      result = await client.shinkaUpdateYou(entity, query, desired);
    } else {
      await admitYouOwner(client, owner, { writing: true });
      try { result = await store[physicalName(entity)].updateMany(query, { $set: desired }); }
      catch (error) { throw youWriteUnconfirmed(error); }
    }
    if (result?.success !== true || result.updated !== 1 || result.has_more === true) throw new InternalError('YOU_WRITE_UNCONFIRMED', 409);
    stage('YOU_READBACK');
    try {
      const profile = await admitYouOwner(client, owner, { writing: true });
      const saved = entity === 'user_profile' ? normalize(entity, profile) : await read(entity);
      const keptNotifications = entity === 'user_preferences' && !Object.hasOwn(desired, 'notifications_enabled');
      if (!saved || saved.id !== before.id || !sameFields(saved, desired) ||
          keptNotifications && !sameFields(saved, pickFields(before, ['notifications_enabled', 'notification_time']))) {
        throw new InternalError('YOU_WRITE_UNCONFIRMED', 409);
      }
      return saved;
    } catch (error) { throw Object.assign(error, { writeUnconfirmed: true }); }
  };
  return { read, normalize, update };
}