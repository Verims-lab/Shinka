import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath, pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
import { bundle } from './calendarQuota/build.mjs';
import { setup } from './calendarQuota/scenarios.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const output=process.argv.includes('--output') ? path.resolve(process.argv[process.argv.indexOf('--output')+1]) : null;
if(output?.startsWith(root+path.sep))throw Error('External output required');
const directory=output ? path.dirname(output) : await mkdtemp(path.join(tmpdir(),'shinka-first-grant-'));
await mkdir(directory,{recursive:true});
try{await symlink(path.join(root,'node_modules'),path.join(directory,'node_modules'),'junction');}catch(error){if(error.code!=='EEXIST')throw error;}
const sdkRoot=process.env.CALENDAR_SDK_ROOT||path.join(root,'node_modules/@base44/sdk');
const require=createRequire(import.meta.url),{createClient}=await import(pathToFileURL(require.resolve(sdkRoot)).href);
const sdkVersion=JSON.parse(await readFile(path.join(sdkRoot,'package.json'),'utf8')).version;
const baseline='aa7c32c56df9f715d5853f7fb55802590123326a';
const baseVersion='103';
process.setSourceMapsEnabled(true);Error.stackTraceLimit=30;
const counts=m=>({reads:m.auth+m.entityReads,auth:m.auth,entityReads:m.entityReads,quotaReads:m.quotaReads,get:m.get,writes:m.writes,byGrantStep:m.byGrantStep,byStageCallerEntityMethod:m.byStageCallerEntityMethod});
const month='2026-11',date='2026-11-16';
async function exercise(runtime, historical){
 const restrictionEntity=historical?'AdminTestOperation':'OwnerRestriction';
 const restrictionStage=historical?'LIFECYCLE_OPERATION_READ':'LIFECYCLE_PRIVACY_READ';
 const results={};
 for(const mode of ['normal','partial','short-read-retry','event-reply-lost','period-reply-lost']){
  const env=await setup(runtime,createClient,0,{granted:false});env.f.state.time='2026-12-01T08:11:34.000Z';
  const c=env.controller();
  try{
   const phases={};phases.open=counts(await env.measure(()=>c.load(month)));c.select(date);c.consent(true);
   let armed=false;
   if(mode==='partial'||mode==='short-read-retry')env.f.state.after=call=>{if(!armed&&call.name==='UserHealthConsent'&&call.method==='create'){armed=true;env.provider.denyNextRead('UserTermsAcceptance',mode==='partial'?60000:1000);}};
   if(mode.endsWith('reply-lost'))env.f.once('after',call=>call.name===(mode==='event-reply-lost'?'UserHealthConsentEvent':'UserPeriodRecord')&&call.method==='create');
   phases.save=counts(await env.measure(()=>c.submit('add')));
   const receipt=env.f.tables.UserCalendarAction[0],stamp=receipt.grant_at,id=receipt.action_id;
   assert.equal(env.f.tables.UserHealthConsent[0].granted_at,stamp);
   const outcome=()=>({status:receipt.status,events:env.f.tables.UserHealthConsentEvent.length,periods:env.f.tables.UserPeriodRecord.length});
   if(!['normal','short-read-retry'].includes(mode)){
    assert.equal(receipt.status,'PENDING');const partial=outcome();
    if(mode==='partial'){
     assert.equal(env.http.at(-1).status,429);assert.deepEqual(partial,{status:'PENDING',events:0,periods:0});
     const n=env.dispatched.length;await c.retry();await c.continueIntent();assert.equal(env.dispatched.length,n);
     env.clock.advance(60000);env.timer.runDue();assert.equal(env.dispatched.length,n,'expiry dispatched work');
    }
    if(mode==='partial'){
     env.provider.denyNextRead('UserTermsAcceptance',60000);
     phases.blockedCheck=counts(await env.measure(()=>c.retry()));
     assert.equal(env.http.at(-1).status,429);assert.equal(phases.blockedCheck.writes,0);
     assert.equal(env.requests.at(-1).data.diagnostic.code,'RATE_LIMITED');
     assert.equal(env.requests.at(-1).data.diagnostic.stage,'TERMS_READ');
     assert.equal(env.http.at(-1).retryAfterHeader,'60');
     const n=env.dispatched.length;await c.retry();await c.continueIntent();assert.equal(env.dispatched.length,n);
     env.clock.advance(60000);env.timer.runDue();assert.equal(env.dispatched.length,n);
    }
    phases.check=counts(await env.measure(()=>c.retry()));assert.equal(phases.check.writes,0);assert.equal(c.getSnapshot().canContinue,true);
    if(mode==='partial'){
     let blocked=false;
     env.beforeSdkCall(call=>{if(!blocked&&call.stage.startsWith('CALENDAR_GRANT')&&call.entity===restrictionEntity&&call.method==='filter'){blocked=true;env.provider.denyNextRead(restrictionEntity,60000);}});
     phases.blockedContinue=counts(await env.measure(()=>c.continueIntent()));assert.equal(env.http.at(-1).status,429);assert.equal(env.requests.at(-1).data.diagnostic.code,'RATE_LIMITED');assert.equal(env.requests.at(-1).data.diagnostic.stage,restrictionStage);assert.equal(env.http.at(-1).retryAfterHeader,'60');assert.equal(phases.blockedContinue.writes,0);assert.deepEqual(outcome(),partial);
     const n=env.dispatched.length;await c.retry();await c.continueIntent();env.clock.advance(59999);env.timer.runDue();await c.retry();assert.equal(env.dispatched.length,n);env.clock.advance(1);env.timer.runDue();assert.equal(env.dispatched.length,n);
     env.beforeSdkCall(()=>{});
    }
    phases.continue=counts(await env.measure(()=>c.continueIntent()));
   }
   assert.deepEqual(outcome(),{status:'APPLIED',events:1,periods:1});assert.equal(env.f.tables.UserHealthConsent[0].granted_at,stamp);assert.equal(env.f.tables.UserHealthConsentEvent[0].occurred_at,stamp);assert.equal(env.f.tables.UserPeriodRecord[0].period_start_date,date);
   assert.ok(env.requests.filter(r=>r.action!=='read').every(r=>r.id===id));
   if(mode==='short-read-retry'){assert.equal(env.logs.filter(log=>log.event==='SHINKA_CALENDAR_READ_RETRY').length,1);assert.equal(phases.save.writes,5);assert.equal(env.http.at(-1).status,200);}
   assert.ok(!JSON.stringify(env.logs).includes('ownerA'),'diagnostics leaked an owner');
   const period=env.f.tables.UserPeriodRecord[0].id;
   phases.appliedCheck=counts(await env.measure(()=>c.retry()));
   assert.equal(env.f.tables.UserPeriodRecord[0].id,period);assert.equal(phases.appliedCheck.writes,0);
   results[mode]={phases,outcome:outcome(),sameOriginalAction:true,sameGrantInstant:true,http:env.http,failures:env.logs.filter(log=>log.event==='SHINKA_CALENDAR_FAILURE'),quotaAssumption:'none: deterministic injected HTTP429 with Retry-After=60s; no live tenant threshold inferred'};
  }finally{c.dispose();await env.provider.close();}
 }
 return results;
}
const report={scope:'LOCAL_SYNTHETIC_ACTUAL_SDK_LOOPBACK',baselineCommit:baseline,sdkVersion,unit:'Every physical SDK HTTP attempt; auth GETs separate from entity reads. No live app/user/credential.'};
try {
for(const version of process.argv.includes('--baseline-only')?[baseVersion]:[baseVersion,'current']){
 let source=root;
 if(version===baseVersion){
  source=path.join(directory,'baseline-source');await mkdir(source,{recursive:true});const archive=path.join(directory,'baseline.tar');
  execFileSync('git',['archive','--format=tar','--output',archive,baseline,'base44','src'],{cwd:root});execFileSync('tar',['-xf',archive,'-C',source]);
  try{await symlink(path.join(root,'node_modules'),path.join(source,'node_modules'),'junction');}catch(error){if(error.code!=='EEXIST')throw error;}
 }
 const runtime=await bundle(root,source,path.join(directory,'build-'+version));report[version]=await exercise(runtime,version===baseVersion);
 console.log(version,Object.fromEntries(Object.entries(report[version]).map(([mode,r])=>[mode,Object.fromEntries(Object.entries(r.phases).map(([name,p])=>[name,[p.reads,p.writes]]))])));
 if(output)await writeFile(output,JSON.stringify(report,null,2)+'\n');
 const expected = version === baseVersion ? [22, 145, 123] : [15, 103, 95];
 if (version === 'current') {
  assert.ok(report[version].normal.phases.save.quotaReads <= 79, 'first-grant list/filter/count budget exceeded');
  assert.equal(report[version].normal.phases.save.get, 12, 'expected fresh identity at every admission');
 }
 const measured = [report[version].normal.phases.open, report[version].normal.phases.save, report[version].partial.phases.continue];
 for (const [i, phase] of measured.entries()) {
  assert.equal(phase.writes, [0, 5, 3][i], 'unexpected physical writes');
  if (version === baseVersion) assert.equal(phase.reads, expected[i], 'baseline fixture no longer matches');
  else assert.ok(phase.reads <= expected[i], 'physical SDK read budget exceeded');
 }
}
if (report.current) console.log('CG06 PASS — first grant, access reads, physical writes and partial continuation (SDK loopback)');

} finally {
 if(!output){
  const relative=path.relative(tmpdir(),directory);
  assert.ok(!relative.startsWith('..')&&!path.isAbsolute(relative)&&path.basename(directory).startsWith('shinka-first-grant-'));
  await rm(directory,{recursive:true,force:true});
 }
}