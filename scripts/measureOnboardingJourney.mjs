import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

// Local-only instrumentation: no live client, network, names, IDs or payloads in output.
const root=process.cwd(), source=path.resolve(process.env.ONBOARDING_JOURNEY_SOURCE||root), health=process.env.ONBOARDING_JOURNEY_HEALTH==='1', scratch=await mkdtemp(path.join(root,'.shinka-onboarding-measure-'));
const originalDate=Date, originalFetch=globalThis.fetch, originalInfo=console.info, metricTest=process.env.ONBOARDING_METRICS_FIXTURE==='1', metricLogs=[], fixed='2026-10-20T12:00:00.000Z';
const plugin={name:'synthetic-onboarding-measure',resolveId(id){
 if(id==='synthetic:entry'||id==='synthetic:platform'||id==='virtual:shinka-static-evidence')return '\0'+id;
 if(id==='base44:runtime'||id==='npm:@base44/sdk@0.8.54')return '\0synthetic:platform';
 if(id.startsWith('@/'))return path.join(source,'src',id.slice(2));
},load(id){
 if(id==='\0virtual:shinka-static-evidence')return 'export default {};';
 if(id==='\0synthetic:platform')return `const clients=new WeakMap(),tasks=[];export const bind=(r,c)=>clients.set(r,c);export const createClientFromRequest=r=>clients.get(r);export const secrets={get:k=>k==='SHINKA_TERMS_VERSION'?'test-terms-v1':k==='SHINKA_ONBOARDING_METRICS'&&${metricTest}?'2026-10-20T12:00:00Z|2026-10-20T12:25:00Z|0123456789abcdef0123456789abcdef':undefined};export const waitUntil=p=>tasks.push(p);export const drain=async()=>{while(tasks.length)await Promise.all(tasks.splice(0));};`;
 if(id==='\0synthetic:entry')return `export {default as onboarding} from ${JSON.stringify(path.join(source,'base44/functions/onboarding/entry.ts'))};export {default as dailyMessage} from ${JSON.stringify(path.join(source,'base44/functions/dailyMessage/entry.ts'))};export {default as applicationSession} from ${JSON.stringify(path.join(source,'base44/functions/applicationSession/entry.ts'))};export {default as termsAcceptance} from ${JSON.stringify(path.join(source,'base44/functions/termsAcceptance/entry.ts'))};export {nativeFixture} from ${JSON.stringify(path.join(source,'src/foundation/tests/nativeFixture.js'))};export {contentBlueprint} from ${JSON.stringify(path.join(source,'base44/shared/contentImportPlan.js'))};export {FIRST_CONTENT_SOURCE} from ${JSON.stringify(path.join(source,'base44/shared/firstContentSource.js'))};export {CONTENT_CATEGORY_DECISION} from ${JSON.stringify(path.join(source,'base44/shared/contentCategoryDecision.js'))};export {BUILD_MARKER} from ${JSON.stringify(path.join(source,'src/foundation/buildMarker.js'))};export {bind,drain} from 'synthetic:platform';`;
}};
try {
 const entry=path.join(scratch,'entry.mjs');await writeFile(entry,plugin.load('\0synthetic:entry'));
 await build({root,configFile:false,logLevel:'silent',plugins:[plugin],build:{ssr:entry,outDir:scratch,emptyOutDir:false,minify:false,rollupOptions:{output:{entryFileNames:'runtime.mjs'}}}});
 const rt=await import(pathToFileURL(path.join(scratch,'runtime.mjs')));
 globalThis.fetch=async()=>{throw new Error('EXTERNAL_NETWORK_FORBIDDEN_IN_MEASUREMENT');};
 if(metricTest)console.info=(event,payload)=>{if(event==='SHINKA_ONBOARDING_METRICS')metricLogs.push(JSON.parse(payload));};
 globalThis.Date=class extends originalDate{constructor(...a){super(...(a.length?a:[fixed]));}static now(){return originalDate.parse(fixed);}};
 const fixture=rt.nativeFixture({granted:false});fixture.tables.UserProfile=[];fixture.tables.UserPreferences=[];fixture.tables.WelcomeTermsIntent=[];
 const blueprint=rt.contentBlueprint(rt.FIRST_CONTENT_SOURCE,rt.CONTENT_CATEGORY_DECISION),ids=new Map();
 const tableNames={message_category_lookup:'MessageCategoryLookup',message_pair:'MessagePair',message_category_mapping:'MessageCategoryMapping'};
 for(const [entity,entries] of Object.entries(blueprint)){
  fixture.tables[tableNames[entity]]=entries.map((entry,i)=>{const row={...entry.record,id:`fixture-${entity}-${i}`};if(entity==='message_category_lookup')ids.set(`@category:${row.category_code}`,row.id);if(row.category_id)row.category_id=ids.get(row.category_id);return row;});
 }
 const raw=fixture.raw(), results=[],totals={},uuid='00000000-0000-4000-8000-000000000023';let phase=null;
 function count(entity,method){const k=`${entity}.${method}`;phase.operations[k]=(phase.operations[k]||0)+1;}
 const entities=new Proxy(raw.asServiceRole.entities,{get(target,name){const api=target[name];return new Proxy(api,{get(obj,method){if(method==='upsert')return async(records,{key})=>{count(name,'upsert');const keys=[key].flat(),written=[];let created=0;for(const record of records){let row=fixture.tables[name].find(r=>keys.every(k=>r[k]===record[k]));if(row)Object.assign(row,record);else{row={id:`fixture-row-${++fixture.state.sequence}`,created_date:fixed,...((name==='UserProfile')?{account_status:'ACTIVE'}:{}),...structuredClone(record)};fixture.tables[name].push(row);fixture.state.calls.push({name,method:'create',args:[]});created++;}written.push(row);}return {records:written,created,updated:records.length-created};};if(name==='WelcomeTermsIntent'&&method==='count')return async query=>{count(name,'count');return fixture.tables.WelcomeTermsIntent.filter(row=>row.expires_at>query.expires_at.$gt).length;};const value=obj[method];return typeof value==='function'?(...args)=>{count(name,method);return value(...args);}:value;}});}});
 const client={...raw,auth:{me:()=>{count('AUTH','me');return raw.auth.me();}},asServiceRole:{entities}};
 async function call(step,handler,body){phase={step,functions:1,entityReads:0,auth:0,writes:0,operations:{}};const req=new Request('https://synthetic.invalid',{method:'POST',headers:metricTest?{'x-shinka-onboarding-metrics':'0123456789abcdef0123456789abcdef'}:{},body:JSON.stringify(body)});rt.bind(req,client);const response=await handler(req);const data=await response.json();await rt.drain();if(!response.ok)throw Error(`${step}: HTTP ${response.status} ${data.error_code||'UNKNOWN'}`);for(const [key,n] of Object.entries(phase.operations)){totals[key]=(totals[key]||0)+n;if(key==='AUTH.me')phase.auth+=n;else if(key.endsWith('.filter')||key.endsWith('.count'))phase.entityReads+=n;else phase.writes+=n;}results.push(phase);return data;}
 results.push({step:'1/5 intro',functions:0,entityReads:0,auth:0,writes:0,operations:{}});
 await call('2/5 terms policy',rt.termsAcceptance,{action:'policy'});
 const welcome=await call('2/5 prepare consent',rt.termsAcceptance,{action:'stageWelcome',version:'test-terms-v1',confirmed:true,age_confirmed:true});
 // External OAuth and Base44 auth provider traffic are deliberately not simulated.
 await call('2/5 authenticated session',rt.applicationSession,{});
 await call('2/5 complete consent',rt.termsAcceptance,{action:'completeWelcome',receipt:welcome.receipt,expected_owner:'ownerA'});
 await call('2/5 verified session',rt.applicationSession,{});
 await call('3/5 initial hydrate',rt.onboarding,{action:'hydrate'});
 const initialized=await call('3/5 initialize',rt.onboarding,{action:'initialize',language_code:'tr',timezone:'Europe/Istanbul',action_id:uuid});
 if(initialized.initializationSnapshot!==true)await call('3/5 hydrate after initialize',rt.onboarding,{action:'hydrate'});
 results.push({step:'3/5 name entry',functions:0,entityReads:0,auth:0,writes:0,operations:{}});
 await call('4/5 profile save',rt.onboarding,{action:'saveProfile',display_name:'Fixture',birth_date:'1990-01-01',birth_time:null,birthplace_geonames_id:null,action_id:uuid});
 await call(health?'5/5 health details':'5/5 no health details',rt.onboarding,{action:'saveCycle',period_start_date:health?'2026-10-10':null,period_duration_days:health?5:null,initial_cycle_length_days:health?28:null,health_consent:health,action_id:uuid});
 const daily=await call('first insight',rt.dailyMessage,{action:'today',timezone:'Europe/Istanbul'});
 assert.equal(daily.state,'ACTIVE_EXISTING_USER');assert.equal(fixture.tables.UserDailyMessage.length,1);
 assert.equal(fixture.tables.UserHealthConsent.length,health?1:0);assert.equal(fixture.tables.UserPeriodRecord.length,health?1:0);
 const filterCalls=fixture.state.calls.filter(c=>c.method==='filter').length;
 const mutationCalls=fixture.state.calls.filter(c=>['create','update','updateMany','delete','deleteMany'].includes(c.method)).length;
 assert.equal(results.reduce((n,r)=>n+r.entityReads,0),filterCalls+(totals['WelcomeTermsIntent.count']||0));
 assert.equal(results.reduce((n,r)=>n+r.writes,0),mutationCalls);
 if(metricTest){assert.equal(metricLogs.length,results.reduce((n,r)=>n+r.functions,0));assert.equal(metricLogs.filter(v=>v.function==='onboarding'&&v.action==='hydrate').length,initialized.initializationSnapshot===true?1:2);assert.equal(metricLogs.filter(v=>v.function==='dailyMessage'&&v.action==='today').length,1);assert.equal(metricLogs.filter(v=>v.function==='termsAcceptance'&&v.action==='completeWelcome').length,1);assert.equal(metricLogs.reduce((n,r)=>n+r.entityReads,0),filterCalls+(totals['WelcomeTermsIntent.count']||0));assert.equal(metricLogs.reduce((n,r)=>n+r.authCalls,0),results.reduce((n,r)=>n+r.auth,0));assert(!JSON.stringify(metricLogs).includes('ownerA'));assert(!JSON.stringify(metricLogs).includes('Fixture'));}
 const sorted=Object.entries(totals).sort((a,b)=>b[1]-a[1]);
 console.log(JSON.stringify({scope:'SYNTHETIC_IN_MEMORY_NO_PROVIDER_OR_NETWORK',build:rt.BUILD_MARKER,rows:results,total:results.reduce((a,r)=>({functions:a.functions+r.functions,entityReads:a.entityReads+r.entityReads,auth:a.auth+r.auth,writes:a.writes+r.writes}),{functions:0,entityReads:0,auth:0,writes:0}),topOperations:sorted,first429:null,limitations:['No Google or Base44 platform traffic','Direct production handler invocation, not full browser interactions','No server rate limit or concurrency simulated']},null,2));
} finally {globalThis.Date=originalDate;globalThis.fetch=originalFetch;console.info=originalInfo;await rm(scratch,{recursive:true,force:true});}
