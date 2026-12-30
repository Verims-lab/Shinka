import { base44 } from '@/api/base44Client';
import { ShinkaError, classifyError, withTimeout } from '@/foundation/errors';
import { healthReadDiagnostic, healthReadError, sanitizeHealthDiagnostic } from '../../../base44/shared/healthReadDiagnostics.js';
export { healthReadDiagnostic, healthReadError, sanitizeHealthDiagnostic };
import { healthReadRetryAllowed, responseRetryDelay } from '../../../base44/shared/healthReadRetry.js';

const invokeBackend = (name, body) => base44.functions.invoke(name, body);
const activeEvidence = new WeakMap();
function startEvidence(transport, identity, name, body) {
  if (activeEvidence.has(identity)) throw healthReadError('PREVIOUS_IN_FLIGHT');
  const work = Promise.resolve().then(() => transport(name, body));
  activeEvidence.set(identity, work);
  const release = () => activeEvidence.delete(identity);
  void work.then(release, release);
  return work;
}

const cancelled = () => new ShinkaError('TEST_CANCELLED');
const pause = (ms, signal) => new Promise((resolve, reject) => {
  if (signal?.aborted) { reject(cancelled()); return; }
  const done = () => { signal?.removeEventListener('abort', abort); resolve(); };
  const timer = setTimeout(done, ms);
  const abort = () => { clearTimeout(timer); signal.removeEventListener('abort', abort); reject(cancelled()); };
  signal?.addEventListener('abort', abort, { once: true });
});
async function bounded(work, ms, signal) {
  if (signal?.aborted) throw cancelled();
  let abort;
  const cancellation = new Promise((_, reject) => { abort = () => reject(cancelled()); });
  signal?.addEventListener('abort', abort, { once: true });
  try { return await withTimeout(Promise.race([work(), cancellation]), ms); }
  finally { signal?.removeEventListener('abort', abort); }
}

// One shared read, at most two completed transport attempts, never overlapping.
// Case deadline and the original 18s bound include backoff. No timeout retry:
// the SDK promise may still be settling and cannot be claimed cancelled remotely.
export async function invokeHealthRead(name, body, invoke = invokeBackend, options = {}) {
  const { signal, remainingMs = () => Infinity, clock = () => performance.now(), sleep = pause, wallClock = () => Date.now() } = options;
  const started = clock();
  const remaining = () => Math.max(0, Math.min(18000 - (clock() - started), Math.max(0, remainingMs() - 250)));
  let attempts = 0, lastWait = null;
  const details = (state, wait = lastWait) => ({ attempts, state, elapsedMs: Math.round(clock()-started), ...(wait ?? {}) });
  const identity = options.transportIdentity ?? invoke;
  const bundled = name === 'internalHealth' && body?.action === 'readEvidence';
  try {
    while (true) {
      if (signal?.aborted) throw cancelled();
      if (remaining() <= 0) throw new ShinkaError('TIMEOUT');
      try {
        const result = await bounded(() => {
          const work = bundled ? startEvidence(invoke, identity, name, body) : invoke(name, body);
          attempts++;
          return work;
        }, remaining(), signal);
        if (signal?.aborted) throw cancelled();
        if (remaining() <= 0) throw new ShinkaError('TIMEOUT');
        if (!result || !Object.hasOwn(result, 'data') || !result.data || typeof result.data !== 'object' || Array.isArray(result.data)) throw healthReadError('INVALID_RESPONSE');
        options.onComplete?.(details('COMPLETED'));
        return result.data;
      } catch (error) {
        const diagnostic = healthReadDiagnostic(error, { durationMs: Math.round(clock() - started) });
        const retryable = healthReadRetryAllowed(name, body, error, diagnostic);
        const hint = retryable ? responseRetryDelay(error, wallClock()) : null;
        const delay = hint === null ? null : Math.max(500, hint);
        const wait = {remainingMs:Math.floor(remaining()),retryAfterMs:hint,requiredMs:delay === null ? null : delay + 1000};
        // Reserve at least 1s for the retry; never guess or shorten the provider's wait.
        const retryState = signal?.aborted ? 'CANCELLED' : error?.code === 'PREVIOUS_IN_FLIGHT' ? 'PREVIOUS_IN_FLIGHT' : !retryable ? 'NOT_RETRYABLE' : attempts > 1 ? 'EXHAUSTED' : delay === null ? 'RETRY_AFTER_UNKNOWN' : wait.remainingMs < wait.requiredMs ? 'BUDGET_EXHAUSTED' : 'RETRY';
        if (retryState !== 'RETRY') {
          const failure = new ShinkaError(classifyError(error));
          Object.assign(failure, { diagnostic, readAttempt: details(retryState, wait) });
          throw failure;
        }
        lastWait = wait;
        await sleep(delay, signal);
      }
    }
  } catch (error) {
    if (error.diagnostic) throw error;
    const failure = new ShinkaError(classifyError(error));
    Object.assign(failure, { diagnostic: healthReadDiagnostic(error, { durationMs: Math.round(clock() - started) }),
      readAttempt: details(signal?.aborted ? 'CANCELLED' : 'BUDGET_EXHAUSTED') });
    throw failure;
  }
}