import { InternalError, requireAuthenticatedUser, assertAuthenticatedPrincipal } from './internalAuthorization.js';
import { healthReadDiagnostic } from './healthReadDiagnostics.js';
import { retryAfterMs } from './healthReadRetry.js';
import { readBoundedJson } from './boundedJson.js';
import { bindWelcomeTerms, cancelWelcomeTerms, issueWelcomeTerms, validTermsIntentId as intentValid } from './welcomeTermsIntent.js';

export const TERMS_URL = 'https://shinkadaily.com/terms/';
export const PRIVACY_URL = 'https://shinkadaily.com/privacy/';
const fail = (code, status = 503) => { throw new InternalError(code, status); };
// Preserve safe transport distinctions without returning provider messages.
function readFailure(error) {
  const trustedStatus=error instanceof InternalError ? error.diagnostic?.httpStatus : null;
  const status=trustedStatus ?? error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
  if(status===429)return new InternalError('TERMS_RATE_LIMITED',429);
  if(error instanceof InternalError)return error;
  if(status===401)return new InternalError('AUTH_REQUIRED',401);
  if(status===403)return new InternalError('TERMS_FORBIDDEN',403);
  return new InternalError(status>=500?'TERMS_TEMPORARILY_UNAVAILABLE':'TERMS_STATE_UNAVAILABLE',503);
}
function readBackoff(error) {
  const hint = error?.retryAfterMs;
  return [429,503].includes(error?.diagnostic?.httpStatus) && Number.isFinite(hint) && hint >= 0 ? hint : null;
}
const versionValid = value => typeof value === 'string' && /^[A-Za-z0-9][A-Za-z0-9._-]{0,79}$/.test(value);
const acceptedIntentValid = value => typeof value === 'string' && intentValid(value.toLowerCase());
const acceptanceFields = ['id','user_id','terms_version','status','document_url','intent_id','accepted_at'];

