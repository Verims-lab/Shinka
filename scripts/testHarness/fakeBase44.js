import { createCalendarClient } from '../../base44/shared/nativeCalendarClient.js';
import { calendarOperation } from '../../base44/shared/calendarOperation.js';
import { TERMS_URL } from '../../base44/shared/termsAcceptance.js';
import { normalizeDomainRead } from '../../base44/shared/domainValidation.js';
import { withUserLifecycle } from '../../base44/shared/userLifecycle.js';
import { clearProviderAttempt, markProviderReturn, providerReturn } from '@/services/termsIntent';

let authFirstLab, loseDailyReply = false;
async function loadAuthFirstLab() {
 if(!authFirstLab) authFirstLab=import('@/foundation/tests/dailyFixture').then(async({dailyFixture})=>{
  const f=dailyFixture();f.rows.user_preferences[0].language_code=params.get('language')==='tr'?'tr':'en';
  const scenario=params.get('authFirst');
  if(scenario==='new')f.rows.user_profile=[];
  if(scenario==='partial')f.rows.user_profile[0].sun_sign_code=null;
  if(['partial','cycle','null-name'].includes(scenario))f.rows.user_profile[0].display_name=null;
  if(scenario==='preparation'){
   const {onboardingOperation}=await import('../../base44/shared/onboardingOperations.js');
   await onboardingOperation(f.client,{action:'saveCycle',period_start_date:'2026-10-18',health_consent:true},{now:f.dependencies.now});
  }
  if(['complete','null-name'].includes(scenario)){
   const {dailyMessageOperation}=await import('../../base44/shared/dailyMessageOperation.js');
   await dailyMessageOperation(f.client,{action:'today',timezone:'Europe/Istanbul'},f.dependencies);
  }
  globalThis.__authFirstLab=f;return f;
 });
 return authFirstLab;
}
let privacyLab;
let onboardingVisualLab;
const loadPrivacyLab = () => privacyLab ||= import('@/foundation/tests/privacyFixture').then(async ({privacyFixture, privacyIntent})=>{
  const f=privacyFixture();
  if (params.has('privacyReturn')) {
    f.once('before', c => c.name === 'User' && c.method === 'delete');
    await f.request('begin', privacyIntent('DELETE_ACCOUNT')).catch(() => {});
    if (f.tables.OwnerRestriction[0]?.status !== 'NATIVE_REMOVAL_PENDING') throw new Error('Deletion interruption fixture failed');
    if (params.get('privacyReturn') === 'protected') f.tables.User.find(row => row.id === 'ownerA').role = 'admin';
  }
  globalThis.__privacyLab=f;return f;
});
let youLab;
const themeLabs = new Map();
const loadYouLab = (actor = session) => {
  const key = params.has('themeFixture') ? actor : 'default';
  if (!themeLabs.has(key)) themeLabs.set(key, import('@/foundation/tests/youFixture').then(({youFixture})=>{
    const f=youFixture();f.tables.UserPreferences[0].language_code=params.get('language')==='tr'?'tr':'en';
    if(params.has('homePresentation')&&globalThis.__dailyFixture?.profile)f.tables.UserProfile[0].display_name=globalThis.__dailyFixture.profile.display_name;
    f.tables.UserPreferences[0].theme_code=params.has('themeFixture') && actor==='admin' && params.get('theme')==='dark'?'dark':'light';
    return f;
  }));
  youLab=themeLabs.get(key);
  return youLab.then(f=>{globalThis.__youLab=f;return f;});
};
// CLI-only substitution; no application build imports this module or its URL controls.
const params = new URLSearchParams(location.search);
let session = params.get('sdkSession') || 'anonymous';
let delayed = null;
const calls = [];
const providerCalls = [];
let logoutCalls = 0;
let providerMode='error';
// Explicitly synthetic legal configuration; never a product/legal version.
let termsVersion = params.has('termsVersionMissing') ? null : 'test-terms-v1';
const termsEvents = [];
const welcomeReceipts = new Map();
const supplied = globalThis.__welcomeFixtureReceipt;
if(supplied)welcomeReceipts.set(supplied,{version:termsVersion,expiresAt:new Date(Date.now()+600000).toISOString()});
if(supplied && params.has('fixtureOAuthReturned') && providerReturn(location.pathname,location.search)?.receipt===supplied)markProviderReturn(supplied);
let termsReadFailure = false, termsWriteFailure = null, termsSessionOverride = null;
let sessionUnavailable = false;
const termsStatus = () => {
  if(termsReadFailure)throw (typeof termsReadFailure==='number'?{response:{status:termsReadFailure}}:new Error('SYNTHETIC_TERMS_READ_FAILED'));
  if(!termsVersion)return {state:'CONFIGURATION_REQUIRED',version:null};
  const event=termsEvents.find(row=>row.owner===session&&row.version===termsVersion);
  // Existing general fixtures model users with verified current acceptance.
  if(!params.has('termsFixture')||event)return {state:'CURRENT',version:termsVersion,acceptance:{id:event?.id||'synthetic-acceptance',status:'ACCEPTED',acceptedAt:event?.acceptedAt||'2026-11-01T12:00:00.000Z'}};
  return {state:'REQUIRED',version:termsVersion};
};
const operationGates = new Map(), operationFailures = new Map();
globalThis.__sdkLabCalls = calls; // CLI-only action-name counters; never request payloads.
let releaseHydration;
let nextHydrationResponse;
let dailyAttempts = 0, placeAttempts = 0;
let calendarLab, deleteCheck;
const deleteChecks = [];
let patternLab;
let testToolsLab;
const healthRuns=[];
async function loadCalendarLab() {
  if (!calendarLab && params.has('nativeCalendar')) calendarLab = import('@/foundation/tests/nativeFixture').then(async({nativeFixture})=>{
    const f=nativeFixture({granted:!params.has('calendarConsent092')});
    if (params.has('calendarBrowsing115')) {
      f.state.time = '2026-12-07T16:29:00Z';
      f.tables.UserPeriodRecord.push({id:'fixture-period',user_id:'ownerA',period_start_date:'2026-11-10'});
    } else if(!params.has('calendarConsent092')) await f.change('add',{date:'2026-10-01'});
    globalThis.__nativeCalendarLab=f;
    if(params.has('calendarRecovery090')){
      f.state.time='2026-11-27T12:00:00Z';
      f.once('before',call=>call.name==='UserPeriodRecord'&&call.method==='create');
      const revision=(await f.cal()).revision;
      let interrupted=false;try{await f.cal({action:'add',date:'2026-11-11',revision,action_id:'calendar-recovery-november-11'});}catch{interrupted=true;}
      if(!interrupted||!f.tables.UserCalendarAction.some(r=>r.status==='PENDING'&&r.desired_date==='2026-11-11')||f.tables.UserPeriodRecord.some(r=>r.period_start_date==='2026-11-11'))throw new Error('NOVEMBER_11_FIXTURE_NOT_PENDING');
    }
    f.tables.UserTermsAcceptance.push({ id: 'terms', user_id: 'ownerA', status: 'ACCEPTED', terms_version: termsVersion,
      document_url: TERMS_URL, intent_id: crypto.randomUUID(), accepted_at: f.now().toISOString() });
    return { request: async (action, body, actor) => {
      const value = await calendarOperation(createCalendarClient(f.raw(), null, () => termsVersion),
        { ...body, action }, { native: true, now: f.now });
      if (value.projectionOwner === 'ownerA') {
        if (params.has('calendarSingleMonth')) { delete value.projectionOwner; delete value.adjacentMonths; }
        else value.projectionOwner = 'synthetic-' + actor;
      }
      return value;
    } };
  });
  if (!calendarLab) calendarLab = import('@/foundation/tests/calendarFixture').then(async ({ calendarFixture }) => {
    const f = calendarFixture({ granted: params.get('calendarScenario') !== 'consent' });
    if (params.get('calendarScenario') === 'unsupported') {
      await f.change('add', { date: '2026-01-01' });
      await f.change('add', { date: '2026-04-01' });
    } else if (params.get('calendarScenario') !== 'consent') await f.change('add', { date: '2026-10-01' });
    globalThis.__calendarLab = f;
    return f;
  });
  return calendarLab;
}
const hydration = params.has('holdHydration') ? new Promise(resolve => { releaseHydration = resolve; }) : Promise.resolve();
const startupGates = { settings:[], session:[] };
const holdStartup = name => { let resolve,reject; const promise=new Promise((ok,no)=>{resolve=ok;reject=no;});startupGates[name].push({promise,resolve,reject}); };
if(params.has('startupFixture')) { holdStartup('settings');holdStartup('session'); }
export const authFixture = {
  get logoutCalls() { return logoutCalls; },
  sessionUnavailable(value) { sessionUnavailable = value; },
  providerMode(value){providerMode=value;},
  termsEvents,
  clearProviderAttempt,
  termsSession(value){termsSessionOverride=value;},
  termsVersion(value){termsVersion=value;},
  termsReadFailure(value){termsReadFailure=value;},
  termsWriteFailure(value){termsWriteFailure=value;},
  seedTerms(version=termsVersion){termsEvents.push({id:crypto.randomUUID(),owner:session,version,acceptedAt:'2026-11-01T12:00:00.000Z'});},
  calls,
  providerCalls,
  startupStarted:{settings:0,session:0},
  holdStartup,
  settleStartup(name,index,value,refused=false) { const gate=startupGates[name][index]; if(refused)gate.reject({status:403,data:{extra_data:{reason:'user_not_registered'}}}); else gate.resolve(value); },
  deleteChecks,
  loseDailyReply() { loseDailyReply = true; },
  holdOperation(name) { let resolve; const promise=new Promise(done=>{resolve=done;});operationGates.set(name,{promise,resolve}); },
  releaseOperation(name) { const gate=operationGates.get(name);operationGates.delete(name);gate?.resolve(); },
  failOperation(name, error = new Error('SYNTHETIC_NETWORK_FAILURE')) { operationFailures.set(name,error); },
  hydrationReturned: false,
  releaseHydration() { releaseHydration?.(); },
  overrideNextHydration(data) { nextHydrationResponse = {data}; },
  setSession(value) { session = value; },
  hold() { delayed = {}; delayed.promise = new Promise(resolve => { delayed.resolve = resolve; }); },
  release() { const pending = delayed; delayed = null; pending?.resolve(); },
};
if(params.has('holdDaily'))authFixture.holdOperation('dailyMessage');
export const base44 = {
  app: { getPublicSettings: async () => { const i=authFixture.startupStarted.settings++; return startupGates.settings[i]?.promise || {}; } },
  auth: {
    me: async () => {
      if (delayed) await delayed.promise;
      if (session === 'admin' || session === 'user') return { id: `synthetic-${session}`, role: session };
      throw Object.assign(new Error('SYNTHETIC_ANONYMOUS'), {status:401});
    },
    logout: () => { logoutCalls++; session = 'anonymous'; },
    loginWithProvider: async (provider, returnTo) => {
      providerCalls.push({ provider, returnTo });
      if(providerMode==='redirect')return;
      throw new Error('SYNTHETIC_AUTH_NO_REDIRECT');
    },
  },
  functions: { invoke: async (name, body) => {
    const actor = session;
    calls.push({ name, action: body.action }); // Action names only; no user payload.
    if (params.has('calendarRecovery090') && name === 'calendar') {
      if (body.action === 'delete') {
        const { action_id, revision } = body;
        deleteChecks.length = 0;
        deleteCheck = read => !!action_id && !!revision && read.status_only === true &&
          read.action_id === action_id && read.revision === revision;
      } else if (deleteCheck && body.action === 'read') deleteChecks.push(deleteCheck(body));
    }
    const operationGate=operationGates.get(name+'.'+body.action)||operationGates.get(name);
    if(operationGate)await operationGate.promise;
    const failureKey=operationFailures.has(name+'.'+body.action)?name+'.'+body.action:name;
    if(operationFailures.has(failureKey)){const error=operationFailures.get(failureKey);operationFailures.delete(failureKey);throw error;}
    if (name==='internalHealth' && params.has('healthReportRecovery') && ['save','saveStatus','list','report'].includes(body.action)) {
      const response=await fetch('/__shinka_health_report_fixture',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      const data=await response.json();
      if(!response.ok)throw {status:response.status,data};
      return {data};
    }
    if (name === 'applicationSession') {
      if (sessionUnavailable) throw new Error('SYNTHETIC_SESSION_UNAVAILABLE');
      const i=authFixture.startupStarted.session++;
      if (params.has('privacyReturn')) {
        const f = await loadPrivacyLab();
        try { await withUserLifecycle(f.raw(session === 'user' ? 'ownerA' : null)).auth.me(); }
        catch (error) { throw { response: { status: error.status ?? 401, data: { error_code: error.code } } }; }
      }
      return {data: startupGates.session[i] ? await startupGates.session[i].promise : {...await base44.auth.me(),terms:termsSessionOverride||(termsReadFailure?{state:'UNAVAILABLE',version:termsVersion}:termsStatus()),authority:'BASE44_NATIVE_V1'}};
    }
    if(name==='termsAcceptance'){
      if(body.action==='policy')return {data:{state:termsVersion?'READY':'CONFIGURATION_REQUIRED',version:termsVersion,termsUrl:'https://shinkadaily.com/terms/',privacyUrl:'https://shinkadaily.com/privacy/'}};
      if(body.action==='stageWelcome'){
        if(body.confirmed!==true||body.age_confirmed!==true||body.version!==termsVersion)throw {code:'TERMS_CONFIRMATION_REQUIRED'};
        const receipt=crypto.randomUUID(),expiresAt=new Date(Date.now()+600000).toISOString();
        welcomeReceipts.set(receipt,{version:termsVersion,expiresAt});return {data:{state:'STAGED',receipt,expiresAt}};
      }
      if(body.action==='cancelWelcome'){welcomeReceipts.delete(body.receipt);return {data:{state:'CLOSED'}};}
      const owner=await base44.auth.me();
      if(body.action==='completeWelcome'){
        const staged=welcomeReceipts.get(body.receipt);
        if(body.expected_owner!==owner.id)throw {status:401};
        if(!staged||staged.owner && staged.owner!==owner.id||Date.parse(staged.expiresAt)<=Date.now())throw {code:'TERMS_INTENT_UNAVAILABLE'};
        if(staged.version!==termsVersion)throw {code:'TERMS_VERSION_CHANGED'};
        staged.owner=owner.id;
      }
      if(['accept','completeWelcome'].includes(body.action)){
        if(body.action==='accept'&&body.version!==termsVersion)throw {code:'TERMS_VERSION_CHANGED'};
        if(termsWriteFailure==='before')throw new Error('SYNTHETIC_TERMS_WRITE_FAILED');
        if(termsStatus().state!=='CURRENT')termsEvents.push({id:crypto.randomUUID(),owner:session,version:termsVersion,acceptedAt:new Date().toISOString(),intent_id:body.intent_id});
        if(termsWriteFailure==='after')throw new Error('SYNTHETIC_TERMS_ACK_LOST');
      }
      return {data:termsStatus()};
    }
    if(params.has('authFirst') && ['onboarding','dailyMessage'].includes(name)) {
      await hydration;authFixture.hydrationReturned=true;
      if(name==='onboarding' && body.action==='hydrate' && nextHydrationResponse){
        const response=nextHydrationResponse;
        nextHydrationResponse=undefined;
        return response;
      }
      const f=await loadAuthFirstLab();
      if(name==='onboarding'){
        const {onboardingOperation}=await import('../../base44/shared/onboardingOperations.js');
        return {data:await onboardingOperation(f.client,body,{now:f.dependencies.now})};
      }
      const {dailyMessageOperation}=await import('../../base44/shared/dailyMessageOperation.js');
      const data = await dailyMessageOperation(f.client,body,f.dependencies);
      if (loseDailyReply && body.action === 'today') {
        loseDailyReply = false;
        throw new Error('SYNTHETIC_DAILY_ACK_LOST');
      }
      return {data};
    }
    if (name === 'adminTestTools') {
      if (!testToolsLab) testToolsLab = import('@/foundation/tests/nativeFixture').then(({nativeFixture})=>{const fixture=nativeFixture();fixture.state.time=new Date().toISOString();Object.assign(fixture.tables.User.find(row=>row.id==='ownerA'),{full_name:'Synthetic Target',email:'target@example.invalid'});return fixture;});
      const f = await testToolsLab;
      const actor = session === 'admin' ? 'adminA' : session === 'user' ? 'ownerA' : null;
      try { return { data: await f.tools(body, actor) }; }
      catch (error) { return { data: { error_code: error.code || 'TEST_TOOLS_FAILED' } }; }
    }
    if (name === 'accountPrivacy') { const f = await loadPrivacyLab(); const response = await f.http(body, session === 'admin' ? 'adminA' : session === 'user' ? 'ownerA' : null); const data = await response.json(); if (!response.ok) throw { response: { status: response.status, data } }; return { data }; }
    if (name === 'you') { const f=await loadYouLab(actor);return {data:await(await f.http(body)).json()}; }
    if (name === 'pattern') {
      if (!patternLab) patternLab = import('@/foundation/tests/patternFixture').then(({patternFixture,patternRow})=>{const f=patternFixture({astronomical:true});f.tables.UserDailyMessage.push(patternRow('2026-10-19'));globalThis.__patternLab=f;return f;});
      const f=await patternLab;
      try { return {data:await f.request(body.action)}; }
      catch(error) { return {data:{error_code:error.code||'PATTERN_READ_FAILED'}}; }
    }
    if (name === 'calendar') {
      const f = await loadCalendarLab();
      try {
        if (params.get('calendarScenario') === 'blocked') {
          if (body.action !== 'read') return { data: { error_code: 'CALENDAR_ATOMIC_CAPABILITY_REQUIRED' } };
          return { data: { ...await f.request('read', body, actor), writable: false } };
        }
        return { data: await f.request(body.action, body, actor) };
      } catch (error) { return { data: { error_code: error.code || 'CALENDAR_OPERATION_FAILED' } }; }
    }
    if (name === 'onboarding' && body.action === 'hydrate' && session !== 'anonymous') {
      await hydration; authFixture.hydrationReturned = true;
      const state = ['AUTHENTICATED_NAME_REQUIRED','AUTHENTICATED_CYCLE_STEP', 'FIRST_SHINKA_DEPENDENCY', 'ACTIVE_EXISTING_USER'].includes(params.get('onboardingState')) ? params.get('onboardingState') : 'AUTHENTICATED_PROFILE_REQUIRED';
      const stored = youLab || params.has('themeFixture') ? (await loadYouLab(actor)).tables : null;
      const profile = stored ? normalizeDomainRead('user_profile',stored.UserProfile[0]) : {id:'partial',user_id:'synthetic-'+actor,display_name:null};
      const preferences = stored ? normalizeDomainRead('user_preferences',stored.UserPreferences[0])
        : params.has('uninitialized') ? null : {language_code:params.get('language')==='tr'?'tr':'en',timezone:'UTC'};
      return { data: {
        state, completionReady: state==='ACTIVE_EXISTING_USER',
        profile: state==='AUTHENTICATED_NAME_REQUIRED' ? null : profile,
        preferences, today: preferences ? '2026-10-20' : null,
      } };
    }
    if (name === 'onboarding' && params.has('onboardingVisual') && body.action === 'searchPlaces') {
      placeAttempts++;
      if(params.get('placeScenario')==='retry' && placeAttempts===1)return {data:{error_code:'GEONAMES_QUOTA_NOT_READY',field:'birthplace'}};
      const {onboardingFixture}=await import('@/foundation/tests/onboardingFixture');
      return {data:await onboardingFixture().dependencies.geoNames.search()};
    }
    if (name === 'onboarding' && params.has('onboardingVisual') && body.action === 'saveProfile') {
      onboardingVisualLab ||= import('@/foundation/tests/onboardingFixture').then(({onboardingFixture})=>onboardingFixture());
      const fixture=await onboardingVisualLab;
      const {onboardingOperation}=await import('../../base44/shared/onboardingOperations.js');
      return {data:await onboardingOperation(fixture.client,body,fixture.dependencies)};
    }
    if (name === 'dailyMessage') {
      // Home visual comparison keeps one fictional record across You/Back.
      // CLI-only alias; the product build never reads this fixture flag.
      if(params.has('homePresentation') && globalThis.__dailyFixture)return {data:structuredClone(globalThis.__dailyFixture)};
      if(youLab)return {data:await(await loadYouLab()).today()};
      dailyAttempts++;
      if (params.get('dailyScenario') === 'mapping') return { status:409, data: {
        error_code:'CONTENT_MAPPING_CONFLICT', diagnostic:{stage:'DAILY_SELECTION',httpStatus:409}, message:'PRIVATE_DETAIL',
      } };
      if (params.get('dailyScenario') === 'uncertain' && dailyAttempts === 1) return { data: { error_code: 'DAILY_OPERATION_FAILED' } };
      if (params.get('dailyScenario') === 'notReady') return { data: { error_code: 'DAILY_ATOMIC_CAPABILITY_REQUIRED' } };
      const fixture = globalThis.__dailyFixture;
      if (fixture) return { data: structuredClone(fixture) };
      return { data: { error_code: 'DAILY_ATOMIC_CAPABILITY_REQUIRED' } };
    }
    if(name==='internalHealth' && body.action==='readEvidence') throw {status:503, data:{diagnostic:{code:'SERVICE_UNAVAILABLE',httpStatus:503,stage:'OPERATION'}}};
    if(name==='internalHealth' && body.action==='save') {globalThis.__savedHealthReport=body.report;const row={id:'synthetic-health',run_id:body.report.runId,build_marker:body.report.buildMarker,health_catalog_version:body.report.healthCatalogVersion,status:body.report.gate.status,started_at:body.report.startedAt,report_file_uri:'private/synthetic-health.json'};if(!healthRuns.some(r=>r.run_id===row.run_id))healthRuns.push(row);return {data:{id:row.id,run_id:row.run_id}};}
    if(name==='internalHealth' && body.action==='report') {if(!healthRuns.some(r=>r.id===body.runId))throw new Error('SYNTHETIC_UNKNOWN_REPORT');return {data:{signed_url:'https://health-report.example.invalid/synthetic-report.json'}};}
    if (body.action === 'list') return { data: { runs: healthRuns } };
    throw new Error('LIVE_OPERATION_UNAVAILABLE_IN_CLI');
  } },
};