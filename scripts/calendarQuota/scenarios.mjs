import assert from 'node:assert/strict';
import { quotaProvider } from './provider.mjs';
import { changedAdmission } from './admission.mjs';

// Test assumptions, independent of the app's unknown hosted tenant quota.
export const MODEL = Object.freeze({ serviceRoleCalls:120, rollingWindowMs:60000, maxConcurrent:4, siblingScreenReads:20 });
const locked = (clock) => {
  const scheduled = new Map();
  return { set(fn, ms) { const id = Symbol(); scheduled.set(id, { fn, at: clock.now() + ms }); return id; },
    clear(id) { scheduled.delete(id); },
    runDue() { for (const [id, t] of scheduled) if (t.at <= clock.now()) { scheduled.delete(id); t.fn(); } } };
};
function countedSdk(raw, stage, calls, sibling = false, beforeCall = () => {}, grantStep = () => null) {
  function track(name, method, fn) {
    return (...args) => {
      const frames = new Error().stack.replaceAll('\\','/').split('\n').filter(line => line.includes('/base44/shared/'));
      const sites = frames.map(line => line.match(/\/base44\/shared\/([^/:]+)\.[jt]s:/)?.[1]).filter(Boolean);
      const site = sites.find(s => !['calendarReadContext','nativeClient','calendarClient'].includes(s)) || 'requestEntry';
      const fence = sites.find(s => ['nativeWriteChecks','nativeCalendarClient'].includes(s));
      const caller = !fence || fence === site ? site : fence + '>' + site;
      const call = { stage:stage(), caller:sibling ? 'siblingScreen' : caller, entity:name, method };
      call.grantStep = grantStep();
      calls.push(call);
      beforeCall(call);
      const reply = fn(...args);
      // A sibling read can still be in flight after a parallel read rejects.
      // Keep only a settlement signal, never the fixture response.
      call.settled = reply.then(() => undefined, () => undefined);
      return reply;
    };
  }
  const entities = new Proxy(raw.asServiceRole.entities, { get(target, name) {
    const entity = target[name];
    return new Proxy(entity, { get(api, method) {
      const fn = api[method];
      return typeof fn === 'function' ? track(name, method, fn.bind(api)) : fn;
    } });
  } });
  return { auth:{ me:track('AUTH','me',raw.auth.me.bind(raw.auth)) }, asServiceRole:{ entities }, getConfig:raw.getConfig };
}
export async function setup(runtime, sdk, responseMs = 0, { granted = true } = {}) {
  const f = runtime.nativeFixture({ granted });
  f.tables.UserTermsAcceptance.push({ id:'terms', user_id:'ownerA', terms_version:'fixture', status:'ACCEPTED', document_url:runtime.TERMS_URL,
    intent_id:crypto.randomUUID(), accepted_at:f.now().toISOString() });
  let elapsed = 0, observer;
  const advanceTo = at => { if (at > elapsed) { elapsed = at; observer?.(); } };
  const clock = { now:() => elapsed, advance:ms => advanceTo(elapsed + ms), observe:fn => { observer = fn; } };
  const timer = locked(clock);
  const data = f.raw();
  const changeOwner = owner => { data.auth.me = f.raw(owner).auth.me; };
  const provider = await quotaProvider(data, clock.now, arrival => advanceTo(arrival + responseMs));
  const calls = [];
  let onCall = () => {};
  const grantStep = () => !f.tables.UserCalendarAction.length ? "INTENT" : !f.tables.UserHealthConsent.length ? "CONSENT" : !f.tables.UserHealthConsentEvent.length ? "EVENT" : !f.tables.UserPeriodRecord.length ? "PERIOD" : f.tables.UserCalendarAction.some(row => row.status === "PENDING") ? "RECEIPT" : "COMPLETE";
  const raw = () => sdk({ appId:'synthetic', serverUrl:provider.origin, serviceToken:'fixture', token:'fixture', analytics:{ enabled:false } });
  const rawForRequest = stage => countedSdk(raw(), stage, calls, false, call => onCall(call), grantStep);
  const endpoint = runtime.calendarEndpoint(f, clock, rawForRequest, timer);
  const grouped = (start, arrived) => {
    const list = calls.slice(start);
    const matrix = new Map();
    for (const c of list) {
      const key = [c.stage,c.caller,c.entity,c.method].join('/');
      matrix.set(key,(matrix.get(key) || 0) + 1);
    }
    const wire = provider.arrivals.slice(arrived);
    assert.equal(wire.length,list.length,'physical HTTP and measured SDK attempts disagree');
    const quotaRead = c => ['filter','list','count'].includes(c.method);
    const read = c => quotaRead(c) || ['get','me'].includes(c.method);
    const sibling = list.filter(c => c.caller === 'siblingScreen').length;
    const quotaReads = list.filter(quotaRead).length - sibling, get = list.filter(c=>c.method === 'get').length;
    return { auth:list.filter(c=>c.method === 'me').length, entityReads:quotaReads + get, quotaReads, get,
      writes:list.filter(c=>!read(c)).length, siblingReads:sibling, maxConcurrentOnWire: Math.max(0,...wire.map(c=>c.concurrent)),
      byStageCallerEntityMethod:Object.fromEntries([...matrix.entries()].sort()),
      byGrantStep:Object.fromEntries([...new Set(list.map(call => call.grantStep))].filter(Boolean).map(step => { const group = list.filter(call => call.grantStep === step); return [step, { auth:group.filter(call => call.method === "me").length, entityReads:group.filter(call => read(call) && call.method !== 'me').length, quotaReads:group.filter(quotaRead).length, get:group.filter(call => call.method === 'get').length, writes:group.filter(call => !read(call)).length }]; })) };
  };
  const measure = async fn => {
    const start = calls.length, arrived = provider.arrivals.length;
    await fn();
    await Promise.all(calls.slice(start).map(call => call.settled));
    return grouped(start, arrived);
  };
  const sibling = async (count = MODEL.siblingScreenReads) => {
    const client = countedSdk(raw(), ()=>'OTHER_SCREEN', calls, true);
    // One independently issued service-role stream competes at the same loopback provider.
    for (let i=0; i < count; i++) await client.asServiceRole.entities.UserPreferences.filter({ user_id:'ownerB' }, 'id', 1);
  };
  return { f, clock, timer, provider, measure, sibling, changeOwner, beforeSdkCall: fn => { onCall = fn; },
    appReads:() => runtime.appReads(clock,rawForRequest), ...endpoint };
}
const MONTH = '2026-10', before = '2026-10-01', after = '2026-10-02';
function assertPeriod(f, date, id) {
  assert.deepEqual(f.tables.UserPeriodRecord.map(r=>[r.id,r.period_start_date]),[[id,date]]);
}
async function preparePending(env, mode, priorHistory = false) {
  const { f } = env, editor = env.controller();
  let id = 'test-period', prior;
  if (priorHistory) {
    // Exercise authentic completed prior receipts and an unrelated unchanged
    // period. All seeding here is outside the measured shared quota window.
    await editor.load('2026-09'); editor.select('2026-09-07'); await editor.submit('add');
    assert.equal(editor.getSnapshot().success,'saved');
    prior = structuredClone(f.tables.UserPeriodRecord[0]);
    await editor.load(MONTH); editor.select(before); await editor.submit('add');
    assert.equal(editor.getSnapshot().success,'saved');
    id = f.tables.UserPeriodRecord.find(row=>row.period_start_date === before).id;
  } else {
    f.tables.UserPeriodRecord.push({ id, user_id:'ownerA', period_start_date:before });
    await editor.load(MONTH);
  }
  const previous = structuredClone(f.tables.UserCalendarAction);
  const verify = date => {
    assert.deepEqual(f.tables.UserPeriodRecord.filter(r=>r.id !== id),prior ? [prior] : []);
    assert.deepEqual(f.tables.UserPeriodRecord.filter(r=>r.id === id).map(r=>r.period_start_date),[date]);
    assert.deepEqual(f.tables.UserCalendarAction.slice(0,-1),previous);
  };
  editor.select(before); editor.beginMove(); editor.select(after);
  f.once('after', c => mode === 'period' ? c.name === 'UserPeriodRecord' && c.method === 'updateMany' :
    c.name === 'UserCalendarAction' && c.method === 'create');
  await editor.submit('edit'); editor.dispose();
  const receipt = f.tables.UserCalendarAction.at(-1);
  assert.equal(receipt.status,'PENDING');
  assert.equal(receipt.period_id,id);
  verify(mode === 'period' ? after : before);
  // New controller instance discovers only persisted state. Explicit Check is
  // the first action in the measured window, after reopening has finished.
  const controller = env.controller();
  await controller.load(MONTH);
  assert.equal(controller.getSnapshot().pendingOperation?.action_id,receipt.action_id);
  return { controller, receipt, verify };
}
async function normal(env, legacy, limited = false) {
  const f = env.f, prior = { id:'prior-period', user_id:'ownerA', period_start_date:'2026-09-07' };
  f.tables.UserPeriodRecord.push({...prior});
  let c = env.controller();
  await c.load(MONTH);
  const reopen = async () => {
    c.dispose();
    env.clock.advance(MODEL.rollingWindowMs);
    c = env.controller();
    await c.load(MONTH);
    assert.ok(c.getSnapshot().value?.writable);
    return c.getSnapshot().value.starts;
  };
  const verify = (date, id) => {
    const rows = f.tables.UserPeriodRecord;
    assert.deepEqual(rows.filter(r=>r.id === prior.id), [prior]);
    assert.deepEqual(rows.filter(r=>r.id !== prior.id).map(r=>[r.id,r.period_start_date]),date ? [[id,date]] : []);
  };
  const phases = {};
  const writes = async fn => {
    if (!limited) return env.measure(fn);
    env.clock.advance(MODEL.rollingWindowMs);
    env.provider.window(MODEL.serviceRoleCalls,MODEL.maxConcurrent);
    return env.measure(()=>Promise.all([fn(),env.sibling()]));
  };
  c.select(before);
  phases.add = await writes(()=>c.submit('add'));
  assert.equal(c.getSnapshot().success,'saved',JSON.stringify(env.http.at(-1)));
  const id = f.tables.UserPeriodRecord.find(r=>r.period_start_date === before).id;
  verify(before,id);
  assert.deepEqual((await reopen()).map(r=>[r.id,r.date]), [[id,before]]);
  c.select(before); c.beginMove(); c.select(after);
  phases.edit = await writes(()=>c.submit('edit'));
  assert.equal(c.getSnapshot().success,'saved'); verify(after,id);
  assert.deepEqual((await reopen()).map(r=>[r.id,r.date]), [[id,after]]);
  c.select(after); c.deletePrompt(true);
  phases.delete = await writes(()=>c.submit('delete'));
  assert.equal(c.getSnapshot().success,'deleted');
  verify(); assert.deepEqual(await reopen(),[]);
  env.clock.advance(MODEL.rollingWindowMs);
  const receipt = f.tables.UserCalendarAction.at(-1);
  const payload = {month:MONTH,revision:receipt.base_revision,action_id:receipt.action_id,...(legacy?{}:{status_only:true})};
  phases.appliedCheck = await env.measure(async()=>{
    const status = await env.request('read',payload);
    assert.equal(status.checkedAction.status,'APPLIED'); assert.equal(status.starts.length,0);
  });
  c.dispose();
  return phases;
}
async function pending(env, { limited, legacy, partial, exhausted }) {
  const { controller:c, receipt, verify } = await preparePending(env,partial ? 'period' : 'receipt',limited);
  const phases = {}, statuses = [];
  env.provider.window(limited ? MODEL.serviceRoleCalls : Infinity,limited ? MODEL.maxConcurrent : Infinity);
  if (exhausted) {
    // Reserve the entire rolling window with an actual sibling stream; one
    // spare slot admits the first request then forces a genuine HTTP 429.
    await env.sibling(MODEL.serviceRoleCalls - 1);
    const beforeCount = env.http.length;
    phases.blockedCheck = await env.measure(()=>c.retry());
    assert.equal(env.http.length,beforeCount+1); assert.equal(env.http.at(-1).status,429);
    assert.equal(env.http.at(-1).retryAfterMs,MODEL.rollingWindowMs);
    assert.equal(c.getSnapshot().waitingToCheck,true);
    await c.retry(); await c.continueIntent();
    assert.equal(env.http.length,beforeCount+1);
    env.clock.advance(MODEL.rollingWindowMs-1); env.timer.runDue(); await c.retry();
    assert.equal(env.http.length,beforeCount+1);
    env.clock.advance(1); env.timer.runDue();
    assert.equal(env.http.length,beforeCount+1,'timer started a write or read');
  }
  const start = env.http.length;
  const overlapped = limited && !exhausted ? env.provider.overlapNextPair() : null;
  phases.pendingCheck = await env.measure(()=>Promise.all([
    c.retry(), c.retry(), c.refresh({background:true}), limited && !exhausted ? env.sibling() : Promise.resolve(),
  ]));
  statuses.push(env.http.at(-1));
  assert.equal(c.getSnapshot().canContinue,true);
  phases.resume = await env.measure(()=>Promise.all([c.continueIntent(),c.continueIntent(),c.refresh({background:true})]));
  statuses.push(env.http.at(-1));
  assert.equal(env.http.length,start+2,'explicit Check + Continue fanout');
  if (limited && !exhausted) {
    assert.ok(overlapped(), 'sibling and Calendar calls must overlap on the wire');
    assert.equal(phases.pendingCheck.siblingReads, MODEL.siblingScreenReads);
    assert.ok(phases.pendingCheck.maxConcurrentOnWire >= 2,'expected actual overlapping service-role arrivals');
  }
  assert.ok(env.requests.slice(start).every(r=>r.id===receipt.action_id),'changed action ID');
  if (limited && legacy) {
    assert.equal(statuses[1].status,429); assert.equal(receipt.status,'PENDING');
  } else {
    assert.equal(statuses[1].status,200,JSON.stringify({status:statuses[1], phases:Object.fromEntries(Object.entries(phases).map(([k,v])=>[k,[v.auth,v.entityReads,v.writes,v.siblingReads]]))})); assert.equal(c.getSnapshot().success,'saved');
    assert.equal(receipt.status,'APPLIED'); verify(after);
    if (partial) assert.equal(phases.resume.writes,1,'period written for second time');
  }
  c.dispose();
  return { phases, statuses, denials:env.provider.denials };
}
// Drop the *function* reply after all receipt/period work, as on transport
// loss. Check must confirm the existing result without starting another write.
async function lostResponse(env) {
  const c = env.controller(); await c.load(MONTH); c.select(before);
  env.loseNextWriteReply();
  await c.submit('add');
  const receipt = env.f.tables.UserCalendarAction[0], period = env.f.tables.UserPeriodRecord[0];
  assert.equal(receipt.status,'APPLIED');
  assert.equal(c.getSnapshot().outcome,'unknown');
  const beforeCount = env.http.length;
  const check = await env.measure(()=>c.retry());
  assert.equal(env.http.length,beforeCount+1); assert.equal(env.http.at(-1).action,'read');
  assert.equal(c.getSnapshot().success,'saved'); assert.equal(check.writes,0);
  const replay = await env.measure(async()=>{
    const reply = await env.request('resume',{month:MONTH,action_id:receipt.action_id,revision:receipt.base_revision});
    assert.equal(reply.mutationConfirmed,true);
  });
  assert.equal(replay.writes,0); assert.equal(env.f.tables.UserCalendarAction.length,1);
  assertPeriod(env.f,before,period.id);
  c.dispose();
  return {check,replay};
}
async function shortWait(env) {
  const {controller,receipt} = await preparePending(env,'receipt');
  const start = env.http.length;
  env.provider.denyNextRead('User',1000);
  const check = await env.measure(()=>controller.retry());
  assert.equal(env.clock.now(),1000);
  assert.equal(env.provider.denials.length,1);
  assert.equal(env.http.length,start+1);
  assert.equal(env.http.at(-1).status,200);
  assert.equal(controller.getSnapshot().canContinue,true);
  assert.equal(check.writes,0);
  assert.equal(receipt.status,'PENDING');
  controller.dispose();
  return {check};
}
export async function exercise(runtime, sdk, legacy) {
  const inFixture = async fn => { const env = await setup(runtime,sdk); try {return await fn(env);} finally {await env.provider.close();} };
  const phases = await inFixture(env=>normal(env,legacy));
  for (const action of ['add','edit','delete']) assert.equal(phases[action].writes,3);
  assert.equal(phases.appliedCheck.writes,0);
  const unbounded = await inFixture(env=>pending(env,{legacy}));
  Object.assign(phases,unbounded.phases);
  if (!legacy) {
    // Single-page fixture boundaries: request admission + final authorization,
    // plus fresh pre/post actor authority per physical mutation. These checks
    // also catch auth fanout outside the modeled service-role quota.
    for (const phase of Object.values(phases)) assert.ok(phase.auth <= 2 + 2 * phase.writes);
    for (const key of ['add','edit','delete']) {
      const { auth, entityReads, writes } = phases[key];
      const availableEntityReads = MODEL.serviceRoleCalls - MODEL.siblingScreenReads - writes;
      const authorityReads = 2 + 2 * writes;
      assert.ok(auth + entityReads <= availableEntityReads + authorityReads, key + ' physical read budget');
    }
    assert.ok(phases.pendingCheck.auth + phases.pendingCheck.entityReads <= 23);
    assert.ok(phases.resume.auth + phases.resume.entityReads <= 79);
    assert.ok(phases.appliedCheck.auth + phases.appliedCheck.entityReads <= 35);
  }
  const otherScenarios = legacy ? {} : {
    shortRetryAfter:await inFixture(shortWait),
    lostResponse:await inFixture(env=>lostResponse(env)),
    periodAlreadyMoved:await inFixture(env=>pending(env,{partial:true})),
    exhaustedThenExplicit:await inFixture(env=>pending(env,{limited:true,exhausted:true})),
    crudUnderLoad:await inFixture(env=>normal(env,false,true)),
  };
  if (!legacy) for (const reason of ['account','withdrawal','deletion','rival']) {
    otherScenarios[reason] = await inFixture(env=>changedAdmission(env,reason,preparePending,MODEL));
  }
  const shared = await inFixture(env=>pending(env,{limited:true,legacy}));
  return { phases, shared, ...otherScenarios };
}