import test from 'node:test';
import assert from 'node:assert/strict';
import { onboardingMetricEnabled, withOnboardingMetrics } from '../../../base44/shared/onboardingMetrics.js';
const testCode='0123456789abcdef0123456789abcdef';
const req = (body,enabled=true) => new Request('https://fixture.invalid',{method:'POST',headers:enabled?{'x-shinka-onboarding-metrics':testCode}:{},body:JSON.stringify(body)});
const failure={response:{status:429,data:{private:'CANARY_PRIVATE'}}};
const client=()=>({auth:{me:async()=>({id:'CANARY_PRIVATE'})},asServiceRole:{entities:{User:{filter:async()=>[]},UserProfile:{filter:async()=>{throw failure;}},MessagePair:{filter:async()=>[]},WelcomeTermsIntent:{count:async()=>0,create:async()=>({id:'CANARY_PRIVATE'})}}}});
test('two-factor opt-in; absent header never accesses setting',()=>{
 let reads=0;assert.equal(onboardingMetricEnabled(req({},false),{get:()=>{reads++;return '1';}}),false);assert.equal(reads,0);
 assert.equal(onboardingMetricEnabled(req({}),{get:()=>undefined}),false);assert.equal(onboardingMetricEnabled(req({}),{get:()=>{throw Error();}}),false);const current=()=>Date.parse('2026-10-20T12:00:00Z');
 assert.equal(onboardingMetricEnabled(req({}),{get:()=> '2026-10-20T12:00:00Z|2026-10-20T12:30:00Z|'+testCode},current),true);
 assert.equal(onboardingMetricEnabled(req({}),{get:()=> '2026-10-20T11:30:00Z|2026-10-20T11:59:00Z|'+testCode},current),false);
 assert.equal(onboardingMetricEnabled(req({}),{get:()=> '2026-10-20T12:00:00Z|2026-10-20T12:30:01Z|'+testCode},current),false);
 assert.equal(onboardingMetricEnabled(req({}),{get:()=> '1'},current),false);
 assert.equal(onboardingMetricEnabled(req({}),{get:()=> '2026-10-20T12:01:00Z|2026-10-20T12:25:00Z|'+testCode},current),false);
 assert.equal(onboardingMetricEnabled(req({}),{get:()=> '2026-10-20T12:00:00Z|2026-10-20T12:25:00Z|ffffffffffffffffffffffffffffffff'},current),false);
 assert.equal(onboardingMetricEnabled(new Request('https://fixture.invalid',{headers:{'x-shinka-onboarding-metrics':'1'}}),{get:()=>{throw Error('must not read');}},current),false);
});
test('disabled path preserves client and response without logging',async()=>{
 const source=client(),result=new Response('ok',{status:201}),logs=[];
 const actual=await withOnboardingMetrics(req({}), 'onboarding',false,wrap=>{assert.equal(wrap(source),source);return result;},v=>logs.push(v));
 assert.equal(actual,result);assert.deepEqual(logs,[]);
});
test('counts reads, auth, first 429 and action without values or identity',async()=>{
 const logs=[],source=client(),result=new Response('ok',{status:200});
 const actual=await withOnboardingMetrics(req({action:'saveProfile',name:'CANARY_PRIVATE'}),'onboarding',true,async wrap=>{
  const c=wrap(source);await c.auth.me();await c.asServiceRole.entities.User.filter({owner:'CANARY_PRIVATE'});await c.asServiceRole.entities.WelcomeTermsIntent.count({});await c.asServiceRole.entities.WelcomeTermsIntent.create({owner:'CANARY_PRIVATE'});
  await assert.rejects(c.asServiceRole.entities.UserProfile.filter({}),e=>e===failure);return result;
 },v=>logs.push(v));
 assert.equal(actual,result);assert.deepEqual(logs,[{version:2,function:'onboarding',action:'saveProfile',requests:1,entityReads:3,authCalls:1,byEntity:{User:1,WelcomeTermsIntent:1,UserProfile:1},first429:{entity:'UserProfile',method:'filter'},failureStage:null,httpStatus:200}]);
 assert.equal(JSON.stringify(logs).includes('CANARY_PRIVATE'),false);assert.equal(JSON.stringify(logs).includes(testCode),false);
});
test('unknown action and entity cannot inject data into logs',async()=>{
 const logs=[],source=client();source.asServiceRole.entities.CANARY_PRIVATE={filter:async()=>[]};
 await withOnboardingMetrics(req({action:'CANARY_PRIVATE'}),'CANARY_PRIVATE',true,async wrap=>{await wrap(source).asServiceRole.entities.CANARY_PRIVATE.filter({});return new Response();},v=>logs.push(v));
 assert.equal(logs[0].function,'other');assert.equal(logs[0].action,'other');assert.deepEqual(logs[0].byEntity,{other:1});assert.equal(JSON.stringify(logs).includes('CANARY_PRIVATE'),false);
});
test('separate concurrent requests keep counters isolated',async()=>{
 const logs=[];await Promise.all([withOnboardingMetrics(req({action:'hydrate'}),'onboarding',true,async wrap=>{await wrap(client()).auth.me();return new Response();},v=>logs.push(v)),withOnboardingMetrics(req({action:'today'}),'dailyMessage',true,async wrap=>{await wrap(client()).asServiceRole.entities.User.filter({});return new Response();},v=>logs.push(v))]);
 assert.equal(logs.length,2);assert.equal(logs.find(x=>x.action==='hydrate').authCalls,1);assert.equal(logs.find(x=>x.action==='today').entityReads,1);
});
test('logging failure or malformed request cannot alter the response',async()=>{
 const source=client(),result=new Response('ok');const bad=new Request('https://fixture.invalid',{method:'POST',body:'{' });
 assert.equal(await withOnboardingMetrics(bad,'onboarding',true,async wrap=>{await wrap(source).auth.me();return result;},()=>{throw Error('LOG_FAIL');}),result);
});

