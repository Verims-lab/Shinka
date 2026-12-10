import { InternalError } from './internalAuthorization.js';

// Explicit, bounded warm-worker coalescing only. No distributed lock, receipt,
// transaction or durable ownership is implied. Only pending requests are held.
export function createOnboardingCycleGate(limit = 256) {
  const pending = new Map();
  return {
    run(owner, requestKey, work, confirm = null) {
      let entry = pending.get(owner);
      if (entry && entry.requestKey !== requestKey) throw new InternalError('ACTION_CONFLICT', 409);
      if (!entry) {
        if (pending.size >= limit) throw new InternalError('ONBOARDING_BUSY', 503);
        entry = { requestKey, work: Promise.resolve().then(work), callers: 0, sharedResult: null };
        pending.set(owner, entry);
      }
      // Basic callers (including privacy) share their exact pending Promise.
      // Cycle callers each retain a slot until their own verification settles.
      if (!confirm && entry.sharedResult) return entry.sharedResult;
      entry.callers++;
      const result = (confirm ? entry.work.then(confirm) : entry.work).finally(() => {
        if (--entry.callers === 0) pending.delete(owner);
      });
      if (!confirm) entry.sharedResult = result;
      return result;
    },
  };
}
export const onboardingCycleGate = createOnboardingCycleGate();
