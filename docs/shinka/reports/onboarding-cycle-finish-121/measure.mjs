import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { mkdtemp, readFile, writeFile, symlink } from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {pathToFileURL} from 'node:url';

const [sourceArg, depsArg, sdkArg, outputArg, frontendSdkArg] = process.argv.slice(2);
if (!outputArg) throw Error('node measure.mjs <main source root> <node_modules> <pinned SDK package root> <output.json> [optional-frontend-sdk-dir-for-first-save-wire-experiment]');
const source=path.resolve(sourceArg), modules=path.resolve(depsArg), sdkDir=path.resolve(sdkArg);
const {build}=await import(pathToFileURL(path.join(modules,'vite/dist/node/index.js')));
const sdkVersion=JSON.parse(await readFile(path.join(sdkDir,'package.json'),'utf8')).version;
assert.equal(sdkVersion,'0.8.54');
const {createClient}=await import(pathToFileURL(path.join(sdkDir,'dist/index.js')));
const scratch=await mkdtemp(path.join(os.tmpdir(),'shinka-cycle-bundle-'));
await symlink(modules,path.join(scratch,'node_modules'),'dir');
const platform='const map=new WeakMap(); export const bind=(r,c)=>map.set(r,c); export const createClientFromRequest=r=>map.get(r); export const secrets={get:k=>k==="SHINKA_TERMS_VERSION"?"fixture":undefined};';
const moduleSource=`
import handler from 'sut:base44/functions/onboarding/entry.ts';
import {nativeFixture} from 'sut:src/foundation/tests/nativeFixture.js';
import {TERMS_URL} from 'sut:base44/shared/termsAcceptance.js';
import {onboardingRequest,assertOnboardingProgress,assertOnboardingSnapshot} from 'sut:src/services/onboardingService.js';
import {bind} from 'trace:platform';
export {handler,nativeFixture,TERMS_URL,onboardingRequest,assertOnboardingProgress,assertOnboardingSnapshot,bind};`;
const entry=path.join(scratch,'runtime.mjs');
await writeFile(entry,moduleSource);
let traceInjections=0;
await build({root:source,configFile:false,logLevel:'silent',plugins:[{
 name:'cycle-observer',enforce:'pre',
 resolveId(id) {
   if(id.startsWith('sut:')) return path.resolve(source,id.slice(4));
   if(id==='npm:@base44/sdk@0.8.54'||id==='base44:runtime'||id==='trace:platform')return '\0trace:platform';
   if(id==='@/api/base44Client'||id==='virtual:shinka-static-evidence')return '\0trace:unused';
   if(id.startsWith('@/'))return this.resolve(path.resolve(source,'src',id.slice(2)));
   if(['acorn','acorn-walk'].includes(id))return {id:createRequire(path.join(modules,'../package.json')).resolve(id),external:true};
 },
 load(id){if(id==='\0trace:platform')return platform;if(id==='\0trace:unused')return 'export const base44={}; export default {};';},
 transform(code,id){
   if(!id.endsWith('/base44/shared/onboardingOperations.js'))return;
   const anchor='trace:name=>{phase=name;}';
   assert.equal(code.split(anchor).length,2);
   traceInjections++;
   // Only observe the existing diagnostic stage callback. No new awaits, no branch edits.
   return {code:code.replace(anchor,'trace:name=>{phase=name;globalThis.__cycleMeasureStage(name);}'),map:null};
 }
}],build:{ssr:entry,outDir:path.join(scratch,'dist'),emptyOutDir:true,minify:false,sourcemap:true,rollupOptions:{output:{entryFileNames:'runtime.mjs'}}}});
assert.equal(traceInjections,1);
process.setSourceMapsEnabled(true);Error.stackTraceLimit=60;
const rt=await import(pathToFileURL(path.join(scratch,'dist/runtime.mjs')));
const businessTime='2026-10-20T12:00:00.000Z';
const RealDate=Date;let elapsed=0, stage='ENTRY';
globalThis.Date=class extends RealDate{constructor(...args){super(...(args.length?args:[RealDate.parse(businessTime)+elapsed]));}static now(){return RealDate.parse(businessTime)+elapsed;}};
globalThis.__cycleMeasureStage=s=>{stage=s;};
const intent={period_start_date:'2026-10-01',period_duration_days:5,initial_cycle_length_days:28,health_consent:true};
const actionId='00000000-0000-4000-8000-000000000023';
const entityNames=['UserHealthConsent','UserHealthConsentEvent','UserCycleSettings','UserPeriodRecord'];
function counts(rows){return {auth:rows.filter(r=>r.method==='me').length,reads:rows.filter(r=>r.method==='filter').length,writes:rows.filter(r=>['upsert','create'].includes(r.method)).length};}
const report={sourceCommit:'60d01715379c7ca531293c3e1a00252d14dcce4a',buildmarker:121,healthVersion:'HC-120.0',scope:'service seam -> actual entry + native wrappers -> real pinned SDK -> local loopback HTTP synthetic tables',counting:{reads:'entity.filter only',auth:'raw SDK auth.me only',writes:'entity.create or entity.upsert',wire:'loopback HTTP arrivals for SDK only; functions.invoke uses in-process transport',stack:'index into stacks; source paths are relative to source root',clock:'business clock frozen; only explicit modeled Retry-After advances; no performance/network latency estimates',seed:'nativeFixture({granted:false}); ownerA ACTIVE ready profile, TR Europe/Istanbul, accepted fixture Terms, no reset or privacy jobs, no daily unless indicated. Four target entity counts per scenario.'},businessTime,sdkVersion,actionId,intent,scenarios:[],stacks:[]};
const stacks=new Map();
const phases={SESSION_AUTH:'admission',LIFECYCLE_OPERATION_READ:'admission',LIFECYCLE_PRIVACY_READ:'admission',ONBOARDING_PROFILE_READ:'admission',ONBOARDING_PREFERENCES_READ:'admission',ONBOARDING_CYCLE_PRECHECK:'preflight',ONBOARDING_CYCLE_GRANT:'persistence',ONBOARDING_CYCLE_EVENT:'persistence',ONBOARDING_CYCLE_SETTINGS:'persistence',ONBOARDING_CYCLE_PERIOD:'persistence',ONBOARDING_CYCLE_READBACK:'final',ONBOARDING_DAILY_READ:'routeReadback'};
function stackId(){
 const full=new Error().stack;
 const frames=full.split('\n').map(x=>{
   const m=x.match(/^\s*at (.*?)\s*\(?(?:file:\/\/)?[^()]*?\/(base44\/(?:shared|functions)\/[^():]+):([0-9]+):[0-9]+\)?$/);
   return m?m[2]+':'+m[3]+' '+(m[1]||'<anonymous>').trim():null;
 }).filter(Boolean);
 const key=frames.join('|');if(!stacks.has(key)){stacks.set(key,report.stacks.length);report.stacks.push(frames);}
 return stacks.get(key);
}
async function localServer(f, getRequest){
 const rows=f.tables, fallback=f.raw();
 const server=createServer(async(req,res)=>{
  const current=getRequest();
  try{
   const url=new URL(req.url,'http://127.0.0.1'); const [,api,apps,app,entities,entity,suffix]=url.pathname.split('/');
   assert.deepEqual([api,apps,app,entities],['api','apps','synthetic','entities']);
   const method=req.method==='GET'?(entity==='User'&&suffix==='me'?'me':'filter'):req.method==='POST'&&suffix==='upsert'?'upsert':req.method==='POST'&&!suffix?'create':'unsupported';
   assert.notEqual(method,'unsupported');
   const name=method==='me'?'AUTH':entity;
   let sdkCall=current.calls.find(c=>c.entity===name&&c.method===method&&c.arrival==null);
   assert.ok(sdkCall,'unmatched wire arrival '+name+'.'+method);
   const arrival={ordinal:current.wire.length+1,seq:sdkCall.seq,method:req.method,entity:name,operation:method,status:200};
   sdkCall.arrival=arrival.ordinal;current.wire.push(arrival);
   const headers={'Content-Type':'application/json'};
   let data;
   if(sdkCall.inject429){
    arrival.status=429;headers['Retry-After']='2';arrival.retryAfterSeconds=2;data={code:'RATE_LIMITED'};
   }else if(method==='me')data=await fallback.auth.me();
   else if(method==='filter'){
    const q=url.searchParams;
    data=await fallback.asServiceRole.entities[entity].filter(JSON.parse(q.get('q')||'{}'),q.get('sort')||'id',+(q.get('limit')||100),+(q.get('skip')||0),q.get('fields')?.split(','));
    arrival.returnedRows=data.length;
   }else {
    let input='';for await(const buf of req)input+=buf;const body=JSON.parse(input);
    if(method==='upsert'){
     const keys=Array.isArray(body.key)?body.key:[body.key];assert.ok(keys.includes('user_id'));
     const records=[];let created=0,updated=0;
     for(const record of body.records){
      const found=rows[entity].find(r=>keys.every(k=>r[k]===record[k]));
      if(found){Object.assign(found,record);records.push(found);updated++;}
      else {records.push(await fallback.asServiceRole.entities[entity].create(record));created++;}
     }
     data={created,updated,records};
    }else data=await fallback.asServiceRole.entities[entity].create(body);
   }
   res.writeHead(arrival.status,headers);res.end(JSON.stringify(data));
  }catch(err){console.error('local provider contract error:',err);res.writeHead(500,{'Content-Type':'application/json'});res.end('{"error":"unexpected_fixture"}');}
 });
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 return {origin:'http://127.0.0.1:'+server.address().port,close:()=>new Promise(resolve=>server.close(resolve))};
}
let savedSeed;
for(const scenario of frontendSdkArg?['first-with-settings']:['first-with-settings','no-optional-settings','partial-grant-event','complete-replay','429-before-write','429-final-readback','all-fields-empty','complete-with-daily','429-before-write-explicit-retry']){
 elapsed=0;
 const f=rt.nativeFixture({granted:false});
 f.tables.UserTermsAcceptance.push({id:'terms',user_id:'ownerA',terms_version:'fixture',status:'ACCEPTED',document_url:rt.TERMS_URL,intent_id:actionId,accepted_at:businessTime});
 if(['partial-grant-event','complete-replay','complete-with-daily'].includes(scenario))for(const name of (scenario==='partial-grant-event'?entityNames.slice(0,2):entityNames))f.tables[name]=structuredClone(savedSeed[name]);
 f.state.sequence=Math.max(0,...entityNames.flatMap(n=>f.tables[n].map(r=>Number(r.id.split('-').pop())||0)));
 if(scenario==='complete-with-daily'){await f.today();assert.equal(f.tables.UserDailyMessage.length,1);}
 const seed=()=>Object.fromEntries(entityNames.map(name=>[name,f.tables[name].length]));
 const before=seed();const calls=[],wire=[],functions=[],rowsSnapshots=[];let current,faultUsed=false;
 const local=await localServer(f,()=>current);
 const body=scenario==='no-optional-settings'?{...intent,period_duration_days:null,initial_cycle_length_days:null}:scenario==='all-fields-empty'?{period_start_date:null,period_duration_days:null,initial_cycle_length_days:null,health_consent:false}:intent;
 const observe=()=>{
  const raw=createClient({appId:'synthetic',serverUrl:local.origin,serviceToken:'fixture',token:'fixture',analytics:{enabled:false}});
  const call=(entity,method,fn)=>(...args)=>{
   const stack=stackId(),phase=current.action==='hydrate'?'recovery':phases[stage];
   assert.ok(phase,stage);
   const inject429=!faultUsed&&method==='filter'&&((scenario.startsWith('429-before-write')&&stage==='ONBOARDING_CYCLE_PRECHECK'&&entity==='UserProfile')||(scenario==='429-final-readback'&&stage==='ONBOARDING_CYCLE_READBACK'&&entity==='UserPeriodRecord'));
   if(inject429)faultUsed=true;
   const row={seq:calls.length+1,invocation:functions.length,stage,phase,entity,method,stack,arrival:null,...(method==='filter'?{query:args[0],sort:args[1],limit:args[2],offset:args[3]??0,fields:args[4]??null}:{}),...(inject429?{inject429:true}:{})};
   calls.push(row);current.calls.push(row);return fn(...args);
  };
  const entities=new Proxy(raw.asServiceRole.entities,{get(t,k){const api=t[k];return new Proxy(api,{get(o,m){return typeof o[m]==='function'?call(k,m,o[m].bind(o)):o[m];}});}});
  return {auth:{me:call('AUTH','me',raw.auth.me.bind(raw.auth))},asServiceRole:{entities},getConfig:raw.getConfig};
 };
 const invoke=async(name,payload)=>{
  assert.equal(name,'onboarding');
  current={action:payload.action,calls:[],wire:[]};stage='ENTRY';
  const request={number:functions.length+1,name,action:payload.action,hasActionId:payload.action_id===actionId,syntheticTimeMs:elapsed};
  functions.push(request);
  const req=new Request('http://fixture.invalid/onboarding',{method:'POST',body:JSON.stringify(payload)});
  rt.bind(req,observe());
  const res=await rt.handler(req),data=await res.json();
  Object.assign(request,{status:res.status,state:data.state??null,persisted:data.persisted??null,verification:data.cycleVerification??null,confirmedParts:data.cycleConfirmedParts??null,errorCode:data.error_code??null,diagnosticStage:data.diagnostic?.stage??null,diagnosticHttpStatus:data.diagnostic?.httpStatus??null,retryAfterMs:data.retry_after_ms??null,...counts(current.calls),httpAttempts:current.wire.length});
  assert.equal(current.calls.length,current.wire.length);
  for(const row of current.wire)wire.push({...row,invocation:request.number});
  rowsSnapshots.push(seed());
  if(!res.ok)throw Object.assign(new Error('fixture backend response'),{status:res.status,data,response:{data,status:res.status,headers:Object.fromEntries(res.headers)}});
  return {data};
 };
 const frontend=frontendSdkArg?await (await import('./frontend-transport.mjs')).frontendTransport(source,frontendSdkArg,invoke):null;
 const client=frontend?.client||{functions:{invoke}};
 try{
  try{
   const result=await rt.onboardingRequest('saveCycle',{...body,action_id:actionId},client);
   rt.assertOnboardingProgress('saveCycle',body,result);assert.equal(result.state,'FIRST_SHINKA_DEPENDENCY');
   assert.ok(!scenario.startsWith('429'));assert.deepEqual(Object.values(seed()),scenario==='all-fields-empty'?[0,0,0,0]:[1,1,scenario==='no-optional-settings'?0:1,1]);
  }catch(error){
   if(scenario==='complete-with-daily'){assert.equal(error.code,'ONBOARDING_ALREADY_SAVED');assert.equal(functions[0].status,409);assert.equal(functions[0].writes,0);}
   else {
   if(!scenario.startsWith('429'))throw error;
   assert.equal(functions[0].status,429);assert.equal(faultUsed,true);assert.equal(error.retryAfterMs,2000);
   // The UI schedules its matching, read-only hydrate after Retry-After. Drive that
   // service boundary directly; do not initiate a new save or a UI navigation.
   elapsed+=error.retryAfterMs;
   const result=rt.assertOnboardingSnapshot(await rt.onboardingRequest('hydrate',{cycle_intent:body},client));
   assert.equal(result.cycleVerification,scenario.startsWith('429-before-write')?'MISSING':'VERIFIED');
   assert.equal(functions[1].writes,0);
   assert.deepEqual(Object.values(seed()),scenario.startsWith('429-before-write')?[0,0,0,0]:[1,1,1,1]);
   if(scenario==='429-before-write-explicit-retry'){
    const checked=rt.assertOnboardingSnapshot(await rt.onboardingRequest('hydrate',{cycle_intent:body},client));assert.equal(checked.cycleVerification,'MISSING');
    const result=await rt.onboardingRequest('saveCycle',{...body,action_id:actionId},client);rt.assertOnboardingProgress('saveCycle',body,result);assert.equal(result.state,'FIRST_SHINKA_DEPENDENCY');assert.deepEqual(Object.values(seed()),[1,1,1,1]);
   }
  }}
  if(scenario==='first-with-settings')savedSeed=structuredClone(Object.fromEntries(entityNames.map(n=>[n,f.tables[n]])));
  if(scenario==='complete-replay')for(const n of entityNames)assert.deepEqual(f.tables[n],savedSeed[n]);
  if(scenario==='partial-grant-event')for(const n of entityNames.slice(0,2))assert.deepEqual(f.tables[n],savedSeed[n]);
  assert.equal(wire.filter(x=>x.status===429).length,scenario.startsWith('429')?1:0);
  assert.equal(wire.filter(x=>x.status===200||x.status===429).length,wire.length);
  assert.ok(calls.every(c=>c.arrival!==null));
  const byPhase=Object.fromEntries([...new Set(calls.map(x=>x.phase))].map(p=>[p,counts(calls.filter(x=>x.phase===p))]));
  report.scenarios.push({scenario,before,dailyAtStart:scenario==='complete-with-daily'?1:0,body,after:seed(),rowsAfterEachInvocation:rowsSnapshots,functions,...counts(calls),byPhase,calls,wire});
  console.log(scenario,JSON.stringify({byPhase,functions}));
  if(frontend){
   assert.deepEqual(frontend.result.wire,[{method:'POST',path:'/api/apps/synthetic/functions/onboarding',status:200,action:'saveCycle'}]);
   report.frontend=frontend.result;
   report.scope='frontend SDK loopback POST -> actual entry + native wrappers -> backend SDK loopback HTTP, initial full save';
   report.counting.wire='two separately instrumented 127.0.0.1 listeners: frontend function requests in frontend.wire; backend SDK requests per scenario';
  }
 }finally{await frontend?.close();await local.close();}
}
assert.ok(report.stacks.every(frames=>frames.length>0),'source frames missing');
await writeFile(path.resolve(outputArg),JSON.stringify(report,null,2)+'\n');
