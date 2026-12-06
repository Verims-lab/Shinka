import { geoNamesDiagnostic } from './geonamesDiagnostics.js';
import { InternalError, requireAuthenticatedUser } from './internalAuthorization.js';
import { readBoundedJson } from './boundedJson.js';
import { resolveAuthenticatedOwner } from './domainSecurity.js';
import { guardDomainOwner } from './nativeDomainGuard.js';
import { resolveTimezone, serverLocalDate, OnboardingError } from './onboardingValidation.js';
import { isOnboardingProfileReady } from './onboardingRoute.js';
import { verifiedDailyRecord } from './dailyRecord.js';
import { prepareProfileInput } from './profileInput.js';
import { productFailureResponse } from './productReadDiagnostics.js';
import { responseRetryDelay } from './healthReadRetry.js';
import { youRepository, youRevision, profileFields, preferenceFields, pickFields, sameFields } from './youRepository.js';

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
  // First admission reuses the entry principal minted just above (same phase).
  let pending = principal;
  const admit = async (writing = false) => {
    const current = pending || await requireAuthenticatedUser(client); pending = null;
    if (current.id !== owner) fail('AUTH_REQUIRED', 401);
    const admittedProfile = await guardDomainOwner(client, owner, 'user_profile');
    if (writing) {
      const jobs = await store.HealthDataDeletionJob.filter({ user_id: owner, job_status: { $ne: 'COMPLETED' } }, 'id', 1);
      if (!Array.isArray(jobs)) fail('YOU_READ_FAILED', 503);
      if (jobs.length) fail('HEALTH_DELETION_PENDING');
    }
    return admittedProfile;
  };
  const admittedProfile = await admit();
  const readOnly = reading(body.action);
  stage('YOU_SNAPSHOT');
  // The native guard just read the entire owner-bound profile. Use that row
  // for this read projection, with an independent final comparison below.
  const [profile, preferences] = await Promise.all([
    readOnly ? repository.normalize('user_profile', admittedProfile) : repository.read('user_profile'),
    repository.read('user_preferences'),
  ]);
  const today = serverLocalDate(now(), resolveTimezone(null, preferences?.timezone));
  if (!isOnboardingProfileReady(profile, preferences, today)) fail('PROFILE_COMPLETION_REQUIRED');
  const daily = await store.UserDailyMessage.filter({ user_id: owner }, 'id', 1);
  if (!Array.isArray(daily) || daily.length !== 1) fail('PROFILE_COMPLETION_REQUIRED');
  verifiedDailyRecord(daily[0], owner);
  const project = async (row, fields) => ({ ...pickFields(row, fields), revision: await youRevision(row, fields) });
  let result;
  if (readOnly) {
    result = { preferences: await project(preferences, preferenceFields) };
    if (body.action === 'read') {
      const consent = await repository.read('user_health_consent');
      result = { ...result, profile: await project(profile, profileFields), today, consent: { status: consent?.consent_status ?? 'NOT_GIVEN' } };
    }
  } else {
    const isProfile = body.action.endsWith('Profile'), entity = isProfile ? 'user_profile' : 'user_preferences';
    const before = isProfile ? profile : preferences, fields = isProfile ? profileFields : preferenceFields;
    if (typeof body.revision !== 'string' || !/^[a-f0-9]{64}$/.test(body.revision)) fail('INVALID_REQUEST', 400);
    let desired;
    if (isProfile) desired = await prepareProfileInput(body, { today, geoNames, preservedPlace: profile });
    else {
      if (!['tr', 'en'].includes(body.language_code) || typeof body.notifications_enabled !== 'boolean') fail('INVALID_REQUEST', 400);
      // Older clients omit theme_code: the stored value (or absent = light) is preserved, never reset.
      if (body.theme_code !== undefined && !['light', 'dark'].includes(body.theme_code)) fail('INVALID_REQUEST', 400);
      desired = { language_code: body.language_code, notifications_enabled: body.notifications_enabled, notification_time: '06:00', timezone: resolveTimezone(body.timezone, preferences.timezone), ...(body.theme_code === undefined ? {} : { theme_code: body.theme_code }) };
    }
    if (sameFields(before, desired)) result = { state: 'VERIFIED', [isProfile ? 'profile' : 'preferences']: await project(before, fields) };
    else {
      if (await youRevision(before, fields) !== body.revision) fail('YOU_EDIT_CONFLICT');
      if (body.action.startsWith('verify')) result = { state: 'UNCONFIRMED' };
      else {
        const saved = await repository.update(entity, before, desired, admit);
        result = { state: 'VERIFIED', [isProfile ? 'profile' : 'preferences']: await project(saved, fields) };
      }
    }
  }
  stage('YOU_RESPONSE_VERIFY');
  try {
    const confirmedProfile = await admit();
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
    const diagnostic=geoNamesDiagnostic(error,{requestId,durationMs:Date.now()-started});
    const retry = Number.isInteger(error?.retryAfterSeconds) ? error.retryAfterSeconds : undefined;
    return Response.json({ ...(diagnostic ? {diagnostic} : {}), error_code: error instanceof InternalError ? error.code : 'YOU_READ_FAILED', field: error instanceof OnboardingError ? error.field : null, write_outcome: error.writeUnconfirmed ? 'UNCONFIRMED' : undefined, retry_after_seconds: retry }, { status: error instanceof InternalError ? error.status : 503, ...(retry ? { headers: { 'Retry-After': String(retry) } } : {}) });
  }
}