// Closed diagnostic vocabulary shared by server and Health UI. Never serialize
// messages, response bodies, URLs, query values, headers or arbitrary SDK codes.
// A 503 may also be an explicit missing catalog or engine contract. Never
// translate a known domain failure into transport availability.
const dailyContract = new Set([
  'CONTENT_MAPPING_CONFLICT', 'CONTENT_NOT_READY', 'CONTENT_CATEGORY_DECISION_REQUIRED',
  'CONTENT_LIBRARY_SIZE_CONFLICT', 'CONTENT_SOURCE_MISMATCH', 'INVALID_DOMAIN_RECORD',
  'DAILY_CONTENT_REFERENCE_INVALID', 'DAILY_CONTENT_REFERENCE_MISSING', 'DAILY_HISTORY_INVALID',
  'DAILY_HISTORY_LIMIT', 'DAILY_DATE_INVALID', 'DAILY_READ_FAILED', 'DAILY_RESPONSE_INVALID',
  'DAILY_ATOMIC_CAPABILITY_REQUIRED', 'DUPLICATE_DAILY_MESSAGE', 'DUPLICATE_OWNER_STATE',
  'MOON_LOOKUP_NOT_READY', 'MOON_LOOKUP_CONFLICT', 'MOON_LOOKUP_COVERAGE_REQUIRED',
  'TIMEZONE_INITIALIZATION_REQUIRED', 'RANDOM_SOURCE_INVALID',
]);
export const isDailyContractFailure = code => dailyContract.has(code);
const CODES = new Set([...dailyContract, 'UNKNOWN', 'CONTENT_LIBRARY_SIZE_CONFLICT', 'CONTENT_SOURCE_MISMATCH', 'NOT_FOUND', 'ACCESS_DENIED', 'INVALID_QUERY', 'SDK_METHOD_UNAVAILABLE', 'INVALID_RESPONSE', 'TIMEOUT', 'RATE_LIMITED', 'SERVICE_UNAVAILABLE', 'NETWORK_UNAVAILABLE', 'ARTIFACT_PARSE_FAILED', 'ARTIFACT_VALIDATION_FAILED', 'AUTH_REQUIRED', 'FORBIDDEN_INTERNAL_TOOLING', 'TEST_LIFECYCLE_UNAVAILABLE', 'PRIVACY_STATE_UNCONFIRMED', 'ACCOUNT_DELETION_IN_PROGRESS']);
const STAGES = new Set(['PUBLIC_SETTINGS', 'DAILY_REQUEST', 'CALENDAR_ADMISSION', 'CALENDAR_SNAPSHOT', 'CALENDAR_RECEIPT_READ', 'CALENDAR_RECEIPT_CREATE', 'CALENDAR_RECEIPT_HISTORY', 'CALENDAR_GRANT', 'CALENDAR_GRANT_CONSENT', 'CALENDAR_GRANT_EVENT', 'CALENDAR_GRANT_PERIOD', 'CALENDAR_PREFLIGHT', 'CALENDAR_PERIOD_WRITE', 'CALENDAR_READBACK', 'CALENDAR_RESULT_VERIFY', 'CALENDAR_RECEIPT_VERIFY', 'CALENDAR_RESPONSE_VERIFY', 'CALENDAR_RECEIPT_FINISH', 'CALENDAR_READ', 'CALENDAR_WRITE', 'PATTERN_READ', 'PATTERN_ADMISSION', 'PATTERN_THEMES', 'PATTERN_LUNAR', 'PATTERN_RESPONSE_VERIFY', 'YOU_READ', 'YOU_ADMISSION', 'YOU_SNAPSHOT', 'YOU_WRITE', 'YOU_READBACK', 'YOU_RESPONSE_VERIFY', 'ONBOARDING_HYDRATE', 'TERMS_READ', 'ONBOARDING_PROFILE_READ', 'ONBOARDING_PREFERENCES_READ', 'ONBOARDING_DAILY_READ', 'ONBOARDING_CYCLE_READ', 'ONBOARDING_CYCLE_PRECHECK', 'ONBOARDING_CYCLE_GRANT', 'ONBOARDING_CYCLE_EVENT', 'ONBOARDING_CYCLE_SETTINGS', 'ONBOARDING_CYCLE_PERIOD', 'ONBOARDING_CYCLE_READBACK', 'DAILY_PROFILE', 'DAILY_TIMEZONE_WRITE', 'DAILY_EXISTING', 'DAILY_CONTENT_REFERENCE', 'DAILY_SELECTION', 'DAILY_PERSISTENCE', 'DAILY_READBACK', 'SESSION_AUTH_LIFECYCLE', 'SESSION_AUTH', 'LIFECYCLE_READ', 'LIFECYCLE_USER_READ', 'LIFECYCLE_PRIVACY_READ', 'LIFECYCLE_OPERATION_READ', 'OPERATION', 'ENTITY_READ', 'CONTENT_COUNT', 'ARTIFACT_DOWNLOAD', 'ARTIFACT_PARSE', 'ARTIFACT_VALIDATION', 'FUNCTION_INVOKE']);
const ADMISSION_CODES = new Set(['AUTH_REQUIRED', 'FORBIDDEN_INTERNAL_TOOLING', 'TEST_LIFECYCLE_UNAVAILABLE', 'PRIVACY_STATE_UNCONFIRMED', 'ACCOUNT_DELETION_IN_PROGRESS']);
const uuid = value => typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value) ? value : null;
const status = value => Number.isInteger(value) && value >= 100 && value <= 599 ? value : null;
export function sanitizeHealthDiagnostic(value) {
  return {
    code: CODES.has(value?.code) ? value.code : 'UNKNOWN',
    httpStatus: status(value?.httpStatus),
    stage: STAGES.has(value?.stage) ? value.stage : 'FUNCTION_INVOKE',
    durationMs: Number.isSafeInteger(value?.durationMs) && value.durationMs >= 0 && value.durationMs <= 3600000 ? value.durationMs : null,
    requestId: uuid(value?.requestId),
  };
}
export function healthReadDiagnostic(error, { stage = 'FUNCTION_INVOKE', durationMs = null } = {}) {
  const data = error?.data ?? error?.response?.data ?? error?.originalError?.response?.data;
  const saved = error?.diagnostic ?? data?.diagnostic;
  const httpStatus = status(error?.status ?? error?.response?.status ?? error?.originalError?.response?.status);
  if ([401,403].includes(httpStatus)) return sanitizeHealthDiagnostic({ code:'ACCESS_DENIED', httpStatus, stage:saved?.stage ?? stage, durationMs:saved?.durationMs ?? durationMs, requestId:data?.request_id ?? saved?.requestId });
  const rawCode = data?.error_code ?? data?.error?.code ?? data?.code ?? error?.code;
  if (isDailyContractFailure(rawCode)) {
    return sanitizeHealthDiagnostic({code: rawCode, httpStatus: httpStatus ?? saved?.httpStatus, stage: saved?.stage ?? data?.stage ?? stage, durationMs: saved?.durationMs ?? durationMs, requestId: data?.request_id ?? saved?.requestId});
  }
  const legacyThrottle = (httpStatus === 503 && ['TEST_LIFECYCLE_UNAVAILABLE','SESSION_UNAVAILABLE','TERMS_STATE_UNAVAILABLE'].includes(rawCode)) ||
    (httpStatus === 500 && rawCode === 'ONBOARDING_OPERATION_FAILED' && stage === 'ONBOARDING_HYDRATE') ||
    (httpStatus === 502 && rawCode === 'ARTIFACT_DOWNLOAD_FAILED' && saved?.stage === 'ARTIFACT_DOWNLOAD');
  if (saved && (saved.code !== 'RATE_LIMITED' || ((httpStatus === null || httpStatus === 429 || legacyThrottle) && saved.httpStatus === 429))) {
    return sanitizeHealthDiagnostic({ ...saved, durationMs: saved.durationMs ?? durationMs, requestId: data?.request_id ?? saved.requestId });
  }
  // HTTP status is evidence of a failure class, not proof of the underlying
  // schema/policy/deployment cause. In particular, a 404 is only NOT_FOUND.
  const code = ADMISSION_CODES.has(rawCode) ? rawCode
    : httpStatus === 429 ? 'RATE_LIMITED'
    : httpStatus === 408 || httpStatus === 504 || ['ETIMEDOUT', 'ECONNABORTED', 'TIMEOUT'].includes(rawCode) || error?.name === 'TimeoutError' ? 'TIMEOUT'
    : httpStatus === 401 || httpStatus === 403 ? 'ACCESS_DENIED'
    : httpStatus === 404 ? 'NOT_FOUND'
    : httpStatus === 400 || httpStatus === 422 ? 'INVALID_QUERY'
    : httpStatus >= 500 ? 'SERVICE_UNAVAILABLE'
    : rawCode === 'ERR_NETWORK' ? 'NETWORK_UNAVAILABLE'
    : CODES.has(rawCode) ? rawCode : 'UNKNOWN';
  return sanitizeHealthDiagnostic({ code, httpStatus, stage: data?.stage ?? stage, durationMs, requestId: data?.request_id });
}
export const healthReadError = code => Object.assign(new Error(code), { code });

