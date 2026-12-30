import { createCalendarReadContext, CALENDAR_BACKEND_VERSION } from './calendarReadContext.js';
import { productFailureResponse } from './productReadDiagnostics.js';
import { readUserLifecycle } from './userLifecycle.js';
import { InternalError, requireAuthenticatedUser } from './internalAuthorization.js';
import { readBoundedJson } from './boundedJson.js';
import { resolveAuthenticatedOwner } from './domainSecurity.js';
import { resolveTimezone, serverLocalDate, isCalendarDate, validTimezone } from './onboardingValidation.js';
import { CALENDAR_FORECAST_CYCLES, calculateCalendar, calendarMonthView, validatePeriodDate } from './calendarCalculation.js';
import { FIRST_CALENDAR_MONTH, LAST_CALENDAR_MONTH, adjacentCalendarMonths } from './calendarMonth.js';
import { validateCalendarAccess, validateCalendarHealth, calendarRevision, planCalendarChange, verifyCalendarCommit } from './calendarState.js';
import { calendarReader } from './base44CalendarReader.js';
import { nativeCalendarRecovery, readCalendarPending, calendarRecoveryIntent, verifyInitialGrantReceipt } from './nativeCalendarRecovery.js';
import { nativeCalendarChange } from './nativeCalendarPersistence.js';
import { calendarActionStatus, readCalendarActionEvidence, pendingCalendarStatus, absentCalendarStatus } from './calendarActionStatus.js';
import { commitCalendarAction } from './domainAtomic.js';

