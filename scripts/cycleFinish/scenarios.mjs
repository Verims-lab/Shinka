import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { backendTransport, body, listen } from './transport.mjs';

export const BUSINESS_TIME = '2026-10-20T12:00:00.000Z';
const ID = '00000000-0000-4000-8000-000000000023';
const fields = {period_start_date:'2026-10-01',period_duration_days:5,initial_cycle_length_days:28,health_consent:true};
const targets = ['UserHealthConsent','UserHealthConsentEvent','UserCycleSettings','UserPeriodRecord'];
export const scenarios = ['first-with-settings','no-optional-settings','partial-grant-event','complete-replay',
  '429-before-write','429-final-readback','all-fields-empty','complete-with-daily','429-before-write-explicit-retry',
  'lost-success-response','timeout-then-late-save'];
const deferred = () => {let release; const promise = new Promise(r => { release = r; }); return {release,promise};};
export const callCounts = calls => ({
  entity:calls.filter(c=>['filter','get'].includes(c.method)).length,
  quotaReads:calls.filter(c=>c.method==='filter').length,get:calls.filter(c=>c.method==='get').length,
  auth:calls.filter(c=>c.method==='me').length,writes:calls.filter(c=>['create','upsert'].includes(c.method)).length,
});
function stageGroup(stage, inCycle) {
  const prefix = 'ONBOARDING_CYCLE_';
  if (stage.startsWith(prefix)) return stage.slice(prefix.length).toLowerCase();
  return stage === 'ONBOARDING_DAILY_READ' && inCycle ? 'route' : 'entry';
}

