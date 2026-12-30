// Retry-After is transport metadata, never an exception message or report field.
export function isDatabaseBusy(error) {
  const status = error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
  const data = error?.data ?? error?.response?.data ?? error?.originalError?.response?.data;
  return status === 503 && (error?.code === 'database_unavailable' || data?.error?.code === 'database_unavailable' || data?.code === 'database_unavailable');
}

export function retryAfterMs(error, now = Date.now()) {
  const headers = error?.response?.headers ?? error?.originalError?.response?.headers ?? error?.headers;
  const raw = headers?.get?.('retry-after') ?? headers?.['retry-after'] ?? headers?.['Retry-After'];
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  const value = String(raw).trim();
  if (/^\d+(\.\d+)?$/.test(value)) {
    const ms = Number(value) * 1000;
    return Number.isFinite(ms) ? Math.ceil(ms) : null;
  }
  // HTTP-date is explicitly GMT; no guessed local timezone.
  if (!/ GMT$/.test(value)) return null;
  const date = Date.parse(value);
  return Number.isFinite(date) ? Math.max(0, date - now) : null;
}

// An SDK response can contain both the millisecond body hint and a stricter
// HTTP Retry-After header rounded up to whole seconds.
export function responseRetryDelay(error, now = Date.now()) {
  const body = (error?.data ?? error?.response?.data ?? error?.originalError?.response?.data)?.retry_after_ms;
  const hints = [body, retryAfterMs(error, now)].filter(ms => Number.isSafeInteger(ms) && ms >= 0);
  return hints.length ? Math.max(...hints) : null;
}

export function healthReadRetryAllowed(name, body, error, diagnostic) {
  const readOnly = (name === 'contentLibrary' && ['verify', 'moonDryRun'].includes(body?.action)) ||
    (name === 'internalHealth' && ['contentCounts', 'nativeReadiness', 'readEvidence'].includes(body?.action)) ||
    (name === 'validateContentArtifacts' && body?.mode === 'live');
  const status = error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
  // Never override real authorization/client errors using an inner diagnostic.
  return readOnly && !([401, 403].includes(status) || (status >= 400 && status < 500 && status !== 429)) &&
    diagnostic.code === 'RATE_LIMITED' && diagnostic.httpStatus === 429;
}