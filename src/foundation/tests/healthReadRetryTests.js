import { internalHealthOperation } from '../../../base44/shared/internalHealthOperations.js';
import { DOMAIN_ENTITIES } from '../../../base44/shared/domainContract.js';
import { invokeHealthRead } from '../../services/internal/healthReadService';
import { createHealthContext } from '../health/context';
import { firstShinkaPrerequisite } from '../health/firstShinkaPrerequisite';
import { H05_CASES } from '../health/cases/h05';
import { nativeReadiness } from '../../../base44/shared/nativeReadiness.js';
import { nativeFixture } from './nativeFixture';
import { contentFixture } from './dailyFixture';
import { verifiedLibrary, verifiedMoon, verifiedCounts } from './healthReadFixture';
import { handleContentLibraryRequest, contentLibraryOperation } from '../../../base44/shared/contentLibraryOperation.js';
import { withUserLifecycle } from '../../../base44/shared/userLifecycle.js';
import { healthReadDiagnostic } from '../../../base44/shared/healthReadDiagnostics.js';
import { retryAfterMs } from '../../../base44/shared/healthReadRetry.js';
import { loadHealthEvidence } from '../../services/internal/healthEvidenceService';
const check = (ok, detail = 'Bounded Health read regression') => { if (!ok) throw new Error(detail); };
const rejected = async work => { try { await work(); } catch (error) { return error; } throw new Error('Expected rejection'); };
const uuid = '9b688272-cd41-4202-ade3-9b1ff83ae1f0';
const rate = (seconds = '1') => ({ response: { status:503, headers:{'retry-after':seconds}, data:{error_code:'TEST_LIFECYCLE_UNAVAILABLE',request_id:uuid, diagnostic:{code:'RATE_LIMITED',httpStatus:429,stage:'LIFECYCLE_READ',durationMs:120,requestId:uuid}, private:'PRIVATE'} } });
const clock = () => { let now=0; const waits=[]; return {waits, clock:()=>now, wallClock:()=>Date.parse('2026-10-30T00:00:00Z'),sleep:async ms=>{waits.push(ms);now+=ms;},advance:ms=>{now+=ms;}}; };
/** @returns {Promise<Record<string, (...args: any[]) => Promise<any>>>} */
const ready = async () => ({nativeReadiness:async()=>nativeReadiness(nativeFixture().client('adminA')),contentCounts:async()=>verifiedCounts(),artifacts:async()=>({importPerformed:false}),contentLibrary:async()=>verifiedLibrary(),moonReadiness:async()=>verifiedMoon()});
const safe = value => check(!JSON.stringify(value).includes('PRIVATE'),'raw error escaped');
const h05 = () => H05_CASES.find(c=>c.id==='H05-009');
const partialRate = { diagnostic:{code:'RATE_LIMITED',httpStatus:429,stage:'LIFECYCLE_PRIVACY_READ',durationMs:12,requestId:uuid},retryAfterMs:1000 };

