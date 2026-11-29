import { InternalError } from './internalAuthorization.js';
import { healthReadDiagnostic } from './healthReadDiagnostics.js';
import { isDatabaseBusy, retryAfterMs } from './healthReadRetry.js';
// Preserve the underlying read stage/status, never the SDK body or message.
export function productFailureResponse(error, fallback, status, stage, started, { rateLimited = false, requestId = null, retryDelay = null, retryScope = null } = {}) {
  const diagnostic = healthReadDiagnostic(error, { stage, durationMs: Date.now() - started });
  diagnostic.requestId ||= requestId || crypto.randomUUID();
  const rawStatus = error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
  const calendar = retryScope === 'CALENDAR_BACKEND';
  const busy = calendar && rawStatus === 503 && (isDatabaseBusy(error) ||
    error instanceof InternalError && error.code === 'CALENDAR_DATABASE_UNAVAILABLE' && diagnostic.httpStatus === 503);
  const throttled = rateLimited && ![401,403].includes(rawStatus) && diagnostic.code === 'RATE_LIMITED' && diagnostic.httpStatus === 429;
  const delay = error?.retryAfterMs ?? retryAfterMs(error) ?? (busy ? 5000 : throttled ? retryDelay : null);
  const httpStatus = busy ? 503 : throttled ? 429 : calendar && [401,403].includes(rawStatus) ? rawStatus : error instanceof InternalError ? error.status : status;
  return Response.json({ error_code: error instanceof InternalError ? error.code : fallback,
    diagnostic, ...(retryScope ? { retry_scope: retryScope } : {}), ...(Number.isFinite(delay) && delay >= 0 ? { retry_after_ms: delay } : {}) },
  { status: httpStatus, ...((throttled || busy) && Number.isFinite(delay) && delay >= 0 ? { headers: { 'Retry-After': String(Math.ceil(delay / 1000)) } } : {}) });
}
