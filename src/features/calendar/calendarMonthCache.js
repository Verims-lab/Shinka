import { isCalendarDate } from '../../../base44/shared/onboardingValidation.js';

const REUSE_MS = 30000;
const MONTH_LIMIT = 9;

// One instance for one admitted screen and owner. Cached projections never
// supply write authority. A server revision/day/zone change discards the set.
export function createCalendarMonthCache(owner, now) {
  const entries = new Map();
  let stamp = null;
  const clear = () => { stamp = null; entries.clear(); };
  return {
    clear,
    record(value, observedAt) {
      if (!owner || value.projectionOwner !== owner || value.state !== 'READY' || value.pendingReview !== false ||
          value.recovery || value.checkedAction || value.calculationError || !isCalendarDate(value.today) ||
          !/^[a-f0-9]{64}$/.test(value.revision)) {
        clear();
        return;
      }
      const version = JSON.stringify([value.revision, value.today, value.timezone]);
      if (version !== stamp) { clear(); stamp = version; }
      const { adjacentMonths = [], ...primary } = value;
      for (const bare of [primary, ...adjacentMonths]) {
        const month = bare.month;
        entries.delete(month);
        entries.set(month, { observedAt, value: { ...primary, ...bare, writable: false } });
      }
      while (entries.size > MONTH_LIMIT) entries.delete(entries.keys().next().value);
    },
    get(month) {
      const entry = entries.get(month);
      if (!entry) return null;
      const age = now() - entry.observedAt;
      if (age >= 0 && age < REUSE_MS) return entry.value;
      entries.delete(month);
      return null;
    },
  };
}
