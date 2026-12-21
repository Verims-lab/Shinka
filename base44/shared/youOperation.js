import { geoNamesDiagnostic } from './geonamesDiagnostics.js';
import { InternalError, requireAuthenticatedUser } from './internalAuthorization.js';
import { readBoundedJson } from './boundedJson.js';
import { resolveAuthenticatedOwner } from './domainSecurity.js';
import { resolveTimezone, serverLocalDate, OnboardingError } from './onboardingValidation.js';
import { isOnboardingProfileReady } from './onboardingRoute.js';
import { verifiedDailyRecord } from './dailyRecord.js';
import { prepareProfileInput } from './profileInput.js';
import { productFailureResponse } from './productReadDiagnostics.js';
import { responseRetryDelay } from './healthReadRetry.js';
import { healthReadDiagnostic } from './healthReadDiagnostics.js';
import { youRepository, youRevision, profileFields, preferenceFields, pickFields, sameFields, admitYouOwner } from './youRepository.js';

const profileInputFields = ['display_name', 'birth_date', 'birth_time', 'birthplace_geonames_id', 'revision'];
const preferenceInputFields = ['language_code', 'notifications_enabled', 'timezone', 'theme_code', 'revision'];
const actions = { read: [], readPreferences: [], saveProfile: profileInputFields, verifyProfile: profileInputFields, savePreferences: preferenceInputFields, verifyPreferences: preferenceInputFields };
const reading = action => action === 'read' || action === 'readPreferences';
const fail = (code, status = 409) => { throw new InternalError(code, status); };
export async function youOperation(client, body, { now = () => new Date(), geoNames: fixed = null, geoNamesFor = null, stage = (_name) => {} } = {}) {
  stage('YOU_ADMISSION');
  const principal = await requireAuthenticatedUser(client), owner = resolveAuthenticatedOwner(principal, body);
  // Owner-bound GeoNames guard; the provider secret is read only if a new birthplace must be resolved.
  const geoNames = geoNamesFor ? geoNamesFor(owner) : fixed;
  const allowed = typeof body.action === 'string' && Object.hasOwn(actions, body.action) ? actions[body.action] : null;
  if (!allowed || Object.keys(body).some(key => !['action', ...allowed].includes(key))) fail('INVALID_REQUEST', 400);
  const repository = youRepository(client, principal), store = client.asServiceRole.entities;
  const admittedProfile = await admitYouOwner(client, owner, { principal });
  const readOnly = reading(body.action);
  stage('YOU_SNAPSHOT');
  // The native guard just read the entire owner-bound profile. Use that row
  // for this read projection, with an independent final comparison below.
  const profile = repository.normalize('user_profile', admittedProfile);
  const preferences = await repository.read('user_preferences');
  const today = serverLocalDate(now(), resolveTimezone(null, preferences?.timezone));
  if (!isOnboardingProfileReady(profile, preferences, today)) fail('PROFILE_COMPLETION_REQUIRED');
  const daily = await store.UserDailyMessage.filter({ user_id: owner }, 'id', 1);
  if (!Array.isArray(daily) || daily.length !== 1) fail('PROFILE_COMPLETION_REQUIRED');
  verifiedDailyRecord(daily[0], owner);
  /** @template {string} K @param {Record<K, unknown>} row @param {readonly K[]} fields @returns {Promise<Record<K, unknown> & {revision: string}>} */
  const project = async (row, fields) => ({ .../** @type {Record<K, unknown>} */ (pickFields(row, fields)), revision: await youRevision(row, fields) });
  const projectProfile = async row => {
    const projected = await project(row, profileFields);
    if (!projected.birthplace_region_name && projected.birthplace_geonames_id && geoNames) {
      // Older profiles lack administrative context. Resolve only the verified saved ID;
      // display enrichment cannot update the profile or change its revision.
      try {
        const resolved = await geoNames.resolve(projected.birthplace_geonames_id);
        if (resolved.birthplace_geonames_id === projected.birthplace_geonames_id && resolved.birthplace_country_code === projected.birthplace_country_code) {
          projected.birthplace_region_name = resolved.birthplace_region_name ?? null;
        }
      } catch { /* The confirmed city and country remain available during provider failure. */ }
    }
    return projected;
  };
  let result;
  if (readOnly) {
    result = { preferences: await project(preferences, preferenceFields) };
    if (body.action === 'read') {
      const consent = await repository.read('user_health_consent');
      result = { ...result, profile: await projectProfile(profile), today, consent: { status: consent?.consent_status ?? 'NOT_GIVEN' } };
    }
  } else {
    const isProfile = body.action.endsWith('Profile'), entity = isProfile ? 'user_profile' : 'user_preferences';
    const before = isProfile ? profile : preferences, fields = isProfile ? profileFields : preferenceFields;
    if (typeof body.revision !== 'string' || !/^[a-f0-9]{64}$/.test(body.revision)) fail('INVALID_REQUEST', 400);
    let desired;
    if (isProfile) desired = await prepareProfileInput(body, { today, geoNames, preservedPlace: profile });
    else {
      if (!['tr', 'en'].includes(body.language_code) || (body.notifications_enabled !== undefined && typeof body.notifications_enabled !== 'boolean')) fail('INVALID_REQUEST', 400);
      // Older clients omit theme_code: the stored value (or absent = light) is preserved, never reset.
      if (body.theme_code !== undefined && !['light', 'dark'].includes(body.theme_code)) fail('INVALID_REQUEST', 400);
      // An absent notification change leaves both persisted fields outside the write.
      desired = {
        language_code: body.language_code, timezone: resolveTimezone(body.timezone, preferences.timezone),
        ...(body.theme_code === undefined ? {} : { theme_code: body.theme_code }),
        ...(body.notifications_enabled === undefined ? {} : { notifications_enabled: body.notifications_enabled, notification_time: '06:00' }),
      };
    }
    if (sameFields(before, desired)) result = { state: 'VERIFIED', [isProfile ? 'profile' : 'preferences']: isProfile ? await projectProfile(before) : await project(before, fields) };
    else {
      if (await youRevision(before, fields) !== body.revision) fail('YOU_EDIT_CONFLICT');
      if (body.action.startsWith('verify')) result = { state: 'UNCONFIRMED' };
      else {
        const saved = await repository.update(entity, before, desired, stage);
        result = { state: 'VERIFIED', [isProfile ? 'profile' : 'preferences']: isProfile ? await projectProfile(saved) : await project(saved, fields) };
      }
    }
  }
  stage('YOU_RESPONSE_VERIFY');
  try {
    const confirmedProfile = await admitYouOwner(client, owner);
    if (readOnly) {
      const confirmed = repository.normalize('user_profile', confirmedProfile);
      if (confirmed.id !== profile.id || confirmed.updated_at !== profile.updated_at ||
          !sameFields(confirmed, pickFields(profile, profileFields))) fail('YOU_EDIT_CONFLICT');
    }
  } catch (error) {
    throw Object.assign(error, {writeUnconfirmed:body.action.startsWith('save')});
  }
  return result;
}
export async function handleYouRequest(req, createClient, dependencies = {}) {
  const requestId=crypto.randomUUID(), started=Date.now();
  let readOnly = false, stage = 'YOU_READ';
  try {
    if (req.method !== 'POST') fail('METHOD_NOT_ALLOWED', 405);
    const body = await readBoundedJson(req, 4000, fail);
    readOnly = reading(body.action);
    return Response.json(await youOperation(createClient(req), body, { ...dependencies, stage: name => { stage = name; } }));
  } catch (error) {
    if (readOnly && !(error instanceof OnboardingError && error.code.startsWith('GEONAMES_'))) {
      const rawStatus = error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
      const status = [401,403,429,503].includes(rawStatus) ? rawStatus : 503;
      const retry = Math.max(error?.retryAfterMs ?? 0, responseRetryDelay(error) ?? 0) || null;
      const response = productFailureResponse(error, 'YOU_READ_FAILED', status, stage, started,
        { rateLimited: true, requestId, retryDelay: retry });
      if ([429,503].includes(response.status) && retry !== null) response.headers.set('Retry-After', String(Math.ceil(retry / 1000)));
      // Limited to the closed diagnostic envelope; no request input or SDK body.
      const failure = await response.clone().json();
      console.warn('SHINKA_YOU_READ_FAILURE', { status: response.status, diagnostic: failure.diagnostic });
      return response;
    }
    const geo = geoNamesDiagnostic(error, { requestId, durationMs: Date.now() - started });
    const transport = healthReadDiagnostic(error, { stage, durationMs: Date.now() - started });
    const diagnostic = geo || { ...transport, requestId };
    const seconds = Number.isInteger(error?.retryAfterSeconds) ? error.retryAfterSeconds : undefined;
    const delay = Math.max(error?.retryAfterMs ?? 0, responseRetryDelay(error) ?? 0, (seconds ?? 0) * 1000);
    const limited = !geo && transport.httpStatus === 429 && !(error instanceof InternalError && [401,403,409].includes(error.status));
    const status = limited ? 429 : error instanceof InternalError ? error.status : 503;
    return Response.json({
      diagnostic, error_code: error instanceof InternalError ? error.code : 'YOU_READ_FAILED',
      field: error instanceof OnboardingError ? error.field : null,
      write_outcome: error.writeUnconfirmed ? 'UNCONFIRMED' : undefined,
      retry_after_ms: delay > 0 ? delay : undefined, retry_after_seconds: seconds,
    }, { status, ...(delay > 0 ? { headers: { 'Retry-After': String(Math.ceil(delay / 1000)) } } : {}) });
  }
}