import { responseRetryDelay, retryAfterMs } from './healthReadRetry.js';
import { healthReadDiagnostic } from './healthReadDiagnostics.js';
import { readUserLifecycle, resetRoute, resetOnboardingStep } from './userLifecycle.js';
import { InternalError, requireAuthenticatedUser } from './internalAuthorization.js';
import { readBoundedJson } from './boundedJson.js';
import { resolveAuthenticatedOwner, assertOwner, assertActiveAccount, SYSTEM_AUTHORITIES as S } from './domainSecurity.js';
import { normalizeDomainRead } from './domainValidation.js';
import { physicalName, SUN_SIGN_CODES } from './domainSchemas.js';
import { createBase44OnboardingAdapter } from './base44OnboardingAdapter.js';
import { commitOwnerAction } from './domainAtomic.js';
import { resolveOnboardingState, isOnboardingProfileReady } from './onboardingRoute.js';
import { validateCycleInput, resolveTimezone, serverLocalDate, validTimezone, OnboardingError } from './onboardingValidation.js';
import { SUN_SIGN_RESOLVER, HEALTH_CONSENT_VERSION } from './onboardingDependencies.js';
import { geoNamesDiagnostic } from './geonamesDiagnostics.js';
import { prepareProfileInput } from './profileInput.js';
import { dailySlot } from './dailyClaim.js';
import { verifiedDailyRecord } from './dailyRecord.js';
import { assertPrivacyAccess } from './privacyPolicy.js';
const fail=(code,status=400)=>{throw new OnboardingError(code,null,status);};
const allowed={hydrate:['cycle_intent'],initialize:['language_code','timezone','action_id'],saveProfile:['display_name','birth_date','birth_time','birthplace_geonames_id','action_id'],saveCycle:['period_start_date','period_duration_days','initial_cycle_length_days','health_consent','action_id'],skipCycle:[],searchPlaces:['query','language_code','page']};
// Every stage is selected by server code. Provider messages and payloads never enter the response or logs.
async function onboardingRead(action, stage, run) {
  if (action !== 'hydrate') return run();
  const started=Date.now();
  try { return await run(); }
  catch (error) {
    if (error instanceof InternalError && error.diagnostic) throw error;
    const status = error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
    // An entity access rejection does not invalidate a previously authenticated session.
    const http = status === 429 || (Number.isInteger(status) && status >= 500 && status <= 599) ? status : 500;
    const failure = error instanceof InternalError ? error : new InternalError('ONBOARDING_OPERATION_FAILED', http);
    failure.diagnostic = healthReadDiagnostic({ status, code:error?.code, name:error?.name }, { stage, durationMs:Date.now()-started });
    failure.retryAfterMs ??= retryAfterMs(error);
    throw failure;
  }
}
// Dependencies are server configuration/injected contract fixtures, never request fields.
async function normalOnboardingOperation(client,body,dependencies,principal) {
  const {atomic=null,sunSign=SUN_SIGN_RESOLVER,consentVersion=HEALTH_CONSENT_VERSION,now=()=>new Date()}=dependencies;
  // The public dispatcher minted this principal through fresh server auth.me().
  // Reuse only within this request; lifecycle and per-write guards stay current.
  const owner=resolveAuthenticatedOwner(principal,body);
  // GeoNames quota/cache is bound to the authenticated owner; no secret is read here.
  const geoNames=dependencies.geoNamesFor?dependencies.geoNamesFor(owner):(dependencies.geoNames??null);
  const read = (stage, run) => { dependencies.trace?.(stage); return onboardingRead(body.action, stage, run); };
  if (client.shinkaNative && !dependencies.journeyEntry) await read('LIFECYCLE_PRIVACY_READ', () => assertPrivacyAccess(client, owner, { health:true }));
  const adapter=()=>createBase44OnboardingAdapter(client,principal,{now,consentVersion,cycleGate:dependencies.cycleGate,
    initial:dependencies.journeyEntry && !dependencies.resetFlow && !dependencies.persistence &&
      (body.action==='initialize' || (body.action==='saveProfile' && body.birthplace_geonames_id==null)) ? {profile,preferences} : null,
    confirmCaller:confirmCycleCaller,trace:dependencies.trace});
  const fields=allowed[body.action];
  if(!fields||Object.keys(body).some(k=>!['action','user_id',...fields].includes(k)))fail('INVALID_REQUEST');
  const store=client.asServiceRole.entities;
  const rows=async(entity,limit=2,extra={})=>{
    const result=await store[physicalName(entity)].filter({user_id:owner,...extra},'-created_date',limit);
    if(!Array.isArray(result))fail('ONBOARDING_READ_FAILED',503);
    result.forEach(row=>assertOwner(principal,row));return result;
  };
  let dailyBindings;
  const singleton=async(entity)=>{const result=await rows(entity);
    if (entity === 'user_profile') dailyBindings = result[0]?.daily_slots;
    if(result.length>1)fail('DUPLICATE_OWNER_STATE',409);return result[0]?normalizeDomainRead(entity,result[0]):null;};
  const profile=await read('ONBOARDING_PROFILE_READ', () => singleton('user_profile'));
  if(profile?.account_status==='INACTIVE')return {state:'INACTIVE_ACCOUNT'};
  if(body.action==='searchPlaces') {
    if(!geoNames)fail('GEONAMES_UNAVAILABLE',503);
    return geoNames.search(body.query,body.language_code,body.page??0);
  }
  const checkUnfinished = async () => {
    const daily = await read('ONBOARDING_DAILY_READ', () => rows('user_daily_message', 1));
    if (daily.length) { verifiedDailyRecord(daily[0],owner); fail('ONBOARDING_ALREADY_SAVED',409); }
    return daily;
  };
  // The immutable completion marker closes this form regardless of timezone.
  // An open form still needs a fresh check inside the gate before health inventory.
  const cycleSubmission = body.action==='saveCycle' && body.health_consent===true && !!body.period_start_date;
  let admissionDaily = cycleSubmission && !dependencies.resetFlow ? await checkUnfinished() : null;
  const loadPreferences = () => read('ONBOARDING_PREFERENCES_READ', () => singleton('user_preferences'));
  const loadPreviousDaily = () => read('ONBOARDING_DAILY_READ', async () => {
    const daily = profile && !dependencies.resetFlow ? await rows('user_daily_message', 1) : [];
    if (daily.length) verifiedDailyRecord(daily[0], owner);
    return daily;
  });
  // Both reads are now admitted. The daily completion marker is independent
  // of preference values. Check health only if no daily record proves completion.
  const [preferences, hydratedDaily] = body.action === 'hydrate'
    ? await Promise.all([loadPreferences(), loadPreviousDaily()]) : [await loadPreferences(), null];
  const today=preferences&&validTimezone(preferences.timezone)?serverLocalDate(now(),preferences.timezone):null;
  const confirmCycleCaller=async()=>{
    if (client.shinkaAdmitOnboardingCycle && !dependencies.resetFlow) {
      await read('SESSION_AUTH',()=>client.shinkaAdmitOnboardingCycle(owner));
      return;
    }
    const current=await read('SESSION_AUTH',()=>requireAuthenticatedUser(client));
    if (current.id!==owner) fail('AUTH_REQUIRED',401);
    const lifecycle=await read('LIFECYCLE_OPERATION_READ',()=>readUserLifecycle(client,owner));
    if(lifecycle?.operation==='DELETE_USER')fail('ACCOUNT_DELETION_IN_PROGRESS',403);
    if(lifecycle&&!dependencies.resetFlow)fail('TEST_TARGET_BUSY',409);
    if(client.shinkaNative)await read('LIFECYCLE_PRIVACY_READ',()=>assertPrivacyAccess(client,owner,{health:true}));
  };
  const persistence=dependencies.persistence??(atomic?null:adapter());
  const state=async(cycleStepConfirmed=false, expectedCycle=null, confirmedDaily=null)=>{
    let cycleVerification, cycleConfirmedParts;
    // A previous daily record is durable completion, independent of today's
    // generation/health dependencies. Avoid fetching health data for Home routing.
    const daily=confirmedDaily ?? hydratedDaily ?? await loadPreviousDaily();
    let hasHealthData=false;
    if(profile&&!dependencies.resetFlow&&!cycleStepConfirmed&&!daily.length){
      if(expectedCycle){
        const proof=await read('ONBOARDING_CYCLE_READ', () => (persistence || adapter()).inspectCycle(expectedCycle));
        hasHealthData=proof.complete;cycleVerification=proof.verification;cycleConfirmedParts=proof.confirmedParts;
      }else if(persistence)hasHealthData=await read('ONBOARDING_CYCLE_READ', () => persistence.hasVerifiedCycle());
      else {
        hasHealthData=await read('ONBOARDING_CYCLE_READ', async () => {
          const consent=await singleton('user_health_consent');
          return consent?.consent_status==='GRANTED'&&(await rows('user_period_record',1)).length>0;
        });
      }
    }
    const missingDependencies=profile&&!SUN_SIGN_CODES.includes(profile.sun_sign_code)?['SUN_SIGN_RULE_REQUIRED']:[];
    // A bound but unassigned row permits re-entering First Shinka after
    // a closed tab, including a skipped cycle. Only a verified daily completes it.
    const pending = !daily.length && !dependencies.resetFlow && body.action === 'hydrate' &&
      !expectedCycle && today && dailyBindings && dailySlot({daily_slots: dailyBindings}, today);
    const route=resolveOnboardingState({authenticated:true,profile,preferences,today,hasHealthData,
      hasDailyMessage:daily.length>0,cycleStepConfirmed:cycleStepConfirmed || !!pending});
    if (expectedCycle) await confirmCycleCaller();
    return {dependencies:missingDependencies,completionReady:route==='ACTIVE_EXISTING_USER',state:route,profile,preferences,today,
      ...(pending && route === 'FIRST_SHINKA_DEPENDENCY' ? { pendingDaily: true } : {}),
      ...(cycleVerification ? {cycleVerification,cycleConfirmedParts} : {})};
  };
  if(body.action==='hydrate'){
    if(body.cycle_intent===undefined)return state();
    const cycle=body.cycle_intent;
    if(!cycle||typeof cycle!=='object'||Array.isArray(cycle)||Object.keys(cycle).some(key=>!allowed.saveCycle.includes(key)||key==='action_id'))fail('INVALID_REQUEST');
    const expected=validateCycleInput(cycle,today);
    if(!expected.hasHealthData)fail('INVALID_REQUEST');
    return state(false,expected);
  }
  const commit=async(writes)=>{
    // Stable canonical request excludes timestamps (retry timestamps must not fork actions).
    const canonical=JSON.stringify(Object.fromEntries(Object.keys(body).filter(k=>k!=='action_id'&&k!=='user_id').sort().map(k=>[k,body[k]])));
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical))),b=>b.toString(16).padStart(2,'0')).join('');
    return commitOwnerAction(principal,body.action_id,hash,writes,atomic);
  };
  if(body.action==='initialize') {
    if(!['en','tr'].includes(body.language_code))fail('LANGUAGE_INVALID');
    const timezone=resolveTimezone(body.timezone,preferences?.timezone);
    if(preferences&&validTimezone(preferences.timezone))return state(); // Hydration preserves established valid preferences.
    if(persistence){
      let noProfileConfirmed = false;
      const confirmation = client.shinkaAdmitOnboardingCycle && !dependencies.resetFlow && !dependencies.persistence && !profile
        ? { admit:confirmCycleCaller, observeProfile:current => { noProfileConfirmed = current === null; } } : null;
      const saved = await persistence.savePreferences({language_code:preferences?.language_code||body.language_code,timezone}, confirmation);
      const result = {state:'AUTHENTICATED_PROFILE_REQUIRED',persisted:true};
      // Only fresh native readback can replace the client's additional hydrate.
      // A raced existing profile, legacy reset or unconfirmed write still uses it.
      if (confirmation && noProfileConfirmed && validTimezone(saved?.timezone)) {
        return { ...result, snapshot: { state:'AUTHENTICATED_NAME_REQUIRED', profile:null, preferences:saved, today:serverLocalDate(now(),saved.timezone), completionReady:false, dependencies:[] } };
      }
      return result;
    }
    await commit([{entity:'user_preferences',authority:S.PROFILE,record:{user_id:owner,language_code:body.language_code,timezone,notifications_enabled:false,notification_time:'06:00'}}]);
    return {state:'AUTHENTICATED_PROFILE_REQUIRED',persisted:true};
  }
  if(!preferences)fail('PREFERENCES_INITIALIZATION_REQUIRED',409);
  // A completed owner edits through You/Calendar, never the onboarding writer.
  // Check durable completion independently of profile readiness (a damaged or
  // stale profile must not reopen this mutation path). Reset has its own gate.
  // The local-only profile path can put its sole completion check after input
  // validation, at the adapter's fresh pre-write point. Keep the early fence
  // before GeoNames or for injected/legacy writers that do not own this check.
  const adapterChecksProfileCompletion = body.action==='saveProfile' && client.shinkaAdmitOnboardingCycle &&
    !dependencies.resetFlow && !dependencies.persistence && !atomic && body.birthplace_geonames_id == null;
  if(admissionDaily===null && !dependencies.resetFlow && !adapterChecksProfileCompletion && ['saveProfile','saveCycle'].includes(body.action)) {
    admissionDaily=await checkUnfinished();
  }
  if(body.action==='saveProfile') {
    const input={...await prepareProfileInput(body,{today,geoNames,sunSign}),account_status:'ACTIVE'};
    const {sun_sign_code}=input;
    let saved;
    if(persistence)saved=await persistence.saveProfile(input, { checkUnchanged: !!adapterChecksProfileCompletion });
    else {const result=await commit([{entity:'user_profile',authority:S.PROFILE,mode:'COMPLETE_PROFILE',record:{user_id:owner,...input}}]);saved=normalizeDomainRead('user_profile',result.records[0]);}
    return {state:isOnboardingProfileReady(saved,preferences,today)?'AUTHENTICATED_CYCLE_STEP':'AUTHENTICATED_PROFILE_REQUIRED',persisted:true,profile:saved,completionReady:false,dependencies:sun_sign_code?[]:['SUN_SIGN_RULE_REQUIRED']};
  }
  assertActiveAccount(owner,profile);
  if(resolveOnboardingState({authenticated:true,profile,preferences,today})==='AUTHENTICATED_PROFILE_REQUIRED')fail('PROFILE_COMPLETION_REQUIRED',409);
  if(body.action==='skipCycle')return {...await state(true),persisted:false};
  const cycle=validateCycleInput(body,today);
  if(!cycle.hasHealthData)return {...await state(true,null,admissionDaily),persisted:false};
  if(!consentVersion)fail('HEALTH_CONSENT_SOURCE_REQUIRED',503);
  if(persistence){
    const proof=await persistence.saveCycle({...cycle,health_consent:body.health_consent});
    return {...await state(true,null,proof?.daily),persisted:true};
  }
  const jobs=await rows('health_data_deletion_job',1,{job_status:{$ne:'COMPLETED'}});
  if(jobs.length)fail('HEALTH_DELETION_PENDING',409);
  const consent=await singleton('user_health_consent');
  // Re-consent after withdrawal belongs to its own future workflow.
  if(consent?.consent_status==='WITHDRAWN')fail('CONSENT_REGRANT_WORKFLOW_REQUIRED',409);
  if((await rows('user_period_record',1)).length)return state(true);
  const occurred_at=consent?.granted_at||now().toISOString();
  /** @type {{entity:string,authority:any,record:Record<string,any>}[]} */
  const writes=[
    {entity:'user_health_consent',authority:S.CONSENT,record:{user_id:owner,consent_status:'GRANTED',consent_version:consentVersion,granted_at:occurred_at,withdrawn_at:null}},
    {entity:'user_health_consent_event',authority:S.CONSENT,record:{user_id:owner,event_type:'GRANTED',consent_version:consentVersion,occurred_at}},
    {entity:'user_period_record',authority:S.CYCLE,record:{user_id:owner,period_start_date:cycle.period_start_date}},
  ];
  if(cycle.period_duration_days!==null||cycle.initial_cycle_length_days!==null)writes.push({entity:'user_cycle_settings',authority:S.CYCLE,record:{user_id:owner,period_duration_days:cycle.period_duration_days,initial_cycle_length_days:cycle.initial_cycle_length_days}});
  await commit(writes);
  return {...await state(true),persisted:true};
}
export async function onboardingOperation(client, body, dependencies = {}) {
  dependencies.trace?.('SESSION_AUTH');
  const entry = client.shinkaJourneyEntry ? await onboardingRead(body.action, 'SESSION_AUTH', client.shinkaJourneyEntry) : null;
  const principal = entry?.principal ?? await onboardingRead(body.action, 'SESSION_AUTH', () => requireAuthenticatedUser(client));
  dependencies.trace?.('LIFECYCLE_OPERATION_READ');
  const reset = entry ? entry.lifecycle : await onboardingRead(body.action, 'LIFECYCLE_OPERATION_READ', async () => {
    const current = await readUserLifecycle(client, principal.id);
    if (current?.operation === 'DELETE_USER') fail('ACCOUNT_DELETION_IN_PROGRESS', 403);
    return current;
  });
  if (!reset || reset.operation !== 'RESET_ONBOARDING') return normalOnboardingOperation(client, body, { ...dependencies, journeyEntry: !!entry }, principal);
  if (reset.status !== 'RESET_ACTIVE') fail('TEST_TARGET_BUSY', 409);
  const passive = ['hydrate', 'searchPlaces'];
  if (passive.includes(body.action)) {
    const result = await normalOnboardingOperation(client, body, { ...dependencies, resetFlow: true }, principal);
    if (!result.state || result.state === 'INACTIVE_ACCOUNT') return result;
    return { ...result, state: resetRoute(reset), completionReady: false };
  }
  return resetOnboardingStep({ client, reset, owner: principal.id, body, coordinator: dependencies.lifecycleCoordinator,
    perform: async context => {
      const result = await normalOnboardingOperation(client, body, { ...dependencies, ...context, resetFlow: true }, principal);
      return body.action === 'initialize' && result.state !== 'INACTIVE_ACCOUNT' ? { ...result, state: resetRoute(reset), completionReady: false } : result;
    },
  });
}
export async function handleOnboardingRequest(req,createClient,dependencies={}) {
  const requestId=crypto.randomUUID(),started=Date.now();
  let hydrate=false, search=false, saveCycle=false, phase='ONBOARDING_CYCLE_PRECHECK';
  try {
    if(req.method!=='POST')fail('METHOD_NOT_ALLOWED',405);
    const body=await readBoundedJson(req,8000,fail);
    hydrate=body.action==='hydrate'; search=body.action==='searchPlaces';saveCycle=body.action==='saveCycle';
    return Response.json(await onboardingOperation(createClient(req),body,{...dependencies,trace:name=>{phase=name;}}));
  }catch(error){
    if (saveCycle) {
      const durationMs=Date.now()-started;
      const diagnostic={...healthReadDiagnostic(error,{stage:phase,durationMs}),requestId};
      const rawStatus=error?.status ?? error?.response?.status ?? error?.originalError?.response?.status;
      const httpStatus=error instanceof InternalError ? error.status : rawStatus===429 ? 429 : rawStatus===503 ? 503 : 500;
      const delay=[429,503].includes(diagnostic.httpStatus) ? error?.retryAfterMs ?? responseRetryDelay(error) : null;
      const hinted=Number.isSafeInteger(delay) && delay>=0;
      const errorCode=error instanceof InternalError?error.code:'ONBOARDING_OPERATION_FAILED';
      console.error('SHINKA_ONBOARDING_SAVE_FAILURE',JSON.stringify({phase,httpStatus,errorCode,diagnostic}));
      return Response.json({error_code:errorCode,field:error instanceof OnboardingError?error.field:null,diagnostic,...(hinted?{retry_after_ms:delay}:{})},
        {status:httpStatus,headers:{'X-Shinka-Request-Id':requestId,...(hinted?{'Retry-After':String(Math.ceil(delay/1000))}:{})}});
    }
    if (hydrate) {
      const durationMs=Date.now()-started;
      const diagnostic={...healthReadDiagnostic(error,{stage:'ONBOARDING_HYDRATE',durationMs}),requestId};
      const httpStatus=error instanceof InternalError ? error.status : 500;
      const errorCode=error instanceof InternalError ? error.code : 'ONBOARDING_OPERATION_FAILED';
      const delay=[429,503].includes(diagnostic.httpStatus) ? error?.retryAfterMs : null;
      const hinted=Number.isFinite(delay) && delay>=0;
      console.error('SHINKA_HYDRATE_FAILURE',JSON.stringify({httpStatus,durationMs,diagnostic}));
      return Response.json({error_code:errorCode,field:null,diagnostic,...(hinted ? {retry_after_ms:delay} : {})},
        {status:httpStatus,headers:{'X-Shinka-Request-Id':requestId,...(hinted ? {'Retry-After':String(Math.ceil(delay/1000))} : {})}});
    }
    const diagnostic=geoNamesDiagnostic(error,{requestId,durationMs:Date.now()-started}) || (search ? {...healthReadDiagnostic(error,{durationMs:Date.now()-started}),requestId} : null),retry=Number.isInteger(error?.retryAfterSeconds)?error.retryAfterSeconds:undefined;
    return Response.json({error_code:error instanceof InternalError?error.code:'ONBOARDING_OPERATION_FAILED',field:error instanceof OnboardingError?error.field:null,...(retry?{retry_after_seconds:retry}:{}),...(diagnostic?{diagnostic}:{})},{status:error instanceof InternalError?error.status:500,...(retry?{headers:{'Retry-After':String(retry)}}:{})});
  }
}