// No default legal version. The owner must configure the identifier for the
// actually approved document. Client env, timestamps and User custom fields
// are never legal or identity authorities.
export function termsPolicy(version) {
  return { state: versionValid(version) ? 'READY' : 'CONFIGURATION_REQUIRED', version: versionValid(version) ? version : null, termsUrl: TERMS_URL, privacyUrl: PRIVACY_URL };
}
export async function readTermsStatus(client, principal, policy) {
  assertAuthenticatedPrincipal(principal);
  if (policy.state !== 'READY') return { state: 'CONFIGURATION_REQUIRED', version: null };
  let rows;
  const started=Date.now();
  try {
    rows = await client.asServiceRole.entities.UserTermsAcceptance.filter({ user_id: principal.id, terms_version: policy.version }, 'accepted_at', 101, 0, acceptanceFields);
  } catch (error) {
    const failure=readFailure(error);
    if (!failure.diagnostic) {
      const status=error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
      failure.diagnostic=error instanceof InternalError && error.diagnostic
        ? error.diagnostic : healthReadDiagnostic({status,code:error?.code,name:error?.name},{stage:'TERMS_READ',durationMs:Date.now()-started});
    }
    failure.retryAfterMs ??= error?.retryAfterMs ?? retryAfterMs(error);
    throw failure;
  }
  if (!Array.isArray(rows) || rows.length > 100 || rows.some(row => !row?.id || row.user_id !== principal.id || row.terms_version !== policy.version || row.status !== 'ACCEPTED' || row.document_url !== TERMS_URL || !acceptedIntentValid(row.intent_id) || typeof row.accepted_at !== 'string' || !/^\d{4}-\d{2}-\d{2}T.*Z$/.test(row.accepted_at) || !Number.isFinite(Date.parse(row.accepted_at)))) {
    const failure=new InternalError('TERMS_STATE_UNAVAILABLE',503);
    failure.diagnostic=healthReadDiagnostic({code:'INVALID_RESPONSE'},{stage:'TERMS_READ',durationMs:Date.now()-started});
    throw failure;
  }
  // Concurrent creates may coexist: preserve all evidence and deterministically
  // use the first verified event. Native UNIQUE/transaction support is not assumed.
  const first = [...rows].sort((a, b) => a.accepted_at.localeCompare(b.accepted_at) || a.id.localeCompare(b.id))[0];
  return first ? { state: 'CURRENT', version: policy.version, acceptance: { id: first.id, acceptedAt: first.accepted_at, status: first.status } } : { state: 'REQUIRED', version: policy.version };
}
export async function sessionTermsStatus(client, principal, policy, onUnavailable = null) {
  try { return await readTermsStatus(client, principal, policy); }
  catch (error) {
    const delay=readBackoff(error);
    return { state:'UNAVAILABLE', version:policy.version, ...(onUnavailable ? {diagnostic:onUnavailable(error)} : {}),
      ...(delay !== null ? {retry_after_ms:delay} : {}) };
  }
}
export async function requireCurrentTerms(client, principal, version) {
  const status = await readTermsStatus(client, principal, termsPolicy(version));
  if (status.state !== 'CURRENT') fail(status.state === 'CONFIGURATION_REQUIRED' ? 'TERMS_CONFIGURATION_REQUIRED' : 'TERMS_REQUIRED', status.state === 'CONFIGURATION_REQUIRED' ? 503 : 403);
}
export function withTermsAdmission(client, readVersion) {
  const wrapped = { ...client };
  const admit = async scope => {
    const principal = await requireAuthenticatedUser(client);
    const version = readVersion();
    if (!scope || scope.owner !== principal.id || scope.version !== version) {
      await requireCurrentTerms(client, principal, version);
      if (scope) {
        if (readVersion() !== version) fail('TERMS_VERSION_CHANGED', 409);
        scope.owner = principal.id; scope.version = version;
      }
    }
    return { id: principal.id, role: principal.role };
  };
  Object.defineProperty(wrapped, 'auth', { value: { ...client.auth, me: () => admit(null) } });
  // Explicit, bounded post-write pair only. Identity/lifecycle/privacy remain
  // fresh on each call; no result crosses a write, retry or request boundary.
  wrapped.shinkaWithTermsSequence = async run => {
    const scope = { owner: null, version: null, active: true };
    try { return await run(() => { if (!scope.active) fail('TERMS_STATE_UNAVAILABLE'); return admit(scope); }); }
    finally { scope.active = false; }
  };
  return wrapped;
}
export async function termsOperation(client, body, { readVersion, now = () => new Date(), defer = undefined }) {
  const operations = {
    policy: ['action'], status: ['action'],
    stageWelcome: ['action', 'version', 'confirmed', 'age_confirmed'],
    cancelWelcome: ['action', 'receipt'], completeWelcome: ['action', 'receipt', 'expected_owner'],
    accept: ['action', 'version', 'confirmed', 'age_confirmed', 'intent_id', 'expected_owner'],
  };
  const fields = typeof body.action === 'string' && Object.hasOwn(operations, body.action) ? operations[body.action] : null;
  if (!fields || Object.keys(body).some(key => !fields.includes(key))) fail('INVALID_REQUEST', 400);
  if (body.action === 'cancelWelcome') return cancelWelcomeTerms(client, body.receipt, now);
  const policy = termsPolicy(readVersion());
  if (body.action === 'policy') return policy;
  if (body.action === 'stageWelcome') return issueWelcomeTerms(client, body, policy, now, defer);
  const principal = await requireAuthenticatedUser(client);
  if (body.action === 'status') return readTermsStatus(client, principal, policy);
  const welcome = body.action === 'completeWelcome';
  // The expected owner guards delayed callback/retry requests. It never chooses the write target.
  if ((welcome || body.expected_owner !== undefined) && body.expected_owner !== principal.id) fail('AUTH_REQUIRED', 401);
  if (welcome) await bindWelcomeTerms(client, principal, body.receipt, policy, now);
  else {
    if (body.confirmed !== true || body.age_confirmed !== true || !acceptedIntentValid(body.intent_id)) fail('TERMS_CONFIRMATION_REQUIRED', 400);
    if (policy.state !== 'READY') fail('TERMS_CONFIGURATION_REQUIRED');
    if (body.version !== policy.version) fail('TERMS_VERSION_CHANGED', 409);
  }
  const existing = await readTermsStatus(client, principal, policy);
  const assertCurrentVersion = () => {
    if (termsPolicy(readVersion()).version !== policy.version) fail('TERMS_VERSION_CHANGED', 409);
  };
  if (existing.state === 'CURRENT') {
    assertCurrentVersion();
    return existing;
  }
  const fresh = await requireAuthenticatedUser(client);
  if (fresh.id !== principal.id) fail('AUTH_REQUIRED', 401);
  assertCurrentVersion();
  const acceptedAt = now().toISOString();
  try {
    await client.asServiceRole.entities.UserTermsAcceptance.create({ user_id: principal.id, terms_version: policy.version, accepted_at: acceptedAt, status: 'ACCEPTED', document_url: TERMS_URL, intent_id: welcome ? crypto.randomUUID() : body.intent_id });
  } catch { fail('TERMS_WRITE_UNCONFIRMED'); }
  // A write acknowledgement alone grants no access. Lost/failed readback is
  // unknown; the next explicit status check is read-only, never auto-replayed.
  const admitted = await requireAuthenticatedUser(client);
  if (admitted.id !== principal.id) fail('AUTH_REQUIRED', 401);
  let verified;
  try { verified = await readTermsStatus(client, principal, policy); }
  catch { fail('TERMS_WRITE_UNCONFIRMED'); }
  if (verified.state !== 'CURRENT') fail('TERMS_WRITE_UNCONFIRMED');
  assertCurrentVersion();
  return verified;
}
export async function handleTermsRequest(req, createClient, dependencies) {
  try {
    if (req.method !== 'POST') fail('METHOD_NOT_ALLOWED', 405);
    const body = await readBoundedJson(req, 1500, fail);
    return Response.json(await termsOperation(createClient(req), body, dependencies), { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    const failure=readFailure(error);
    const delay=readBackoff(error);
    return Response.json({error_code:failure.code,...(delay !== null ? {retry_after_ms:delay} : {})},
      {status:failure.status,...(delay !== null ? {headers:{'Retry-After':String(Math.ceil(delay/1000))}} : {})});
  }
}
