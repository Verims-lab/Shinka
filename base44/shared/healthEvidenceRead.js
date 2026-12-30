import { assertAdmin, InternalError } from './internalAuthorization.js';
import { healthReadDiagnostic, healthReadError, sanitizeHealthDiagnostic } from './healthReadDiagnostics.js';
import { retryAfterMs } from './healthReadRetry.js';

export const HEALTH_EVIDENCE_KEYS = Object.freeze(['nativeReadiness', 'contentCounts', 'contentLibrary', 'moonReadiness', 'artifacts']);

// Only explicit read-only evidence. No user, entity, operation or projection is caller-selected.
export async function readHealthEvidence(body, principal, readers, requestId) {
  assertAdmin(principal, 'FORBIDDEN_INTERNAL_TOOLING');
  const { sources } = body;
  if (Object.keys(body).length !== 2 || !Array.isArray(sources) || !sources.length || sources.length > HEALTH_EVIDENCE_KEYS.length ||
      new Set(sources).size !== sources.length || sources.some(key => !HEALTH_EVIDENCE_KEYS.includes(key))) {
    throw new InternalError('INVALID_REQUEST', 400);
  }
  const results = {};
  // Do not make the external workbook downloads wait on DB reads, and do not fan out DB probes.
  const artifact = sources.includes('artifacts') ? collect('artifacts') : null;
  for (const key of HEALTH_EVIDENCE_KEYS) {
    if (key !== 'artifacts' && sources.includes(key)) await collect(key);
  }
  await artifact;
  return { results };

  async function collect(key) {
    const start = Date.now();
    try {
      const data = await readers[key]();
      if (!data || typeof data !== 'object' || Array.isArray(data)) throw healthReadError('INVALID_RESPONSE');
      const rows = key === 'nativeReadiness' ? data.schemas : key === 'contentCounts' ? data.results : null;
      if (Array.isArray(rows)) for (const row of rows) if (row.diagnostic) row.diagnostic = sanitizeHealthDiagnostic({ ...row.diagnostic, requestId });
      results[key] = { data };
    } catch (error) {
      const diagnostic = sanitizeHealthDiagnostic({ ...healthReadDiagnostic(error, {stage:'OPERATION', durationMs: Date.now()-start}), requestId });
      const wait = diagnostic.code === 'RATE_LIMITED' && diagnostic.httpStatus === 429 ? (error.retryAfterMs ?? retryAfterMs(error)) : null;
      results[key] = { diagnostic, ...(Number.isSafeInteger(wait) && wait >= 0 ? { retryAfterMs:wait } : {}) };
      console.warn('SHINKA_HEALTH_EVIDENCE_SOURCE', JSON.stringify({ source:key, ...diagnostic }));
    }
  }
}