import { healthReadDiagnostic, sanitizeHealthDiagnostic } from './healthReadDiagnostics.js';
import { isDatabaseBusy, retryAfterMs } from './healthReadRetry.js';
import { InternalError } from './internalAuthorization.js';
import { calendarNativeFailure } from './productReadDiagnostics.js';
import { createCalendarMutationTrace } from './calendarMutationTrace.js';

export const CALENDAR_BACKEND_VERSION = 'calendar-readback/149';
const entities = new Set(['AUTH', 'User', 'UserProfile', 'UserPreferences', 'UserPrivacyRequest', 'UserTermsAcceptance', 'AdminTestOperation', 'UserHealthConsent', 'UserHealthConsentEvent', 'HealthDataDeletionJob', 'UserPeriodRecord', 'UserCycleSettings', 'UserCyclePrediction', 'UserCyclePhaseDay', 'UserCalendarAction']);
const entityReads = new Set(['list', 'filter', 'count', 'get']);
const methods = new Set([...entityReads, 'create', 'update', 'updateMany', 'delete', 'deleteMany']);
function sleepForRetry(ms, signal) {
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer);
      signal.removeEventListener('abort', finish);
      resolve(undefined);
    };
    const timer = setTimeout(finish, ms);
    signal.addEventListener('abort', finish, { once: true });
  });
}

function emitCalendarLog(event, data) {
  if (event === 'SHINKA_CALENDAR_FAILURE') console.error(event, data);
  else console.info(event, data);
}

