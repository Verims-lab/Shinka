import { PRODUCT_READ_MS, PRODUCT_TIMERS, productFailureEvidence } from '@/services/productReadTransport';
import { isPatternPrivacyError } from '@/services/patternService';
const SECTIONS = ['themes', 'lunar'];
const REUSE_MS = 30000;
const PASSIVE_RETRY_MS = 30000;
const empty = () => ({ value: null, loading: false, error: null, diagnostic: null, retryBlocked: false });
export function createPatternController(request, now = () => Date.now(), timers = PRODUCT_TIMERS) {
  let state = { themes: empty(), lunar: empty() }, generation = 0, disposed = false, refreshedAt = -Infinity, ended = false, offline = false;
  let refreshing = null;
  const retryAt = { themes: -Infinity, lunar: -Infinity };
  const reuseUntil = { themes: -Infinity, lunar: -Infinity };
  const passiveRetryAt = { themes: -Infinity, lunar: -Infinity };
  const retryTimers = { themes: undefined, lunar: undefined };
  const pending = { themes: null, lunar: null }, listeners = new Set();
  const publish = patch => { if (!disposed) { state = { ...state, ...patch }; listeners.forEach(fn => fn()); } };
  const clearRetry = section => {
    timers.clear(retryTimers[section]); retryTimers[section] = undefined; retryAt[section] = -Infinity;
  };
  const holdRetry = (section, delay) => {
    if (!Number.isFinite(delay) || delay <= 0) return false;
    const deadline = retryAt[section] = now() + delay;
    const unlock = () => {
      if (disposed || retryAt[section] !== deadline) return;
      const left = deadline - now();
      if (left > 0) { retryTimers[section] = timers.set(unlock, Math.min(left, 2147483647)); return; }
      clearRetry(section);
      publish({ [section]: { ...state[section], retryBlocked: false } });
    };
    unlock();
    return true;
  };
  const invalidate = (error = null) => {
    generation++; refreshing = null; refreshedAt = -Infinity;
    for (const section of SECTIONS) {
      clearRetry(section); reuseUntil[section] = passiveRetryAt[section] = -Infinity;
      pending[section]?.abort.abort(); pending[section] = null;
    }
    publish({ themes: { ...empty(), error }, lunar: { ...empty(), error } });
  };
  function load(section) {
    if (disposed || ended || offline || now() < retryAt[section]) return Promise.resolve();
    if (pending[section] && now() - pending[section].startedAt < PRODUCT_READ_MS) return pending[section].promise;
    pending[section]?.abort.abort();
    clearRetry(section); reuseUntil[section] = passiveRetryAt[section] = -Infinity;
    refreshedAt = now();
    const epoch = generation, task = { promise: null, startedAt: now(), abort: new AbortController() }; pending[section] = task;
    publish({ [section]: { ...state[section], loading: true, error: null, diagnostic: null, retryBlocked: false } });
    task.promise = (async () => {
      try {
        const value = await request(section, { signal: task.abort.signal });
        if (disposed || epoch !== generation || pending[section] !== task) return;
        const phase = value?.lunar?.current;
        const phaseRemaining = phase ? Date.parse(phase.end_at_utc) - Date.parse(value.lunar.observed_at) : REUSE_MS;
        reuseUntil[section] = task.startedAt + Math.min(REUSE_MS, phaseRemaining);
        publish({ [section]: { ...empty(), value } });
      } catch (error) {
        if (disposed || epoch !== generation || pending[section] !== task) return;
        if (isPatternPrivacyError(error.code)) invalidate(error.code);
        else {
          const diagnostic = productFailureEvidence(error);
          const retryBlocked = holdRetry(section, error.retryAfterMs);
          if (!retryBlocked && (['RATE_LIMITED', 'SERVICE_UNAVAILABLE'].includes(error.code) ||
              [429, 503].includes(diagnostic?.httpStatus))) passiveRetryAt[section] = now() + PASSIVE_RETRY_MS;
          publish({ [section]: { ...state[section], loading: false, error: error.code || 'PATTERN_READ_FAILED', diagnostic, retryBlocked } });
        }
      } finally {
        if (pending[section] === task) { pending[section] = null; refreshedAt = now(); }
      }
    })();
    return task.promise;
  }
  return { getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); }, load,
    refresh({ background = false } = {}) {
      // Passive events share an active refresh across both panels, including
      // the interval in which one response has settled and the other is pending.
      if (background && refreshing && now() - refreshing.started < PRODUCT_READ_MS) return refreshing.promise;
      if (background && now() - refreshedAt < 1000) return Promise.all(Object.values(pending).map(task => task?.promise));
      const due = background ? SECTIONS.filter(section => now() >= reuseUntil[section] && now() >= passiveRetryAt[section]) : SECTIONS;
      if (!due.length) return Promise.resolve();
      const task = { started:now(), promise:null };
      refreshing = task; refreshedAt = task.started;
      task.promise = Promise.all(due.map(load)).finally(()=>{
        if (refreshing === task) refreshing = null;
      });
      return task.promise;
    }, invalidate,
    connectionLost() {
      offline = true; refreshing = null; generation++;
      for (const section of SECTIONS) {
        reuseUntil[section] = passiveRetryAt[section] = -Infinity;
        pending[section]?.abort.abort(); pending[section] = null;
      }
      publish(Object.fromEntries(SECTIONS.map(section => [section, { ...state[section], loading: false, error: 'NETWORK', diagnostic: null }])));
    },
    connectionRestored() { if (offline) { offline = false; refreshedAt = -Infinity; } },
    endSession() { ended = true; invalidate(); },
    dispose() { disposed = true; invalidate(); listeners.clear(); },
  };
}
