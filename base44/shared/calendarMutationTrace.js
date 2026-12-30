// Request-local counters only. Never retain queries, record values or action IDs.
const ms = value => Math.max(0, Math.round(value * 10) / 10);

export function createCalendarMutationTrace(clock = () => performance.now()) {
  const stages = new Map();
  let operation = null, current = null, entered = 0, started = 0, grantPhaseEntered = false;
  let periodWrite = 'NOT_ATTEMPTED', pendingResult = null;
  let sdk429 = 0, sdk503 = 0, sdkTimeouts = 0, retryAttempts = 0, maxSdkRetryAfterMs = null;
  const end = at => { if (current) current.duration += at - entered; };
  const stage = name => {
    if (!operation) return;
    const at = clock();
    end(at);
    if (!stages.has(name)) stages.set(name, { stage: name, duration: 0, reads: 0, writes: 0 });
    current = stages.get(name); entered = at;
    if (name === 'CALENDAR_GRANT') grantPhaseEntered = true;
  };
  return {
    start(action, name) {
      if (!['add', 'edit', 'check', 'finalize'].includes(action)) return;
      operation = action; started = clock(); stage(name);
    },
    stage,
    attempt(readOnly, attempt, entity, method) {
      if (!current) return;
      if (readOnly) current.reads++; else current.writes++;
      if (attempt > 1) retryAttempts++;
      if (entity === 'UserPeriodRecord' && ['create', 'updateMany'].includes(method)) periodWrite = 'OUTCOME_UNKNOWN';
    },
    acknowledge(entity, method, result) {
      if (!current || entity !== 'UserPeriodRecord') return;
      if (method === 'create' && typeof result?.id === 'string' && result.id.trim() ||
          method === 'updateMany' && result?.success === true && result.updated === 1 && result.has_more === false) periodWrite = 'ACKNOWLEDGED';
    },
    failure({ code, httpStatus }, retryAfterMs) {
      if (!current) return;
      if (httpStatus === 429) sdk429++;
      if (httpStatus === 503) sdk503++;
      if (code === 'TIMEOUT') sdkTimeouts++;
      if (Number.isSafeInteger(retryAfterMs) && retryAfterMs >= 0) maxSdkRetryAfterMs = Math.max(maxSdkRetryAfterMs ?? 0, retryAfterMs);
    },
    observePending(action) { if (operation === 'check' && ['add', 'edit'].includes(action)) pendingResult = action; },
    summary({ httpStatus, diagnostic, retryAfterMs, confirmed }) {
      if (!current || (operation === 'check' && (!pendingResult || httpStatus !== 200))) return null;
      const at = clock(); end(at);
      const ordered = [...stages.values()].sort((a, b) => b.reads - a.reads || b.duration - a.duration);
      return { operation: pendingResult ?? operation, path: operation === 'check' ? 'STATUS_CHECK' : operation === 'finalize' ? 'RECEIPT_FINALIZE' : 'SAVE', grantPhaseEntered,
        durationMs: ms(at - started), httpStatus, upstreamHttpStatus: diagnostic?.httpStatus ?? null,
        failureClass: diagnostic?.code ?? null, failedStage: diagnostic?.stage ?? null,
        sdk429, sdk503, sdkTimeouts, retryAttempts, maxSdkRetryAfterMs,
        retryAfterMs: Number.isSafeInteger(retryAfterMs) && retryAfterMs >= 0 ? retryAfterMs : null,
        periodWrite, verification: pendingResult ? 'RESULT_OBSERVED_RECEIPT_PENDING' : confirmed ? 'VERIFIED' : 'NOT_VERIFIED',
        stages: ordered.map(({ duration, ...row }) => ({ ...row, durationMs: ms(duration) })) };
    },
  };
}