// Each Calendar invocation owns its physical read budget and provider delays.
export function createCalendarReadContext({ now = () => Date.now(), sleep = sleepForRetry, emit = emitCalendarLog, traceClock = undefined } = {}) {
  const started = now(), requestId = crypto.randomUUID(), mutationTrace = createCalendarMutationTrace(traceClock);
  const controller = new AbortController(), retryDeadline = started + 18000 - 1000;
  let current = 'CALENDAR_READ', retries = 0, reads = 0, writes = 0, cooldown = null;
  const observedFailures = [];
  const retryDelay = () => cooldown === null ? null : Math.max(0, cooldown.until - now());
  const log = (event, data = {}) => emit(event, { sourceVersion: CALENDAR_BACKEND_VERSION, requestId, stage: current, elapsedMs: Math.max(0, now() - started), reads, writes, retries, ...data });
  const stage = name => {
    const safe = sanitizeHealthDiagnostic({ stage: name }).stage;
    if (current !== safe) {
      mutationTrace.stage(safe);
      log('SHINKA_CALENDAR_STAGE', { phase: 'END' }); current = safe; log('SHINKA_CALENDAR_STAGE', { phase: 'START' });
    }
  };
  const invoke = async (entity, method, work, readOnly) => {
    const atStage = current;
    if (controller.signal.aborted) throw new InternalError('CALENDAR_REQUEST_CLOSED', 503);
    if (retryDelay() > 0) {
      // A newly requested operation has no SDK attempt to retry. In particular
      // a write must return to explicit review, never be queued behind a 429.
      const denied = new InternalError(cooldown.code, cooldown.diagnostic.httpStatus);
      denied.diagnostic = cooldown.diagnostic;
      denied.retryAfterMs = retryDelay();
      throw denied;
    }
    let retryAt = 0, retryFailure;
    for (let attempt = 1; attempt <= 2; attempt++) {
      if (attempt === 2) {
        // A sibling may extend the provider's wait while this read is asleep.
        // Recheck synchronously at dispatch as well as after each wake-up.
        for (;;) {
          const at = now(), due = Math.max(retryAt, cooldown?.until ?? 0);
          if (controller.signal.aborted || Math.max(due, at) > retryDeadline) throw retryFailure;
          if (due <= at) break;
          await sleep(due - at, controller.signal);
        }
      }
      if (readOnly) reads++; else writes++;
      mutationTrace.attempt(readOnly, attempt, entity, method);
      const write = !readOnly && entities.has(entity) && methods.has(method);
      if (write) log('SHINKA_CALENDAR_WRITE', { entity, method, phase: 'START', stage: atStage });
      try {
        const result = await work();
        if (write) {
          mutationTrace.acknowledge(entity, method, result);
          log('SHINKA_CALENDAR_WRITE', { entity, method, phase: 'END', stage: atStage });
        }
        return result;
      }
      catch (error) {
        const hint = retryAfterMs(error, now());
        error = calendarNativeFailure(error, atStage, now());
        const diagnostic = healthReadDiagnostic(error, { stage: atStage });
        mutationTrace.failure(diagnostic, hint);
        const safe = { entity: entities.has(entity) ? entity : 'OTHER', method: methods.has(method) || method === 'me' ? method : 'OTHER', attempt, stage: atStage, code: diagnostic.code, httpStatus: diagnostic.httpStatus };
        // Keep bounded, allowlisted evidence for the final error log even when
        // the platform samples individual info lines from parallel reads.
        if (observedFailures.length < 6) observedFailures.push(safe);
        log('SHINKA_CALENDAR_IO_FAILURE', safe);
        // Only raw limited/busy reads share this request budget. Uncertain
        // writes and arbitrary 503 responses always return to explicit review.
        const status = error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
        const busy = isDatabaseBusy(error);
        const transient = status === 429 || busy;
        const sharedDelay = hint ?? (busy ? 5000 : null);
        if (transient && sharedDelay !== null) {
          const until = now() + sharedDelay;
          if (!cooldown || until > cooldown.until) cooldown = { until, diagnostic, code: busy ? 'CALENDAR_DATABASE_UNAVAILABLE' : 'RATE_LIMITED' };
        }
        const delay = Math.max(500, hint ?? (busy ? 5000 : 0));
        // Preserve exact SDK provenance through the authorization wrappers,
        // without retaining the response body or attaching the original error.
        const failure = busy ? new InternalError('CALENDAR_DATABASE_UNAVAILABLE',503) : error;
        if (busy) {
          failure.diagnostic = diagnostic;
          failure.retryAfterMs = hint ?? 5000;
        }
        retryAt = Math.max(now() + delay, cooldown?.until ?? 0);
        if (!readOnly || !transient || attempt !== 1 || retries >= 2 || controller.signal.aborted || retryAt > retryDeadline) throw failure;
        retryFailure = failure;
        retries++; log('SHINKA_CALENDAR_READ_RETRY', { ...safe, delayMs: Math.max(0, retryAt - now()) });
      }
    }
  };
  const close = () => {
    if (controller.signal.aborted) return;
    controller.abort();
    log('SHINKA_CALENDAR_STAGE', { phase: 'END' });
  };
  return { requestId, stage, invoke, retryDelay, close,
    traceAction: action => mutationTrace.start(action, current),
    observePendingPeriod: mutationTrace.observePending,
    reportMutation(result) {
      const summary = mutationTrace.summary(result);
      if (summary) log('SHINKA_CALENDAR_MUTATION_METRICS', { schemaVersion: 1, ...summary });
    },
    reportFailure: (calendarStage, errorCode, diagnostic) =>
      log('SHINKA_CALENDAR_FAILURE', { calendarStage, errorCode, diagnostic, observedFailures: [...observedFailures] }),
  };
}

// Install BELOW lifecycle/Terms/write wrappers so their real GETs are covered,
// without ever retrying a composite mutation or its uncertain side effects.
export function withCalendarReads(client, context) {
  if (!context) return client;
  const wrapped = new Proxy(client.asServiceRole.entities, { get(target, name) {
    const entity = target[name];
    return new Proxy(entity, { get(handler, method) {
      const work = handler[method];
      if (typeof work !== 'function') return work;
      return (...args) => context.invoke(String(name), String(method), () => work.apply(handler, args), typeof method === 'string' && entityReads.has(method));
    } });
  } });
  return { ...client, auth: { ...client.auth, me: (...args) => context.invoke('AUTH', 'me', () => client.auth.me(...args), true) }, asServiceRole: { ...client.asServiceRole, entities: wrapped } };
}
