import { calendarRevision } from './calendarState.js';
import { hashToolValue } from './adminTestPolicy.js';
import { isCalendarDate } from './onboardingValidation.js';
import { CALENDAR_HISTORY_LIMIT } from './calendarCalculation.js';
import { calendarDayNumber } from './dailySelection.js';

const isDigest = value => typeof value === 'string' && /^[a-f0-9]{64}$/.test(value);
// started_at originates from the operation's toISOString(). A storage layer
// may reserialize that instant with an explicit offset or extra fractional
// digits. Compare at full precision; native metadata is never an input.
function businessInstant(value) {
  if (typeof value !== 'string') return null;
  const parts = /^(\d{4}-\d{2}-\d{2})T((?:[01]\d|2[0-3]):[0-5]\d:[0-5]\d)(?:\.(\d{1,9}))?(Z|[+-](?:[01]\d|2[0-3]):[0-5]\d)$/.exec(value);
  if (!parts || !isCalendarDate(parts[1]) || parts[4] === '-00:00') return null;
  const instant = new Date(`${parts[1]}T${parts[2]}${parts[4]}`);
  if (!Number.isFinite(instant.getTime())) return null;
  const wholeSecond = instant.toISOString();
  if (wholeSecond.length !== 24) return null;
  return `${wholeSecond.slice(0, 19)}.${(parts[3] || '').padEnd(9, '0')}Z`;
}

async function originalBusinessIntent(row) {
  const fields = [row.operation, row.period_id ?? null, row.desired_date ?? null];
  if (row.fingerprint === await hashToolValue([...fields, false])) return true;
  return row.operation === 'add' && row.fingerprint === await hashToolValue([...fields, true]);
}

// Earlier 094 receipts did not store a peer witness. Only accept an independently
// reproducible closed cycle for a distinct retired native period. Both date
// order and the recorded hashes must agree; time alone never retires a rival.
export async function provesRetiredPeriodCycle(journal, receipt, first, state, fields) {
  const issuedAt = businessInstant(receipt.started_at);
  if (!state || receipt.initial_grant !== false || receipt.operation !== 'add' || receipt.period_id != null || !issuedAt ||
    !isDigest(receipt.fingerprint) || !isCalendarDate(receipt.desired_date) || !await originalBusinessIntent(receipt)) return false;
  const owner = receipt.user_id;
  const seen = new Set([receipt.action_id]);
  const completed = async (row, after = '') => {
    const at = businessInstant(row?.started_at);
    return !!at && at > after && at < issuedAt && !!row.id && /^[a-zA-Z0-9_-]{16,80}$/.test(row.action_id) && !seen.has(row.action_id) &&
      row.user_id === owner && row.initial_grant === false && row.status === 'APPLIED' && isDigest(row.result_revision) && await originalBusinessIntent(row);
  };
  if (!await completed(first) || first.operation !== 'add' || first.period_id != null || first.base_revision !== receipt.base_revision ||
    !isCalendarDate(first.desired_date) || first.result_revision === first.base_revision) return false;
  const successor = async prior => {
    seen.add(prior.action_id);
    const rows = await journal.filter({ user_id: owner, base_revision: prior.result_revision, status: { $ne: 'CANCELLED' } }, 'id', 2, 0, fields);
    if (!Array.isArray(rows) || rows.length !== 1) return null;
    const next = rows[0];
    return await completed(next, businessInstant(prior.started_at)) && next.base_revision === prior.result_revision ? next : null;
  };
  let base = state;
  if (await calendarRevision(base) !== receipt.base_revision) {
    const matching = state.periods.filter(row => row.period_start_date === receipt.desired_date);
    if (matching.length !== 1) return false;
    base = { ...state, periods: state.periods.filter(row => row.id !== matching[0].id) };
    if (await calendarRevision(base) !== receipt.base_revision) return false;
  }
  const next = await successor(first);
  const periodId = next?.period_id;
  if (typeof periodId !== 'string' || !periodId || periodId.length > 200 ||
    state.periods.some(row => row.id === periodId) || next.previous_date !== first.desired_date) return false;
  const revisionWithRetiredPeriod = date => {
    if (base.periods.length >= CALENDAR_HISTORY_LIMIT || base.periods.some(row =>
      Math.abs(calendarDayNumber(row.period_start_date) - calendarDayNumber(date)) < 15)) return null;
    return calendarRevision({ ...base, periods: [...base.periods, { id: periodId, user_id: owner, period_start_date: date }] });
  };
  if (await revisionWithRetiredPeriod(first.desired_date) !== first.result_revision) return false;
  let last = next;
  if (next.operation === 'edit') {
    if (!isCalendarDate(next.desired_date) || next.previous_date === next.desired_date ||
      await revisionWithRetiredPeriod(next.desired_date) !== next.result_revision) return false;
    last = await successor(next);
    if (!last || last.previous_date !== next.desired_date) return false;
  }
  return last.operation === 'delete' && last.period_id === periodId && last.desired_date == null &&
    last.result_revision === receipt.base_revision;
}
