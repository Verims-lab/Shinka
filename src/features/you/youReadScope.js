import { youInvoke } from '@/services/youService';

// One admitted product owner. Share only an unsettled read and its failure
// cooldown. A completed profile is never cached for the next visit.
export function createYouReadScope(invoke = youInvoke, now = Date.now) {
  let pending = null, cooldown = null;
  const request = (action, payload = {}) => {
    if (action !== 'read' || Object.keys(payload).length) return invoke(action, payload);
    if (pending) return pending.promise;
    const remaining = (cooldown?.until ?? 0) - now();
    if (remaining > 0) return Promise.reject(Object.assign(new Error(cooldown.error.code), {
      ...cooldown.error, retryAfterMs: remaining,
    }));
    cooldown = null;
    const entry = { abort: new AbortController(), promise: null };
    pending = entry;
    entry.promise = Promise.resolve().then(() => {
      if (entry.abort.signal.aborted) throw Object.assign(new Error('READ_CANCELLED'), { code: 'READ_CANCELLED' });
      return invoke(action, payload, { signal: entry.abort.signal });
    }).catch(error => {
      if (pending === entry && [429,503].includes(error?.diagnostic?.httpStatus) && error.retryAfterMs > 0) {
        cooldown = { until: now() + error.retryAfterMs, error };
      }
      throw error;
    }).finally(() => {
      if (pending === entry) pending = null;
    });
    return entry.promise;
  };
  const invalidate = () => {
    const entry = pending;
    pending = null;
    cooldown = null;
    entry?.abort.abort();
  };
  return { request, invalidate };
}