// Unknown/unavailable evidence cannot prove a mismatch. Explicit authorization,
// client/shape failures and artifact corruption remain failures, never transient.
export function healthReadFailureStatus(diagnostic) {
  if (isDailyContractFailure(diagnostic.code)) return 'FAIL';
  if (diagnostic.httpStatus >= 400 && diagnostic.httpStatus < 500 && ![408,429].includes(diagnostic.httpStatus)) return 'FAIL';
  return ['ACCESS_DENIED','AUTH_REQUIRED','FORBIDDEN_INTERNAL_TOOLING','INVALID_RESPONSE','INVALID_QUERY','NOT_FOUND','SDK_METHOD_UNAVAILABLE','ARTIFACT_PARSE_FAILED','ARTIFACT_VALIDATION_FAILED'].includes(diagnostic.code) ? 'FAIL' : 'BLOCKED';
}
export function healthReadAttempt(error) {
  const value = error?.readAttempt;
  const ms = n => Number.isSafeInteger(n) && n >= 0 && n <= 3600000 ? n : null;
  return value && [0,1,2].includes(value.attempts) && ['NOT_RETRYABLE','EXHAUSTED','BUDGET_EXHAUSTED','CANCELLED','RETRY_AFTER_UNKNOWN','PREVIOUS_IN_FLIGHT','COMPLETED'].includes(value.state) && ms(value.elapsedMs) !== null
    ? { attempts: value.attempts, state: value.state, elapsedMs: value.elapsedMs, ...(Object.hasOwn(value,'remainingMs') ? {remainingMs:ms(value.remainingMs),retryAfterMs:ms(value.retryAfterMs),requiredMs:ms(value.requiredMs)} : {}) } : null;
}