/** @type {import('./testTypes').FoundationTest[]} */
export const HEALTH_READ_RETRY_TESTS = [
 ['HD19','H05/H09 share one exact-count conflict and publish only bounded source keys, field names, reasons and totals',async()=>{
  const mapping = 'ARIES/FULL/UNKNOWN';
  const issues = [
   {entity:'message_category_mapping',key:mapping,reason:'CATEGORY_RELATION_MISMATCH',fields:['category_id','PRIVATE'],raw:'PRIVATE'},
   {entity:'message_category_lookup',key:'Dinlenme & Yavaşlama',reason:'DUPLICATE',fields:['category_code']},
   {entity:'message_pair',key:'SHF-007',reason:'MISSING_FIELD',fields:['suggestion_en']},
   {entity:'message_pair',key:'SHF-000',reason:'INVALID_NATIVE_ID',fields:['id']},
   {entity:'message_pair',key:'SHF-261',reason:'ACTIVE_STATUS_MISMATCH',fields:['is_active']},
   {entity:'message_category_mapping',key:'ARIES/FULL/PRIVATE',reason:'DUPLICATE_NATIVE_ID',fields:['id']},
   {entity:'message_category_lookup',key:'PRIVATE',reason:'VALUE_MISMATCH',fields:['display_name_en']},
   {entity:'PRIVATE',key:'PRIVATE',reason:'PRIVATE',fields:['PRIVATE']},
   ...Array.from({length:7},()=>({entity:'message_pair',key:'SHF-008',reason:'DUPLICATE',fields:['message_tr']})),
  ];
  let calls=0;
  const loaders=await ready(), library={...verifiedLibrary(),phase:'CONFLICT',ready:false,conflicts:issues,
   missingKeys:[{entity:'message_pair',key:'SHF-005',record:'PRIVATE'},{entity:'message_pair',key:'PRIVATE'}]};
  library.counts.message_pair={create:1,same:248,conflicts:10};
  library.counts.message_category_lookup={create:0,same:4,conflicts:2};
  library.counts.message_category_mapping={create:0,same:238,conflicts:2};
  loaders.contentLibrary=async()=>{calls++;return library;};
  loaders.contentCounts=async()=>({...verifiedCounts(),raw:'PRIVATE'});
  const ctx=createHealthContext(loaders);
  const [h05Result,h09Result]=await Promise.all([h05().run(ctx),firstShinkaPrerequisite(ctx)]);
  check(h05Result.status==='FAIL'&&h09Result.status==='FAIL'&&h09Result.evidence.actual.moonStatus==='PASS'&&calls===1);
  const summary=h05Result.evidence.actual.content;
  check(JSON.stringify(summary)===JSON.stringify(h09Result.evidence.actual.content)&&summary.sourceMatches&&summary.effectiveSourceMatches);
  check(summary.totalConflicts===15&&summary.conflicts.length===12&&summary.omittedConflicts===3&&summary.reasonCounts.message_pair.DUPLICATE===7&&summary.reasonCounts.message_category_lookup.DUPLICATE===1&&summary.reasonCounts.UNKNOWN.UNKNOWN===1);
  check(Object.entries(library.counts).every(([entity,counts])=>Object.entries(counts).every(([field,n])=>summary.counts[entity][field]===n)));
  check(summary.conflicts[0].key===mapping&&summary.conflicts[0].fields.join()==='category_id'&&summary.conflicts[0].reason==='CATEGORY_RELATION_MISMATCH');
  check(summary.conflicts[1].key==='Dinlenme & Yavaşlama'&&summary.conflicts[2].key==='SHF-007'&&summary.conflicts[2].fields.join()==='suggestion_en');
  check(summary.conflicts.slice(3,8).every(issue=>issue.key===null)&&summary.conflicts[7].entity===null&&summary.conflicts[7].fields.length===0);
  check(summary.missingKeys[0].key==='SHF-005'&&summary.missingKeys[1].key===null&&summary.omittedMissingKeys===0);
  safe(h05Result);safe(h09Result);check(!JSON.stringify(summary).includes('synthetic-pair-'));
  // Published 094 shape: 6/240/260 physical rows, one unrecognized pair,
  // and SHF-002 absent from the verified crosswalk. No content copied.
  const legacy=await ready();
  const oldResult={...verifiedLibrary(),phase:'CONFLICT',ready:false,conflicts:[{entity:'message_pair',key:null,reason:'UNRECOGNIZED_ROW'}]};
  delete oldResult.effectiveSourceHash;
  oldResult.counts.message_pair={create:1,same:259,conflicts:1};
  oldResult.pairIds=oldResult.pairIds.filter(row=>row.source_pair_id!=='SHF-002');
  legacy.contentLibrary=async()=>oldResult;
  for(const r of [await h05().run(legacy),await firstShinkaPrerequisite(legacy)]){
   const content=r.evidence.actual.content;
   check(r.status==='FAIL'&&content.counts.message_pair.same===259&&content.totalConflicts===1&&content.conflicts[0].reason==='UNRECOGNIZED_ROW');
   check(content.conflicts[0].fields.length===0&&content.missingKeys===null&&content.effectiveSourceMatches===null);
  }
  legacy.contentLibrary=async()=>({...oldResult,missingKeys:[{entity:'message_pair',key:'SHF-002'}]});
  check((await h05().run(legacy)).evidence.actual.content.missingKeys[0].key==='SHF-002');
 }],
 ['HD18','H09 reports missing Moon tail separately from current coverage; closed metadata never exposes conflicts or arbitrary values',async()=>{
  const ctx=await ready();
  const moon={ready:false,create:4,same:99,conflicts:[],astronomyVersion:'2.1.19',coveragePolicy:'MONTHLY_FORWARD_2Y_V1',actualCount:103,
   generatedAt:'2026-11-01T00:00:00.000Z',horizon:'2026-12-01T00:00:00.000Z',requiredCoverageEnd:'2028-12-01T00:00:00.000Z',
   coverageStart:'2026-11-01T20:28:58.794Z',coverageEnd:'2028-12-02T01:40:45.472Z',actualCoverageStart:'2026-10-03T13:25:33.710Z',actualCoverageEnd:'2028-11-02T09:17:57.674Z',
   currentCovered:true,currentPhase:'FULL',nextFullMoonAt:'2026-11-24T14:54:04.191Z',digest:'PRIVATE',records:[{private:'PRIVATE'}]};
  ctx.moonReadiness=async()=>moon;
  let r=await firstShinkaPrerequisite(ctx),summary=r.evidence.actual.moon;
  check(r.status==='BLOCKED'&&summary.missing===4&&summary.same===99&&summary.conflicts===0&&summary.currentCovered&&summary.astronomyVersion==='2.1.19');safe(r);
  for(const patch of [{ready:true,create:0},{conflicts:['PRIVATE']},{astronomyVersion:'PRIVATE'},{coveragePolicy:'PRIVATE'},{actualCoverageEnd:'PRIVATE'},{same:-1},{actualCount:1},{nextFullMoonAt:'2026-10-01T00:00:00.000Z'},{actualCoverageStart:'2027-01-01T00:00:00.000Z'},{currentCovered:false,currentPhase:null,ready:true,create:0}]){
   ctx.moonReadiness=async()=>({...moon,...patch});r=await firstShinkaPrerequisite(ctx);check(r.status==='FAIL');safe(r);
  }
  ctx.moonReadiness=async()=>({...moon,ready:true,create:0,same:103,actualCount:107,actualCoverageEnd:moon.coverageEnd});
  r=await firstShinkaPrerequisite(ctx);check(r.status==='PASS'&&r.evidence.actual.moon.missing===0);safe(r);
 }],
 ['HD11','429 then verified response: H05 and H09 coalesce two attempts, honor Retry-After and keep exact checks',async()=>{
  const time=clock();let calls=0,active=0,maxActive=0;
  const loaders=await ready();loaders.contentLibrary=options=>invokeHealthRead('contentLibrary',{action:'verify'},async()=>{
   calls++;active++;maxActive=Math.max(maxActive,active);await Promise.resolve();active--;
   if(calls===1)throw rate();return {data:verifiedLibrary()};
  },{...options,...time});
  const ctx=createHealthContext(loaders);
  const results=await Promise.all([h05().run(ctx),firstShinkaPrerequisite(ctx)]);
  check(results.every(r=>r.status==='PASS')&&calls===2&&maxActive===1&&time.waits.join(',')==='1000');
  check(results.every(r=>r.evidence.actual.content.sourceMatches&&r.evidence.actual.content.effectiveSourceMatches));
  await firstShinkaPrerequisite(ctx);check(calls===2,'later case started another read');
  check(retryAfterMs({headers:{'Retry-After':'Fri, 30 Oct 2026 00:00:02 GMT'}},time.wallClock())===2000);
  check(retryAfterMs({headers:{'retry-after':'PRIVATE'}})===null);
  check(retryAfterMs({headers:{'retry-after':'2026-10-30T00:00:00'}})===null);
 }],
 ['HD12','Persistent 429 or exhausted budget remains shared BLOCKED; no shortened Retry-After or unbounded retries',async()=>{
  for(const mode of ['persistent','long-wait','slow-first']){
   const time=clock();let calls=0;const loaders=await ready();
   loaders.contentLibrary=options=>invokeHealthRead('contentLibrary',{action:'verify'},async()=>{calls++;if(mode==='slow-first')time.advance(17500);throw rate(mode==='long-wait'?'30':'1');},{...options,...time});
   const ctx=createHealthContext(loaders), a=await h05().run(ctx),b=await firstShinkaPrerequisite(ctx);
   check(a.status==='BLOCKED'&&b.status==='BLOCKED');
   check(calls===(mode==='persistent'?2:1)&&time.waits.length===(mode==='persistent'?1:0));
   check(b.evidence.actual.diagnostics.contentLibrary.requestId===uuid&&b.evidence.actual.diagnostics.contentLibrary.httpStatus===429);
   const attempt=b.evidence.actual.readAttempts.contentLibrary;
   check(attempt.state===(mode==='persistent'?'EXHAUSTED':'BUDGET_EXHAUSTED'));
   if (mode!=='persistent') check(attempt.attempts===1&&attempt.retryAfterMs===(mode==='long-wait'?30000:1000)&&attempt.requiredMs>attempt.remainingMs);
   safe(b);
  }
 }],
 ['HD13','Authorization, client errors, malformed content/schema and mutation requests cannot acquire access through retry',async()=>{
  for(const status of [401,403,400,409]){
   let calls=0;const time=clock(),error=rate();error.response.status=status;
   const denied=await rejected(()=>invokeHealthRead('contentLibrary',{action:'verify'},async()=>{calls++;throw error;},time));
   if([401,403].includes(status))check(denied.diagnostic.code==='ACCESS_DENIED'&&denied.diagnostic.httpStatus===status);
   check(calls===1&&time.waits.length===0);
  }
  for (const response of [null, {}, {data:null}, {data:'PRIVATE'}]) {
   let count=0;const e=await rejected(()=>invokeHealthRead('contentLibrary',{action:'verify'},async()=>{count++;return response;},clock()));
   check(count===1&&e.diagnostic.code==='INVALID_RESPONSE');safe(e);
  }
  const oversized=await ready();
  const counts=verifiedCounts();counts.results[2].count=261;
  oversized.contentCounts=async()=>counts;
  oversized.contentLibrary=async()=>{throw rate();};
  const known=await h05().run(oversized);
  check(known.status==='FAIL'&&known.evidence.reason==='CONTENT_LIBRARY_SIZE_CONFLICT','known excess count hidden by unavailable verify');
  oversized.contentLibrary=async()=>{throw {response:{status:409,data:{error_code:'CONTENT_LIBRARY_SIZE_CONFLICT',diagnostic:{code:'UNKNOWN',stage:'OPERATION'},private:'PRIVATE'}}};};
  const size=await firstShinkaPrerequisite(oversized);
  check(size.status==='FAIL'&&size.evidence.actual.diagnostics.contentLibrary.code==='CONTENT_LIBRARY_SIZE_CONFLICT');safe(size);
  const sourceFailure=await ready();let reads=0;
  sourceFailure.contentLibrary=async()=>{reads++;throw {response:{status:409,data:{error_code:'CONTENT_SOURCE_MISMATCH',stage:'OPERATION',private:'PRIVATE'}}};};
  const brokenSource=createHealthContext(sourceFailure);
  const [sourceCase,dailyCase]=await Promise.all([h05().run(brokenSource),firstShinkaPrerequisite(brokenSource)]);
  check(reads===1&&sourceCase.status==='FAIL'&&sourceCase.evidence.reason==='CONTENT_SOURCE_MISMATCH'&&dailyCase.status==='FAIL');
  check(sourceCase.evidence.actual.diagnostics.verification.code==='CONTENT_SOURCE_MISMATCH'&&dailyCase.evidence.actual.diagnostics.contentLibrary.code==='CONTENT_SOURCE_MISMATCH');
  safe(sourceCase);safe(dailyCase);
  let calls=0;
  await rejected(()=>invokeHealthRead('contentLibrary',{action:'applyBatch'},async()=>{calls++;throw rate();},clock()));check(calls===1);
  for(const change of [v=>{v.sourceHash='wrong';},v=>{v.pairIds.pop();},v=>{v.pairIds[0].platform_id=' ';},v=>{v.counts.message_pair.same=259;},v=>{v.conflicts=['PRIVATE'];},v=>{v.conflicts={length:0};},v=>{v.missingKeys=[{entity:'message_pair',key:'SHF-007'}];},v=>{v.phase='PRE_IMPORT';v.ready=false;v.conflicts=['PRIVATE'];}]){
   const ctx=await ready(), value=verifiedLibrary();change(value);ctx.contentLibrary=async()=>value;
   check((await h05().run(ctx)).status==='FAIL'&&(await firstShinkaPrerequisite(ctx)).status==='FAIL');
   ctx.contentCounts=async()=>{throw rate();};check((await h05().run(ctx)).status==='FAIL','known content mismatch hidden by count rate limit');
  }
  // A mixed deployment can return exact native counts and a valid workbook
  // digest while still comparing the rows to the pre-OD-008 edition.
  const full=verifiedLibrary();
  for(const effectiveSourceHash of [undefined, full.sourceHash, 'PRIVATE']){
   const loaders=await ready();let calls=0;
   loaders.contentLibrary=async()=>{calls++;return {...full,effectiveSourceHash};};
   const shared=createHealthContext(loaders),[content,daily]=await Promise.all([h05().run(shared),firstShinkaPrerequisite(shared)]);
   check(content.status==='FAIL'&&content.evidence.reason==='EFFECTIVE_CONTENT_SOURCE_MISMATCH'&&daily.status==='FAIL'&&calls===1);
   check(daily.evidence.actual.contentReady===false&&daily.evidence.actual.contentStatus==='FAIL'&&daily.evidence.actual.moonStatus==='PASS');
   for(const result of [content,daily]){
    const receipt=result.evidence.actual.content;
    check(receipt.sourceMatches===true&&receipt.effectiveSourceMatches===(effectiveSourceHash===undefined?null:false)&&receipt.effectiveSourceHash===null);
    safe(result);
   }
  }
  for(const value of [null,{}, {ready:true}, {...verifiedMoon(),conflicts:['PRIVATE']}]){
   const ctx=await ready();ctx.moonReadiness=async()=>value;const r=await firstShinkaPrerequisite(ctx);check(r.status==='FAIL');safe(r);
  }
  const ctx=await ready();ctx.nativeReadiness=async()=>({authority:'WRONG',schemas:[]});check((await firstShinkaPrerequisite(ctx)).status==='FAIL');
 }],
 ['HD14','H09 preserves separate minimized content/Moon failures, including request IDs, even when native contract fails',async()=>{
  for(const nativeBad of [false,true]){
   const ctx=await ready();ctx.contentLibrary=async()=>{throw rate();};ctx.moonReadiness=async()=>{throw {response:{status:504,data:{request_id:'8ac5d21a-5124-41de-9312-b1a44f3df321',private:'PRIVATE'}}};};
   if(nativeBad)ctx.nativeReadiness=async()=>({authority:'WRONG'});
   const r=await firstShinkaPrerequisite(ctx),d=r.evidence.actual.diagnostics;
   check(r.status===(nativeBad?'FAIL':'BLOCKED')&&d.contentLibrary.code==='RATE_LIMITED'&&d.contentLibrary.stage==='LIFECYCLE_READ'&&d.contentLibrary.durationMs===120&&d.contentLibrary.requestId===uuid);
   check(d.moonReadiness.code==='TIMEOUT'&&d.moonReadiness.httpStatus===504&&d.moonReadiness.requestId==='8ac5d21a-5124-41de-9312-b1a44f3df321');safe(r);
  }
 }],
 ['HD15','Abort during retry wait or pending read cannot start a later attempt or cache late success; a new run is independent',async()=>{
  for(const during of ['wait','read']){
   const controller=new AbortController();let calls=0;
   /** @type {((value: any) => void) | undefined} */ let settle;const time=clock();
   const loader=options=>invokeHealthRead('contentLibrary',{action:'verify'},async()=>{calls++;if(during==='wait')throw rate();return new Promise(resolve=>{settle=resolve;});},{...options,...time,signal:controller.signal,sleep:async()=>{controller.abort();}});
   const ctx=createHealthContext({contentLibrary:loader});const result=ctx.contentLibrary();
   if(during==='read'){for(let i=0;i<5;i++)await Promise.resolve();controller.abort();}
   const error=await rejected(()=>result);check(error.readAttempt.state==='CANCELLED');
   settle?.({data:verifiedLibrary()});await Promise.resolve();check(await rejected(()=>ctx.contentLibrary())===error&&calls===1);
   const fresh=createHealthContext({contentLibrary:()=>invokeHealthRead('contentLibrary',{action:'verify'},async()=>({data:verifiedLibrary()}))});
   check((await fresh.contentLibrary()).ready===true);
  }
  /** @type {((value: any) => void) | undefined} */ let lateResolve;let pendingCalls=0;
  const late=await rejected(()=>invokeHealthRead('contentLibrary',{action:'verify'},()=>{pendingCalls++;return new Promise(resolve=>{lateResolve=resolve;});},{remainingMs:()=>260}));
  check(late.diagnostic.code==='TIMEOUT'&&pendingCalls===1);lateResolve?.({data:verifiedLibrary()});await Promise.resolve();check(pendingCalls===1);
  let calls=0;const time=clock();
  const error=await rejected(()=>invokeHealthRead('contentLibrary',{action:'verify'},async()=>{calls++;return {data:verifiedLibrary()};},{...time,remainingMs:()=>0}));
  check(calls===0&&error.diagnostic.code==='TIMEOUT');
 }],
 ['HD16','Readonly content admission runs once per request, retains gates, forwards safe retry delay and identifies lifecycle substage',async()=>{
  const counters={auth:0,user:0,privacy:0};let failStage=null,role='admin';
  const read=(key,rows)=>async()=>{counters[key]++;if(failStage===key)throw {status:429,headers:{'retry-after':'2'},message:'PRIVATE'};return rows();};
  const client=withUserLifecycle({auth:{me:async()=>{counters.auth++;return {id:'synthetic-admin',role};}},asServiceRole:{entities:{
   User:{filter:read('user',()=>[{id:'synthetic-admin',role}])},OwnerRestriction:{filter:read('privacy',()=>[])},
  }}});
  const deps={source:contentFixture().source,decision:{status:'PENDING_PRODUCT_DECISION'}};
  const request=()=>new Request('https://fixture.invalid',{method:'POST',body:JSON.stringify({action:'verify'})});
  const response=await handleContentLibraryRequest(request(),()=>client,deps);check(response.status===200&&Object.values(counters).every(n=>n===1));
  role='user';check((await handleContentLibraryRequest(request(),()=>client,deps)).status===403);role='admin';
  await rejected(()=>contentLibraryOperation(client,{action:'verify'},deps,{id:'synthetic-admin',role:'admin'}));
  for(const [key,stage] of [['user','LIFECYCLE_USER_READ'],['privacy','LIFECYCLE_PRIVACY_READ']]){
   failStage=key;const r=await handleContentLibraryRequest(request(),()=>client,deps),body=await r.json();
   check(r.status===503&&r.headers.get('retry-after')==='2'&&body.diagnostic.stage===stage&&body.diagnostic.httpStatus===429);safe(body);
   check(healthReadDiagnostic({response:{status:r.status,data:body}}).code==='RATE_LIMITED');
  }
 }],
 ['HD20','Bundled evidence shares one transport; retry only temporarily failed sources without rereading other evidence',async()=>{
  const time=clock();const seen=[];
  const invoke=async(_name,body)=>{seen.push(body.sources);return {data:{results:Object.fromEntries(body.sources.map(key=>[key,
   key==='contentLibrary'&&seen.length===1 ? partialRate : {data:key==='contentLibrary'?verifiedLibrary():verifiedMoon()},
  ]))}};};
  const values=await loadHealthEvidence(['contentLibrary','moonReadiness'],{...time,invoke});
  check(JSON.stringify(seen)==='[["contentLibrary","moonReadiness"],["contentLibrary"]]'&&time.waits.join()==='1000');
  check(values.contentLibrary.data.ready&&values.moonReadiness.data.ready&&values.contentLibrary.readAttempt.attempts===2);
  const calls=[];
  const ctx=createHealthContext({}, {suiteId:'H09',invoke:async(_name,body)=>{calls.push(body.sources);return {data:{results:{
   nativeReadiness:{data:await nativeReadiness(nativeFixture().client('adminA'))}, contentLibrary:{data:verifiedLibrary()}, moonReadiness:{data:verifiedMoon()},
  }}};}});
  const a=await Promise.all(Array.from({length:4},()=>firstShinkaPrerequisite(ctx)));
  check(a.every(row=>row.status==='PASS')&&calls.length===1&&calls[0].length===3&&!calls[0].includes('artifacts'));
 }],
 ['HD21','A settled retry cannot gain access or hide bad data; a timed-out transport blocks overlap across new runs',async()=>{
  for(const mode of ['403','malformed','long-wait','missing-hint']){
   const time=clock();let calls=0;
   const read=()=>loadHealthEvidence(['contentLibrary','moonReadiness'],{...time,invoke:async()=>{
    if(++calls>1){if(mode==='403')throw {status:403};return {data:{results:{}}};}
    return {data:{results:{moonReadiness:{data:verifiedMoon()},contentLibrary:{...partialRate,retryAfterMs:mode==='long-wait'?60000:mode==='missing-hint'?null:1000}}}};
   }});
   if(mode==='403'){check((await rejected(read)).diagnostic.code==='ACCESS_DENIED'&&calls===2);continue;}
   const value=await read();check(value.moonReadiness.data.ready);
   if(mode==='malformed')check(value.contentLibrary.diagnostic.code==='INVALID_RESPONSE'&&calls===2);
   else check(calls===1&&value.contentLibrary.readAttempt.state===(mode==='long-wait'?'BUDGET_EXHAUSTED':'RETRY_AFTER_UNKNOWN'));
  }
  /** @type {() => void} */
  let finish=()=>{throw Error('Fixture transport not started');};
  let calls=0;
  const invoke=async()=>{if(++calls===1)await new Promise(resolve=>{finish=()=>resolve(undefined);});return {data:{results:{moonReadiness:{data:verifiedMoon()}}}};};
  const read=options=>loadHealthEvidence(['moonReadiness'],{invoke,...options});
  const timeout=await read({remainingMs:()=>270});
  check(timeout.moonReadiness.diagnostic.code==='TIMEOUT'&&calls===1);
  const blocked=await read({});check(blocked.moonReadiness.readAttempt.state==='PREVIOUS_IN_FLIGHT'&&calls===1);
  finish();for(let i=0;i<5;i++)await Promise.resolve();
  check((await read({})).moonReadiness.data.ready&&calls===2);
 }],
 ['HD22','Account-scope cancellation discards its late result and admits no overlapping or stale read in a fresh run',async()=>{
  const old = new AbortController();
  let finish=()=>{}, calls=0;
  const invoke=async()=>{
   const call=++calls;
   if(call===1)await new Promise(resolve=>{finish=()=>resolve(undefined);});
   return {data:{results:{moonReadiness:{data:{accountScope:call}}}}};
  };
  const read=signal=>loadHealthEvidence(['moonReadiness'],{signal,invoke});
  const awaiting=read(old.signal);
  await Promise.resolve();old.abort();
  check((await rejected(()=>awaiting)).readAttempt.state==='CANCELLED');
  const whileOld=(await read(new AbortController().signal)).moonReadiness;
  check(whileOld.readAttempt.state==='PREVIOUS_IN_FLIGHT'&&!whileOld.data&&calls===1);
  finish();for(let i=0;i<5;i++)await Promise.resolve();
  check((await read(new AbortController().signal)).moonReadiness.data.accountScope===2&&calls===2);
 }],
 ['HD17','Entity probe preserves full coverage and safe results with at most three simultaneous SDK reads',async()=>{
  let active=0,maxActive=0,calls=0;
  const entities=Object.fromEntries(DOMAIN_ENTITIES.map((d,i)=>[d.plannedName,{list:async(sort,limit,skip,fields)=>{
   check(sort==='id'&&limit===1&&skip===0&&fields?.join()==='id');
   active++;calls++;maxActive=Math.max(maxActive,active);await Promise.resolve();active--;
   if(i===0)throw {status:404};if(i===1)throw {status:429};
   if(i===2)return [{}];return i%2===0?[]:[{id:'synthetic-id'}];
  }}]));
  const value=await internalHealthOperation({asServiceRole:{entities}},{action:'probe'});
  check(calls===DOMAIN_ENTITIES.length&&maxActive===3&&active===0&&value.results.length===DOMAIN_ENTITIES.length);
  check(value.results[0].state==='ABSENT'&&value.results[1].state==='INCONCLUSIVE'&&value.results[2].state==='INCONCLUSIVE'&&value.results.slice(3).every((r,i)=>r.state===(i%2===0?'PRESENT':'INCONCLUSIVE')));safe(value);
  const { H04_CASES } = await import('../health/cases/h04');
  const physical = H04_CASES.find(def => def.id === 'H04-006');
  const evaluate = rows => physical.run({entityProbe:async()=>rows});
  const confirmed = value.results.map(r => ({...r,state:'PRESENT'}));
  check((await evaluate(confirmed)).status==='PASS' && (await evaluate(value.results)).status==='BLOCKED');
  check((await evaluate([...confirmed.slice(1),confirmed[1]])).status==='FAIL' && (await evaluate(confirmed.slice(1))).status==='FAIL');
 }],
];