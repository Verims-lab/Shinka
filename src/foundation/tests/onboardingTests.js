import { seedLegacyReset } from './historicalResetFixture';
import { nativeFixture } from './nativeFixture';
import { assertOnboardingSnapshot, onboardingRequest } from '@/services/onboardingService';
import { birthDateFeedback } from '@/features/onboarding/birthDateFeedback';
import { ONBOARDING_CLOSURE_TESTS } from './onboardingClosureTests';
import { ONBOARDING_AUDIT_TESTS } from './onboardingAuditTests';
import { withTestClock } from './testClock';
import { dailyRecordFixture } from './dailyRecordFixture';
import { BIRTHPLACE_SELECTION_TESTS } from './birthplaceSelectionTests';
import { GEONAMES_DIAGNOSTIC_TESTS } from './geonamesDiagnosticTests';
import { GEONAMES_RUNTIME_PROBE_TESTS } from './geonamesRuntimeProbeTests';
import { loadStaticEvidence } from '../inspection/sourceScanner';
import { syntaxNodes } from '../inspection/sourceRules';
import { inspectGeoNamesEntry, inspectOnboardingSurface } from '../inspection/onboardingRules';
import { check, rejects } from './dataModelTests';
import { onboardingFixture, fixturePlace } from './onboardingFixture';
import { onboardingOperation, handleOnboardingRequest } from '../../../base44/shared/onboardingOperations.js';
import { optionalName, optionalBirthTime, validateBirthDate, ageOnDate, serverLocalDate, resolveTimezone, validateCycleInput, normalizeGeoNamesPlace, emptyBirthplace } from '../../../base44/shared/onboardingValidation.js';
import { resolveOnboardingState, ONBOARDING_STATES } from '../../../base44/shared/onboardingRoute.js';
import { createGeoNamesAdapter, sanitizePlaceQuery } from '../../../base44/shared/geonamesAdapter.js';
import { SUN_SIGN_RESOLVER } from '../../../base44/shared/onboardingDependencies.js';
import { ONBOARDING_COPY, ONBOARDING_COPY_STATUS } from '../i18n/onboardingCopy';
import { APPROVED_COPY } from '../uiuxTables';
import { beginProviderAuth } from '@/services/authService';
import { clearProviderAttempt } from '@/services/termsIntent';
import { normalizeDomainRead } from '../../../base44/shared/domainValidation.js';
const TODAY='2026-10-19',ID='synthetic-action-0001';
const profileBody={action:'saveProfile',action_id:ID,birth_date:'1990-01-01',birth_time:null,display_name:' Fixture ',birthplace_geonames_id:null};
const cycleBody={action:'saveCycle',action_id:ID,period_start_date:'2026-10-01',period_duration_days:null,initial_cycle_length_days:null,health_consent:true};
const run=(fixture,body)=>onboardingOperation(fixture.client,body,fixture.dependencies);
const legalFixture={termsConfirmed:true,version:'test-terms-v1',prepared:{receipt:crypto.randomUUID(),expiresAt:new Date(Date.now()+86400000).toISOString()}};
/** @type {import('./testTypes').FoundationTest[]} */
export const AUTH_TESTS=[
 ['A01','Unchecked/missing declaration never reaches either provider',async()=>{let calls=0;const auth={loginWithProvider:async()=>{calls++;}};for(const provider of ['apple','google'])for(const checked of [false,undefined,null])check((await beginProviderAuth(provider,'/',checked,auth)).code==='AGE_DECLARATION_REQUIRED');check(calls===0);}],
 ['A02','Checked age and Terms permit exactly Apple and Google',async()=>{const calls=[];const auth={loginWithProvider:async p=>{calls.push(p);}};for(const p of ['apple','google']){check((await beginProviderAuth(p,'/',true,auth,legalFixture)).pending);clearProviderAttempt(legalFixture.prepared.receipt);}check(!(await beginProviderAuth('microsoft','/',true,auth,legalFixture)).ok&&calls.join()==='apple,google');}],
 ['A03','Cancel maps silently; provider payload never crosses boundary',async()=>{for(const code of ['access_denied','popup_closed_by_user'])check((await beginProviderAuth('apple','/',true,{loginWithProvider:async()=>{throw {code,token:'private'};}},legalFixture)).code==='AUTH_CANCELLED');const result=await beginProviderAuth('google','/',true,{loginWithProvider:async()=>{throw {message:'private',token:'private'};}},legalFixture);check(result.code==='AUTH_PROVIDER_FAILED'&&!JSON.stringify(result).includes('private'));}],
 ['A04','Callback retries and concurrent profile requests create one singleton',async()=>{const f=onboardingFixture();await Promise.all(Array.from({length:10},()=>run(f,profileBody)));await run(f,profileBody);check(f.data.user_profile.length===1&&f.data.user_profile[0].user_id==='ownerA');}],
 ['A05','Preferences initialize once with canonical defaults',async()=>{const f=onboardingFixture({preferences:false});const body={action:'initialize',action_id:ID,language_code:'tr',timezone:'Europe/Istanbul'};await Promise.all(Array.from({length:8},()=>run(f,body)));const prefs=f.data.user_preferences;check(prefs.length===1&&prefs[0].notifications_enabled===false&&prefs[0].notification_time==='06:00'&&prefs[0].language_code==='tr');}],
 ['A06','Forged owner and role rejected for onboarding; unauthenticated blocked',async()=>{for(const extra of [{user_id:'ownerB'},{role:'admin'},{account_status:'ACTIVE'}])await rejects(()=>run(onboardingFixture(),{...profileBody,...extra}),extra.user_id?'FORGED_OWNER':extra.role?'CLIENT_AUTHORITY_REJECTED':'INVALID_REQUEST');await rejects(()=>run(onboardingFixture({owner:null}),{action:'hydrate'}),'AUTH_REQUIRED');}],
 ['A07','INACTIVE account cannot bootstrap, reactivate, or store cycle data',async()=>{const f=onboardingFixture({complete:true});f.data.user_profile[0].account_status='INACTIVE';for(const action of ['hydrate','skipCycle'])check((await run(f,{action})).state==='INACTIVE_ACCOUNT');check((await run(f,cycleBody)).state==='INACTIVE_ACCOUNT');check(f.data.user_period_record.length===0&&f.data.user_profile[0].account_status==='INACTIVE');}],
 ['A08','Existing legitimate daily state routes Home without profile recreation',async()=>{const f=onboardingFixture({complete:true});f.data.user_daily_message.push(dailyRecordFixture('dailyFixture'));check((await run(f,{action:'hydrate'})).state==='ACTIVE_EXISTING_USER');const before=JSON.stringify(f.data);await rejects(()=>run(f,profileBody),'ONBOARDING_ALREADY_SAVED');check(JSON.stringify(f.data)===before&&f.data.user_profile.length===1&&f.data.user_profile[0].id==='profileA');check((await run(f,{action:'hydrate'})).state==='ACTIVE_EXISTING_USER');}],
 ['A09','HTTP boundary redacts unexpected provider/store failures',async()=>{const f=onboardingFixture();f.client.asServiceRole.entities.UserProfile.filter=async()=>{throw new Error('private-health-token');};const response=await handleOnboardingRequest(new Request('http://fixture/onboarding',{method:'POST',body:JSON.stringify({action:'hydrate'})}),()=>f.client);check(response.status===500&&!JSON.stringify(await response.json()).includes('private-health-token'));}],
];
/** @type {import('./testTypes').FoundationTest[]} */
export const ONBOARDING_TESTS=[
 ['O148','Injected persistence cannot issue a native initialization snapshot and must hydrate again',async()=>{
  for(const scenario of ['new','signed-out','profile-created','privacy']){
   const f=nativeFixture({granted:false}), existing=structuredClone(f.tables.UserProfile[0]);
   f.tables.UserProfile=[];f.tables.UserPreferences=[];
   const saved={id:'verified-preference',user_id:'ownerA',language_code:'tr',timezone:'Europe/Istanbul'};
   const persistence={savePreferences:async()=>{
    f.tables.UserPreferences.push(saved);
    if(scenario==='signed-out')f.state.signedOut=true;
    if(scenario==='profile-created')f.tables.UserProfile.push(existing);
    if(scenario==='privacy')f.tables.UserPrivacyRequest.push({id:'privacy',user_id:'ownerA',request_key:'synthetic',kind:'DELETE_ACCOUNT',status:'IN_PROGRESS',requested_at:'2026-10-20T12:00:00Z'});
    return saved;
   }};
   const request=()=>onboardingOperation(f.client(),{action:'initialize',language_code:'tr',timezone:'Europe/Istanbul',action_id:ID},{now:f.now,persistence});
   const result=await request();
   check(result.snapshot===undefined,'injected persistence must never issue a verified native snapshot');
   const hydrate=()=>onboardingOperation(f.client(),{action:'hydrate'},{now:f.now});
   if(scenario==='signed-out')await rejects(hydrate,'AUTH_REQUIRED');
   else if(scenario==='privacy')await rejects(hydrate,'ACCOUNT_DELETION_IN_PROGRESS');
   else if(scenario==='new')check(assertOnboardingSnapshot(await hydrate()).state==='AUTHENTICATED_NAME_REQUIRED');
   else check((await hydrate()).profile?.id===existing.id,'existing profile must be hydrated');
  }
 }],
 ['O36','Cycle client preserves SDK 429/503 evidence and never repeats an invocation after the 15-second deadline',async()=>{
  for(const status of [429,503]){
   let requests=0;
   const client={functions:{invoke:async()=>{
    requests++;
    throw {status,data:{error_code:'ONBOARDING_OPERATION_FAILED',retry_after_ms:250,diagnostic:{code:status===429?'RATE_LIMITED':'SERVICE_UNAVAILABLE',httpStatus:status,stage:'ONBOARDING_CYCLE_READBACK'}},
      originalError:{response:{status,headers:{'Retry-After':'2'}}}};
   }}};
   let failure;try{await onboardingRequest('saveCycle',cycleBody,client);}catch(error){failure=error;}
   check(requests===1&&failure?.code===(status===429?'RATE_LIMITED':'SERVICE_UNAVAILABLE')&&failure.retryAfterMs===2000&&failure.diagnostic.stage==='ONBOARDING_CYCLE_READBACK','normalized SDK error or retry wait lost');
  }
  let expire=()=>{},release=(_v)=>{},calls=0,deadline;
  const gate=new Promise(resolve=>{release=resolve;});
  const client={functions:{invoke:async()=>{calls++;return gate;}}};
  const timers={set:(fn,ms)=>{expire=fn;deadline=ms;return 1;},clear:()=>{}};
  const outcome=onboardingRequest('saveCycle',cycleBody,client,{timers}).catch(error=>error);
  await Promise.resolve();expire();const failure=await outcome;
  check(deadline===15000&&failure.code==='TIMEOUT'&&failure.settlement&&calls===1,'client deadline collapsed into a write failure');
  release({data:{state:'FIRST_SHINKA_DEPENDENCY',persisted:true}});await failure.settlement;
  check(calls===1,'timeout or SDK settlement replayed a write');
 }],
 ['O35','Hydrate preserves transient subread evidence, retries read-only and stops on a fresh deletion',async()=>{
  const f=onboardingFixture({complete:true});
  f.data.user_daily_message.push(dailyRecordFixture('dailyFixture'));
  const entities=f.client.asServiceRole.entities, before=JSON.stringify(f.data);
  const hydrate=()=>handleOnboardingRequest(new Request('https://fixture.invalid/onboarding',{
    method:'POST',body:JSON.stringify({action:'hydrate'}),
  }),()=>f.client,f.dependencies);
  for (const [entity,stage,status] of [
    ['UserProfile','ONBOARDING_PROFILE_READ',429],
    ['UserPreferences','ONBOARDING_PREFERENCES_READ',503],
    ['UserDailyMessage','ONBOARDING_DAILY_READ',429],
  ]) {
    const store=entities[entity], original=store.filter;
    let calls=0;
    store.filter=async()=>{
      calls++;
      throw {originalError:{response:{status,headers:{'retry-after':'2'},data:{message:'PRIVATE_FIXTURE'}}}};
    };
    try {
      const response=await hydrate(), data=await response.json();
      check(calls===1&&response.status===status&&data.error_code==='ONBOARDING_OPERATION_FAILED');
      check(data.diagnostic.stage===stage&&data.diagnostic.httpStatus===status&&data.diagnostic.durationMs>=0);
      check(data.diagnostic.code===(status===429?'RATE_LIMITED':'SERVICE_UNAVAILABLE'));
      check(/^[a-f0-9-]{36}$/.test(data.diagnostic.requestId)&&data.diagnostic.requestId===response.headers.get('X-Shinka-Request-Id'));
      check(data.retry_after_ms===2000&&response.headers.get('Retry-After')==='2'&&!data.state&&!JSON.stringify(data).includes('PRIVATE_FIXTURE'));
    } finally {store.filter=original;}
  }
  check((await (await hydrate()).json()).state==='ACTIVE_EXISTING_USER'&&JSON.stringify(f.data)===before);
  Object.assign(f.client,{shinkaLifecycle:async()=>({operation:'DELETE_USER',status:'COMPLETED'})});
  let downstream=0;
  for(const store of Object.values(entities))store.filter=async()=>{downstream++;return [];};
  const denied=await hydrate(), error=await denied.json();
  check(denied.status===403&&error.error_code==='ACCOUNT_DELETION_IN_PROGRESS'&&error.diagnostic.stage==='LIFECYCLE_OPERATION_READ');
  check(downstream===0&&JSON.stringify(f.data)===before);
 }],
 ['O34','Server reset/consent/lifecycle routing and malformed hydration never become a fresh account',async()=>{
  for(const bad of [null,{}, {state:'UNAUTHENTICATED_INTRO'},{state:'AUTHENTICATED_NAME_REQUIRED',profile:{id:'existing'}}])await rejects(()=>assertOnboardingSnapshot(bad),'ONBOARDING_READBACK_CONFLICT');
  const f=nativeFixture({granted:false});const request=()=>onboardingOperation(f.client(),{action:'hydrate'},{now:f.now});
  const original=f.tables.UserProfile[0];original.display_name=null;
  check((await request()).state==='AUTHENTICATED_CYCLE_STEP');await f.today();check((await request()).state==='ACTIVE_EXISTING_USER');
  seedLegacyReset(f);
  check((await request()).state==='AUTHENTICATED_PROFILE_REQUIRED'&&f.tables.UserProfile[0].id===original.id&&f.tables.UserProfile[0].display_name===null);
  f.tables.UserPrivacyRequest.push({id:'privacy',user_id:'ownerA',request_key:'synthetic-key',kind:'WITHDRAW_HEALTH',status:'IN_PROGRESS',requested_at:'2026-10-20T12:00:00Z'});
  await rejects(request,'HEALTH_DELETION_PENDING');f.tables.UserPrivacyRequest[0].kind='DELETE_ACCOUNT';await rejects(request,'ACCOUNT_DELETION_IN_PROGRESS');
 }],
 ['O01','Name optional, trimmed and Unicode-aware 50-character bound',async()=>{for(const value of [null,'','  '])check(optionalName(value)===null);check(optionalName(' x ')==='x'&&optionalName('a'.repeat(50)).length===50&&[...optionalName('🌙'.repeat(50))].length===50);await rejects(()=>optionalName('x'.repeat(51)),'NAME_TOO_LONG');}],
 ['O02','Server distinguishes absent profile from saved NULL name; unauthenticated personal writes rejected',async()=>{
  const f=onboardingFixture();check((await run(f,{action:'hydrate'})).state==='AUTHENTICATED_NAME_REQUIRED');
  await run(f,{...profileBody,display_name:null});check((await run(f,{action:'hydrate'})).state==='AUTHENTICATED_CYCLE_STEP');
  check(normalizeDomainRead('user_profile',f.data.user_profile[0]).display_name===null);
  f.data.user_daily_message.push(dailyRecordFixture('null-name-daily'));check((await run(f,{action:'hydrate'})).state==='ACTIVE_EXISTING_USER');
  const anonymous=onboardingFixture({owner:null}),before=JSON.stringify(anonymous.data);
  await rejects(()=>run(anonymous,profileBody),'AUTH_REQUIRED');check(JSON.stringify(anonymous.data)===before);
 }],
 ['O03','DOB required, valid calendar, adult and exact-18 boundary',async()=>{check(validateBirthDate('2008-10-19',TODAY)==='2008-10-19');for(const value of ['', '2011-', '2011-10-', '2011-10-3'])check(birthDateFeedback(value,TODAY)===null);check(birthDateFeedback('2011-10-31',TODAY).code==='AGE_UNDER_18');check(birthDateFeedback('2000-02-30',TODAY).code==='DATE_INVALID');check(birthDateFeedback('2027-01-01',TODAY).code==='DOB_FUTURE');check(birthDateFeedback('2011-10-31',null)===null);for(const [value,code] of [['','DOB_REQUIRED'],['2008-10-20','AGE_UNDER_18'],['2027-01-01','DOB_FUTURE'],['2000-02-30','DATE_INVALID'],['not-date','DATE_INVALID']])await rejects(()=>validateBirthDate(value,TODAY),code);}],
 ['O04','Leap-day age and date-only semantics avoid UTC shifting',()=>{check(ageOnDate('2008-02-29','2026-02-28')===17&&ageOnDate('2008-02-29','2026-03-01')===18);check(serverLocalDate(new Date('2026-10-18T22:00:00Z'),'Europe/Istanbul')===TODAY);check(validateBirthDate('1990-01-01',TODAY)==='1990-01-01');}],
 ['O05','Backend rejects bypassed underage/future input before persistence',async()=>{for(const [birth_date,code] of [['2008-10-20','AGE_UNDER_18'],['2027-01-01','DOB_FUTURE']]){const f=onboardingFixture();await rejects(()=>run(f,{...profileBody,birth_date}),code);check(!f.data.user_profile.length);}}],
 ['O06','Optional birth time validates HH:mm; resolver receives only birth_date',async()=>{for(const t of [null,''])check(optionalBirthTime(t)===null);for(const t of ['00:00','23:59'])check(optionalBirthTime(t)===t);for(const t of ['24:00','3:20','12:60'])await rejects(()=>optionalBirthTime(t),'TIME_INVALID');const f=onboardingFixture();await run(f,profileBody);check(f.calculationInputs[0]==='1990-01-01'&&normalizeDomainRead('user_profile',f.data.user_profile[0]).birth_time===null);}],
 ['O07','Missing Sun permits partial persistence but never final completion; UNCERTAIN rejected',async()=>{check(SUN_SIGN_RESOLVER('1990-01-01')==='CAPRICORN');const f=onboardingFixture();f.dependencies.sunSign=null;const result=await run(f,profileBody);check(result.persisted&&!result.completionReady&&result.dependencies.includes('SUN_SIGN_RULE_REQUIRED'));f.dependencies.sunSign=async()=> 'UNCERTAIN';await rejects(()=>run(f,profileBody),'SUN_SIGN_RESOLVER_INVALID');check(f.data.user_profile.length===1&&!f.data.user_profile[0].sun_sign_code);}],
 ['O08','Optional birthplace empty is coherent NULL; client free text rejected',async()=>{const f=onboardingFixture();await run(f,profileBody);const profile=normalizeDomainRead('user_profile',f.data.user_profile[0]);check(Object.keys(emptyBirthplace()).every(k=>profile[k]===null));await rejects(()=>run(onboardingFixture(),{...profileBody,birthplace_name:'free text'}),'INVALID_REQUEST');}],
 ['O09','Structured selection maps only approved fields and is backend-resolved',async()=>{const f=onboardingFixture();await run(f,{...profileBody,birthplace_geonames_id:123});const row=f.data.user_profile[0];check(row.birthplace_geonames_id===123&&row.birthplace_name==='Fixture City'&&row.birthplace_country_code==='TR'&&row.birthplace_latitude===40&&row.birthplace_longitude===29);check(Object.keys(normalizeGeoNamesPlace({...fixturePlace,secret:'not persisted'})).length===5);}],
 ['O10','Incomplete profile completion clears entire old birthplace group',async()=>{const f=onboardingFixture();f.data.user_profile.push({id:'incomplete',user_id:'ownerA',birth_date:'1990-01-01',account_status:'ACTIVE',...normalizeGeoNamesPlace(fixturePlace)});await run(f,profileBody);check(f.data.user_profile.length===1&&Object.keys(emptyBirthplace()).every(k=>normalizeDomainRead('user_profile',f.data.user_profile[0])[k]===null));}],
 ['O11','GeoNames query bounded/sanitized, empty results and safe mapping',async()=>{check(sanitizePlaceQuery('  Fixture   City  ')==='Fixture City');for(const q of ['', 'a', 'x'.repeat(81),'<script>'])await rejects(()=>sanitizePlaceQuery(q),'GEONAMES_QUERY_INVALID');let captured=new URL('https://fixture.invalid');const adapter=createGeoNamesAdapter({username:'fixture-secret',fetcher:async url=>{captured=url;return new Response(JSON.stringify({geonames:[]}));}});check((await adapter.search('Fixture','en')).places.length===0&&captured.origin==='https://secure.geonames.org'&&captured.pathname==='/searchJSON'&&captured.searchParams.get('username')==='fixture-secret'&&captured.searchParams.get('maxRows')==='50');}],
 ['O12','GeoNames failure is sanitized; no birthplace remains allowed',async()=>{const adapter=createGeoNamesAdapter({username:'fixture',fetcher:async()=>{throw new Error('private credential');}});await rejects(()=>adapter.search('Fixture','en'),'GEONAMES_UNAVAILABLE');const f=onboardingFixture();f.dependencies.geoNames=null;await run(f,profileBody);check(f.data.user_profile.length===1);}],
 ['O13','Malformed GeoNames records and mismatched detail identity rejected',async()=>{for(const extra of [{lat:''},{lng:181},{countryCode:'INVALID'},{geonameId:0}])await rejects(()=>normalizeGeoNamesPlace({...fixturePlace,...extra}),'GEONAMES_INVALID_RESULT');const adapter=createGeoNamesAdapter({username:'fixture',fetcher:async()=>new Response(JSON.stringify(fixturePlace))});await rejects(()=>adapter.resolve(456),'GEONAMES_UNAVAILABLE');}],
 ['O14','Empty cycle / Skip produces no health rows or grant',async()=>{const f=onboardingFixture({complete:true});check((await run(f,{action:'skipCycle'})).state==='FIRST_SHINKA_DEPENDENCY');await run(f,{...cycleBody,period_start_date:null,health_consent:false});for(const entity of ['user_period_record','user_cycle_settings','user_health_consent','user_health_consent_event'])check(f.data[entity].length===0);}],
 ['O15','Period start required for settings; future and invalid dates rejected',async()=>{for(const settings of [{period_duration_days:5},{initial_cycle_length_days:28}])await rejects(()=>validateCycleInput({...settings},TODAY),'PERIOD_START_REQUIRED');await rejects(()=>validateCycleInput({period_start_date:'2026-10-20'},TODAY),'PERIOD_START_FUTURE');await rejects(()=>validateCycleInput({period_start_date:'2026-02-30'},TODAY),'DATE_INVALID');}],
 ['O16','Duration 1..10, cycle length 15..60, integers only',async()=>{for(const period_duration_days of [1,10])for(const initial_cycle_length_days of [15,60])check(validateCycleInput({...cycleBody,period_duration_days,initial_cycle_length_days},TODAY).hasHealthData);for(const [field,values,code] of [['period_duration_days',[0,11],'DURATION_RANGE'],['initial_cycle_length_days',[14,61],'CYCLE_LENGTH_RANGE']])for(const value of values)await rejects(()=>validateCycleInput({...cycleBody,[String(field)]:value},TODAY),code);for(const field of ['period_duration_days','initial_cycle_length_days'])await rejects(()=>validateCycleInput({...cycleBody,[field]:5.5},TODAY),'DAYS_INTEGER');}],
 ['O17','Cycle data requires separate explicit true consent',async()=>{for(const health_consent of [false,null,'true',undefined])await rejects(()=>run(onboardingFixture({complete:true}),{...cycleBody,health_consent}),'CONSENT_REQUIRED');check(!validateCycleInput({health_consent:true},TODAY).hasHealthData);}],
 ['O18','Grant, immutable event and period confirmed; NULL settings stay NULL',async()=>{const f=onboardingFixture({complete:true});await run(f,cycleBody);check(f.data.user_health_consent[0].consent_status==='GRANTED'&&f.data.user_health_consent_event[0].event_type==='GRANTED'&&f.data.user_period_record.length===1);check(f.data.user_cycle_settings.length===0);const g=onboardingFixture({complete:true});await run(g,{...cycleBody,period_duration_days:4});check(normalizeDomainRead('user_cycle_settings',g.data.user_cycle_settings[0]).initial_cycle_length_days===null);}],
 ['O19','Retries, concurrent taps and new page action never duplicate consent/period',async()=>{const f=onboardingFixture({complete:true});await Promise.all(Array.from({length:8},()=>run(f,{...cycleBody,period_duration_days:5,initial_cycle_length_days:28})));await run(f,{...cycleBody,action_id:'different-page-action'});for(const entity of ['user_period_record','user_health_consent_event','user_health_consent','user_cycle_settings'])check(f.data[entity].length===1);}],
 ['O20','Partial write failure rolls back and retry commits all required rows',async()=>{const f=onboardingFixture({complete:true});f.failAt(2);await rejects(()=>run(f,cycleBody),'SYNTHETIC_WRITE_FAILED');check(!f.data.user_health_consent.length&&!f.data.user_health_consent_event.length&&!f.data.user_period_record.length);f.failAt(-1);await run(f,cycleBody);check(f.data.user_period_record.length===1);}],
 ['O21','Unavailable SDK storage and missing consent source cannot return save success',async()=>{const f=onboardingFixture();f.dependencies.atomic=null;await rejects(()=>run(f,profileBody),'ONBOARDING_WRITE_UNCONFIRMED');const g=onboardingFixture({complete:true});g.dependencies.consentVersion=null;await rejects(()=>run(g,cycleBody),'HEALTH_CONSENT_SOURCE_REQUIRED');check(!g.data.user_period_record.length);}],
 ['O22','Open deletion and withdrawn consent block onboarding grants',async()=>{const f=onboardingFixture({complete:true});f.data.health_data_deletion_job.push({id:'job',user_id:'ownerA',job_status:'FAILED'});await rejects(()=>run(f,cycleBody),'HEALTH_DELETION_PENDING');f.data.health_data_deletion_job=[];f.data.user_health_consent.push({id:'consent',user_id:'ownerA',consent_status:'WITHDRAWN'});await rejects(()=>run(f,cycleBody),'CONSENT_REGRANT_WORKFLOW_REQUIRED');}],
 ['O23','Timezone fallback uses only persisted valid zone; new missing zone retries',async()=>{check(resolveTimezone('bad/zone','Europe/Istanbul')==='Europe/Istanbul');await rejects(()=>resolveTimezone(null,null),'TIMEZONE_INITIALIZATION_REQUIRED');const f=onboardingFixture({preferences:false});await rejects(()=>run(f,{action:'initialize',action_id:ID,language_code:'en',timezone:null}),'TIMEZONE_INITIALIZATION_REQUIRED');check(!f.data.user_preferences.length);}],
 ['O24','Central resolver covers all eight states and safe skipped-cycle resume',()=>{const profile={user_id:'ownerA',account_status:'ACTIVE',birth_date:'1990-01-01',sun_sign_code:'CAPRICORN'},base={authenticated:true,profile,preferences:{language_code:'en',timezone:'Europe/Istanbul'},today:TODAY};const states=[resolveOnboardingState({}),resolveOnboardingState({...base,profile:{...profile,sun_sign_code:null}}),resolveOnboardingState({entry:'signIn'}),resolveOnboardingState({authenticated:true}),resolveOnboardingState(base),resolveOnboardingState({...base,cycleStepConfirmed:true}),resolveOnboardingState({...base,hasDailyMessage:true}),resolveOnboardingState({...base,profile:{...profile,account_status:'INACTIVE'}})];check(ONBOARDING_STATES.every(s=>states.includes(s)));check(resolveOnboardingState(base)==='AUTHENTICATED_CYCLE_STEP');}],
 ['O25','Copy keys have parity, exact EN errors and approved nonempty TR',()=>{check(JSON.stringify(Object.keys(ONBOARDING_COPY.en))===JSON.stringify(Object.keys(ONBOARDING_COPY.tr)));check(Object.values(ONBOARDING_COPY.en).every(Boolean));check(APPROVED_COPY.onboarding.every(value=>Object.values(ONBOARDING_COPY.en).includes(value)));check(ONBOARDING_COPY.en.terms==='Terms of Service'&&ONBOARDING_COPY_STATUS.tr==='APPROVED_PRODUCT_COPY'&&Object.values(ONBOARDING_COPY.tr).every(Boolean));}],
 ['O26','Hydration only returns canonical fields; owner leakage detected',async()=>{const f=onboardingFixture({complete:true});Object.assign(f.data.user_profile[0],{created_by:'private@example.test',token:'private'});const result=await run(f,{action:'hydrate'});check(!JSON.stringify(result).includes('private'));f.client.asServiceRole.entities.UserProfile.filter=async()=>[{id:'wrong',user_id:'ownerB'}];await rejects(()=>run(f,{action:'hydrate'}),'OWNER_REQUIRED');}],
 ['O27','Onboarding copy/proxy scanner rejects duplicate text and client credentials',async()=>{check((await loadStaticEvidence()).onboarding.ok);const injected={'/src/features/onboarding/injected.jsx':`const a=<p>${APPROVED_COPY.onboarding[0]}</p>; const x='GEONAMES_USERNAME';`};check(!inspectOnboardingSurface(injected,APPROVED_COPY.onboarding).ok);}],
 ['O28','GeoNames timeout aborts bounded request and returns safe error',withTestClock(async(clock,context)=>{let aborted=false;const adapter=createGeoNamesAdapter({username:'fixture',timeoutMs:5,timers:clock.timers,fetcher:async(_url,{signal})=>new Promise((_,reject)=>signal.addEventListener('abort',()=>{aborted=true;reject(new Error('private'));}))});context.stage?.('FETCH_WAIT');await clock.run(()=>rejects(()=>adapter.search('Fixture','en'),'GEONAMES_UNAVAILABLE'));check(aborted);})],
 ['O29','Atomic readback owner mismatch cannot claim successful onboarding',async()=>{const f=onboardingFixture();f.dependencies.atomic.commitOwnerAction=async()=>({status:'COMMITTED',records:[{id:'wrong',user_id:'ownerB'}]});await rejects(()=>run(f,profileBody),'ATOMIC_READBACK_CONFLICT');}],
 ['O30','Initialization preserves existing preference and identity on language change',async()=>{const f=onboardingFixture({complete:true});await run(f,{action:'initialize',action_id:ID,language_code:'tr',timezone:'Europe/Istanbul'});check(f.data.user_preferences[0].language_code==='en'&&f.data.user_profile[0].birth_date==='1990-01-01');}],
 ['O31','Cleared birthplace requires actual NULL readback, not merge-only success',async()=>{const f=onboardingFixture();f.dependencies.atomic.commitOwnerAction=async({operations})=>({status:'COMMITTED',records:[{...operations[0].record,id:'profile',...normalizeGeoNamesPlace(fixturePlace)}]});await rejects(()=>run(f,profileBody),'ATOMIC_READBACK_CONFLICT');}],
 ['O32','Production GeoNames entry uses exact backend secret; client provider calls rejected',async()=>{
  check((await loadStaticEvidence()).geoNamesEntry);
  const entry="import {secrets} from 'base44:runtime'; import {createGeoNamesAdapter} from '../../shared/geonamesAdapter.js'; import {createGeoNamesGuard} from '../../shared/geonamesGuard.js'; const guard=createGeoNamesGuard(); export default function onboarding(req) { const geoNamesFor=owner=>guard.forOwner(owner,fetcher=>createGeoNamesAdapter({username:secrets.get('GEONAMES_USERNAME'),fetcher})); return handleOnboardingRequest(req,createNativeClient,{geoNamesFor}); }";
  check(inspectGeoNamesEntry(entry));
  for(const broken of [entry.replace('GEONAMES_USERNAME','VITE_GEONAMES_USERNAME'),entry.replace('secrets.get','Deno.env.get'),entry.replace('base44:runtime','wrong-runtime'),entry.replace('export default function onboarding(req) {', 'const cached=secrets.get(\'GEONAMES_USERNAME\'); export default function onboarding(req) {'),entry.replace('{geoNamesFor}', '{geoNamesFor:mockAdapter}')])check(!inspectGeoNamesEntry(broken));
  // Guard removed, syntax still valid: must parse, then be rejected.
  const unguarded=entry.replace("guard.forOwner(owner,fetcher=>createGeoNamesAdapter({username:secrets.get('GEONAMES_USERNAME'),fetcher}))","createGeoNamesAdapter({username:secrets.get('GEONAMES_USERNAME')})");
  check(unguarded!==entry&&syntaxNodes(unguarded).length>0&&!inspectGeoNamesEntry(unguarded));
  for(const host of ['api','secure'])check(!inspectOnboardingSurface({'/src/services/onboardingService.js':`fetch('https://${host}.geonames.org/searchJSON')`},[]).ok);
 }],
 ['O33','GeoNames search/detail normalize only five fields and suppress provider secrets',async()=>{
  const requests=[],fixtureUsername='synthetic-geonames-credential';
  const adapter=createGeoNamesAdapter({username:fixtureUsername,fetcher:async url=>{requests.push(url);return Response.json(url.pathname==='/searchJSON'?{geonames:[{...fixturePlace,username:fixtureUsername,extra:'discard'}]}:{...fixturePlace,username:fixtureUsername});}});
  const f=onboardingFixture();f.dependencies.geoNames=adapter;
  const search=await run(f,{action:'searchPlaces',query:'  Fixture   City  ',language_code:'tr'});
  const {place_kind,place_path,birthplace_region_name,...five}=search.places[0];
  check(search.places.length===1&&JSON.stringify(five)===JSON.stringify(normalizeGeoNamesPlace(fixturePlace))&&place_kind==='PLACE');
  check(Array.isArray(place_path)&&(birthplace_region_name??null)===(fixturePlace.adminName1??null));
  check(!JSON.stringify(search).includes(fixtureUsername)&&f.data.user_profile.length===0);
  check(requests[0].searchParams.get('q')==='Fixture City'&&requests[0].searchParams.get('lang')==='tr'&&requests[0].searchParams.getAll('featureClass').join()==='A,P');
  await run(f,{...profileBody,birthplace_geonames_id:123});
  check(requests[1].origin==='https://secure.geonames.org'&&requests[1].pathname==='/getJSON'&&requests[1].searchParams.get('geonameId')==='123');
  check(requests.every(url=>url.searchParams.get('username')===fixtureUsername)&&!JSON.stringify(f.data).includes(fixtureUsername)&&!JSON.stringify(f.data).includes('İzmir'));
  for(const response of [()=>Response.json({status:{value:10,message:fixtureUsername}}),()=>new Response(fixtureUsername,{status:503}),()=>new Response('invalid json'),()=>Response.json({geonames:[{...fixturePlace,lat:''}]})]){
    f.dependencies.geoNames=createGeoNamesAdapter({username:fixtureUsername,fetcher:async()=>response()});
    const result=await handleOnboardingRequest(new Request('https://fixture.invalid',{method:'POST',body:JSON.stringify({action:'searchPlaces',query:'Fixture'})}),()=>f.client,f.dependencies);
    const body=await result.text();check(!result.ok&&!body.includes(fixtureUsername)&&!body.includes('message'));
  }
 }],
 ...GEONAMES_DIAGNOSTIC_TESTS,
 ...BIRTHPLACE_SELECTION_TESTS,
 ...ONBOARDING_AUDIT_TESTS,
 ...ONBOARDING_CLOSURE_TESTS,
 ...GEONAMES_RUNTIME_PROBE_TESTS,
];
