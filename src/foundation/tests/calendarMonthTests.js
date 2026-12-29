import { createCalendarController } from '@/features/calendar/calendarController';
import { check } from './dataModelTests';
import { withTestClock } from './testClock';
import { nativeFixture } from './nativeFixture';
import { calendarRequest } from '@/services/calendarService';
import { addCalendarDays, CALENDAR_FORECAST_CYCLES, calculateCalendar, calendarMonthView } from '../../../base44/shared/calendarCalculation.js';
import { handleCalendarRequest } from '../../../base44/shared/calendarOperation.js';
import { createCalendarReadContext } from '../../../base44/shared/calendarReadContext.js';
import { createCalendarClient } from '../../../base44/shared/nativeCalendarClient.js';
import { TERMS_URL } from '../../../base44/shared/termsAcceptance.js';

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


function admittedReadFixture() {
  const f = nativeFixture();
  f.state.time = '2026-12-07T16:29:00Z';
  f.tables.UserPeriodRecord.push({ id: 'november', user_id: 'ownerA', period_start_date: '2026-11-10' });
  f.tables.UserTermsAcceptance.push({ id: 'terms', user_id: 'ownerA', terms_version: 'fixture', status: 'ACCEPTED',
    document_url: TERMS_URL, intent_id: crypto.randomUUID(), accepted_at: f.now().toISOString() });
  return { ...f, async read() {
    const logs = [];
    const reads = createCalendarReadContext({ emit: (event, data) => logs.push([event, data]) });
    const request = new Request('https://fixture.invalid/calendar', { method: 'POST',
      body: JSON.stringify({ action: 'read', month: '2026-11', timezone: 'Europe/Istanbul' }) });
    const response = await handleCalendarRequest(request, (_request, context) => createCalendarClient(f.raw(), context, () => 'fixture'),
      { native: true, now: f.now, reads });
    return { response, logs };
  } };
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
  ['CM17', 'A November 10 record yields six display forecasts through May and reanchors after a real December start', async () => {
    const f = nativeFixture();
    f.state.time = '2026-12-07T16:29:00Z';
    f.tables.UserPeriodRecord.push({ id: 'november', user_id: 'ownerA', period_start_date: '2026-11-10' });
    const original = JSON.stringify(f.tables);
    const november = await f.cal({ action: 'read', month: '2026-11' });
    check(november.starts.length === 1 && november.starts[0].date === '2026-11-10' && !november.predictedDays.length);
    const predicted = {
      '2026-12': [8, 9, 10, 11, 12],
      '2027-01': [5, 6, 7, 8, 9],
      '2027-02': [2, 3, 4, 5, 6],
      '2027-03': [2, 3, 4, 5, 6, 30, 31],
      '2027-04': [1, 2, 3, 27, 28, 29, 30],
      '2027-05': [1],
    };
    for (const [month, dates] of Object.entries(predicted)) {
      const value = await f.cal({ action: 'read', month });
      check(value.coverageEnd === '2027-05-24' && !value.starts.length && !value.recordedDays.length &&
        value.predictedDays.join() === dates.map(day => month + '-' + String(day).padStart(2, '0')).join(), 'incorrect estimate for ' + month);
    }
    check(JSON.stringify(f.tables) === original && f.state.calls.every(call => call.method === 'filter'), 'forecast navigation wrote records');
    f.state.time = '2026-12-12T12:00:00Z';
    const saved = await f.change('add', { month: '2026-12', date: '2026-12-11' });
    check(saved.mutationConfirmed && saved.starts[0]?.date === '2026-12-11' && saved.recordedDays.includes('2026-12-12') &&
      !saved.predictedDays.length && f.tables.UserPeriodRecord.length === 2);
    const january = await f.cal({ action: 'read', month: '2027-01' });
    check(january.predictedDays[0] === '2027-01-11' && !january.predictedDays.includes('2027-01-05') && !january.starts.length);
  }],
  ['CM18', 'Six display cycles retain irregular-cycle outlier and unavailable estimate rules', () => {
    const periods = ['2026-07-29', '2026-08-25', '2026-09-23', '2026-11-09']
      .map((period_start_date, i) => ({ id: 'irregular-' + i, period_start_date }));
    const today = '2026-12-07';
    const calculation = calculateCalendar({ periods, today, forecastCycles: CALENDAR_FORECAST_CYCLES });
    check(calculation.estimate.length === 28 && calculation.estimate.used.join() === '27,29' && calculation.estimate.excluded.join() === '47');
    check(calculation.predictions.filter(row => row.predicted_start_date > today).length === 6);
    const unsupported = periods.slice(0, 2).map((period, i) => ({ ...period, period_start_date: i ? '2026-11-10' : '2026-07-29' }));
    const uncertain = calculateCalendar({ periods: unsupported, today, forecastCycles: CALENDAR_FORECAST_CYCLES });
    check(uncertain.estimate.length === null && uncertain.coverageEnd === null && !uncertain.predictions.length);
    const november = calendarMonthView(unsupported, null, uncertain, '2026-11');
    check(november.starts[0]?.date === '2026-11-10' && !november.predictedDays.length);
  }],
  ['CM19', 'Ordinary native read uses 29 SDK calls and still verifies two health observations and final admission', async () => {
    const f = admittedReadFixture();
    const original = JSON.stringify(f.tables);
    const { response, logs } = await f.read();
    const value = await response.json();
    check(response.ok && value.starts[0]?.date === '2026-11-10' && value.projectionOwner === 'ownerA' && !value.mutationConfirmed);
    const stages = logs.filter(([, data]) => data.phase === 'END').map(([, data]) => [data.stage, data.reads, data.writes]);
    check(JSON.stringify(stages.slice(-3)) === JSON.stringify([
      ['CALENDAR_ADMISSION', 5, 0], ['CALENDAR_SNAPSHOT', 19, 0], ['CALENDAR_RESPONSE_VERIFY', 29, 0],
    ]), 'unexpected physical SDK call count');
    const calls = f.state.calls.map(call => call.name);
    check(calls.filter(name => name === 'UserHealthConsent').length === 3 &&
      calls.filter(name => name === 'UserPeriodRecord').length === 2 && calls.filter(name => name === 'UserCycleSettings').length === 2);
    check(calls.lastIndexOf('UserTermsAcceptance') > calls.indexOf('UserCalendarAction') && JSON.stringify(f.tables) === original);
  }],
  ['CM20', 'Optimized confirmation refuses changes to grants, stored history, privacy, current Terms or identity', async () => {
    for (const [fault, errorCode, periodReads] of [
      ['consent', 'CONSENT_STATE_CHANGED', 1], ['event', 'CONSENT_STATE_CHANGED', 1],
      ['revision', 'CALENDAR_STATE_CHANGED', 2], ['privacy', 'HEALTH_DELETION_PENDING', 2],
      ['terms', 'TERMS_REQUIRED', 2], ['identity', 'AUTH_REQUIRED', 2],
    ]) {
      const f = admittedReadFixture();
      let eventReads = 0, observedPeriods = 0;
      f.state.before = async call => {
        if (call.name === 'UserHealthConsentEvent' && ++eventReads === 2 && fault === 'event') {
          f.tables.UserHealthConsentEvent.push({ id: 'withdrawal', user_id: 'ownerA', event_type: 'WITHDRAWN',
            consent_version: f.tables.UserHealthConsent[0].consent_version, occurred_at: '2026-12-07T16:29:30Z' });
        }
        if (call.name === 'UserPeriodRecord' && ++observedPeriods === 2 && fault === 'revision') {
          f.tables.UserPeriodRecord.push({ id: 'earlier', user_id: 'ownerA', period_start_date: '2026-10-13' });
        }
      };
      f.state.after = async call => {
        if (call.name === 'UserHealthConsentEvent' && eventReads === 2 && fault === 'consent') {
          f.tables.UserHealthConsent[0].consent_status = 'WITHDRAWN';
          f.tables.UserHealthConsent[0].withdrawn_at = '2026-12-07T16:29:30Z';
        }
        if (call.name === 'UserCalendarAction' && fault === 'privacy') {
          f.tables.UserPrivacyRequest.push({ id: 'privacy', user_id: 'ownerA', request_key: 'withdraw', kind: 'WITHDRAW_HEALTH',
            status: 'IN_PROGRESS', requested_at: '2026-12-07T16:29:30Z' });
        }
        if (call.name === 'UserCalendarAction' && fault === 'terms') f.tables.UserTermsAcceptance.length = 0;
        if (call.name === 'UserCalendarAction' && fault === 'identity') f.state.signedOut = true;
      };
      const { response } = await f.read();
      const value = await response.json();
      check(!response.ok && value.error_code === errorCode && !('starts' in value) && !('adjacentMonths' in value), 'unsafe response after ' + fault);
      check(observedPeriods === periodReads && f.state.calls.every(call => call.method === 'filter' || call.name === 'User' && call.method === 'get'), 'unexpected health read/write after ' + fault);
    }
  }],
  ['CM21', 'Five passive Calendar returns share the owner projection, then one read revalidates it at expiry', withTestClock(async clock => {
    const reads = [];
    let release = () => {};
    const projection = { ...view('2026-12'), projectionOwner: 'ownerA', timezone: 'Europe/Istanbul' };
    const c = createCalendarController(async (action, { month }) => {
      check(action === 'read', 'passive return sent a write');
      reads.push(month);
      if (reads.length > 1) await new Promise(resolve => { release = () => resolve(undefined); });
      return projection;
    }, clock.now, clock.timers, () => true, 'ownerA');
    const tab = () => c.refresh({ background: true, tabReturn: true });
    const focus = () => c.refresh({ background: true, reuseFresh: true });
    try {
      await c.load('2026-12');
      for (let revisit = 0; revisit < 5; revisit++) {
        await clock.advance(5100);
        await Promise.all([tab(), focus(), focus()]);
        const { value, cachedView, viewStale, loading } = c.getSnapshot();
        check(reads.length === 1 && cachedView && viewStale && !loading && !value.writable &&
          value.starts[0].date === '2026-12-03', 'passive revisit discarded or reread permitted data');
      }
      await clock.advance(4499);
      await focus();
      check(reads.length === 1, 'a passive revisit shortened the admitted window');
      await clock.advance(1);
      const fresh = focus();
      check(tab() === fresh && focus() === fresh && reads.length === 2 && c.getSnapshot().loading,
        'passive triggers did not share the one expired-month read');
      release();
      await fresh;
      check(!c.getSnapshot().cachedView && c.getSnapshot().value.writable && reads.every(month => month === '2026-12'));
    } finally { release(); c.dispose(); }
  })],
  ['CM22', 'Passive Calendar reuse requires fresh target authority for writes and clears on consent or session changes', withTestClock(async clock => {
    const reads = [];
    let release = () => {};
    const admitted = { ...view('2026-12'), projectionOwner: 'ownerA', timezone: 'Europe/Istanbul' };
    const denied = { ...view('2026-12'), state: 'CONSENT_REQUIRED', writable: true,
      starts: [], recordedDays: [], predictedDays: [], hasPeriods: false, revision: 'b'.repeat(64) };
    let withdrawn = false;
    const c = createCalendarController(async (action, { month }) => {
      check(action === 'read', 'cached authority sent a write');
      reads.push(month);
      if (reads.length === 2 || reads.length === 4) await new Promise(resolve => { release = () => resolve(undefined); });
      return withdrawn ? denied : admitted;
    }, clock.now, clock.timers, () => true, 'ownerA');
    const tab = () => c.refresh({ background: true, tabReturn: true });
    try {
      await c.load('2026-12');
      await clock.advance(5100);
      await tab();
      check(c.getSnapshot().cachedView && reads.length === 1);
      c.select('2026-12-03');
      c.beginMove();
      c.deletePrompt(true);
      await c.submit('edit');
      await c.submit('delete');
      check(reads.length === 2 && c.getSnapshot().loading && !c.getSnapshot().moving && !c.getSnapshot().confirmDelete,
        'record actions unlocked before revalidation');
      withdrawn = true;
      release();
      await settleCalendarRead(c);
      check(!c.getSnapshot().cachedView && !c.getSnapshot().value.starts.length && !c.getSnapshot().selected,
        'withdrawn consent left admitted health markers');
      await clock.advance(5100);
      withdrawn = false;
      await tab();
      check(reads.length === 3 && c.getSnapshot().value.starts.length === 1, 'permission screen incorrectly reused');
      await clock.advance(5100);
      await tab();
      check(c.getSnapshot().cachedView && reads.length === 3);
      const late = c.refresh();
      c.invalidate();
      release();
      await late;
      check(!c.getSnapshot().value && !c.getSnapshot().cachedView, 'privacy invalidation accepted a late projection');
      c.endSession();
      await tab();
      check(reads.length === 4 && !c.getSnapshot().value, 'ended session reused or refreshed Calendar');
    } finally { release(); c.dispose(); }
  })],
  ['CM23', 'Headerless 429 and 503 pace passive returns without delaying an explicit read or scheduling retries', withTestClock(async clock => {
    for (const [code, httpStatus] of [['RATE_LIMITED', 429], ['SERVICE_UNAVAILABLE', 503]]) {
      let reads = 0, failed = true;
      const c = createCalendarController(async action => {
        check(action === 'read', 'retry sent a write');
        reads++;
        if (failed) throw { code, diagnostic: { code, httpStatus } };
        return view('2026-12');
      }, clock.now, clock.timers);
      const tab = () => c.refresh({ background: true, tabReturn: true });
      const focus = () => c.refresh({ background: true, reuseFresh: true });
      try {
        await c.load('2026-12');
        check(reads === 1 && c.getSnapshot().refreshError === code && !c.getSnapshot().waitingToCheck);
        for (let revisit = 0; revisit < 5; revisit++) {
          await clock.advance(1400);
          await Promise.all([tab(), focus()]);
        }
        check(reads === 1 && clock.pending() === 0, 'temporary error triggered redundant passive reads');
        await c.refresh();
        check(reads === 2, 'headerless fallback blocked explicit refresh');
        await clock.advance(29999);
        await tab();
        check(reads === 2);
        await clock.advance(1);
        check(reads === 2, 'fallback deadline dispatched a read');
        failed = false;
        await focus();
        check(reads === 3 && c.getSnapshot().value.month === '2026-12' && !c.getSnapshot().refreshError);
      } finally { c.dispose(); }
    }
  })],
];