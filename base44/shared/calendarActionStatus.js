import { InternalError } from './internalAuthorization.js';
import { calendarRevision } from './calendarState.js';
import { calendarRecoveryIntent } from './nativeCalendarRecovery.js';
import { calendarHistoryMatches } from './calendarReceiptHistory.js';

/**
 * @typedef {Partial<Record<'starts'|'recordedDays'|'predictedDays'|'revision'|'hasPeriods'|'coverageEnd'|'calculationError'|'calculationNotice', never>>} NoMonthProjection
 * @typedef {ReturnType<typeof calendarRecoveryIntent>} RecoveryIntent
 */
/**
 * @param {RecoveryIntent} recovery
 * @param {string} today
 * @param {string} month
 * @returns {NoMonthProjection & {view:'RECEIPT_STATUS', state:'READY', today:string, month:string, recovery:RecoveryIntent,
 *   checkedAction:RecoveryIntent & {status:'PENDING'}, writable:false, pendingReview:true, mutationConfirmed:false}}
 */
export function pendingCalendarStatus(recovery, today, month) {
  return { view: 'RECEIPT_STATUS', state: 'READY', today, month, recovery, checkedAction: { ...recovery, status: 'PENDING' },
    writable: false, pendingReview: true, mutationConfirmed: false };
}

/**
 * Only used after a fresh, owner-authorized health revision matches the immutable
 * local intent and the journal contains neither its receipt nor a competing intent.
 * @returns {NoMonthProjection & {view:'RECEIPT_STATUS', state:'READY', today:string, month:string,
 *   checkedAction:{action_id:string, revision:string, status:'ABSENT'}, recovery?:never,
 *   writable:true, pendingReview:false, mutationConfirmed:false}}
 */
export function absentCalendarStatus(body, today, month) {
  return { view: 'RECEIPT_STATUS', state: 'READY', today, month,
    checkedAction: { action_id: body.action_id, revision: body.revision, status: 'ABSENT' },
    writable: true, pendingReview: false, mutationConfirmed: false };
}

// Receipt evidence is owner-scoped and checked against the freshly admitted
// snapshot. This read never finishes a receipt or changes a period/consent.
export const calendarResultMatches = (state, intent) => intent.operation === 'delete'
  ? !state.periods.some(row => row.id === intent.period_id)
  : state.periods.filter(row => row.period_start_date === intent.desired_date &&
    (intent.operation === 'add' || row.id === intent.period_id)).length === 1;

// Shared by readonly status and explicit completion: a same-date row alone is
// not enough when the rest of the confirmed health revision has changed.
export async function calendarResultRevisionMatches(state, receipt) {
  if (!calendarResultMatches(state, receipt)) return false;
  if (receipt.initial_grant) return state.consent?.consent_status === 'GRANTED' && state.consent.granted_at === receipt.grant_at && state.periods.length === 1 && !state.settings;
  const periods = state.periods.map(row => ({ ...row }));
  if (receipt.operation === 'add') periods.splice(periods.findIndex(row => row.period_start_date === receipt.desired_date), 1);
  else if (receipt.operation === 'edit') periods.find(row => row.id === receipt.period_id).period_start_date = receipt.previous_date;
  else {
    if (!receipt.previous_date) return false;
    periods.push({ id: receipt.period_id, user_id: receipt.user_id, period_start_date: receipt.previous_date });
  }
  return await calendarRevision({ ...state, periods }) === receipt.base_revision;
}

// A status read needs both the named receipt and any owner's competing pending
// work. One bounded observation avoids two queries for the same pending row.
export async function readCalendarActionEvidence(client, owner, actionId) {
  const rows = await client.asServiceRole.entities.UserCalendarAction.filter({
    user_id: owner, $or: [{ action_id: actionId }, { status: 'PENDING' }],
  }, 'id', 4);
  if (!Array.isArray(rows) || rows.length >= 4 || rows.some(row => row.user_id !== owner ||
    (row.action_id !== actionId && row.status !== 'PENDING'))) throw new InternalError('CALENDAR_ACTION_CONFLICT', 409);
  const named = rows.filter(row => row.action_id === actionId);
  if (named.length > 1) throw new InternalError('CALENDAR_ACTION_CONFLICT', 409);
  return { receipt: named[0], pending: rows.filter(row => row.status === 'PENDING') };
}

export async function calendarActionStatus(client, body, state, { receipt, pending }, observePendingPeriod = (_operation) => {}) {
  const result = { action_id: body.action_id, status: 'ABSENT' };
  if (!receipt) return result;
  if (receipt.base_revision !== body.revision || !['add','edit','delete'].includes(receipt.operation)) return { ...result, status: 'CONFLICT' };
  const intent = calendarRecoveryIntent(receipt);
  const revision = await calendarRevision(state), matches = calendarResultMatches(state, receipt);
  const confirmed = receipt.status === 'APPLIED' && receipt.result_revision === revision && matches;
  const verifiedResult = matches && await calendarResultRevisionMatches(state, receipt);
  const partialGrant = receipt.initial_grant === true && state.consent?.granted_at === receipt.grant_at && state.periods.length === 0 && !state.settings;
  const resumable = receipt.status === 'PENDING' && pending.length === 1 && pending[0].id === receipt.id &&
    (receipt.base_revision === revision || verifiedResult || partialGrant) &&
    await calendarHistoryMatches(client.asServiceRole.entities.UserCalendarAction, receipt, state);
  // Use the existing matched result and immutable receipt proof. Never infer a
  // committed write from a pending receipt or an incomplete consent grant.
  if (resumable && verifiedResult) observePendingPeriod(receipt.operation);
  return { ...intent, status: confirmed ? 'APPLIED' : resumable ? 'PENDING' : 'CONFLICT' };
}