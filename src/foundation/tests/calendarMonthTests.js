import { createCalendarController } from '@/features/calendar/calendarController';
import { check } from './dataModelTests';
import { withTestClock } from './testClock';

const view = month => ({
  state: 'READY', month, today: '2026-12-31', revision: 'a'.repeat(64),
  starts: [{ id: month, date: month + '-03' }],
  recordedDays: [month + '-03', month + '-04'], predictedDays: [month + '-27'],
  writable: true, hasPeriods: true, pendingReview: false,
});

/** @type {import('./testTypes').FoundationTest[]} */
export const CALENDAR_MONTH_TESTS = [
  ['CM01', 'Exactly the latest month is read after five rapid taps and a slow obsolete reply', withTestClock(async clock => {
    const reads = [];
    let release = () => {};
    const c = createCalendarController(async (action, { month }) => {
      check(action === 'read', 'month navigation dispatched a mutation');
      reads.push(month);
      if (month === '2026-11') await new Promise(resolve => { release = () => resolve(undefined); });
      return view(month);
    }, clock.now, clock.timers);
    try {
      await c.load('2026-12');
      c.browseMonth(-1);
      check(c.getSnapshot().month === '2026-11' && c.getSnapshot().loading && reads.length === 1);
      c.chooseDay('2026-11-03');
      await c.submit('add');
      check(!c.getSnapshot().selected && reads.length === 1, 'unconfirmed month was writable');
      await clock.advance(150);
      check(reads.join() === '2026-12,2026-11');
      for (let i = 0; i < 5; i++) c.browseMonth(1);
      check(c.getSnapshot().month === '2027-04');
      await clock.advance(10000);
      check(reads.length === 2, 'overlapping request while the first month read was held');
      release();
      await clock.advance(0);
      check(reads.join() === '2026-12,2026-11,2027-04' && !c.getSnapshot().loading);
      const { month, value } = c.getSnapshot();
      check(month === '2027-04' && value.month === month && value.starts[0].date === '2027-04-03' &&
        value.recordedDays.includes('2027-04-04') && value.predictedDays.includes('2027-04-27'));
      for (let i = 0; i < 5; i++) c.browseMonth(-1);
      check(c.getSnapshot().month === '2026-11' && reads.length === 3);
      c.browseMonth(1);
      await clock.advance(149);
      check(reads.length === 3, 'the rapid burst dispatched an intermediate read');
      await clock.advance(1);
      check(reads.join() === '2026-12,2026-11,2027-04,2026-12' && c.getSnapshot().value.month === '2026-12');
    } finally { release(); c.dispose(); }
  })],
  ['CM02', 'A superseded 429 paces the latest month without locking arrows or replaying a failed read', withTestClock(async clock => {
    const reads = [];
    let rejectHeld = () => {}, failNext = false;
    const limited = { code: 'RATE_LIMITED', retryAfterMs: 3000 };
    const c = createCalendarController(async (action, { month }) => {
      check(action === 'read');
      reads.push(month);
      if (month === '2026-11') return new Promise((_, reject) => { rejectHeld = () => reject(limited); });
      if (failNext) { failNext = false; throw limited; }
      return view(month);
    }, clock.now, clock.timers);
    try {
      await c.load('2026-12');
      c.browseMonth(-1);
      await clock.advance(150);
      c.browseMonth(-1);
      rejectHeld();
      await clock.advance(0);
      check(c.getSnapshot().month === '2026-10' && c.getSnapshot().waitingToCheck && !c.getSnapshot().refreshError);
      c.browseMonth(-1);
      await clock.advance(2999);
      check(reads.length === 2 && c.getSnapshot().month === '2026-09');
      await clock.advance(1);
      check(reads.join() === '2026-12,2026-11,2026-09' && !c.getSnapshot().waitingToCheck);
      failNext = true;
      await c.refresh();
      check(c.getSnapshot().viewStale && c.getSnapshot().refreshError === 'RATE_LIMITED');
      await clock.advance(3000);
      check(reads.length === 4 && !c.getSnapshot().waitingToCheck, 'cooldown replayed a failed read');
    } finally { rejectHeld(); c.dispose(); }
  })],
  ['CM03', 'Offline and hidden navigation retain only the latest view; privacy seals pending month reads', withTestClock(async clock => {
    const reads = [];
    let visible = true, hold = false, release = () => {};
    const c = createCalendarController(async (action, { month }) => {
      check(action === 'read');
      reads.push(month);
      if (hold) await new Promise(resolve => { release = () => resolve(undefined); });
      return view(month);
    }, clock.now, clock.timers, () => visible);
    try {
      await c.load('2026-12');
      c.connectionLost();
      c.browseMonth(-1);
      c.browseMonth(-1);
      await clock.advance(1000);
      check(c.getSnapshot().month === '2026-10' && c.getSnapshot().refreshError === 'NETWORK' && reads.length === 1);
      visible = false;
      c.connectionRestored();
      await c.refresh({ background: true });
      check(reads.length === 1, 'hidden Calendar flushed a queued read');
      visible = true;
      await c.refresh({ background: true });
      await clock.advance(0);
      check(reads.join() === '2026-12,2026-10' && c.getSnapshot().value.month === '2026-10');
      hold = true;
      c.browseMonth(-1);
      await clock.advance(150);
      c.browseMonth(-1);
      c.endSession();
      release();
      await clock.advance(1000);
      check(reads.length === 3 && c.getSnapshot().value === null, 'obsolete owner scope revealed a late result');
    } finally { release(); c.dispose(); }
  })],
  ['CM05', 'A write confirmed during month navigation keeps its one success notice and verifies the chosen month', withTestClock(async clock => {
    const calls = [];
    let finish = () => {};
    const c = createCalendarController(async (action, payload) => {
      calls.push([action, payload.month]);
      if (action === 'read') return view(payload.month);
      const result = view(payload.month);
      await new Promise(resolve => { finish = () => resolve(undefined); });
      return { ...result, mutationConfirmed: true, starts: [...result.starts, { id: 'confirmed', date: payload.date }] };
    }, clock.now, clock.timers);
    try {
      await c.load('2026-12');
      c.chooseDay('2026-12-19');
      const saving = c.submit('add');
      c.browseMonth(-1);
      await clock.advance(500);
      check(c.getSnapshot().month === '2026-11' && calls.length === 2);
      finish();
      await saving;
      await clock.advance(0);
      check(calls.map(row => row.join(':')).join() === 'read:2026-12,add:2026-12,read:2026-11');
      check(c.getSnapshot().value.month === '2026-11' && c.getSnapshot().success === 'saved',
        'the verified write replaced the chosen month or lost its feedback');
      await clock.advance(3999);
      check(c.getSnapshot().success === 'saved');
      await clock.advance(1);
      check(!c.getSnapshot().success && calls.length === 3, 'feedback expiry dispatched work');
    } finally { finish(); c.dispose(); }
  })],
  ['CM04', 'Browsing another month carries the same unresolved write receipt and never dispatches a new write', withTestClock(async clock => {
    const calls = [];
    let pending = null;
    const c = createCalendarController(async (action, payload) => {
      calls.push({ action, ...payload });
      if (action === 'add') {
        pending = { action_id: payload.action_id, revision: payload.revision, date: payload.date, operation: action };
        throw { code: 'CALENDAR_WRITE_UNCONFIRMED' };
      }
      const snapshot = view(payload.month);
      return !pending ? snapshot : { ...snapshot, writable: false, pendingReview: true, recovery: pending, checkedAction: { ...pending, status: 'PENDING' } };
    }, clock.now, clock.timers);
    try {
      await c.load('2026-12');
      c.chooseDay('2026-12-19');
      await c.submit('add');
      const original = c.getSnapshot().pendingOperation;
      c.browseMonth(-1);
      check(c.getSnapshot().pendingOperation === original && c.getSnapshot().month === '2026-11');
      await clock.advance(150);
      c.chooseDay('2026-11-18');
      await c.submit('add');
      check(calls.map(c => c.action).join() === 'read,add,read');
      check(calls[2].month === '2026-11' && calls[2].action_id === original.action_id &&
        calls[2].revision === original.revision && c.getSnapshot().pendingOperation.date === '2026-12-19' &&
        c.getSnapshot().selected === '2026-11-18' && !c.getSnapshot().success);
    } finally { c.dispose(); }
  })],
  ['CM06', 'A failed in-flight November read keeps a later December-to-November choice queued', withTestClock(async clock => {
    for (const [code, retryAfterMs] of /** @type {[string, number][]} */ ([['SERVICE_UNAVAILABLE', 0], ['RATE_LIMITED', 3000], ['TIMEOUT', 0]])) {
      const reads = [];
      let failOld = () => {};
      const c = createCalendarController(async (action, { month }) => {
        check(action === 'read', 'month navigation dispatched a write');
        reads.push(month);
        if (reads.length === 2) return new Promise((_, reject) => {
          failOld = () => reject({ code, retryAfterMs });
        });
        return view(month);
      }, clock.now, clock.timers);
      try {
        await c.load('2026-12');
        c.browseMonth(-1);
        await clock.advance(150);
        c.browseMonth(1);
        c.browseMonth(-1);
        check(c.getSnapshot().month === '2026-11' && c.getSnapshot().loading && reads.length === 2);
        await clock.advance(10000);
        failOld();
        if (retryAfterMs) {
          await clock.advance(retryAfterMs - 1);
          check(reads.length === 2 && c.getSnapshot().loading && c.getSnapshot().waitingToCheck);
          await clock.advance(1);
        } else await clock.advance(0);
        check(reads.join() === '2026-12,2026-11,2026-11', code + ' dropped or duplicated the latest month read');
        const settled = c.getSnapshot();
        check(settled.month === '2026-11' && settled.value.month === '2026-11' &&
          settled.value.starts[0].date === '2026-11-03' && !settled.loading && !settled.refreshError);
        await clock.advance(5000);
        check(reads.length === 3, 'a completed month choice was replayed');
      } finally { failOld(); c.dispose(); }
    }
  })],
  ['CM07', 'A matching in-flight success satisfies a later choice without an extra read', withTestClock(async clock => {
    const reads = [];
    let finish = () => {};
    const c = createCalendarController(async (action, { month }) => {
      check(action === 'read');
      reads.push(month);
      if (month === '2026-11') await new Promise(resolve => { finish = () => resolve(undefined); });
      return view(month);
    }, clock.now, clock.timers);
    try {
      await c.load('2026-12');
      c.browseMonth(-1);
      await clock.advance(150);
      c.browseMonth(1);
      c.browseMonth(-1);
      finish();
      await clock.advance(1000);
      check(reads.join() === '2026-12,2026-11' && c.getSnapshot().value.month === '2026-11');
    } finally { finish(); c.dispose(); }
  })],
  ['CM08', 'Terminal month failure waits for an explicit read and coalesces repeated reload', withTestClock(async clock => {
    const reads = [];
    let releaseReload = () => {};
    const c = createCalendarController(async (action, { month }) => {
      check(action === 'read');
      reads.push(month);
      if (reads.length === 2) throw { code: 'RATE_LIMITED', retryAfterMs: 3000 };
      if (reads.length === 3) await new Promise(resolve => { releaseReload = () => resolve(undefined); });
      return view(month);
    }, clock.now, clock.timers);
    try {
      await c.load('2026-12');
      c.browseMonth(-1);
      await clock.advance(150);
      await c.refresh();
      check(c.getSnapshot().refreshError === 'RATE_LIMITED' && !c.getSnapshot().loading && reads.length === 2);
      await clock.advance(3000);
      check(reads.length === 2 && !c.getSnapshot().waitingToCheck);
      const load = c.refresh();
      const duplicate = c.refresh();
      check(load === duplicate && reads.length === 3 && c.getSnapshot().loading);
      releaseReload();
      await load;
      check(reads.join() === '2026-12,2026-11,2026-11' && c.getSnapshot().value.month === '2026-11' && !c.getSnapshot().refreshError);
    } finally { releaseReload(); c.dispose(); }
  })],
  ['CM09', 'Access loss fences a queued revisit even when a late reply targets the same month', withTestClock(async clock => {
    for (const source of ['session','denied']) {
      const reads = [];
      let settle = () => {};
      const c = createCalendarController(async (action,{month}) => {
        check(action === 'read');
        reads.push(month);
        if (month === '2026-11') await new Promise((resolve,reject) => {
          settle = () => source === 'session' ? resolve(undefined) : reject({ code: 'ACCESS_DENIED' });
        });
        return view(month);
      }, clock.now, clock.timers);
      try {
        await c.load('2026-12');
        c.browseMonth(-1);
        await clock.advance(150);
        c.browseMonth(1);
        c.browseMonth(-1);
        if (source === 'session') c.endSession();
        settle();
        await clock.advance(5000);
        check(!c.getSnapshot().value && reads.join() === '2026-12,2026-11',
          'owner invalidation retained previous records or dispatched a queued read');
        if (source === 'denied') check(c.getSnapshot().error === 'ACCESS_DENIED');
      } finally { settle(); c.dispose(); }
    }
  })],
];
