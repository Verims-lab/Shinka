import { healthReadDiagnostic } from './healthReadDiagnostics.js';
import { responseRetryDelay } from './healthReadRetry.js';

// Only a read-only final confirmation may enter this helper. It never invokes
// an assignment or retries a write. Long provider hints are never shortened.
export async function retryDailyReadback(read, { deadline = 0, now = Date.now, sleep = ms => new Promise(resolve => setTimeout(resolve, ms)) } = {}) {
  try { return await read(false); }
  catch (error) {
    const status = error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
    const diagnostic = healthReadDiagnostic(error, { stage: 'DAILY_READBACK' });
    const temporary = [429, 503].includes(status) && [429, 503].includes(diagnostic.httpStatus) &&
      ['RATE_LIMITED', 'SERVICE_UNAVAILABLE'].includes(diagnostic.code);
    if (!temporary) throw error;
    const hints = [error?.retryAfterMs, responseRetryDelay(error, now())].filter(value => Number.isSafeInteger(value) && value >= 0);
    const delay = Math.max(1000, ...hints);
    // Avoid holding a request through long throttling or close to its deadline.
    if (delay > 2000 || !Number.isFinite(deadline) || now() + delay >= deadline) throw error;
    await sleep(delay);
    if (now() >= deadline) throw error;
    return read(true); // At most one retry; failures propagate unchanged.
  }
}
