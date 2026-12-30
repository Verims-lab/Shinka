import { journeyBoundaries } from '../base44/shared/journeyAdmission.js';
import { createCalendarReadContext, withCalendarReads } from '../base44/shared/calendarReadContext.js';
import { createCalendarClient } from '../base44/shared/nativeCalendarClient.js';
import { onboardingCycleAccess } from '../base44/shared/onboardingCycleAccess.js';
import { handleCalendarRequest } from '../base44/shared/calendarOperation.js';
import { handlePatternRequest } from '../base44/shared/patternOperation.js';
import { guardSelfReadOwner } from '../base44/shared/nativeDomainGuard.js';
import { createYouClient } from '../base44/shared/nativeYouClient.js';
import { artifactOperation } from '../base44/shared/contentArtifactOperation.ts';
// Execute current TS routing/session entry points with platform imports replaced.
// Native auth/lifecycle/write guards are real; no network, SQL or user mutations.
import { readFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';
import assert from 'node:assert/strict';
import ts from 'typescript';
import { withUserLifecycle } from '../base44/shared/userLifecycle.js';
import { withNativeWriteChecks } from '../base44/shared/nativeWriteChecks.js';
import * as authorization from '../base44/shared/internalAuthorization.js';
import * as privacyPolicy from '../base44/shared/privacyPolicy.js';
import * as healthReadDiagnostics from '../base44/shared/healthReadDiagnostics.js';
import * as boundedJson from '../base44/shared/boundedJson.js';
import * as termsAcceptance from '../base44/shared/termsAcceptance.js';
import * as geonamesGuard from '../base44/shared/geonamesGuard.js';
import { internalHealthOperation } from '../base44/shared/internalHealthOperations.js';
import { readHealthEvidence } from '../base44/shared/healthEvidenceRead.js';
import { nativeReadiness } from '../base44/shared/nativeReadiness.js';
import { contentLibraryOperation } from '../base44/shared/contentLibraryOperation.js';
export async function verifyNativeEntries(root) {
  for (const [handler,action] of [[handleCalendarRequest,'read'],[handlePatternRequest,'themes']]) {
    const response=await handler(new Request('https://fixture.invalid/read',{method:'POST',body:JSON.stringify({action})}),()=>({auth:{me:async()=>{throw {response:{status:429,headers:{'retry-after':'2'},data:{private:'NEVER_SERIALIZE'}}};}}}));
    const data=await response.json();assert.equal(response.status,429);assert.equal(data.diagnostic.httpStatus,429);
    assert.equal(response.headers.get('Retry-After'),'2');
    assert.equal(data.diagnostic.stage,'SESSION_AUTH');assert.equal(data.retry_after_ms,2000);
    assert.match(data.diagnostic.requestId,/^[a-f0-9-]{36}$/);assert.ok(!JSON.stringify(data).includes('NEVER_SERIALIZE'));
  }
  let role = 'admin', exists = true, token = true, secretReads = 0;
  const runtime = { secrets: { get: name => { assert.equal(name,'SHINKA_TERMS_VERSION');secretReads++;return 'test-terms-v1'; } } };
  const termsRows=[{id:'synthetic-acceptance',user_id:'synthetic-admin',terms_version:'test-terms-v1',accepted_at:'2026-11-01T12:00:00.000Z',status:'ACCEPTED',document_url:termsAcceptance.TERMS_URL,intent_id:'00000000-0000-4000-8000-000000000001'}];
  const client = { auth: { me: async () => token ? { id: 'synthetic-admin', role: 'cached-admin' } : null }, asServiceRole: { entities: {
    User: {
      filter: async () => exists ? [{ id: 'synthetic-admin', role }] : [],
      get: async id => {
        assert.equal(id, 'synthetic-admin');
        if (!exists) throw Object.assign(new Error('FIXTURE_NOT_FOUND'), { status: 404 });
        return { id, role };
      },
    },
    OwnerRestriction: { filter: async () => [] },
    UserTermsAcceptance: { filter: async query => termsRows.filter(row=>row.user_id===query.user_id&&row.terms_version===query.terms_version), create:async row=>{const saved={id:'new-acceptance',...row};termsRows.push(saved);return saved;} },
  } } };
  const safeLogs=[];
  const load = async (path, imports) => {
    const output = ts.transpileModule(await readFile(`${root}/${path}`, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const exports = {};
    runInNewContext(output, { exports, Request, Response, crypto, console:{error:(...args)=>safeLogs.push(args)}, require: name => { assert.ok(Object.hasOwn(imports,name), `Unexpected import: ${name}`); return imports[name]; } }, { timeout: 1000 });
    return exports;
  };
  const native = await load('base44/shared/nativeClient.ts', {
    'npm:@base44/sdk@0.8.54': { createClientFromRequest: () => client },
    'base44:runtime': runtime,
    './nativeCalendarClient.js': { createCalendarClient },
    './onboardingCycleAccess.js': { onboardingCycleAccess },
    './journeyAdmission.js': { journeyBoundaries },
    './calendarReadContext.js': { withCalendarReads },
    './termsAcceptance.js': termsAcceptance,
    './userLifecycle.js': { withUserLifecycle }, './nativeWriteChecks.js': { withNativeWriteChecks },
  });
  assert.equal(native.createNativeClient({}).shinkaWriteOnboardingCycle, undefined);
  assert.equal(native.createNativeClient({}, { terms:false, onboardingCycle:true }).shinkaWriteOnboardingCycle, undefined);
  assert.equal(typeof native.createNativeClient({}, { onboardingCycle:true }).shinkaWriteOnboardingCycle, 'function');
  const session = await load('base44/functions/applicationSession/entry.ts', {
    'npm:@base44/sdk@0.8.54': { createClientFromRequest: () => client },
    '../../shared/nativeClient.ts': native, '../../shared/internalAuthorization.js': authorization,
    '../../shared/privacyPolicy.js': privacyPolicy, '../../shared/healthReadDiagnostics.js': healthReadDiagnostics, '../../shared/boundedJson.js': boundedJson,
    'base44:runtime': runtime, '../../shared/termsAcceptance.js': termsAcceptance,
  });
  const artifacts = await load('base44/functions/validateContentArtifacts/entry.ts', {
    '../../shared/nativeClient.ts': native,
    '../../shared/internalAuthorization.js': authorization,
    '../../shared/contentArtifactOperation.ts': { artifactOperation },
  });
  const artifactCall = () => artifacts.default(new Request('https://fixture.invalid/artifacts', {method:'POST',body:'{"mode":"fixture"}'}));
  assert.equal((await (await artifactCall()).json()).mode, 'fixture');
  role = 'user'; assert.equal((await artifactCall()).status, 403);
  role = 'admin';
  const call = body => session.default(new Request('https://fixture.invalid/session', { method: 'POST', body }));
  const termsEntry=await load('base44/functions/termsAcceptance/entry.ts',{
    'npm:@base44/sdk@0.8.54':{createClientFromRequest:()=>client},'base44:runtime':runtime,
    '../../shared/userLifecycle.js':{withUserLifecycle},'../../shared/termsAcceptance.js':termsAcceptance,
  });
  const termsCall=body=>termsEntry.default(new Request('https://fixture.invalid/terms',{method:'POST',body:JSON.stringify(body)}));
  token=false;assert.equal((await termsCall({action:'policy'})).status,200);assert.equal((await termsCall({action:'status'})).status,401);token=true;
  termsRows.length=0;
  assert.equal((await (await call('{}')).json()).terms.state,'REQUIRED');
  await assert.rejects(native.createNativeClient({}).auth.me(),{code:'TERMS_REQUIRED'});
  const acceptance={action:'accept',version:'test-terms-v1',confirmed:true,age_confirmed:true,intent_id:crypto.randomUUID()};
  const before=Date.now();assert.equal((await termsCall(acceptance)).status,200);
  assert.equal(termsRows[0].user_id,'synthetic-admin');assert.ok(Date.parse(termsRows[0].accepted_at)>=before&&Date.parse(termsRows[0].accepted_at)<=Date.now());
  assert.equal((await termsCall({...acceptance,accepted_at:'1990-01-01T00:00:00Z'})).status,400);
  assert.equal((await native.createNativeClient({}).auth.me()).id,'synthetic-admin');
  assert.equal((await (await call('{}')).json()).role, 'admin');
  role = 'user'; assert.equal((await (await call('{}')).json()).role, 'user');
  exists = false; assert.equal((await call('{}')).status,401);
  exists = true; token = false; assert.equal((await call('{}')).status,401);
  token = true; assert.equal((await call('{')).status,400); assert.equal((await call('{"role":"admin"}')).status,400);
  assert.equal((await call(' '.repeat(1001))).status,413);
  const originalPrivacyRead=client.asServiceRole.entities.OwnerRestriction.filter;
  const originalTermsRead=client.asServiceRole.entities.UserTermsAcceptance.filter;
  let privacyReads=0, termsReads=0;
  client.asServiceRole.entities.OwnerRestriction.filter=async query=>{
    assert.ok(query.$or.some(filter=>filter.target_id==='synthetic-admin'));
    assert.ok(query.$or.some(filter=>filter.user_id==='synthetic-admin'));
    privacyReads++;
    return [{id:'synthetic-privacy',user_id:'synthetic-admin',request_key:'synthetic-key',kind:'DELETE_ACCOUNT',
      status:'IN_PROGRESS',requested_at:'2026-11-01T12:00:00.000Z'}];
  };
  client.asServiceRole.entities.UserTermsAcceptance.filter=async()=>{termsReads++;return [];};
  try {
    const denied=await call('{}');
    const blocked=await denied.json();
    assert.equal(denied.status,403);assert.equal(blocked.error_code,'ACCOUNT_DELETION_IN_PROGRESS');
    assert.equal(blocked.diagnostic.stage,'LIFECYCLE_PRIVACY_READ');
    assert.equal(privacyReads,1);assert.equal(termsReads,0);
    client.asServiceRole.entities.OwnerRestriction.filter=async()=>{privacyReads++;return [];};
    client.asServiceRole.entities.UserTermsAcceptance.filter=async()=>{throw {originalError:{response:{status:429,headers:{'Retry-After':'3'},data:{private:'PRIVATE_RAW'}}}};};
    const sessionResponse=await call('{}'),data=await sessionResponse.json();
    assert.equal(privacyReads,2);assert.equal(sessionResponse.status,200);
    assert.equal(data.terms.state,'UNAVAILABLE');assert.equal(data.terms.diagnostic.code,'RATE_LIMITED');
    assert.equal(data.terms.diagnostic.httpStatus,429);assert.equal(data.terms.diagnostic.stage,'TERMS_READ');
    assert.match(data.terms.diagnostic.requestId,/^[a-f0-9-]{36}$/);assert.equal(data.terms.retry_after_ms,3000);
    const limited=await termsCall({action:'status'});
    assert.equal(limited.status,429);assert.equal(limited.headers.get('Retry-After'),'3');
    assert.equal((await limited.json()).retry_after_ms,3000);
    await assert.rejects(native.createNativeClient({}).auth.me(),{status:429,code:'TERMS_RATE_LIMITED',retryAfterMs:3000});
    client.asServiceRole.entities.UserTermsAcceptance.filter=async()=>[null];
    const malformed=(await (await call('{}')).json()).terms;
    assert.equal(malformed.state,'UNAVAILABLE');assert.equal(malformed.diagnostic.stage,'TERMS_READ');
    assert.equal(malformed.diagnostic.code,'INVALID_RESPONSE');assert.equal(malformed.retry_after_ms,undefined);
    await assert.rejects(native.createNativeClient({}).auth.me(),{status:503,code:'TERMS_STATE_UNAVAILABLE'});
  } finally {
    client.asServiceRole.entities.UserTermsAcceptance.filter=originalTermsRead;
    client.asServiceRole.entities.OwnerRestriction.filter=originalPrivacyRead;
  }
  for(const status of [429,503,504]) {
    client.asServiceRole.entities.OwnerRestriction.filter=async()=>{throw {status,message:'PRIVATE_RAW_ERROR',response:{status,headers:{'retry-after':'2'},data:{private:'PRIVATE_RESPONSE'}}};};
    const response=await call('{}'),data=await response.json();
    assert.equal(response.status,503);assert.equal(data.diagnostic.stage,'LIFECYCLE_PRIVACY_READ');assert.equal(data.retry_after_ms,2000);
    assert.equal(data.diagnostic.code,status===429?'RATE_LIMITED':status===504?'TIMEOUT':'SERVICE_UNAVAILABLE');
    assert.ok(!JSON.stringify(data).includes('PRIVATE'));
  }
  client.asServiceRole.entities.OwnerRestriction.filter=originalPrivacyRead;
  assert.ok(!JSON.stringify(safeLogs).includes('PRIVATE'));
  assert.ok(secretReads>0, 'Only the explicit server legal version is read; no SQL, provider or maintenance credential');
  const handler = (_req, createClient, deps) => { assert.equal(createClient,native.createNativeClient); assert.equal(deps.native,true); return 'native-route'; };
  const dailyHandler=(_req,createClient,deps)=>{assert.equal(typeof createClient,'function');assert.equal(createClient({}).shinkaNative,true);assert.equal(deps.native,true);return 'native-route';};
  const daily = await load('base44/functions/dailyMessage/entry.ts', {
    'npm:@base44/sdk@0.8.54':{createClientFromRequest:()=>client}, 'base44:runtime':runtime,
    '../../shared/nativeClient.ts': native,
    '../../shared/dailyMessageOperation.js': { handleDailyMessageRequest: dailyHandler },
    '../../shared/dailySelectionLibrary.js': { readDailySelectionLibrary() {} },
    '../../shared/firstContentSource.js': { FIRST_CONTENT_SOURCE: {} },
    '../../shared/contentCategoryDecision.js': { CONTENT_CATEGORY_DECISION: {} },
  });
  const calendar = await load('base44/functions/calendar/entry.ts', { '../../shared/nativeClient.ts': native, '../../shared/calendarOperation.js': { handleCalendarRequest: async (_req, createClient, deps) => {
    assert.equal(deps.native,true);
    let attempts=0;const original=client.asServiceRole.entities.User.get;
    client.asServiceRole.entities.User.get=async(...args)=>{if(++attempts===1)throw {response:{status:429,headers:{'retry-after':'1'}}};return original(...args);};
    const waits = [];
    let elapsed = 0;
    const context = createCalendarReadContext({ now: () => elapsed, sleep: async ms => { waits.push(ms); elapsed += ms; }, emit() {} });
    try { const admitted=createClient({},context);assert.equal((await admitted.auth.me()).id,'synthetic-admin');assert.equal(attempts,2);assert.deepEqual(waits,[1000]);
      const originalTermsRead=client.asServiceRole.entities.UserTermsAcceptance.filter;
      client.asServiceRole.entities.UserTermsAcceptance.filter=async()=>{throw{response:{status:429,headers:{'retry-after':'60'}}};};
      try {
        const reads=createCalendarReadContext({sleep:async()=>{throw new Error('LONG_RETRY_MUST_NOT_WAIT');},emit:()=>{}});
        const failed=await handleCalendarRequest(new Request('https://fixture.invalid/calendar',{method:'POST',body:'{"action":"read"}'}),(_req,ctx)=>native.createNativeClient(_req,{calendarReads:ctx}),{native:true,reads});
        const body=await failed.json();assert.equal(failed.status,429);assert.equal(failed.headers.get('Retry-After'),'60');assert.ok(body.retry_after_ms>59000&&body.retry_after_ms<=60000);
      }finally{client.asServiceRole.entities.UserTermsAcceptance.filter=originalTermsRead;}
      const savedTerms=termsRows.splice(0);try{await assert.rejects(admitted.auth.me(),{code:'TERMS_REQUIRED'});}finally{termsRows.push(...savedTerms);}
    } finally {client.asServiceRole.entities.User.get=original;context.close();}
    return 'native-route';
  } } });
  assert.equal(await daily.default({}), 'native-route'); assert.equal(await calendar.default({}), 'native-route');
  const patternEvidence = [];
  const pattern = await load('base44/functions/pattern/entry.ts', {
    '../../shared/nativeClient.ts': native,
    '../../shared/nativeDomainGuard.js': { guardSelfReadOwner },
    '../../shared/patternOperation.js': { handlePatternRequest: (req, createClient, options) => {
      assert.equal(createClient, native.createNativePatternClient);
      assert.equal(options.guardOwner, guardSelfReadOwner);
      return handlePatternRequest(req, createClient, { ...options, emit: row => patternEvidence.push(row) });
    } },
  });
  const entities = client.asServiceRole.entities;
  entities.UserProfile = { filter: async query => {
    assert.equal(query.user_id, 'synthetic-admin');
    return [{ user_id: query.user_id, account_status: 'ACTIVE' }];
  } };
  entities.UserDailyMessage = { filter: async query => { assert.equal(query.user_id, 'synthetic-admin'); return []; } };
  entities.MoonPhaseLookup = { filter: async () => [] };
  const patternCall = action => pattern.default(new Request('https://fixture.invalid/pattern', {
    method: 'POST', body: JSON.stringify({ action, timezone: 'UTC' }),
  }));
  for (const [action, state, reads] of [['themes','EMPTY',12], ['lunar','PARTIAL',11]]) {
    const response = await patternCall(action);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('X-Shinka-Pattern-Version'), 'pattern-read/118');
    assert.equal((await response.json()).state, state);
    assert.equal(patternEvidence.at(-1).reads, reads);
  }
  token = false;
  try { assert.equal((await patternCall('themes')).status, 401); }
  finally { token = true; }
  const you = await load('base44/functions/you/entry.ts', {
    '../../shared/nativeYouClient.js': { createYouClient },
    'base44:runtime': { secrets: { get: name => { assert.equal(name, 'GEONAMES_USERNAME'); youSecretReads++; return 'synthetic-public-provider-name'; } } },
    '../../shared/geonamesGuard.js': geonamesGuard,
    '../../shared/geonamesDailyQuota.js': { createDailyQuota: () => async () => null },
    'npm:@base44/sdk@0.8.54': { createClientFromRequest: () => ({ asServiceRole: { entities: { GeoNamesDailyQuota: {} } } }) },
    '../../shared/geonamesAdapter.js': { createGeoNamesAdapter: config => ({ resolve: async id => { assert.equal(id, 123); return { fixture: config.username }; } }) },
    '../../shared/youOperation.js': { handleYouRequest: (_req, createClient, deps) => { assert.equal(typeof createClient(_req).shinkaUpdateYou, 'function'); assert.equal(typeof deps.geoNamesFor, 'function'); assert.equal(deps.geoNames, undefined); youDeps = deps; return 'you-route'; } },
  });
  let youSecretReads = 0, youDeps = null;
  assert.equal(await you.default({}), 'you-route');
  assert.equal(youSecretReads, 0, 'You read/hydrate must not read the GeoNames secret');
  assert.equal((await youDeps.geoNamesFor('synthetic-owner').resolve(123)).fixture, 'synthetic-public-provider-name');
  assert.equal(youSecretReads, 1);
  const rawClient = () => client;
  const privacy = await load('base44/functions/accountPrivacy/entry.ts', {
    'npm:@base44/sdk@0.8.54': { createClientFromRequest: rawClient },
    '../../shared/privacyOperation.js': { handlePrivacyRequest: (_req, createClient) => { assert.equal(createClient, rawClient); return 'owner-privacy-route'; } },
  });
  assert.equal(await privacy.default({}), 'owner-privacy-route');
  const health = await load('base44/functions/internalHealth/entry.ts', {
    'npm:@base44/sdk@0.8.54': {createClientFromRequest:rawClient},
    'base44:runtime': runtime,
    '../../shared/termsAcceptance.js':termsAcceptance,
    '../../shared/userLifecycle.js':{withUserLifecycle},
    '../../shared/internalAuthorization.js':authorization,
    '../../shared/internalHealthOperations.js':{internalHealthOperation},
    '../../shared/healthPersistence.js':{healthUploadSigner:()=>{throw new Error('UNEXPECTED_SIGNER');}},
    '../../shared/geonamesRuntimeProbe.js':{createGeoNamesRuntimeProbe:()=>()=>{throw new Error('UNEXPECTED_PROVIDER_CALL');}},
    '../../shared/functionalHealth.js':await import('../base44/shared/functionalHealth.js'),
    '../../shared/adminTestPreview.js':await import('../base44/shared/adminTestPreview.js'),
    '../../shared/healthEvidenceRead.js':{readHealthEvidence}, '../../shared/nativeReadiness.js':{nativeReadiness},
    '../../shared/contentLibraryOperation.js':{contentLibraryOperation}, '../../shared/contentArtifactOperation.ts':{artifactOperation},
    'npm:astronomy-engine@2.1.19':await import('astronomy-engine'),
    '../../shared/firstContentSource.js':{FIRST_CONTENT_SOURCE:{}},
    '../../shared/contentCategoryDecision.js':{CONTENT_CATEGORY_DECISION:{status:'PENDING_PRODUCT_DECISION'}},
  });
  let historyReads=0;
  client.asServiceRole.entities.InternalHealthRun={filter:async(_query,_sort,limit,_offset,fields)=>{
    historyReads++;assert.equal(limit,20);assert.ok(!fields.includes('report_json'));return [];
  }};
  const healthCall=body=>health.default(new Request('https://fixture.invalid/health',{method:'POST',body:JSON.stringify(body)}));
  role='admin';assert.equal((await healthCall({action:'list'})).status,200);
  role='user';assert.equal((await healthCall({action:'list'})).status,403);
  token=false;assert.equal((await healthCall({action:'list'})).status,401);token=true;role='admin';
  assert.equal((await healthCall({action:'dailyReferenceMigration',request:{action:'dryRun'}})).status,409);
  assert.equal((await healthCall({action:'healthRetention',request:{action:'dryRun'}})).status,409);
  assert.equal((await healthCall({action:'delete',entity:'User'})).status,400);
  assert.equal(historyReads,1);
  const evidence={action:'readEvidence',sources:['nativeReadiness','contentCounts','contentLibrary','moonReadiness']};
  const seen = {auth:0,user:0,restrictions:0,terms:0,counts:0,writes:0};
  const savedUserGet=entities.User.get, savedAuth=client.auth.me;
  client.auth.me=async()=>{seen.auth++;return savedAuth();};
  entities.User.get=async id=>{seen.user++;return savedUserGet(id);};
  entities.OwnerRestriction.filter=async query=>{if(query.$or)seen.restrictions++;return [];};
  entities.UserTermsAcceptance.filter=async query=>{if(query.user_id)seen.terms++;return originalTermsRead(query);};
  for(const key of ['UserCalendarAction','PrivacyRecoveryReceipt','InternalHealthRun'])entities[key]={filter:async()=>[]};
  for(const key of ['MessagePair','MessageCategoryMapping','MessageCategoryLookup'])entities[key]={count:async()=>{seen.counts++;return 0;}};
  for(const repo of Object.values(entities)) for(const key of ['create','update','delete','updateMany','bulkCreate','bulkUpdate','deleteMany'])repo[key]=async()=>{seen.writes++;throw Error('READ_ONLY_MUST_NOT_WRITE');};
  const bundle=await healthCall(evidence), bundleBody=await bundle.json();
  assert.equal(bundle.status,200);assert.equal(Object.keys(bundleBody.results).length,4);
  assert.ok(bundleBody.results.nativeReadiness.data.schemas.every(row=>row.readable));
  assert.deepEqual(seen,{auth:1,user:1,restrictions:1,terms:1,counts:3,writes:0});
  assert.equal((await healthCall({action:'readEvidence',sources:['applyBatch']})).status,400);
  role='user';assert.equal((await healthCall(evidence)).status,403);role='admin';
  token=false;assert.equal((await healthCall(evidence)).status,401);token=true;
  const storedTerms=termsRows.splice(0);assert.equal((await healthCall(evidence)).status,403);termsRows.push(...storedTerms);
  entities.OwnerRestriction.filter=async()=>{throw {status:429,headers:{'retry-after':'60'},message:'PRIVATE_SDK'};};
  const quota=await healthCall(evidence), quotaBody=await quota.json();
  assert.equal(quota.status,429);assert.equal(quota.headers.get('retry-after'),'60');
  assert.equal(quotaBody.diagnostic.stage,'LIFECYCLE_PRIVACY_READ');assert.equal(quotaBody.diagnostic.httpStatus,429);
  assert.ok(!JSON.stringify(quotaBody).includes('PRIVATE'));
  entities.OwnerRestriction.filter=async()=>({invalid:true});
  const invalid=await healthCall(evidence);assert.equal(invalid.status,503);assert.equal((await invalid.json()).diagnostic.code,'INVALID_RESPONSE');
  assert.equal(seen.counts,3);assert.equal(seen.writes,0);
  return { scope: 'LOCAL_PLATFORM_IMPORT_SUBSTITUTION', sessionChecks: 13, termsEntryChecks:8, cycleClientChecks:3, nativeRoutes: 5, patternEntryChecks: 3, artifactEntryChecks: 2, internalHealthEntryChecks:14, healthEvidenceAdmission:{auth:1,exactUser:1,restrictions:1,terms:1,writes:0}, legalConfigurationReads: secretReads, otherLoginSecretReads:0, hostedVerified: false, passed: true };
}