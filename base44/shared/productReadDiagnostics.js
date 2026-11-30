import { InternalError } from './internalAuthorization.js';
import { healthReadDiagnostic } from './healthReadDiagnostics.js';
import { isDatabaseBusy, retryAfterMs } from './healthReadRetry.js';

// Native SDK responses do not issue Shinka diagnostics. A contradictory
// nested status may only be trusted across our own server admission wrappers.
export function calendarNativeFailure(error, stage, now = Date.now()) {
  const status = error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
  if (error instanceof InternalError || !Number.isInteger(status) || healthReadDiagnostic(error, { stage }).httpStatus === status) return error;
  return { status, diagnostic: healthReadDiagnostic({ status }, { stage }), retryAfterMs: retryAfterMs(error, now),
    ...(isDatabaseBusy(error) ? { code: 'database_unavailable' } : {}) };
}

// Preserve the underlying read stage/status, never the SDK body or message.
export function productFailureResponse(error, fallback, status, stage, started, { rateLimited = false, requestId = null, retryDelay = null, retryScope = null } = {}) {
  const calendar = retryScope === 'CALENDAR_BACKEND';
  if (calendar) error = calendarNativeFailure(error, stage);
  const diagnostic = healthReadDiagnostic(error, { stage, durationMs: Date.now() - started });
  diagnostic.requestId ||= requestId || crypto.randomUUID();
  const rawStatus = error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
  const busy = calendar && rawStatus === 503 && (isDatabaseBusy(error) ||
    error instanceof InternalError && error.code === 'CALENDAR_DATABASE_UNAVAILABLE' && diagnostic.httpStatus === 503);
  const throttled = rateLimited && ![401,403].includes(rawStatus) && diagnostic.code === 'RATE_LIMITED' && diagnostic.httpStatus === 429;
  let delay = error?.retryAfterMs ?? retryAfterMs(error) ?? (busy ? 5000 : throttled ? retryDelay : null);
  if (calendar && (throttled || busy) && Number.isFinite(retryDelay)) delay = Math.max(delay ?? 0, retryDelay);
  const httpStatus = busy ? 503 : throttled ? 429 : calendar && [401,403].includes(rawStatus) ? rawStatus : error instanceof InternalError ? error.status : status;
  return Response.json({ error_code: error instanceof InternalError ? error.code : fallback,
    diagnostic, ...(retryScope ? { retry_scope: retryScope } : {}), ...(Number.isFinite(delay) && delay >= 0 ? { retry_after_ms: delay } : {}) },
  { status: httpStatus, ...((throttled || busy) && Number.isFinite(delay) && delay >= 0 ? { headers: { 'Retry-After': String(Math.ceil(delay / 1000)) } } : {}) });
}
