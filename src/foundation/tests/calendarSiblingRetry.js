import { createCalendarReadContext } from '../../../base44/shared/calendarReadContext.js';
import { productFailureResponse } from '../../../base44/shared/productReadDiagnostics.js';
import { check, rejects } from './dataModelTests';
import { createTestClock, testEventTurn } from './testClock';

const limited = seconds => ({ response: { status: 429, headers: { 'retry-after': String(seconds) } } });

// Hold one of the two original SDK reads in flight while its sibling starts
// waiting. A later response can extend the shared window in either order.
export async function checkCalendarSiblingRetry(context = {}) {
  for (const [firstHint, lateHint] of [[0, 11], [11, 0], [1, 20]]) {
    const clock = createTestClock(context);
    const ctx = createCalendarReadContext({
      now: clock.now, sleep: ms => new Promise(resolve => clock.timers.set(resolve, ms)), emit() {},
    });
    let release = () => {};
    const gate = new Promise(resolve => { release = () => resolve(undefined); });
    const attempts = [];
    const read = (entity, hint, hold = false) => {
      let first = true;
      return ctx.invoke(entity, 'filter', async () => {
        attempts.push(clock.now());
        if (!first) return [];
        first = false;
        if (hold) await gate;
        throw limited(hint);
      }, true);
    };
    const results = Promise.allSettled([read('UserPeriodRecord', firstHint), read('UserCycleSettings', lateHint, true)]);
    try {
      await clock.advance(100);
      release();
      await testEventTurn(context.signal);
      const expiry = Math.max(firstHint * 1000, 100 + lateHint * 1000);
      const delay = expiry - clock.now();
      check(ctx.retryDelay() === delay);
      let fresh = 0;
      for (const [method, readOnly] of [['filter', true], ['updateMany', false]]) {
        await rejects(() => ctx.invoke('UserPeriodRecord', method, async () => { fresh++; }, readOnly), 'RATE_LIMITED');
      }
      check(fresh === 0, 'new reads or writes dispatched before the shared deadline');
      // An earlier failure with a shorter SDK header must not shorten the
      // remaining Retry-After returned to the Calendar user.
      const response = productFailureResponse(limited(0), 'CALENDAR_OPERATION_FAILED', 500, 'CALENDAR_PREFLIGHT', Date.now(),
        { rateLimited: true, retryDelay: ctx.retryDelay(), retryScope: 'CALENDAR_BACKEND' });
      check(response.status === 429 && response.headers.get('retry-after') === String(Math.ceil(delay / 1000)) && (await response.json()).retry_after_ms === delay);
      if (expiry > 17000) {
        await clock.advance(1000);
        check((await results).every(item => item.status === 'rejected') && attempts.length === 2 && clock.pending() === 0, 'a sibling retried outside the request budget');
      } else {
        await clock.advance(delay - 1);
        check(attempts.length === 2, 'a sibling ignored the longer provider wait');
        await clock.advance(1);
        check((await results).every(item => item.status === 'fulfilled') && attempts.join() === [0, 0, expiry, expiry].join());
        check(fresh === 0 && clock.pending() === 0, 'a refused write ran when the cooldown expired');
      }
    } finally { release(); ctx.close(); clock.dispose(); }
  }
}
