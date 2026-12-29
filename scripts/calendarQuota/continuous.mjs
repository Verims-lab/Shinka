import assert from 'node:assert/strict';
import { MODEL, setup } from './scenarios.mjs';

const month = '2026-10', source = '2026-10-01', target = '2026-10-02';
const responseMs = 25, refreshInterval = 60000;

// These rows represent history from before the application opens. No HTTP
// requests have reached the measured provider when its rolling window starts.
async function history(fixture, pendingMove) {
  await fixture.change('add', {date:'2026-09-07'});
  const prior = structuredClone(fixture.tables.UserPeriodRecord[0]);
  if (!pendingMove) return { prior };
  await fixture.change('add', {date:source});
  const id = fixture.tables.UserPeriodRecord.find(row => row.period_start_date === source).id;
  fixture.once('after', call => call.name === 'UserCalendarAction' && call.method === 'create');
  await assert.rejects(fixture.change('edit', {period_id:id,date:target}));
  const receipt = fixture.tables.UserCalendarAction.at(-1);
  assert.equal(receipt.status, 'PENDING');
  return {prior,id,actionId:receipt.action_id};
}

async function journey(runtime, sdk, pendingMove, requireFocusCoalescing, withApp) {
  const env = await setup(runtime,sdk,responseMs);
  const app = withApp ? env.appReads() : null;
  let c = env.controller(), nextPoll = refreshInterval;
  let nextSessionPoll = Infinity, sessionTask;
  const steps = [], cooldowns = [], polls = [];
  let pollTask;
  try {
    const initial = await history(env.f,pendingMove);
    if (app) await env.f.today(); // A previously completed daily record admits this fixture to product tabs.
    const fixedReceipts = structuredClone(env.f.tables.UserCalendarAction.filter(row => row.status === 'APPLIED'));
    env.provider.startContinuous(MODEL.serviceRoleCalls,MODEL.maxConcurrent);

    async function step(label, operation) {
      const n = env.http.length, t = env.clock.now(), start = env.provider.arrivals.length;
      const counts = await env.measure(async () => { await operation(); await Promise.all([pollTask,sessionTask]); });
      if (app) counts.sessionAndHydrateWire = Object.entries(counts.byStageCallerEntityMethod)
        .filter(([key]) => key.startsWith('applicationSession/') || key.startsWith('onboarding/'))
        .reduce((total,[,n]) => total+n,0);
      delete counts.byStageCallerEntityMethod;
      const requests = env.http.slice(n);
      const arrivals = env.provider.arrivals.slice(start);
      const committedWrites = arrivals.filter(call => call.status === 200 && !['me','filter','get'].includes(call.method)).length;
      steps.push({label,startMs:t,endMs:env.clock.now(),...counts,committedWrites,requests});
      return requests;
    }

    // The real Calendar hook issues focus/visibility reads and polls every
    // minute while visible. A request in flight gets the same background intent
    // as useCalendar, routed through the actual controller's coalescing.
    async function tap(label, fn) {
      return step(label, () => Promise.all([fn(),c.refresh({background:true}),app?.session.passive()]));
    }
    env.clock.observe(() => {
      env.timer.runDue();
      if (nextSessionPoll <= env.clock.now()) {
        nextSessionPoll += refreshInterval;
        sessionTask = app.session.passive();
      }
      if (nextPoll > env.clock.now()) return;
      const at = nextPoll, busy = c.getSnapshot().busy || c.getSnapshot().loading;
      nextPoll += refreshInterval;
      polls.push({atMs:at, busy, coolingDown:c.getSnapshot().waitingToCheck});
      pollTask = c.refresh({background:true});
    });
    async function waitIfLimited() {
      if (!c.getSnapshot().waitingToCheck) return;
      const result = env.http.at(-1);
      assert.equal(result.status,429,'cooldown must have backend 429 evidence');
      assert.ok(result.retryAfterMs > 0);
      const due = env.clock.now() + result.retryAfterMs;
      cooldowns.push({startMs:env.clock.now(),retryAfterMs:result.retryAfterMs});
      const sentBefore = env.dispatched.length;
      await step('Retry-After', async () => {
        while (Math.min(nextPoll,nextSessionPoll) < due) {
          env.clock.advance(Math.max(0,Math.min(nextPoll,nextSessionPoll)-env.clock.now()));
          await Promise.all([pollTask,sessionTask]);
        }
        if (due > env.clock.now()) env.clock.advance(due-env.clock.now());
        await pollTask;
      });
      for (const sent of env.dispatched.slice(sentBefore)) {
        assert.equal(sent.action, 'read', 'expiry dispatched an automatic mutation');
        assert.ok(sent.at >= due, 'dispatched before the backend Retry-After deadline');
      }
      assert.equal(c.getSnapshot().waitingToCheck,false);
    }
    async function read(label, opening = false) {
      for (let attempt=0; attempt<8; attempt++) {
        await waitIfLimited();
        const requests = await step(label, () => Promise.all([
          c.load(month),
          c.refresh({background:true}),
          opening && attempt === 0 && !app ? env.sibling() : Promise.resolve(),
        ]));
        if (requests.at(-1)?.status === 200) {
          assert.ok(c.getSnapshot().value?.starts,'missing authoritative readback');
          await pollTask;
          return c.getSnapshot().value.starts;
        }
        assert.equal(requests.at(-1)?.status,429,'read did not complete or expose a rate limit');
      }
      throw new Error('consecutive read acceptance made no progress');
    }
    async function complete(operation, actionId) {
      const offset = env.requests.length;
      for (let attempt=0; attempt<10; attempt++) {
        if (c.getSnapshot().success === (operation === 'delete' ? 'deleted' : 'saved')) break;
        await waitIfLimited();
        assert.equal(c.getSnapshot().pendingOperation?.action_id,actionId);
        // A newly discovered receipt always gets an explicit read-only check.
        if (!c.getSnapshot().canContinue || attempt===0) {
          await tap(operation + ' Check', () => c.retry());
          await pollTask;
        }
        if (c.getSnapshot().success || c.getSnapshot().waitingToCheck) continue;
        assert.equal(c.getSnapshot().canContinue,true,'unresolved status lacks an explicit continuation');
        await tap(operation + ' Continue', () => c.continueIntent());
        await pollTask;
      }
      assert.equal(c.getSnapshot().success, operation === 'delete' ? 'deleted' : 'saved',
        'same receipt did not converge within ten user Check/Continue attempts');
      for (const request of env.requests.slice(offset)) {
        if (request.id) assert.equal(request.id, actionId, 'recovery changed the action ID');
      }
      const rows = env.f.tables.UserCalendarAction.filter(row=>row.action_id === actionId);
      assert.equal(rows.length,1); assert.equal(rows[0].status,'APPLIED');
    }
    async function submit(operation) {
      const offset = env.requests.length;
      await tap(operation, () => c.submit(operation));
      const first = env.requests.slice(offset).find(r=>r.action===operation);
      assert.ok(first?.id, 'missing original mutation');
      await pollTask;
      await complete(operation,first.id);
    }
    async function reopen() {
      c.dispose(); c = env.controller(); nextPoll = env.clock.now() + refreshInterval;
      return read('independent reopen');
    }

    if (app) {
      await step('applicationSession and onboarding hydrate',async () => {
        assert.equal(await app.session.check(),true);
        nextSessionPoll = env.clock.now() + refreshInterval;
        await app.hydrate();
      });
      nextPoll = env.clock.now() + refreshInterval;
    }
    const onOpen = await read(app ? 'Calendar route opens' : 'Calendar open with sibling traffic',true);
    // An actual focus/visibility event after opening. Debounce uses elapsed
    // network time only. The driver does not sleep before any mutation.
    const focusRequests = await step('foreground Calendar refresh',()=>Promise.all([
      c.refresh({background:true}),app?.session.passive(),
    ]));
    if (requireFocusCoalescing) assert.deepEqual(focusRequests, [], 'duplicate snapshot immediately after opening');
    await waitIfLimited();
    let id = initial.id;
    if (pendingMove) {
      assert.deepEqual(onOpen.map(r=>[r.id,r.date]),[[id,source]]);
      await complete('edit',initial.actionId);
    } else {
      assert.deepEqual(onOpen,[]);
      c.select(source); await submit('add');
      const starts = await reopen();
      assert.equal(starts.length,1); assert.equal(starts[0].date,source);
      id = starts[0].id;
      c.select(source); c.beginMove(); c.select(target); await submit('edit');
    }
    assert.deepEqual((await reopen()).map(r=>[r.id,r.date]),[[id,target]]);
    assert.equal(env.f.tables.UserPeriodRecord.filter(r=>r.period_start_date === source).length,0);
    c.select(target); c.deletePrompt(true); await submit('delete');
    assert.deepEqual(await reopen(),[]);
    assert.deepEqual(env.f.tables.UserPeriodRecord,[initial.prior]);
    assert.deepEqual(env.f.tables.UserCalendarAction.slice(0,fixedReceipts.length),fixedReceipts);
    const operations = env.f.tables.UserCalendarAction.slice(fixedReceipts.length);
    assert.deepEqual(operations.map(r=>[r.operation,r.status]),
      (pendingMove ? ['edit','delete'] : ['add','edit','delete']).map(op=>[op,'APPLIED']));
    const writes = env.provider.arrivals.filter(x=>x.status===200 && x.name==='UserPeriodRecord' && !['me','filter','get'].includes(x.method));
    assert.deepEqual(writes.map(x=>x.method),pendingMove ? ['updateMany','deleteMany'] : ['create','updateMany','deleteMany']);
    const totals = Object.fromEntries(['auth','entityReads','siblingReads','writes','committedWrites'].map(k=>[k,steps.reduce((n,x)=>n+x[k],0)]));
    const totalWireAttempts = totals.auth + totals.entityReads + totals.siblingReads + totals.writes;
    assert.equal(totalWireAttempts,env.provider.arrivals.length,'unreported physical request');
    assert.equal(totals.siblingReads,app ? 0 : MODEL.siblingScreenReads);
    assert.equal(totals.committedWrites,pendingMove ? 5 : 9);
    const sdk429 = env.provider.arrivals.filter(call => call.status === 429).length;
    const http429 = env.http.filter(call => call.status === 429).length;
    assert.ok(http429 > 0 && sdk429 >= http429, 'shared quota never exercised backend throttling');
    assert.equal(cooldowns.length,http429);
    if (app) {
      assert.equal(app.outcomes.filter(r=>r.name === 'onboarding').length,1);
      assert.ok(app.outcomes.filter(r=>r.name === 'applicationSession').length > 1,'no scheduled passive session request');
      assert.ok(app.outcomes.every(r=>r.status === 200),'a failed app admission must not count as Calendar acceptance');
    }
    const appTraffic = app ? {appOutcomes:app.outcomes,sessionAndHydrateWire:steps.reduce((n,s)=>n+s.sessionAndHydrateWire,0)} : {};
    return { completed:true, elapsedModelMs:env.clock.now(), totalWireAttempts, totals,...appTraffic,
      sdk429, http429, cooldowns, polls, steps };
  } catch (error) {
    console.error('Calendar continuous quota failure', JSON.stringify({
      task:pendingMove ? 'pendingMove' : 'newPeriod', ui:c.getSnapshot().error,
      status:c.getSnapshot().pendingOperation?.status, steps:steps.map(x=>[x.label,x.startMs,x.endMs,x.requests]),
      receipts:env.f.tables.UserCalendarAction.map(r=>[r.operation,r.status]), cooldowns
    }));
    throw error;
  } finally {
    c.dispose(); await env.provider.close();
  }
}

export const continuousModel = withApp => ({
  ...MODEL,
  siblingScreenReads: withApp ? 0 : MODEL.siblingScreenReads,
  includesApplicationSessionAndHydrate: withApp,
});

export async function continuousJourneys(runtime, sdk, requireFocusCoalescing, withApp = false) {
  return { responseMs, refreshInterval, model:continuousModel(withApp),
    pendingMove:await journey(runtime,sdk,true,requireFocusCoalescing,withApp),
    newPeriod:await journey(runtime,sdk,false,requireFocusCoalescing,withApp) };
}