test('a 429 response exposes only its allowlisted failure stage',async()=>{
 const logs=[];const result=new Response(JSON.stringify({diagnostic:{stage:'LIFECYCLE_PRIVACY_READ',httpStatus:429,requestId:'CANARY_PRIVATE'},private:'CANARY_PRIVATE'}),{status:503});
 assert.equal(await withOnboardingMetrics(req({action:'today'}),'dailyMessage',true,async wrap=>{await assert.rejects(wrap(client()).asServiceRole.entities.UserProfile.filter({}));return result;},v=>logs.push(v)),result);
 assert.equal(logs[0].failureStage,'LIFECYCLE_PRIVACY_READ');assert.equal(JSON.stringify(logs).includes('CANARY_PRIVATE'),false);
});

test('platform 429 and SDK write 429 are classified without request contents',async()=>{
 const logs=[];const source=client();source.asServiceRole.entities.UserProfile.create=async()=>{throw failure;};
 const result=await withOnboardingMetrics(req({action:'today'}),'dailyMessage',true,async wrap=>{await assert.rejects(wrap(source).asServiceRole.entities.UserProfile.create({private:'CANARY_PRIVATE'}));return new Response('',{status:429});},v=>logs.push(v));
 assert.equal(result.status,429);assert.deepEqual(logs[0].first429,{entity:'UserProfile',method:'create'});assert(!JSON.stringify(logs).includes('CANARY_PRIVATE'));
});
test('an already consumed request and a thrown handler remain fail-open',async()=>{
 const consumed=req({action:'hydrate'}),logs=[],sentinel=new Error('CANARY_PRIVATE');await consumed.text();
 await assert.rejects(withOnboardingMetrics(consumed,'onboarding',true,async()=>{throw sentinel;},v=>logs.push(v)),error=>error===sentinel);
 assert.equal(logs[0].action,'other');assert.equal(logs[0].httpStatus,null);assert(!JSON.stringify(logs).includes('CANARY_PRIVATE'));
});

test('nested upstream 429 is represented even when its SDK call is outside the counter',async()=>{
 const logs=[],result=new Response(JSON.stringify({diagnostic:{httpStatus:429,stage:'LIFECYCLE_OPERATION_READ'}}),{status:503});
 assert.equal(await withOnboardingMetrics(req({action:'hydrate'}),'onboarding',true,async()=>result,v=>logs.push(v)),result);
 assert.deepEqual(logs[0].first429,{entity:'unknown',method:'other'});assert.equal(logs[0].failureStage,'LIFECYCLE_OPERATION_READ');
});

test('a hostile error accessor never replaces the SDK error',async()=>{
 const source=client(),logs=[],error={get status(){throw Error('CANARY_PRIVATE');}};source.asServiceRole.entities.User.filter=async()=>{throw error;};
 await withOnboardingMetrics(req({action:'hydrate'}),'onboarding',true,async wrap=>{await assert.rejects(wrap(source).asServiceRole.entities.User.filter({}),e=>e===error);return new Response();},v=>logs.push(v));
 assert.equal(logs[0].entityReads,1);assert.equal(logs[0].first429,null);assert(!JSON.stringify(logs).includes('CANARY_PRIVATE'));
});