const fail = (code, status = 400) => { throw new InternalError(code, status); };
function validateRequest(body) {
  const allowed = { read: ['month', 'action_id', 'revision', 'status_only', 'checked_absence'], resume: [], finalize: ['observed_revision'], add: ['date', 'health_consent'], edit: ['period_id', 'date'], delete: ['period_id'] };
  if (!Object.hasOwn(allowed, body.action)) fail('INVALID_REQUEST');
  const mutation = body.action !== 'read';
  const fields = ['action', 'timezone', ...allowed[body.action], ...(mutation ? ['action_id', 'revision', 'month'] : [])];
  if (Object.keys(body).some(key => !fields.includes(key))) fail('INVALID_REQUEST');
  if (body.action === 'finalize' && (typeof body.observed_revision !== 'string' || !/^[a-f0-9]{64}$/.test(body.observed_revision))) fail('INVALID_REQUEST');
  if (body.status_only !== undefined && (body.status_only !== true || !body.action_id)) fail('INVALID_REQUEST');
  if (body.checked_absence !== undefined && (body.checked_absence !== true || body.status_only !== true)) fail('INVALID_REQUEST');
  if (body.month != null && !isCalendarDate(`${body.month}-01`)) fail('CALENDAR_MONTH_INVALID');
  if ((mutation || body.action_id !== undefined || body.revision !== undefined) && (typeof body.action_id !== 'string' || !/^[a-zA-Z0-9_-]{16,80}$/.test(body.action_id) || typeof body.revision !== 'string' || !/^[a-f0-9]{64}$/.test(body.revision))) fail('CALENDAR_ACTION_INVALID');
  if (['edit', 'delete'].includes(body.action) && (typeof body.period_id !== 'string' || !body.period_id || body.period_id.length > 200)) fail('PERIOD_NOT_FOUND');
  if (body.health_consent !== undefined && typeof body.health_consent !== 'boolean') fail('INVALID_REQUEST');
}
export async function calendarOperation(client, body, { now = () => new Date(), atomic = null, native = false, stage = (_name) => {}, observePendingPeriod = undefined } = {}) {
  stage('CALENDAR_ADMISSION');
  const principal = await requireAuthenticatedUser(client);
  const owner = resolveAuthenticatedOwner(principal, body);
  if (!client.shinkaAssertCalendarOwner && await readUserLifecycle(client, owner)) fail('ONBOARDING_RESTART_REQUIRED', 409);
  validateRequest(body);
  if (!native && body.action === 'finalize') fail('INVALID_REQUEST');
  const reader = calendarReader(client, principal, body.timezone);
  const statusOnly = native && body.action === 'read' && body.status_only === true;
  let state;
  stage('CALENDAR_SNAPSHOT');
  try {
    if (native && body.action !== 'read') state = await nativeCalendarChange(client, principal, body, now, stage);
    else if (native) {
      const first = await reader.observeEntry();
      // With no consent and an explicit timezone there are no health rows or
      // preferences to compare. The final ownerAccess after journal inspection
      // provides the independent, freshly admitted confirmation of this state.
      const ordinaryRead = !!client.shinkaAssertCalendarOwner && !body.action_id;
      const confirmEmptyAtResponse = ordinaryRead && first.consent === null && validTimezone(body.timezone);
      state = statusOnly || confirmEmptyAtResponse ? first : await reader.repeatObservation(first, { ordinaryRead });
    } else state = await reader.confirmedSnapshot();
  }
  catch (error) {
    if (!native || body.action !== 'read' || error.code !== 'CONSENT_EVENT_UNCONFIRMED') throw error;
    const timezone = resolveTimezone(body.timezone, (await reader.preferences())?.timezone), today = serverLocalDate(now(), timezone), month = body.month || today.slice(0, 7);
    const recovery = await nativeCalendarRecovery(client, owner);
    if (body.action_id && (body.action_id !== recovery.action_id || body.revision !== recovery.revision)) fail('CALENDAR_ACTION_CONFLICT', 409);
    return { state: 'RECOVERY_REQUIRED', recovery, ...(body.action_id ? { checkedAction: { ...recovery, status: 'PENDING' } } : {}), today, month, timezone, revision: recovery.revision, writable: false, coverageEnd: null, calculationNotice: null, calculationError: null, mutationConfirmed: false, pendingReview: true, starts: [], recordedDays: [], predictedDays: [], hasPeriods: false };
  }
  let timezone = resolveTimezone(body.timezone, state.preferences?.timezone);
  let today = serverLocalDate(now(), timezone);
  const writable = native || typeof atomic?.transactCalendar === 'function';
  if (body.action !== 'read' && !native) {
    validatePeriodDate(body.action, body.date, today);
    const fingerprint = JSON.stringify([body.action, body.period_id ?? null, body.date ?? null, body.health_consent ?? false]);
    const outcome = await commitCalendarAction(principal, { actionId: body.action_id, fingerprint, revision: body.revision }, atomic,
      (snapshot, newId) => {
        timezone = resolveTimezone(body.timezone, snapshot.preferences?.timezone);
        const instant = now();
        today = serverLocalDate(instant, timezone);
        return { snapshot: planCalendarChange(snapshot, owner, body, today, instant.toISOString(), newId), calculationDay: today };
      });
    if (!isCalendarDate(outcome.calculationDay)) fail('ATOMIC_RESULT_INVALID', 409);
    verifyCalendarCommit(outcome.snapshot, owner, outcome.calculationDay);
    if (await calendarRevision(outcome.snapshot) !== outcome.revision) fail('CALENDAR_READBACK_CONFLICT', 409);
    // Compliant adapters publish to the authoritative reader, never a shadow
    // store. A failed confirmation is an error, not a claim that commit rolled back.
    state = await reader.confirmedSnapshot();
    if (await calendarRevision(state) !== outcome.revision) fail('CALENDAR_STATE_CHANGED', 409);
  }
  const consent = validateCalendarAccess(state, owner);
  stage('CALENDAR_RESPONSE_VERIFY');
  const evidence = native && body.action === 'read' && body.action_id && (consent || !state.consent)
    ? await readCalendarActionEvidence(client, owner, body.action_id) : null;
  const pending = evidence?.pending ?? (native ? await readCalendarPending(client, owner) : []);
  let recovery = null;
  if (pending.length === 1) {
    if (consent) recovery = calendarRecoveryIntent(pending[0]);
    else if (!state.consent && pending[0].initial_grant === true && pending[0].base_revision === await calendarRevision(state)) {
      recovery = await verifyInitialGrantReceipt(client, owner, pending[0]);
      const events = await client.asServiceRole.entities.UserHealthConsentEvent.filter({ user_id: owner }, 'id', 1, 0, ['id']);
      if (!Array.isArray(events) || events.length) fail('CONSENT_STATE_CHANGED', 409);
    }
  }
  let checkedAction = null, observed = false;
  const markObserved = operation => { observed = true; observePendingPeriod?.(operation); };
  if (evidence) {
    if (consent) checkedAction = await calendarActionStatus(client, body, state, evidence, markObserved);
    else if (recovery?.action_id === body.action_id && recovery.revision === body.revision) checkedAction = { ...recovery, status: 'PENDING' };
    else checkedAction = { action_id: body.action_id, status: evidence.receipt ? 'CONFLICT' : 'ABSENT' };
  }
  // The native writer can finalize *only* a result already present. A fresh
  // app opening lost its local action ID, so verify the sole owner's intent too.
  if (!evidence && body.action === 'read' && consent && recovery && client.shinkaAssertCalendarOwner) {
    await calendarActionStatus(client, recovery, state, { receipt: pending[0], pending }, markObserved);
  }
  const completion = observed && client.shinkaAssertCalendarOwner && recovery ? { observedRevision: await calendarRevision(state) } : {};
  const pendingReview = pending.length > 0;
  if (body.action !== 'read' && pendingReview) fail('CALENDAR_ACTION_CONFLICT', 409);
  const month = body.month || today.slice(0, 7);
  // A verified PENDING receipt has independent, frozen base/result evidence.
  // Its Check needs health/revision proof, but no predictions or month projection.
  const compactPending = statusOnly && consent && checkedAction?.status === 'PENDING';
  const compactAbsent = statusOnly && body.checked_absence === true && consent && checkedAction?.status === 'ABSENT' &&
    !pendingReview && await calendarRevision(state) === body.revision;
  // For a full native response, ownerAccess below supplies the fresh domain
  // confirmation after the second data observation and the journal checks.
  if (statusOnly && !compactPending && !compactAbsent) state = await reader.repeatObservation(state);
  if (native) {
    const final = await reader.ownerAccess();
    if (['profile', 'consent', 'jobs', 'events'].some(key => JSON.stringify(final[key]) !== JSON.stringify(state[key]))) fail('CONSENT_STATE_CHANGED', 403);
  }
  if (compactPending) return { ...pendingCalendarStatus(recovery, today, month), ...completion };
  if (compactAbsent) return absentCalendarStatus(body, today, month);
  // An ordinary admitted read can project the nearest months from this same
  // snapshot. Checked receipts and mutations keep their original envelope.
  const previewMonths = native && body.action === 'read' && !body.action_id && consent && !pendingReview &&
    month >= FIRST_CALENDAR_MONTH && month <= LAST_CALENDAR_MONTH ? adjacentCalendarMonths(month) : [];
  let calculation = { predictions: [], phases: [], observations: [], estimate: null, coverageEnd: null };
  let calculationError = null;
  if (consent) {
    validateCalendarHealth(state, owner);
    const phaseMonths = body.action === 'read' && month >= FIRST_CALENDAR_MONTH && month <= LAST_CALENDAR_MONTH
      ? [month, ...previewMonths].sort() : null;
    try { calculation = calculateCalendar({ periods: state.periods, settings: state.settings, today, phaseMonths, forecastCycles: CALENDAR_FORECAST_CYCLES }); }
    catch (error) {
      if (!(error instanceof InternalError) || !['CALENDAR_HISTORY_LIMIT', 'CALENDAR_FUTURE_RECORD'].includes(error.code)) throw error;
      calculationError = error.code;
    }
  }
  return {
    state: consent ? 'READY' : 'CONSENT_REQUIRED', today, timezone,
    ...(native ? { supportsCheckedAbsence: true } : {}),
    revision: await calendarRevision(state), writable: writable && !pendingReview, calculationError,
    calculationNotice: calculation.estimate?.length === null ? 'CYCLE_ESTIMATE_UNAVAILABLE' : null,
    mutationConfirmed: body.action !== 'read',
    ...(checkedAction ? { checkedAction } : {}),
    // Derived display is calculated from confirmed observations, not advertised
    // as an already persisted phase cache or a transactionally isolated read.
    ...calendarMonthView(consent ? state.periods : [], state.settings, calculation, month),
    ...(previewMonths.length && !calculationError ? { projectionOwner: owner, adjacentMonths: previewMonths.map(key => {
      const { starts, recordedDays, predictedDays } = calendarMonthView(state.periods, state.settings, calculation, key);
      return { month: key, starts, recordedDays, predictedDays };
    }) } : {}),
    pendingReview, ...completion,
    ...(recovery ? { recovery } : {}),
    ...(pendingReview ? { predictedDays: [], calculationError: 'CALENDAR_PENDING_REVIEW' } : {}),
    hasPeriods: consent && state.periods.length > 0,
  };
}
export async function handleCalendarRequest(req, createClient, dependencies = {}) {
  const started = Date.now(), reads = dependencies.reads || createCalendarReadContext();
  let stage = 'CALENDAR_READ';
  try {
    if (req.method !== 'POST') fail('METHOD_NOT_ALLOWED', 405);
    const body = await readBoundedJson(req, 2000, fail);
    if (body.action !== 'read') stage = 'CALENDAR_WRITE';
    if (dependencies.native) reads.traceAction?.(body.action === 'read' && body.action_id ? 'check' : body.action === 'check' ? null : body.action);
    const value = await calendarOperation(createClient(req, reads), body, { ...dependencies, observePendingPeriod: reads.observePendingPeriod,
      stage: name => { stage = name; reads.stage(name); } });
    const response = Response.json(value, { headers: { 'X-Shinka-Calendar-Version': CALENDAR_BACKEND_VERSION, 'Cache-Control': 'no-store' } });
    reads.reportMutation?.({ httpStatus: response.status, confirmed: value.mutationConfirmed === true });
    return response;
  } catch (error) {
    reads.close();
    const response = productFailureResponse(error, 'CALENDAR_OPERATION_FAILED', 500, stage, started, { rateLimited: true, requestId: reads.requestId, retryDelay: reads.retryDelay(), retryScope: 'CALENDAR_BACKEND' });
    const safe = await response.clone().json();
    reads.reportFailure(stage, safe.error_code, safe.diagnostic);
    reads.reportMutation?.({ httpStatus: response.status, diagnostic: safe.diagnostic, retryAfterMs: safe.retry_after_ms });
    response.headers.set('X-Shinka-Calendar-Version', CALENDAR_BACKEND_VERSION);
    response.headers.set('Cache-Control', 'no-store');
    return response;
  } finally { reads.close(); }
}