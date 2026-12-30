import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { traceJourney, summarizeJourney } from './journeyCosts.mjs';

// Local-only instrumentation: no live client, network, names, IDs or payloads in output.
const root=process.cwd(), source=path.resolve(process.env.ONBOARDING_JOURNEY_SOURCE||root), health=process.env.ONBOARDING_JOURNEY_HEALTH==='1', scratch=await mkdtemp(path.join(tmpdir(),'shinka-onboarding-measure-'));
const originalDate=Date, originalFetch=globalThis.fetch, originalInfo=console.info, metricTest=process.env.ONBOARDING_METRICS_FIXTURE==='1', metricLogs=[], fixed='2026-10-20T12:00:00.000Z';
const plugin={name:'synthetic-onboarding-measure',resolveId(id){
 if(id==='synthetic:entry'||id==='synthetic:platform'||id==='virtual:shinka-static-evidence')return '\0'+id;
 if(id==='base44:runtime'||id==='npm:@base44/sdk@0.8.54')return '\0synthetic:platform';
 if(id.startsWith('@/'))return path.join(source,'src',id.slice(2));
},load(id){
 if(id==='\0virtual:shinka-static-evidence')return 'export default {};';
 if(id==='\0synthetic:platform')return `const clients=new WeakMap(),tasks=[];export const bind=(r,c)=>clients.set(r,c);export const createClientFromRequest=r=>clients.get(r);export const secrets={get:k=>k==='SHINKA_TERMS_VERSION'?'test-terms-v1':k==='SHINKA_ONBOARDING_METRICS'&&${metricTest}?'2026-10-20T12:00:00Z|2026-10-20T12:25:00Z|0123456789abcdef0123456789abcdef':undefined};export const waitUntil=p=>tasks.push(p);export const drain=async()=>{while(tasks.length)await Promise.all(tasks.splice(0));};`;
 if(id==='\0synthetic:entry')return `export {default as onboarding} from ${JSON.stringify(path.join(source,'base44/functions/onboarding/entry.ts'))};export {default as dailyMessage} from ${JSON.stringify(path.join(source,'base44/functions/dailyMessage/entry.ts'))};export {default as calendar} from ${JSON.stringify(path.join(source,'base44/functions/calendar/entry.ts'))};export {default as applicationSession} from ${JSON.stringify(path.join(source,'base44/functions/applicationSession/entry.ts'))};export {default as termsAcceptance} from ${JSON.stringify(path.join(source,'base44/functions/termsAcceptance/entry.ts'))};export {default as pattern} from ${JSON.stringify(path.join(source,'base44/functions/pattern/entry.ts'))};export {default as you} from ${JSON.stringify(path.join(source,'base44/functions/you/entry.ts'))};export {default as privacy} from ${JSON.stringify(path.join(source,'base44/functions/accountPrivacy/entry.ts'))};export {nativeFixture} from ${JSON.stringify(path.join(source,'src/foundation/tests/nativeFixture.js'))};export {contentBlueprint} from ${JSON.stringify(path.join(source,'base44/shared/contentImportPlan.js'))};export {FIRST_CONTENT_SOURCE} from ${JSON.stringify(path.join(source,'base44/shared/firstContentSource.js'))};export {CONTENT_CATEGORY_DECISION} from ${JSON.stringify(path.join(source,'base44/shared/contentCategoryDecision.js'))};export {BUILD_MARKER} from ${JSON.stringify(path.join(source,'src/foundation/buildMarker.js'))};export {bind,drain} from 'synthetic:platform';`;
}};
const traceCosts=process.argv.includes('--trace-costs'), originalRandom=Math.random;
try {
 await symlink(path.join(root,'node_modules'),path.join(scratch,'node_modules'),'junction');
 const entry=path.join(scratch,'entry.mjs');await writeFile(entry,plugin.load('\0synthetic:entry'));
 await build({root,configFile:false,logLevel:'silent',plugins:[plugin],build:{ssr:entry,outDir:scratch,emptyOutDir:false,minify:false,rollupOptions:{output:{entryFileNames:'runtime.mjs'}}}});
 const rt=await import(pathToFileURL(path.join(scratch,'runtime.mjs')));
 globalThis.fetch=async()=>{throw new Error('EXTERNAL_NETWORK_FORBIDDEN_IN_MEASUREMENT');};
 const withCalendar=process.argv.includes('--with-calendar');
 if(health&&withCalendar)throw Error('The first Calendar consent fixture requires the no-health onboarding journey');
 if(metricTest||withCalendar)console.info=(event,payload)=>{if(event==='SHINKA_ONBOARDING_METRICS')metricLogs.push(JSON.parse(payload));};
 globalThis.Date=class extends originalDate{constructor(...a){super(...(a.length?a:[fixed]));}static now(){return originalDate.parse(fixed);}};
 const fixture=rt.nativeFixture({granted:false});fixture.tables.UserProfile=[];fixture.tables.UserPreferences=[];fixture.tables.WelcomeTermsIntent=[];
 const blueprint=rt.contentBlueprint(rt.FIRST_CONTENT_SOURCE,rt.CONTENT_CATEGORY_DECISION),ids=new Map();
 const tableNames={message_category_lookup:'MessageCategoryLookup',message_pair:'MessagePair',message_category_mapping:'MessageCategoryMapping'};
 for(const [entity,entries] of Object.entries(blueprint)){
  fixture.tables[tableNames[entity]]=entries.map((entry,i)=>{const row={...entry.record,id:`fixture-${entity}-${i}`};if(entity==='message_category_lookup')ids.set(`@category:${row.category_code}`,row.id);if(row.category_id)row.category_id=ids.get(row.category_id);return row;});
 }
 const raw=fixture.raw(), results=[],totals={},uuid='00000000-0000-4000-8000-000000000023';let phase=null;
 const quotaMethods=new Set(['list','filter','count']);
 // In 155 only, isolate the allocation and its additional admission between
 // the neutral insert and the profile update. Count every call in raw totals.
 const allocationOperations={};
 let allocating=false;
 function count(entity,method){
  const k=entity+'.'+method;
  phase.operations[k]=(phase.operations[k]||0)+1;
  if(source===root && phase.step==='first insight'){
   if(k==='UserDailyMessage.create')allocating=true;
   if(k==='UserProfile.updateMany')allocating=false;
   if(allocating)allocationOperations[k]=(allocationOperations[k]||0)+1;
  }
 }
 const entities=new Proxy(raw.asServiceRole.entities,{get(target,name){const api=target[name];return new Proxy(api,{get(obj,method){if(method==='upsert')return async(records,{key})=>{count(name,'upsert');const keys=[key].flat(),written=[];let created=0;for(const record of records){let row=fixture.tables[name].find(r=>keys.every(k=>r[k]===record[k]));if(row)Object.assign(row,record);else{row={id:`fixture-row-${++fixture.state.sequence}`,created_date:fixed,...((name==='UserProfile')?{account_status:'ACTIVE'}:{}),...structuredClone(record)};fixture.tables[name].push(row);fixture.state.calls.push({name,method:'create',args:[]});created++;}written.push(row);}return {records:written,created,updated:records.length-created};};if(name==='WelcomeTermsIntent'&&method==='count')return async query=>{count(name,'count');return fixture.tables.WelcomeTermsIntent.filter(row=>row.expires_at>query.expires_at.$gt).length;};const value=obj[method];return typeof value==='function'?(...args)=>{count(name,method);return value(...args);}:value;}});}});
 // Fix pair selection for comparable JSON byte counts. Security tokens still use crypto.
 Math.random=()=>0.5;
 const counted={...raw,auth:{me:()=>{count('AUTH','me');return raw.auth.me();}},asServiceRole:{entities}};
 const client=traceCosts ? traceJourney(counted,()=>phase) : counted;
 async function call(step,handler,body,expectedStatus=200){phase={step,functions:1,entityReads:0,quotaReads:0,get:0,auth:0,writes:0,operations:{}};const req=new Request('https://synthetic.invalid',{method:'POST',headers:metricTest?{'x-shinka-onboarding-metrics':'0123456789abcdef0123456789abcdef'}:{},body:JSON.stringify(body)});rt.bind(req,client);
  if(traceCosts)phase.costs={};
  const started=performance.now();
  const response=await handler(req);const data=await response.json();await rt.drain();
  if(!traceCosts)phase.handlerMs=performance.now()-started;
  phase.responseBytes=Buffer.byteLength(JSON.stringify(data));
  if(response.status!==expectedStatus)throw Error(`${step}: HTTP ${response.status} ${data.error_code||'UNKNOWN'}`);for(const [key,n] of Object.entries(phase.operations)){totals[key]=(totals[key]||0)+n;const method=key.split('.').at(-1);if(key==='AUTH.me')phase.auth+=n;else if(quotaMethods.has(method)){phase.quotaReads+=n;phase.entityReads+=n;}else if(method==='get'){phase.get+=n;phase.entityReads+=n;}else phase.writes+=n;}if(traceCosts){
    const costs=Object.values(phase.costs);
    assert.equal(costs.reduce((n,v)=>n+v.calls,0),phase.entityReads+phase.auth+phase.writes);
    phase.costs=costs;
  }
  results.push(phase);return data;
 }
 results.push({step:'1/5 intro',functions:0,entityReads:0,auth:0,writes:0,operations:{}});
 await call('2/5 terms policy',rt.termsAcceptance,{action:'policy'});
 const welcome=await call('2/5 prepare consent',rt.termsAcceptance,{action:'stageWelcome',version:'test-terms-v1',confirmed:true,age_confirmed:true});
 // External OAuth and Base44 auth provider traffic are deliberately not simulated.
 await call('2/5 authenticated session',rt.applicationSession,{});
 await call('2/5 complete consent',rt.termsAcceptance,{action:'completeWelcome',receipt:welcome.receipt,expected_owner:'ownerA'});
 await call('2/5 verified session',rt.applicationSession,{});
 await call('3/5 initial hydrate',rt.onboarding,{action:'hydrate'});
 const initialized=await call('3/5 initialize',rt.onboarding,{action:'initialize',language_code:'tr',timezone:'Europe/Istanbul',action_id:uuid});
 const opened=initialized.snapshot ?? await call('3/5 hydrate after initialize',rt.onboarding,{action:'hydrate'});
 assert.equal(opened.state,'AUTHENTICATED_NAME_REQUIRED');assert.equal(opened.profile,null);assert.equal(opened.preferences?.timezone,'Europe/Istanbul');assert.equal(opened.completionReady,false);
 results.push({step:'3/5 name entry',functions:0,entityReads:0,auth:0,writes:0,operations:{}});
 await call('4/5 profile save',rt.onboarding,{action:'saveProfile',display_name:'Fixture',birth_date:'1990-01-01',birth_time:null,birthplace_geonames_id:null,action_id:uuid});
 await call(health?'5/5 health details':'5/5 no health details',rt.onboarding,{action:'saveCycle',period_start_date:health?'2026-10-10':null,period_duration_days:health?5:null,initial_cycle_length_days:health?28:null,health_consent:health,action_id:uuid});
 const reopen=process.argv.includes('--reopen-daily');
 if(reopen || process.argv.includes('--recover-daily')){
  assert(source===root && !withCalendar && !health, 'Run the isolated no-health recovery on the current tree');
  const begin=results.length, timezone='Europe/Istanbul', rows=fixture.tables.UserDailyMessage;
  fixture.state.after=c=>{
   if(c.name!=='UserProfile'||c.method!=='updateMany'||!c.args[1].$set.daily_slots)return;
   fixture.state.after=null;
   throw Object.assign(Error('LOST_BINDING_ACK'),{status:503});
  };
  const failed=await call('interrupted today',rt.dailyMessage,{action:'today',timezone},503);
  assert(!failed.assignment_not_attempted && !failed.persisted);
  assert.equal(rows.length,1);
  const id=rows[0].id;
  assert.equal(rows[0].user_id,undefined);
  assert.equal(JSON.parse(fixture.tables.UserProfile[0].daily_slots)[0].id,id);
  if(reopen){
   const pending=await call('fresh hydrate',rt.onboarding,{action:'hydrate'});
   assert(pending.pendingDaily && !pending.completionReady);
  }else{
   const missing=await call('observe missing',rt.dailyMessage,{action:'existing',timezone});
   assert(missing.pendingDaily && missing.persisted===false);
  }
  const resume=await call(reopen?'reopen today':'explicit resume',rt.dailyMessage,{action:reopen?'today':'resume',timezone});
  assert(resume.persisted && resume.created && resume.daily.id===id);
  const confirmed=await call('verify assigned',rt.dailyMessage,{action:'existing',timezone});
  assert(confirmed.persisted && !confirmed.created && confirmed.daily.id===id);
  assert.equal(rows.length,1);
  assert.equal(rows[0].user_id,'ownerA');
  const steps=results.slice(begin).map(({step,quotaReads,get,auth,writes})=>({step,quotaReads,get,auth,writes,sdkCalls:quotaReads+get+auth+writes}));
  assert.deepEqual(steps.map(r=>r.writes),[2,0,1,0]);
  assert.equal(fixture.state.calls.filter(c=>c.name==='UserDailyMessage' && c.method==='create').length,1);
  assert.equal(fixture.state.calls.filter(c=>c.name==='UserDailyMessage' && c.method==='updateMany').length,1);
  if(metricTest){
   assert.equal(metricLogs.length,results.reduce((n,r)=>n+r.functions,0));
   assert.equal(metricLogs.filter(row=>row.action==='resume').length,reopen?0:1);
   assert.equal(metricLogs.filter(row=>row.action==='today').length,reopen?2:1);
  }
  console.log(JSON.stringify({scope:'SYNTHETIC_POST_BINDING_LOSS_ONLY',route:reopen?'reopen':'pull',build:rt.BUILD_MARKER,steps,physical:rows.length,assigned:1},null,2));
 } else {
 const daily=await call('first insight',rt.dailyMessage,{action:'today',timezone:'Europe/Istanbul'});
 assert.equal(daily.state,'ACTIVE_EXISTING_USER');assert.equal(fixture.tables.UserDailyMessage.length,1);
 assert.equal(fixture.tables.UserHealthConsent.length,health?1:0);assert.equal(fixture.tables.UserPeriodRecord.length,health?1:0);
 const onboardingFunctions=results.reduce((n,row)=>n+row.functions,0);
 if(withCalendar){
  const month='2026-10',timezone='Europe/Istanbul',date='2026-10-19';
  const openedCalendar=await call('calendar open',rt.calendar,{action:'read',month,timezone});
  assert.equal(openedCalendar.state,'CONSENT_REQUIRED');assert.equal(openedCalendar.writable,true);
  const saved=await call('calendar first consent save',rt.calendar,{action:'add',month,timezone,date,health_consent:true,revision:openedCalendar.revision,action_id:uuid});
  assert.equal(saved.mutationConfirmed,true);assert.equal(saved.state,'READY');assert.equal(saved.starts.length,1);
  const [receipt]=fixture.tables.UserCalendarAction,[period]=fixture.tables.UserPeriodRecord,[grant]=fixture.tables.UserHealthConsent,[event]=fixture.tables.UserHealthConsentEvent;
  for(const entity of ['UserCalendarAction','UserPeriodRecord','UserHealthConsent','UserHealthConsentEvent'])assert.equal(fixture.tables[entity].length,1);
  assert.equal(receipt.status,'APPLIED');assert.equal(receipt.result_revision,saved.revision);assert.equal(receipt.action_id,uuid);
  assert.equal(receipt.grant_at,grant.granted_at);assert.equal(grant.granted_at,event.occurred_at);assert.equal(period.period_start_date,date);
 }
 const methods={list:0,filter:0,count:0,get:0};
 for(const [key,n] of Object.entries(totals)){const method=key.split('.').at(-1);if(Object.hasOwn(methods,method))methods[method]+=n;}
 const total=Object.fromEntries(['functions','entityReads','quotaReads','get','auth','writes'].map(key=>[key,results.reduce((n,row)=>n+(row[key]??0),0)]));
 for(const method of ['filter','get'])assert.equal(methods[method],fixture.state.calls.filter(c=>c.method===method).length);
 assert.equal(total.quotaReads,methods.list+methods.filter+methods.count);
 assert.equal(total.entityReads,total.quotaReads+methods.get);
 assert.equal(total.writes,fixture.state.calls.filter(c=>['create','update','updateMany','delete','deleteMany'].includes(c.method)).length);
 if(metricTest){assert.equal(metricLogs.length,onboardingFunctions);assert.equal(metricLogs.filter(v=>v.function==='onboarding'&&v.action==='hydrate').length,initialized.snapshot?1:2);assert.equal(metricLogs.filter(v=>v.function==='dailyMessage'&&v.action==='today').length,1);assert.equal(metricLogs.filter(v=>v.function==='termsAcceptance'&&v.action==='completeWelcome').length,1);const observed=results.filter(r=>!r.step.startsWith('calendar '));assert.equal(metricLogs.reduce((n,r)=>n+r.entityReads,0),observed.reduce((n,r)=>n+r.entityReads,0));assert.equal(metricLogs.reduce((n,r)=>n+r.authCalls,0),observed.reduce((n,r)=>n+r.auth,0));assert(!JSON.stringify(metricLogs).includes('ownerA'));assert(!JSON.stringify(metricLogs).includes('Fixture'));}
 const sorted=Object.entries(totals).sort((a,b)=>b[1]-a[1]);
 const quota=(rows)=>rows.reduce((n,r)=>n+(r.quotaReads??0),0);
 const comparison={onboarding:quota(results.filter(r=>!r.step.startsWith('calendar ')&&r.step!=='first insight')),
  firstShinka:quota(results.filter(r=>r.step==='first insight')),calendar:quota(results.filter(r=>r.step.startsWith('calendar '))),
  sameWindowScenario:{windowMs:60000,target:90,peak:total.quotaReads,aboveTarget:Math.max(0,total.quotaReads-90),allCallsInOneWindow:true}};
 const stages=summarizeJourney(results,traceCosts);
 total.sdkCalls=total.entityReads+total.auth+total.writes;
 assert.equal(Object.values(stages).reduce((n,v)=>n+v.sdkCalls,0),total.sdkCalls);
 if(withCalendar && source===root){
  // Separate the new allocation admission from the 154 budget.
  const allocation = fixture.state.calls.filter(c=>c.name==='UserDailyMessage'&&c.method==='create');
  assert.equal(allocation.length,1);
  assert.deepEqual(Object.keys(allocation[0].args[0]),['slot_key']);
  assert.equal(fixture.state.calls.filter(c=>c.name==='UserDailyMessage'&&c.method==='updateMany').length,1);
  assert.deepEqual(allocationOperations,{'UserDailyMessage.create':1,'AUTH.me':1,'User.get':1,
   'UserTermsAcceptance.filter':1,'OwnerRestriction.filter':1,'UserProfile.filter':1});
  const extraCalls=Object.values(allocationOperations).reduce((n,value)=>n+value,0);
  const extraQuota=Object.entries(allocationOperations).reduce((n,[key,value])=>
    n+(quotaMethods.has(key.split('.').at(-1))?value:0),0);
  for(const [stage,limit] of Object.entries({onboarding:50,firstShinka:25,calendar:90})){
   const additional=stage==='firstShinka'?extraQuota:0;
   assert.ok(stages[stage].quotaReads-additional<=limit,stage+' quota regression outside the allocation');
  }
  comparison.allocation={operations:allocationOperations,quotaReads:extraQuota,sdkCalls:extraCalls,writes:allocation.length};
  comparison.excludingAllocation={quotaReads:total.quotaReads-extraQuota,sdkCalls:total.sdkCalls-extraCalls,writes:total.writes-allocation.length};
  assert.ok(comparison.excludingAllocation.quotaReads<=165,'combined quota regression outside the allocation');
  const claims=fixture.state.calls.filter(c=>c.name==='UserProfile'&&c.method==='updateMany'&&c.args[1].$set.daily_slots);
  assert.equal(claims.length,1);
  assert.equal(total.writes-claims.length-allocation.length,11);
  assert.ok(comparison.excludingAllocation.sdkCalls<=239,'combined SDK call regression outside the allocation');
 }
 // Additional read-only journeys remain outside the combined window above.
 const accessFlows=[];
 if(process.argv.includes('--access-flows')){
  assert(withCalendar,'Use --with-calendar for the exact same completed account');
  const timezone='Europe/Istanbul', before=JSON.stringify(fixture.tables);
  for(const [step,handler,body] of [
   ['returning user',rt.onboarding,{action:'hydrate'}],
   ['Home',rt.dailyMessage,{action:'existing',timezone}],
   ['Calendar read',rt.calendar,{action:'read',month:'2026-10',timezone}],
   ['Pattern themes',rt.pattern,{action:'themes',timezone}],
   ['Pattern lunar',rt.pattern,{action:'lunar',timezone}],
   ['Profile',rt.you,{action:'read'}],
   ['Privacy',rt.privacy,{action:'read'}],
  ]){
   const response=await call(step,handler,body);
   const row=results.pop();assert.equal(row.writes,0);assert.equal(JSON.stringify(fixture.tables),before);
   if(step==='Privacy')assert.equal(response.canWithdraw,true);
   if(step==='Home')assert.equal(response.daily.id,daily.daily.id);
   if(step==='Calendar read')assert.equal(response.starts.length,1);
   accessFlows.push(row);
  }
 }
 console.log(JSON.stringify({accessFlows,scope:'SYNTHETIC_IN_MEMORY_NO_PROVIDER_OR_NETWORK',build:rt.BUILD_MARKER,rows:results,stages,total,methods,comparison,topOperations:sorted,first429:null,limitations:['JSON payload bytes exclude headers and HTTP framing. Untraced handler timings include parsing and draining local tasks.','No Google or Base44 platform traffic','Direct production handler invocation, not full browser interactions','Simulated fixed clock; all calls counted in one window, no hosted rate limit or real user pacing measured']},null,2));
 }
} finally {Math.random=originalRandom;globalThis.Date=originalDate;globalThis.fetch=originalFetch;console.info=originalInfo;await rm(scratch,{recursive:true,force:true});}
