import { productTransport, productReadError, productPrivacyError } from './productReadTransport';
import { base44 } from '@/api/base44Client';
import { isCalendarDate } from '../../base44/shared/onboardingValidation.js';
import { adjacentCalendarMonths } from '../../base44/shared/calendarMonth.js';
const SAFE_CODES = new Set([
  'TEST_LIFECYCLE_UNAVAILABLE', 'OWNER_REQUIRED', 'ONBOARDING_RESTART_REQUIRED', 'ACCOUNT_DELETION_IN_PROGRESS', 'TEST_LIFECYCLE_CONFLICT', 'TEST_OPERATION_BUSY',
  'CALENDAR_PENDING_REVIEW', 'CALENDAR_ACTION_CONFLICT', 'CALENDAR_WRITE_UNCONFIRMED', 'MAINTENANCE_WRITE_PAUSED', 'CONSENT_WRITE_UNCONFIRMED',
  'AUTH_REQUIRED', 'ACTIVE_ACCOUNT_REQUIRED', 'HEALTH_CONSENT_REQUIRED', 'HEALTH_DELETION_PENDING', 'HEALTH_DELETION_UNCONFIRMED',
  'CONSENT_STATE_CHANGED', 'CONSENT_TIMESTAMP_INVALID', 'CONSENT_EVENT_UNCONFIRMED', 'CONSENT_VERSION_CONFLICT',
  'CALENDAR_ATOMIC_CAPABILITY_REQUIRED', 'CALENDAR_STATE_CHANGED', 'CALENDAR_DATA_CONFLICT', 'CALENDAR_READ_FAILED',
  'CALENDAR_HISTORY_LIMIT', 'CALENDAR_READBACK_CONFLICT', 'CALENDAR_OPERATION_FAILED', 'CALENDAR_MONTH_INVALID',
  'PERIOD_DATE_REQUIRED', 'PERIOD_DATE_INVALID', 'PERIOD_START_FUTURE', 'PERIOD_DUPLICATE', 'PERIOD_CONFLICT',
  'PERIOD_NOT_FOUND', 'CYCLE_RANGE_DECISION_REQUIRED', 'WRITE_CONFLICT', 'ACTION_CONFLICT', 'DUPLICATE_OWNER_STATE',
  'CALENDAR_ACTION_INVALID', 'INVALID_REQUEST',
]);
export const isCalendarPrivacyError = productPrivacyError;
const belongsToMonth = (day, month) => isCalendarDate(day) && day.slice(0, 7) === month;
const validMonthProjection = view => !!view && isCalendarDate(view.month + '-01') &&
  Array.isArray(view.starts) && view.starts.length <= 31 && view.starts.every(row =>
    typeof row?.id === 'string' && row.id.length > 0 && belongsToMonth(row.date, view.month)) &&
  [view.recordedDays, view.predictedDays].every(days => Array.isArray(days) && days.length <= 31 &&
    days.every(day => belongsToMonth(day, view.month)));