export async function exercise(rt, sdk, frontendSdk, scenario, seed, delayMs, time) {
  const f = rt.nativeFixture({granted:false});
  f.tables.UserTermsAcceptance.push({id:'terms',user_id:'ownerA',terms_version:'fixture',status:'ACCEPTED',
    document_url:rt.TERMS_URL,intent_id:ID,accepted_at:BUSINESS_TIME});
  const saved = scenario==='partial-grant-event' ? targets.slice(0,2)
    : ['complete-replay','complete-with-daily'].includes(scenario) ? targets : [];
  for(const key of saved) f.tables[key] = structuredClone(seed[key]);
  f.state.sequence = Math.max(0,...targets.flatMap(k=>f.tables[k].map(r=>Number(r.id.split('-').pop())||0)));
  if(scenario==='complete-with-daily') await f.today();
  const counts = () => targets.map(k=>f.tables[k].length);
  const before = counts(), events = [], invocations = [], started = deferred(), resume = deferred();
  let fault = false, stage = 'ENTRY';
  globalThis.__cycleFinishStage = value => { stage = value; };
  const backend = await backendTransport(f,sdk,(request,entity,method)=>{
    const inCycle = events.some(e=>e.invocation===request.id && e.stage.startsWith('ONBOARDING_CYCLE_'));
    const responseAdmission = stage==='SESSION_AUTH' && inCycle;
    const phase = request.action==='hydrate'?'recovery':responseAdmission?'response-admission':stageGroup(stage,inCycle);
    const reject = !fault && method==='filter' && (
      (scenario.startsWith('429-before-write') && stage==='ONBOARDING_CYCLE_PRECHECK' && entity==='UserProfile') ||
      (scenario==='429-final-readback' && stage==='ONBOARDING_CYCLE_READBACK' && entity==='UserPeriodRecord'));
    if(reject) fault=true;
    const row = {seq:events.length+1, invocation:request.id,stage,phase,entity,method};
    if(reject) row.inject429=true;
    events.push(row);
    return row;
  },delayMs);
  const frontend = await listen(async(req,res)=>{
    assert.equal(req.method,'POST'); assert.equal(req.url,'/api/apps/synthetic/functions/onboarding');
    const input = await body(req), action=input.action;
    if(action==='saveCycle')assert.equal(input.action_id,ID);
    const obs={id:invocations.length+1,action,atMs:time.offset};
    invocations.push(obs);
    if(action==='saveCycle' && scenario==='timeout-then-late-save'){started.release();await resume.promise;}
    const request=new Request('http://fixture.invalid/onboarding',{method:'POST',body:JSON.stringify(input)});
    rt.bind(request,backend.client(obs));
    const result=await rt.handler(request), data=await result.json();
    Object.assign(obs,{serverStatus:result.status,code:data.error_code,stage:data.diagnostic?.stage,
      state:data.state,persisted:data.persisted,verification:data.cycleVerification,rowsAfter:counts()});
    if(action==='saveCycle' && scenario==='lost-success-response'){
      assert(result.ok); obs.transport='response dropped';res.destroy();return;
    }
    res.writeHead(result.status,Object.fromEntries(result.headers)).end(JSON.stringify(data));
  });
  const client=frontendSdk({appId:'synthetic',token:'fixture',serverUrl:frontend.url,appBaseUrl:frontend.url,analytics:{enabled:false}});
  const intent=scenario==='no-optional-settings'?{...fields,period_duration_days:null,initial_cycle_length_days:null}
    :scenario==='all-fields-empty'?{period_start_date:null,period_duration_days:null,initial_cycle_length_days:null,health_consent:false}:fields;
  const save=options=>rt.onboardingRequest('saveCycle',{...intent,action_id:ID},client,options);
  const read=async expected=>{
    const old=counts(),r=rt.assertOnboardingSnapshot(await rt.onboardingRequest('hydrate',{cycle_intent:intent},client));
    assert.equal(r.cycleVerification,expected);assert.deepEqual(counts(),old);
  };
  const start=performance.now();
  try {
    if(scenario==='timeout-then-late-save'){
      let expire;
      const ongoing=save({timers:{set:fn=>{expire=fn;return 1;},clear:()=>{}}}).catch(e=>e);
      await started.promise;expire();
      const err=await ongoing;assert.equal(err.code,'TIMEOUT');assert.ok(err.settlement);
      await read('MISSING');
      resume.release();await err.settlement;await read('VERIFIED');
    }else if(scenario==='lost-success-response'){
      await assert.rejects(save());await read('VERIFIED');
    }else if(scenario.startsWith('429')){
      await assert.rejects(save(),e=>{
        assert.equal(e.responseStatus,429);assert.equal(e.retryAfterMs,2000);time.offset+=e.retryAfterMs;return true;
      });
      await read(scenario==='429-final-readback'?'VERIFIED':'MISSING');
      if(scenario==='429-before-write-explicit-retry'){
        await read('MISSING');
        rt.assertOnboardingProgress('saveCycle',intent,await save());
      }
    }else if(scenario==='complete-with-daily'){
      await assert.rejects(save(),e=>e.code==='ONBOARDING_ALREADY_SAVED' && e.responseStatus===409);
    }else rt.assertOnboardingProgress('saveCycle',intent,await save());
    const durationMs = Math.round((performance.now()-start)*10)/10;
    const absent=['all-fields-empty','429-before-write'].includes(scenario);
    assert.deepEqual(counts(),absent?[0,0,0,0]:[1,1,scenario==='no-optional-settings'?0:1,1]);
    for(const key of saved) assert.deepEqual(f.tables[key],seed[key]);
    for(const req of invocations) if(req.action==='hydrate')assert.equal(callCounts(events.filter(e=>e.invocation===req.id)).writes,0);
    assert.equal(backend.wire.length,events.length);
    assert.equal(new Set(backend.wire.map(e=>e.seq)).size,events.length);
    assert.equal(backend.wire.filter(e=>e.status===429).length,scenario.startsWith('429')?1:0);
    assert(backend.wire.every(e=>[200,429].includes(e.status)));
    const phases=Object.fromEntries([...new Set(events.map(e=>e.phase))].map(key=>[key,callCounts(events.filter(e=>e.phase===key))]));
    const byEntity=Object.fromEntries([...new Set(events.map(e=>e.entity+'.'+e.method))].map(key=>[key,events.filter(e=>e.entity+'.'+e.method===key).length]));
    const samples={scenario,before,after:counts(),...callCounts(events),phases,byEntity,invocations,
      backendHTTP:backend.wire.length,frontendHTTP:invocations.length,retryAfterMs:time.offset,durationMs};
    const compact=events.map(e=>[e.invocation,e.phase,e.stage,e.entity,e.method,e.responseBytes??null,backend.wire.find(h=>h.seq===e.seq).status]);
    return {samples,trace:compact,seed:Object.fromEntries(targets.map(k=>[k,structuredClone(f.tables[k])]))};
  }finally{resume.release();await frontend.close();await backend.close();}
}