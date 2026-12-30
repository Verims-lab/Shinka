import { PRODUCT_READ_MS, PRODUCT_TIMERS, productFailureEvidence } from '@/services/productReadTransport';
import { isCalendarDate } from '../../../base44/shared/onboardingValidation.js';
import { isCalendarPrivacyError, assertCalendarMutation } from '@/services/calendarService';
import { FIRST_CALENDAR_MONTH, LAST_CALENDAR_MONTH, localCalendarMonth, moveMonth } from './calendarMonthDate';
import { createCalendarMonthCache } from './calendarMonthCache';
const CALENDAR_TAB_RETURN_MS = 5000;
const CALENDAR_PASSIVE_RETRY_MS = 30000;
const MONTH_BROWSE_PAUSE_MS = 150;
const isRejection = code => /^(PERIOD_|CALENDAR_(STATE_CHANGED|ACTION_CONFLICT|ACTION_INVALID|DATA_CONFLICT|ATOMIC_CAPABILITY_REQUIRED)|CYCLE_RANGE_DECISION_REQUIRED|INVALID_REQUEST|WRITE_CONFLICT|ACTION_CONFLICT|MAINTENANCE_)/.test(code || '');
// A business conflict in one of these server stages can leave a durable
// receipt (and possibly the period write). Keep the original intent for verification.
const receiptMayExist = new Set(['CALENDAR_RECEIPT_CREATE', 'CALENDAR_RECEIPT_HISTORY', 'CALENDAR_GRANT', 'CALENDAR_GRANT_CONSENT',
  'CALENDAR_GRANT_EVENT', 'CALENDAR_GRANT_PERIOD', 'CALENDAR_PREFLIGHT',
  'CALENDAR_PERIOD_WRITE', 'CALENDAR_READBACK', 'CALENDAR_RESULT_VERIFY', 'CALENDAR_RECEIPT_FINISH',
  'CALENDAR_RECEIPT_VERIFY', 'CALENDAR_RESPONSE_VERIFY']);