function validAdjacentMonths(value, action, payload) {
  if (value.adjacentMonths === undefined && value.projectionOwner === undefined) return true;
  if (action !== 'read' || payload.action_id || value.state !== 'READY' || value.pendingReview !== false ||
      value.recovery || value.checkedAction || value.calculationError || value.mutationConfirmed !== false ||
      typeof value.projectionOwner !== 'string' || !value.projectionOwner || !Array.isArray(value.adjacentMonths)) return false;
  const allowed = adjacentCalendarMonths(value.month);
  return value.adjacentMonths.length === allowed.length && value.adjacentMonths.every((view, i) =>
    validMonthProjection(view) && view.month === allowed[i] &&
    Object.keys(view).every(key => ['month','starts','recordedDays','predictedDays'].includes(key)) &&
    (!value.calculationNotice || view.predictedDays.length === 0));
}
// A successful transport alone never confirms the requested visible observation.
export function assertCalendarMutation(action, payload, value) {
  if (action === 'read') return;
  const fail = () => { throw Object.assign(new Error(), { code: 'CALENDAR_READBACK_CONFLICT' }); };
  if (value?.mutationConfirmed !== true || value.state !== 'READY' || value.pendingReview || value.recovery) fail();
  if (action === 'delete' && value.starts?.some(row => row.id === payload.period_id)) fail();
  if (['add', 'edit'].includes(action) && payload.date?.slice(0, 7) === value.month) {
    const matches = value.starts?.filter(row => row.date === payload.date);
    if (matches?.length !== 1 || !matches[0].id || (action === 'edit' && matches[0].id !== payload.period_id) ||
        value.starts.filter(row => row.id === matches[0].id).length !== 1) fail();
  }
}
/** @param {string} action @param {any} payload @param {any} client @param {any} timers @param {any} options */
export async function calendarRequest(action, payload = {}, client = base44, timers = undefined, options = {}) {
  let timezone = null;
  try { timezone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* backend fallback */ }
  const response = await productTransport(() => client.functions.invoke('calendar', { ...payload, action, timezone }),
    { ...options, readOnly: action === 'read', accepts: code => SAFE_CODES.has(code), fallback: 'CALENDAR_OPERATION_FAILED', stage: action === 'read' ? 'CALENDAR_READ' : 'CALENDAR_WRITE', timers })
    .catch(error => {
      const d = error?.diagnostic;
      // A local timeout is not a server cancellation or evidence of no write.
      if (['add', 'edit'].includes(action) && d?.code === 'TIMEOUT' && d.httpStatus === null) {
        console.info('SHINKA_CALENDAR_CLIENT_TIMEOUT', { operation: action, durationMs: d.durationMs, verification: 'UNKNOWN' });
      }
      throw error;
    });
  try {
    const value = response?.data;
    if (value?.observedRevision !== undefined && (action !== 'read' || value.state !== 'READY' ||
        value.pendingReview !== true || value.writable !== false || !value.recovery || value.mutationConfirmed !== false ||
        typeof value.observedRevision !== 'string' || !/^[a-f0-9]{64}$/.test(value.observedRevision) ||
        (value.checkedAction && value.checkedAction.status !== 'PENDING') ||
        (value.view !== 'RECEIPT_STATUS' && value.revision !== value.observedRevision))) throw { code: 'CALENDAR_READBACK_CONFLICT' };
    if (value?.view === 'RECEIPT_STATUS') {
      const checked = value.checkedAction, recovery = value.recovery;
      const invalid = () => { throw Object.assign(new Error(), { code: 'CALENDAR_READBACK_CONFLICT' }); };
      if (action !== 'read' || payload.status_only !== true || value.state !== 'READY' ||
        value.mutationConfirmed !== false || !isCalendarDate(value.today) || !isCalendarDate(`${value.month}-01`) ||
        (payload.month && value.month !== payload.month) || !checked || !/^[a-zA-Z0-9_-]{16,80}$/.test(checked.action_id) ||
        !/^[a-f0-9]{64}$/.test(checked.revision) || checked.action_id !== payload.action_id || checked.revision !== payload.revision) invalid();
      if (checked.status === 'ABSENT') {
        if (payload.checked_absence !== true || value.pendingReview !== false || value.writable !== true || recovery != null ||
          Object.keys(checked).some(key => !['status','action_id','revision'].includes(key))) invalid();
      } else if (checked.status !== 'PENDING' || value.pendingReview !== true || value.writable !== false || !recovery ||
        !['add','edit','delete'].includes(checked.operation) || !isCalendarDate(checked.date) ||
        (checked.operation !== 'add' && (typeof checked.period_id !== 'string' || !checked.period_id)) ||
        ['action_id','revision','operation','date','period_id'].some(key => recovery[key] !== checked[key])) invalid();
      return value;
    }
    if (!['READY', 'CONSENT_REQUIRED', 'RECOVERY_REQUIRED'].includes(value?.state) || !isCalendarDate(value.today) || !validMonthProjection(value) ||
      typeof value.revision !== 'string' || !/^[a-f0-9]{64}$/.test(value.revision) || typeof value.writable !== 'boolean' ||
      !validAdjacentMonths(value, action, payload) ||
      (value.calculationNotice != null && value.calculationNotice !== 'CYCLE_ESTIMATE_UNAVAILABLE') ||
      (value.calculationNotice && (value.predictedDays.length || value.state !== 'READY')) ||
      (value.recovery != null && (typeof value.recovery.action_id !== 'string' || !/^[a-zA-Z0-9_-]{16,80}$/.test(value.recovery.action_id) || !/^[a-f0-9]{64}$/.test(value.recovery.revision) || !isCalendarDate(value.recovery.date) || !['add','edit','delete'].includes(value.recovery.operation) || (value.recovery.operation !== 'add' && (typeof value.recovery.period_id !== 'string' || !value.recovery.period_id)))) ||
      (value.state === 'RECOVERY_REQUIRED' && (!value.recovery || value.writable || value.starts.length || value.recordedDays.length || value.predictedDays.length)) ||
      (value.pendingReview === true && value.predictedDays.length > 0) ||
      (value.checkedAction != null && (value.checkedAction.action_id !== payload.action_id || !['ABSENT','PENDING','APPLIED','CONFLICT'].includes(value.checkedAction.status) ||
        (['PENDING','APPLIED'].includes(value.checkedAction.status) && (!['add','edit','delete'].includes(value.checkedAction.operation) ||
          value.checkedAction.revision !== payload.revision || !isCalendarDate(value.checkedAction.date) ||
          (value.checkedAction.operation !== 'add' && !value.checkedAction.period_id))))) ||
      (action === 'read' && payload.action_id && value.state !== 'CONSENT_REQUIRED' && !value.checkedAction) ||
      (payload.month && value.month !== payload.month) ||
      (value.state === 'CONSENT_REQUIRED' && (value.starts.length || value.recordedDays.length || value.predictedDays.length)) ||
      (action !== 'read' && value.mutationConfirmed !== true)) throw Object.assign(new Error(), { code: 'CALENDAR_READBACK_CONFLICT' });
    assertCalendarMutation(action, payload, value);
    return value;
  } catch (error) {
    throw productReadError(error, code => SAFE_CODES.has(code), 'CALENDAR_READBACK_CONFLICT', action === 'read' ? 'CALENDAR_READ' : 'CALENDAR_WRITE', null);
  }
}
export const calendarInvoke = (action, payload, options) => calendarRequest(action, payload, base44, undefined, options);