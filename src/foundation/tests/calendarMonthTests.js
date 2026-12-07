import { createCalendarController } from '@/features/calendar/calendarController';
import { check } from './dataModelTests';
import { withTestClock } from './testClock';
import { nativeFixture } from './nativeFixture';
import { calendarRequest } from '@/services/calendarService';
import { addCalendarDays, calculateCalendar, calendarMonthView } from '../../../base44/shared/calendarCalculation.js';

const view = month => ({
  state: 'READY', month, today: '2026-12-31', revision: 'a'.repeat(64),
  starts: [{ id: month, date: month + '-03' }],
  recordedDays: [month + '-03', month + '-04'], predictedDays: [month + '-27'],
  writable: true, hasPeriods: true, pendingReview: false,
});

async function settleCalendarRead(controller) {
  if (!controller.getSnapshot().loading) return;
  await new Promise(resolve => {
    const unsub = controller.subscribe(() => {
      if (!controller.getSnapshot().loading) { unsub(); resolve(undefined); }
    });
  });
}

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
  ['CM10', 'One owner-admitted read displays neighboring and revisited months immediately, while a cached date must be rechecked before editing', withTestClock(async clock => {
    const f = nativeFixture();
    f.state.time = '2026-12-07T16:29:00Z';
    f.tables.UserPeriodRecord.push({ id:'case-nov', user_id:'ownerA', period_start_date:'2026-11-10' });
    const saved = JSON.stringify(f.tables);
    const trace = [];
    let release = () => {};
    const c = createCalendarController(async (action, body) => {
      check(action === 'read');
      trace.push(body.month);
      if (trace.length === 2) await new Promise(resolve => { release = () => resolve(undefined); });
      return f.cal({ action, ...body });
    }, clock.now, clock.timers, () => true, 'ownerA');
    try {
      await c.load('2026-12');
      c.browseMonth(-1);
      check(c.getSnapshot().cachedView && c.getSnapshot().value.starts[0].date === '2026-11-10' && !c.getSnapshot().loading &&
        c.getSnapshot().viewStale && !c.getSnapshot().value.writable);
      c.browseMonth(1);
      check(c.getSnapshot().value.month === '2026-12' && c.getSnapshot().value.predictedDays.length > 0);
      c.browseMonth(-1);
      await clock.advance(1000);
      check(trace.join() === '2026-12');
      c.select('2026-11-10');
      c.deletePrompt(true);
      await c.submit('delete');
      check(trace.join() === '2026-12,2026-11' && c.getSnapshot().loading && !c.getSnapshot().confirmDelete);
      release(); await settleCalendarRead(c);
      check(c.getSnapshot().selected === '2026-11-10' && !c.getSnapshot().cachedView && c.getSnapshot().value.writable);
      check(JSON.stringify(f.tables) === saved, 'calendar browsing or verification mutated a fixture row');
    } finally { release(); c.dispose(); }
  })],
  ['CM11', 'A held initial calendar read serves its last selected neighboring month with no second fetch', withTestClock(async clock => {
    const f = nativeFixture();
    f.state.time = '2026-12-07T16:29:00Z';
    f.tables.UserPeriodRecord.push({id:'neighbor',user_id:'ownerA',period_start_date:'2026-11-10'});
    const reads = [];
    let release = () => {};
    const c = createCalendarController(async (action, body) => {
      check(action === 'read');
      reads.push(body.month);
      await new Promise(resolve => { release = () => resolve(undefined); });
      return f.cal({ action, ...body });
    }, clock.now, clock.timers, () => true, 'ownerA');
    try {
      const opened = c.load('2026-12');
      c.browseMonth(-1); await clock.advance(10000);
      check(c.getSnapshot().month === '2026-11' && !c.getSnapshot().value && reads.length === 1);
      release(); await opened;
      check(c.getSnapshot().cachedView && c.getSnapshot().value.starts[0].date === '2026-11-10' &&
        !c.getSnapshot().loading && reads.join() === '2026-12');
    } finally { release(); c.dispose(); }
  })],
  ['CM12', 'Revisits reject expired and changed-revision projections, including when another month responds', withTestClock(async clock => {
    const f = nativeFixture();
    f.state.time = '2026-12-07T16:29:00Z';
    const row = {id:'cached-period',user_id:'ownerA',period_start_date:'2026-11-10'};
    f.tables.UserPeriodRecord.push(row);
    const reads = [];
    let release = () => {};
    const c = createCalendarController(async(action, body) => {
      check(action === 'read');
      reads.push(body.month);
      if (reads.length === 2) await new Promise(resolve => { release = () => resolve(undefined); });
      return f.cal({ action, ...body });
    }, clock.now, clock.timers, () => true, 'ownerA');
    try {
      await c.load('2026-12');
      const previous = c.getSnapshot().value.revision;
      c.browseMonth(1); await clock.advance(30000);
      check(reads.length === 1, 'authorized January neighbor unnecessarily queried');
      c.browseMonth(-1);
      check(c.getSnapshot().loading && !c.getSnapshot().cachedView && !c.getSnapshot().value, 'expired December projection was reused');
      await clock.advance(150);
      c.browseMonth(-1); await clock.advance(150);
      row.period_start_date = '2026-11-12';
      release(); await settleCalendarRead(c);
      const november = c.getSnapshot().value;
      check(reads.join() === '2026-12,2026-12' && c.getSnapshot().month === '2026-11' &&
        november.revision !== previous && november.starts[0].date === '2026-11-12',
      'latest month did not receive the new authorized revision');
    } finally { release(); c.dispose(); }
  })],
  ['CM13', 'Cached health data is discarded on consent/access invalidation and never crosses an account boundary', withTestClock(async clock => {
    const f = nativeFixture();
    f.state.time = '2026-12-07T16:29:00Z';
    f.tables.UserPeriodRecord.push({id:'private-period',user_id:'ownerA',period_start_date:'2026-11-10'});
    const response = await f.cal({action:'read',month:'2026-12'});
    let release = () => {}, calls = 0;
    const saved = JSON.stringify(f.tables);
    const request = async action => {
      check(action === 'read');
      if (++calls === 2) await new Promise(resolve => { release = () => resolve(undefined); });
      return response;
    };
    const original = createCalendarController(request,clock.now,clock.timers,()=>true,'ownerA');
    const changed = createCalendarController(request,clock.now,clock.timers,()=>true,'ownerB');
    try {
      await original.load('2026-12');
      original.browseMonth(-1);
      check(original.getSnapshot().cachedView && original.getSnapshot().value.starts.length === 1);
      const late = original.refresh();
      original.invalidate();
      release(); await late;
      check(!original.getSnapshot().value && !original.getSnapshot().cachedView);
      original.endSession();
      original.browseMonth(1); await clock.advance(150);
      check(calls === 2);
      await changed.load('2026-12');
      check(!changed.getSnapshot().value && changed.getSnapshot().error === 'OWNER_REQUIRED' &&
        !changed.getSnapshot().cachedView && JSON.stringify(f.tables) === saved);
    } finally { release(); original.dispose(); changed.dispose(); }
  })],
  ['CM14', 'Rate-limited or unavailable reads cannot reuse cache across an unverified response or start a queued read early', withTestClock(async clock => {
    for (const code of ['RATE_LIMITED','SERVICE_UNAVAILABLE']) {
      const f = nativeFixture();
      f.state.time = '2026-12-07T16:29:00Z';
      const reads=[];
      const c = createCalendarController(async(action, body)=>{
        check(action === 'read');
        reads.push(body.month);
        if(reads.length===2) throw { code, retryAfterMs:3000 };
        return f.cal({ action, ...body });
      },clock.now,clock.timers,()=>true,'ownerA');
      try {
        await c.load('2026-12');
        c.browseMonth(1); c.browseMonth(1); await clock.advance(150);
        check(reads.join() === '2026-12,2027-02' && c.getSnapshot().waitingToCheck);
        c.browseMonth(-1); c.browseMonth(-1);
        await clock.advance(2999);
        check(reads.length === 2 && c.getSnapshot().month === '2026-12' && !c.getSnapshot().cachedView && c.getSnapshot().loading);
        await clock.advance(1);
        await settleCalendarRead(c);
        check(reads.join() === '2026-12,2027-02,2026-12' && c.getSnapshot().value.month === '2026-12');
      } finally { c.dispose(); }
    }
  })],
  ['CM15', 'Native projections are owner scoped and equivalent to full month reads; the transport rejects malformed projection windows', async () => {
    const f = nativeFixture();
    f.state.time = '2026-12-07T16:29:00Z';
    f.tables.UserPeriodRecord.push({id:'owner-a-period',user_id:'ownerA',period_start_date:'2026-11-10'},
      {id:'other-period',user_id:'ownerB',period_start_date:'2026-11-12'});
    const original = JSON.stringify(f.tables);
    const result = await f.cal({action:'read',month:'2026-12'});
    if (!('projectionOwner' in result) || !Array.isArray(result.adjacentMonths)) throw Error('Missing native projection window');
    check(result.projectionOwner === 'ownerA' && result.adjacentMonths.map(value=>value.month).join() === '2026-11,2027-01');
    for (const view of result.adjacentMonths) {
      const single = await f.cal({action:'read',month:view.month});
      check(['starts','recordedDays','predictedDays'].every(key=>JSON.stringify(single[key]) === JSON.stringify(view[key])) &&
        single.revision === result.revision && !JSON.stringify(view).includes('other-period'));
    }
    const through = await calendarRequest('read',{month:'2026-12'},{functions:{invoke:async()=>({data:result})}});
    check(through.adjacentMonths[0].starts[0].date === '2026-11-10');
    for(const breakWindow of [
      value=>{value.adjacentMonths[0].starts[0].date='2026-10-10';},
      value=>{value.adjacentMonths[1].month='2028-01';},
      value=>{delete value.projectionOwner;},
      value=>{value.pendingReview=true; value.predictedDays=[];},
    ]) {
      const malformed = structuredClone(result); breakWindow(malformed);
      let code;
      try { await calendarRequest('read',{month:'2026-12'},{functions:{invoke:async()=>({data:malformed})}}); }
      catch(error) { code=error.code; }
      check(code === 'CALENDAR_READBACK_CONFLICT', 'invalid cache payload passed response verification');
    }
    check(JSON.stringify(f.tables) === original);
  }],
  ['CM16', 'Window-limited phase generation preserves complete-history estimates, crossing dates and month projections', () => {
    const today = '2026-12-07';
    const history = Array.from({length:150},(_,i)=>({id:'cycle-'+i,period_start_date:addCalendarDays('2026-11-10',-28*(149-i))}));
    const months = ['2026-11','2026-12','2027-01'];
    const whole = calculateCalendar({ periods:history, today });
    const bounded = calculateCalendar({ periods:history, today, phaseMonths:months });
    check(JSON.stringify(bounded.estimate) === JSON.stringify(whole.estimate) &&
      JSON.stringify(bounded.observations) === JSON.stringify(whole.observations) &&
      bounded.coverageEnd === whole.coverageEnd && bounded.phases.length <= 92 && whole.phases.length > 4000);
    for (const month of months) check(JSON.stringify(calendarMonthView(history,null,bounded,month)) ===
      JSON.stringify(calendarMonthView(history,null,whole,month)));
    const crossing = [{id:'october',period_start_date:'2026-10-30'}];
    const view = calendarMonthView(crossing,null,calculateCalendar({periods:crossing,today,phaseMonths:months}),'2026-11');
    check(view.recordedDays.join() === '2026-11-01,2026-11-02,2026-11-03' && !view.starts.length);
  }],
];