// Inspection and the immutable original write intent have independent lifetimes.
// Both are account-scoped React memory only; no dates/receipts in browser storage.
export function createCalendarController(request, now = () => Date.now(), timers = PRODUCT_TIMERS, visible = () => true, accountOwner = null) {
  const months = createCalendarMonthCache(accountOwner, now);
  let state = { value: null, viewStale: false, cachedView: false, month: null, selected: '', editing: null, moving: false, pendingOperation: null, serverPending: false, canContinue: false, confirmDelete: false, consent: false, loading: true, offline: false, busy: false, checking: false, waitingToCheck: false, error: null, action: 'read', success: null, refreshError: null, readDiagnostic: null, outcome: null };
  let generation = 0, readGeneration = 0, inspection = 0, disposed = false, mutationPending = null, retry = null, readPending = null;
  let explicitCheck = null;
  let browseDueAt = null, browseTimer;
  let ended = false, startedAt = -Infinity, verifiedAt = -Infinity, retryAt = -Infinity, retryTimer, successTimer, successSequence = 0;
  let passiveRetryAt = -Infinity;
  const listeners = new Set();
  // Feedback expires independently of the verified receipt and view freshness.
  // Feedback expiry never dispatches work.
  const set = patch => {
    if (disposed) return;
    if (patch.error || patch.refreshError || patch.pendingOperation || patch.serverPending) patch = { ...patch, success: null };
    if ('success' in patch) {
      timers.clear(successTimer); successTimer = undefined;
      const ticket = ++successSequence;
      if (patch.success) successTimer = timers.set(() => { if (ticket === successSequence) set({ success: null }); }, 4000);
    }
    state = { ...state, ...patch }; listeners.forEach(fn => fn());
  };
  const cancelBrowse = () => { browseDueAt = null; timers.clear(browseTimer); browseTimer = undefined; };
  function flushBrowse() {
    timers.clear(browseTimer); browseTimer = undefined;
    if (browseDueAt === null || disposed || ended || state.offline || readPending || mutationPending || now() < retryAt || !visible()) return;
    const delay = browseDueAt - now();
    if (delay > 0) browseTimer = timers.set(flushBrowse, delay);
    else void load(state.month, { keepFeedback: !!state.success });
  }
  const clearWait = () => { timers.clear(retryTimer); retryTimer = undefined; retryAt = -Infinity; };
  const waitBeforeRetry = delay => {
    if (!Number.isFinite(delay) || delay <= 0) return;
    const deadline = now() + delay;
    if (deadline <= retryAt) return;
    clearWait();
    retryAt = deadline;
    const unlock = () => {
      if (retryAt !== deadline || disposed) return;
      const left = deadline - now();
      if (left > 0) { retryTimer = timers.set(unlock, Math.min(left, 2147483647)); return; }
      clearWait(); set({ waitingToCheck: false });
      // Only service an explicit month choice still waiting for its first read.
      flushBrowse();
    };
    set({ waitingToCheck: true });
    unlock();
  };
  const applyRetryHint = (error, diagnostic) => {
    if (['RATE_LIMITED', 'SERVICE_UNAVAILABLE'].includes(error.code) || [429, 503].includes(diagnostic?.httpStatus)) {
      waitBeforeRetry(error.retryAfterMs);
    }
  };
  const unresolved = () => !!state.pendingOperation || state.outcome === 'unknown' || state.serverPending;
  const operationView = (intent, status = 'UNCONFIRMED', observedRevision = null) => Object.freeze({
    ...(observedRevision ? { observedRevision } : {}),
    action_id: intent.payload.action_id, revision: intent.payload.revision,
    operation: intent.operation || intent.action, date: intent.date || intent.payload.date,
    ...(intent.payload.period_id || intent.period_id ? { period_id: intent.payload.period_id || intent.period_id } : {}), status,
  });
  const hide = () => {
    retry = null; explicitCheck = null; clearWait(); cancelBrowse(); months.clear();
    return { value: null, viewStale: false, cachedView: false, action: 'read', success: null, refreshError: null, pendingOperation: null, serverPending: false, selected: '', editing: null, moving: false, canContinue: false, consent: false, confirmDelete: false, waitingToCheck: false, outcome: null };
  };
  // Pending receipt metadata is global, even when the month projection is kept.
  const displayed = (value, adopt = false) => ({ serverPending: value.pendingReview === true,
    ...(value.view !== 'RECEIPT_STATUS' && (adopt || !state.month || value.month === state.month) ? { value, month: value.month, viewStale: false, cachedView: false } : {}) });
  const refreshInspection = () => queueMicrotask(() => { if (!disposed && !ended) void load(state.month, { keepFeedback: true }); });
  const confirm = (value, operation, adopt = false) => {
    const show = value.view !== 'RECEIPT_STATUS' && (adopt || !state.month || value.month === state.month);
    retry = null; explicitCheck = null;
    // The server already returned the independently verified month. A queued
    // return to that month must not overwrite it or leave the grid loading.
    if (show) {
      cancelBrowse();
      startedAt = verifiedAt = now();
    }
    set({ ...displayed(value, adopt), refreshError: null, readDiagnostic: null, error: null, outcome: 'confirmed', pendingOperation: null,
      selected: state.selected && state.selected.slice(0, 7) === (show ? value.month : state.month) ? state.selected : '',
      moving: false, canContinue: false, editing: null, confirmDelete: false, consent: false,
      success: operation === 'delete' ? 'deleted' : 'saved', viewStale: !show, loading: !show });
    // Never replace an inspected month with the original operation's projection.
    // Refresh that month by read; no repeat mutation or local data projection.
    if (!show) refreshInspection();
  };
  const checked = (value, adopt = false) => {
    if (!retry || value.checkedAction?.action_id !== retry.payload.action_id) return false;
    const status = value.checkedAction.status, expected = retry.operation || retry.action;
    if (['APPLIED','PENDING'].includes(status) &&
      ((expected !== 'resume' && value.checkedAction.operation !== expected) || value.checkedAction.revision !== retry.payload.revision ||
        ((retry.date || retry.payload.date) && value.checkedAction.date !== (retry.date || retry.payload.date)) ||
        ((retry.payload.period_id || retry.period_id) && value.checkedAction.period_id !== (retry.payload.period_id || retry.period_id)))) throw { code: 'CALENDAR_ACTION_CONFLICT' };
    if (status === 'APPLIED') {
      assertCalendarMutation(expected, operationView(retry), { ...value, mutationConfirmed: true });
      confirm(value, value.checkedAction.operation, adopt); return true;
    }
    if (status === 'CONFLICT') {
      if (value.pendingReview) {
        set({ ...displayed(value, adopt), error: 'CALENDAR_STATE_CHANGED', outcome: 'unknown', success: null, canContinue: false, pendingOperation: operationView(retry, status) });
      } else {
        retry = null; set({ ...displayed(value, adopt), action: expected, error: 'CALENDAR_STATE_CHANGED', outcome: 'rejected', success: null, pendingOperation: null, canContinue: false, confirmDelete: false, editing: null, moving: false });
      }
      return true;
    }
    if (status === 'ABSENT' && state.outcome === 'rejected' && !value.pendingReview && !value.recovery) {
      retry = null; set({ ...displayed(value, adopt), pendingOperation: null, canContinue: false, error: null, refreshError: null }); return true;
    }
    if (state.outcome === 'unknown') set({ pendingOperation: operationView(retry, status) });
    return false;
  };
  const load = (month = state.month, { background = false, keepFeedback = false, tabReturn = false, reuseFresh = false } = {}) => {
    if (disposed || ended || state.offline || now() < retryAt) return Promise.resolve();
    if (readPending && (month === readPending.month || background || browseDueAt !== null) && now() - startedAt < PRODUCT_READ_MS) return readPending.promise;
    if (background && browseDueAt !== null) { flushBrowse(); return Promise.resolve(); }
    // Check and writes already read the current server state. A focus/poll
    // event during either request must not start another snapshot.
    if (mutationPending && (background || month === state.month)) return Promise.resolve();
    if (background && month === state.month && now() - startedAt < 1000) return Promise.resolve();
    const passive = background && (tabReturn || reuseFresh);
    if (passive && now() < passiveRetryAt) return Promise.resolve();
    const currentView = state.value;
    if (passive && currentView && currentView.month === month && !state.refreshError && !state.error && !unresolved()) {
      if (!state.viewStale && now() - verifiedAt < CALENDAR_TAB_RETURN_MS) return Promise.resolve();
      // A retained tab can browse its admitted month until the projection
      // expires. Keep drafts and sections that need current server authority
      // on the ordinary read path. Selecting an eligible day revalidates.
      const canBrowse = currentView.hasPeriods && !currentView.calculationNotice && (state.cachedView || currentView.writable);
      if (canBrowse && !retry && !state.moving && !state.confirmDelete && !state.consent &&
          (!state.selected || state.selected > currentView.today)) {
        const preview = months.get(month);
        if (preview) {
          if (preview !== currentView) set({ value: preview, viewStale: true, cachedView: true });
          return Promise.resolve();
        }
      }
    }
    passiveRetryAt = -Infinity;
    explicitCheck = null;
    cancelBrowse();
    readPending?.abort.abort();
    startedAt = now();
    const observedAt = startedAt;
    const ticket = ++readGeneration, owner = generation, intent = retry, changedMonth = !!state.value && !!month && month !== state.value.month;
    const task = { month, promise: null, abort: new AbortController() };
    readPending = task;
    const wasUncertain = unresolved();
    if (changedMonth) inspection++;
    set({ loading: true, ...(month ? { month } : {}), viewStale: !!state.value && (state.viewStale || !!changedMonth || (tabReturn && !wasUncertain)), readDiagnostic: null,
      ...(!wasUncertain && !keepFeedback ? { error: null, success: null } : {}) });
    task.promise = (async () => {
      try {
        const received = await request('read', { ...(month ? { month } : {}), ...(intent ? { action_id: intent.payload.action_id, revision: intent.payload.revision } : {}) }, { signal: task.abort.signal });
        if (owner !== generation || ticket !== readGeneration || disposed) return;
        if (accountOwner && received.projectionOwner && received.projectionOwner !== accountOwner) throw { code: 'OWNER_REQUIRED' };
        if (intent || unresolved()) months.clear();
        else months.record(received, observedAt);
        const value = received.adjacentMonths ? { ...received } : received;
        if (received.adjacentMonths) delete value.adjacentMonths;
        if (month !== state.month && value.month !== state.month) {
          // An admitted projection from the running request can satisfy the
          // latest browse, even when the requested month itself was superseded.
          const preview = months.get(state.month);
          if (preview && (state.cachedView || (browseDueAt !== null && !state.moving && !state.selected))) {
            if (!state.selected) cancelBrowse();
            set({ value: preview, viewStale: true, cachedView: true, refreshError: null });
          } else if (state.cachedView) {
            browseDueAt ??= now();
            set({ value: null, viewStale: false, cachedView: false, refreshError: null });
          } else if (value.state !== 'READY' && state.value?.state === 'READY') {
            set({ value: null, viewStale: false, cachedView: false, selected: '', editing: null, moving: false, consent: false, confirmDelete: false });
          }
          return;
        }
        if (intent && retry !== intent) { refreshInspection(); return; }
        cancelBrowse();
        verifiedAt = now();
        const denied = value.state === 'CONSENT_REQUIRED' && !value.recovery && !(retry?.payload.health_consent === true && value.checkedAction?.status === 'ABSENT');
        if (denied) {
          // Retain only an explicit, unsaved checkbox intent after an unchanged,
          // admitted read. This never establishes persisted consent or write authority.
          const sameEmpty = state.value?.state === 'CONSENT_REQUIRED' && state.value.revision === value.revision &&
            value.hasPeriods === false && value.pendingReview === false && value.writable && !wasUncertain && !unresolved();
          const selected = sameEmpty && state.selected.slice(0,7) === value.month ? state.selected : '';
          set({ ...hide(), value, month: value.month, error: null, selected, consent: sameEmpty && state.consent }); return;
        }
        if (checked(value, true)) return;
        if (retry && value.recovery && value.recovery.action_id !== retry.payload.action_id) {
          set({ value, month: value.month, viewStale: false, cachedView: false, refreshError: null, serverPending: value.pendingReview === true, error: 'CALENDAR_ACTION_CONFLICT', outcome: 'unknown', canContinue: false, pendingOperation: operationView(retry, 'CONFLICT') }); return;
        }
        if (!retry && value.recovery) {
          retry = { action: 'resume', payload: { action_id: value.recovery.action_id, revision: value.recovery.revision, month: value.recovery.date.slice(0, 7) },
            operation: value.recovery.operation, date: value.recovery.date, period_id: value.recovery.period_id };
        }
        // A fresh revision can describe a period moved or removed by another client.
        // Keep an unsubmitted delete prompt only for its original ID and displayed date.
        const dismissDelete = state.confirmDelete && !wasUncertain && !intent &&
          (!value.writable || !value.starts.some(start => start.id === state.editing?.id && start.date === state.editing?.date));
        set({ value, month: value.month, viewStale: false, cachedView: false, refreshError: null, serverPending: value.pendingReview === true,
          ...(dismissDelete ? { confirmDelete: false, editing: null } : {}),
          ...(changedMonth && (!state.moving || wasUncertain) ? { selected: '', editing: null, moving: false,
            consent: state.value?.state === 'CONSENT_REQUIRED' && !wasUncertain ? state.consent : false } :
            !state.moving && state.selected && state.selected.slice(0, 7) !== value.month ? { selected: '' } : {}),
          ...(!retry && !value.pendingReview && state.outcome === 'unknown' ? { outcome: null, error: null, canContinue: false } : {}),
          ...(value.pendingReview ? { outcome: 'unknown', error: 'CALENDAR_PENDING_REVIEW' } : {}),
          ...(value.recovery ? { action: retry.action, outcome: 'unknown', error: 'CALENDAR_PENDING_REVIEW', pendingOperation: operationView(retry, value.checkedAction?.status || 'PENDING', value.observedRevision) } : {}) });
      } catch (e) {
        if (owner !== generation || ticket !== readGeneration || disposed) return;
        const current = month === state.month;
        months.clear();
        // Cooldown and access restrictions apply to the owner even if this month was superseded.
        waitBeforeRetry(e.retryAfterMs);
        const readDiagnostic = productFailureEvidence(e);
        // Without a server hint, passive events share a short pause.
        // Explicit refresh and queued month choices keep their existing path.
        if (!(e.retryAfterMs > 0) && (['RATE_LIMITED', 'SERVICE_UNAVAILABLE'].includes(e.code) ||
            [429, 503].includes(readDiagnostic?.httpStatus))) passiveRetryAt = now() + CALENDAR_PASSIVE_RETRY_MS;
        if (isCalendarPrivacyError(e.code)) set({ ...hide(), error: e.code, readDiagnostic });
        // A queued choice was made after this request began. A failure of
        // that older request cannot consume the queued choice, even for the same month.
        else if (current && browseDueAt === null) set({ viewStale: !!state.value, success: null, readDiagnostic, refreshError: e.code || 'CALENDAR_READ_FAILED',
          ...(wasUncertain ? { canContinue: false } : {}) });
      } finally {
        if (ticket === readGeneration) {
          // A focus event immediately after a slow request would otherwise
          // duplicate that just-finished read. Explicit refresh is unaffected.
          startedAt = now();
          readPending = null;
          set({ loading: browseDueAt !== null && !state.offline });
          flushBrowse();
        }
      }
    })();
    return task.promise;
  };
  const browseMonth = delta => {
    if (disposed || ended || ![-1, 1].includes(delta)) return;
    const month = moveMonth(state.month ?? localCalendarMonth(), delta);
    if (month < FIRST_CALENDAR_MONTH || month > LAST_CALENDAR_MONTH) return;
    inspection++;
    explicitCheck = null;
    const wasUncertain = unresolved();
    const preview = !state.offline && !state.busy && !state.moving && !wasUncertain && !state.error ? months.get(month) : null;
    if (preview) cancelBrowse();
    else browseDueAt = now() + MONTH_BROWSE_PAUSE_MS;
    const retained = !state.cachedView && (!accountOwner || state.value?.month !== month) ? state.value : null;
    set({ month, value: preview || retained, cachedView: !!preview, loading: !preview && !state.offline,
      viewStale: !!preview || !!retained, readDiagnostic: null,
      refreshError: state.offline ? 'NETWORK' : null, confirmDelete: false,
      ...(!state.moving || wasUncertain ? { selected: '', editing: null, moving: false } : {}),
      ...(!wasUncertain ? { action: 'read', error: null, success: null } : {}) });
    flushBrowse();
  };
  const hasViewedMonth = () => !!state.value && state.value.month === state.month;
  const submit = async (action, replay = false, timeoutMs = PRODUCT_READ_MS) => {
    if (disposed || ended || state.offline || now() < retryAt || mutationPending || ((state.loading || state.viewStale) && !replay) || !state.value || (!replay && (!hasViewedMonth() || unresolved() || !state.value.writable))) return;
    let payload = replay ? retry?.payload : null;
    if (!payload) {
      if (!['delete','resume'].includes(action) && !isCalendarDate(state.selected)) { set({ error: state.selected ? 'PERIOD_DATE_INVALID' : 'PERIOD_DATE_REQUIRED', action }); return; }
      if (['add','edit'].includes(action) && state.selected > state.value.today) { set({ error: 'PERIOD_START_FUTURE', action, success: null, outcome: 'rejected' }); return; }
      if (action === 'resume') {
        if (!state.value.recovery) return;
        payload = { month: state.value.recovery.date.slice(0, 7), action_id: state.value.recovery.action_id, revision: state.value.recovery.revision };
      } else {
        payload = { month: action === 'delete' ? state.value.month : state.selected.slice(0, 7), action_id: crypto.randomUUID(), revision: state.value.revision };
        if (action === 'delete') payload.period_id = state.editing?.id;
        else { payload.date = state.selected; if (action === 'edit') payload.period_id = state.editing?.id; else payload.health_consent = state.consent; }
      }
      retry = { action, payload, date: action === 'delete' ? state.editing?.date : state.selected, operation: action };
    }
    const intent = retry, task = {}, owner = generation, startedInspection = inspection; mutationPending = task;
    months.clear();
    explicitCheck = null;
    readGeneration++; readPending?.abort.abort(); readPending = null;
    const observedRevision = state.pendingOperation?.observedRevision;
    set({ loading: false, busy: true, canContinue: false, error: null, success: null, action, outcome: 'pending',
      ...(action === 'finalize' ? { confirmDelete: false } : {}), pendingOperation: operationView(intent) });
    try {
      // A known PENDING receipt supplies the stored operation/date/consent
      // to the backend. Only the immutable receipt identity travels on resume.
      const body = action === 'resume' || action === 'finalize' ? { action_id: payload.action_id, revision: payload.revision, month: payload.month } : payload;
      const value = await request(action, action === 'finalize'
        ? { ...body, observed_revision: observedRevision } : body, { timeoutMs });
      if (owner !== generation || disposed || retry !== intent) return;
      assertCalendarMutation(intent.operation || action, operationView(intent), value);
      confirm(value, intent.operation || action, !replay && startedInspection === inspection);
    } catch (e) {
      if (owner !== generation || disposed || retry !== intent) return;
      // A rejection during continuation cannot erase a known unresolved intent.
      // Only receipt reconciliation can retire it; privacy still hides it below.
      const diagnostic = productFailureEvidence(e);
      applyRetryHint(e, diagnostic);
      // A server 429 at initial admission happened before the action handler.
      // Require a fresh month read before allowing an ordinary save again.
      const admissionLimited = !replay && diagnostic?.httpStatus === 429 && diagnostic.stage === 'CALENDAR_ADMISSION';
      const rejected = !replay && !state.serverPending && (admissionLimited || isRejection(e.code) && !receiptMayExist.has(diagnostic?.stage));
      set({ error: e.code || 'CALENDAR_OPERATION_FAILED', readDiagnostic: diagnostic, outcome: rejected ? 'rejected' : 'unknown',
        pendingOperation: rejected ? null : operationView(intent), ...(admissionLimited && rejected ? { viewStale: true, confirmDelete: false } : {}),
        ...(isCalendarPrivacyError(e.code) ? hide() : {}) });
    } finally { if (mutationPending === task) { mutationPending = null; set({ busy: false }); flushBrowse(); } }
  };
  const reconcile = async (continueRequested = false) => {
    if (disposed || ended || state.offline || mutationPending || now() < retryAt) return;
    if (!retry || !state.value) return load();
    const intent = retry, owner = generation, task = { abort: new AbortController() }, started = now(), wasUncertain = unresolved();
    const prior = explicitCheck, observedRead = readPending ? null : readGeneration;
    explicitCheck = null;
    // Only a separate explicit Check may skip the repeated read. Consume the
    // observation synchronously, before dispatch; backend admission/readback
    // still run on every resume, including after a dropped response.
    if (continueRequested && state.canContinue && prior?.intent === intent && prior.status === state.pendingOperation?.status && prior.owner === owner &&
      prior.read === observedRead && started >= prior.at && started - prior.at < PRODUCT_READ_MS) {
      return submit(prior.status === 'PENDING' ? 'resume' : intent.action, true);
    }
    mutationPending = task;
    set({ busy: true, checking: true, success: null, canContinue: false });
    let continueAction = null;
    try {
      // A 099 client expects a full month when its receipt is absent. Negotiate
      // the compact reply from the current session's read before opting in.
      const value = await request('read', { status_only: true,
        ...(state.value?.supportsCheckedAbsence === true && intent.action !== 'resume' ? { checked_absence: true } : {}),
        month: state.month || intent.payload.month, action_id: intent.payload.action_id, revision: intent.payload.revision },
      { timeoutMs: PRODUCT_READ_MS, signal: task.abort.signal });
      if (owner !== generation || disposed || retry !== intent) return;
      const checkedAt = now();
      if (checkedAt < started || checkedAt - started >= PRODUCT_READ_MS) throw { code: 'TIMEOUT' };
      if (value.state === 'CONSENT_REQUIRED' && !value.recovery && intent.payload.health_consent !== true) {
        set({ ...hide(), value, error: null }); return;
      }
      if (checked(value)) return;
      if (value.pendingReview && value.recovery?.action_id !== intent.payload.action_id) throw { code: 'CALENDAR_ACTION_CONFLICT' };
      if (value.checkedAction?.action_id !== intent.payload.action_id || !['PENDING','ABSENT'].includes(value.checkedAction?.status)) throw { code: 'CALENDAR_READBACK_CONFLICT' };
      const pending = value.checkedAction.status === 'PENDING';
      if (pending && (!value.pendingReview || value.writable !== false || !value.recovery || ['action_id','revision','operation','date','period_id'].some(
        key => value.recovery[key] !== value.checkedAction[key]))) throw { code: 'CALENDAR_ACTION_CONFLICT' };
      if (!pending && (intent.action === 'resume' || value.pendingReview || !value.writable ||
          (value.view === 'RECEIPT_STATUS' ? value.checkedAction.revision : value.revision) !== intent.payload.revision)) {
        throw { code: 'CALENDAR_STATE_CHANGED' };
      }
      const dateAllowed = (intent.operation || intent.action) === 'delete' || (intent.date || intent.payload.date) <= value.today;
      if (wasUncertain && dateAllowed) {
        if (continueRequested) continueAction = pending ? 'resume' : intent.action;
        else if ((pending || value.view === 'RECEIPT_STATUS') && value.state === 'READY' && !state.offline && observedRead === readGeneration) {
          explicitCheck = { intent, owner, status: value.checkedAction.status, read: observedRead, at: checkedAt };
        }
      }
      set({ ...displayed(value), canContinue: dateAllowed, outcome: 'unknown', pendingOperation: operationView(intent, value.checkedAction.status, pending ? value.observedRevision : null), error: 'CALENDAR_PENDING_REVIEW' });
    } catch (e) {
      if (owner !== generation || disposed || retry !== intent) return;
      const diagnostic = productFailureEvidence(e);
      applyRetryHint(e, diagnostic);
      set({ error: e.code || 'CALENDAR_READ_FAILED', readDiagnostic: diagnostic, ...(!wasUncertain && isRejection(e.code) ? { outcome: 'rejected' } : {}),
        ...(isCalendarPrivacyError(e.code) ? hide() : {}) });
    } finally { if (mutationPending === task) { mutationPending = null; set({ busy: false, checking: false }); queueMicrotask(flushBrowse); } }
    if (continueAction && owner === generation && !disposed && !state.offline && retry === intent) {
      const remaining = PRODUCT_READ_MS - (now() - started);
      if (remaining <= 0) { set({ error: 'TIMEOUT', outcome: 'unknown' }); return; }
      await submit(continueAction, true, remaining);
    }
  };
  const select = date => {
    if (!hasViewedMonth() || !isCalendarDate(date)) return;
    inspection++;
    if (unresolved() || state.busy) {
      set({ selected: date, moving: false, editing: null, confirmDelete: false }); return;
    }
    const start = state.value.starts.find(row => row.date === date);
    retry = null;
    set({ selected: date, editing: state.moving ? state.editing : start || null, canContinue: false, confirmDelete: false, error: null, success: null, outcome: null });
    if (state.cachedView && !state.loading && !state.refreshError && !state.offline && date <= state.value.today) {
      browseDueAt = now();
      set({ loading: true });
      flushBrowse();
    }
  };
  return {
    getSnapshot: () => state, subscribe: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    load, browseMonth, submit, select, chooseDay: select,
    refresh: (options = {}) => load(state.month, options),
    connectionLost() { months.clear(); verifiedAt = -Infinity; readGeneration++; readPending?.abort.abort(); readPending = null; set({ offline: true, loading: false, viewStale: !!state.value, success: null, readDiagnostic: null, refreshError: 'NETWORK' }); },
    connectionRestored() {
      if (!state.offline) return;
      startedAt = passiveRetryAt = -Infinity;
      set({ offline: false, loading: browseDueAt !== null });
    },
    endSession() { ended = true; this.invalidate(); },
    beginMove() {
      const start = state.value?.starts.find(row => row.date === state.selected);
      if (hasViewedMonth() && !state.busy && !state.loading && !state.viewStale && !unresolved() && state.value?.writable && start) { retry = null; set({ moving: true, editing: start, canContinue: false, error: null, success: null, outcome: null }); }
    },
    cancelMove() { if (!state.busy && !unresolved()) { const date=state.value?.starts.find(row=>row.id===state.editing?.id)?.date || ''; retry = null; set({ editing: null, selected: date, consent: false, moving: false, canContinue: false, confirmDelete: false, error: null, outcome: null, success: null }); } },
    consent(value) { if (hasViewedMonth() && !state.busy && !unresolved()) { retry = null; set({ consent: value }); } },
    deletePrompt(open) {
      if (!open) { set({ confirmDelete: false }); return; }
      const start=state.value?.starts.find(row=>row.date===state.selected);
      if (hasViewedMonth() && !state.busy && !state.loading && !state.viewStale && !unresolved() && state.value?.writable && start) set({ confirmDelete: true, editing: start, moving: false });
    },
    finalizeObserved() {
      const observed = state.pendingOperation;
      if (!retry || state.outcome !== 'unknown' || observed?.status !== 'PENDING' || !observed.observedRevision ||
          observed.action_id !== retry.payload.action_id || observed.revision !== retry.payload.revision || !visible()) return;
      return submit('finalize', true);
    },
    retry: () => reconcile(false), continueIntent: () => reconcile(true),
    invalidate() { generation++; readGeneration++; startedAt = verifiedAt = passiveRetryAt = -Infinity; clearWait(); readPending?.abort.abort(); readPending = null; mutationPending?.abort?.abort(); mutationPending = null; set({ ...hide(), busy: false, checking: false, loading: false, error: null, refreshError: null, readDiagnostic: null, success: null }); },
    dispose() { disposed = true; months.clear(); timers.clear(successTimer); successSequence++; clearWait(); cancelBrowse(); generation++; readGeneration++; mutationPending?.abort?.abort(); readPending?.abort.abort(); readPending = null; listeners.clear(); retry = null; explicitCheck = null; },
  };
}