import { InternalError } from './internalAuthorization.js';

const conflict = () => { throw new InternalError('DAILY_READBACK_CONFLICT', 409); };
const valid = day => typeof day === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(day) &&
  Number.isFinite(Date.parse(day)) && new Date(day).toISOString().slice(0, 10) === day;

// Only a single pre-existing, independently admitted profile can arbitrate.
// Keep three local dates to cover zone changes. A stale worker cannot roll
// the window back. Never release an uncertain dispatch or auto-replay create.
export async function claimDaily(profileStore, owner, profile, day, onDispatch) {
  if (typeof owner !== 'string' || !owner || !profile?.id || profile.user_id !== owner ||
      profile.account_status !== 'ACTIVE' || !valid(day)) conflict();
  const previous = profile.daily_claims ?? null;
  if (previous !== null && (typeof previous !== 'string' || previous.length > 32)) conflict();
  const days = previous === null ? [] : previous.split(',');
  if (days.some((value, i) => !valid(value) || (i > 0 && days[i - 1] >= value))) conflict();
  if (days.includes(day) || (days.length === 3 && day < days[0])) return false;
  const next = [...days, day].sort().slice(-3).join(',');
  // A plain id and the observed old value are both essential. A natural-key
  // upsert cannot serialize first insertion. No transaction with the daily row.
  onDispatch();
  const result = await profileStore.updateMany(
    { id: profile.id, user_id: owner, account_status: 'ACTIVE', daily_claims: previous },
    { $set: { daily_claims: next } },
  );
  if (result?.success !== true || result.has_more !== false || ![0, 1].includes(result.updated)) conflict();
  return result.updated === 1;
}
