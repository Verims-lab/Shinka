import { InternalError, assertAuthenticatedPrincipal } from './internalAuthorization.js';
import { assertOwner, assertActiveAccount, assertProtectedRecordMutationAllowed, SYSTEM_AUTHORITIES as S } from './domainSecurity.js';
import { DOMAIN_SCHEMAS, physicalName } from './domainSchemas.js';
import { validateDomainRecord, normalizeDomainRead } from './domainValidation.js';
import { validateBirthDate, optionalName, optionalBirthTime, resolveTimezone, serverLocalDate } from './onboardingValidation.js';
import { verifiedDailyRecord } from './dailyRecord.js';
import { HEALTH_CONSENT_VERSION } from './onboardingDependencies.js';
import { createOnboardingCyclePersistence } from './onboardingCyclePersistence.js';
import { onboardingCycleGate } from './onboardingCycleGate.js';
import { validatedOnboardingGrant, onboardingGrantEvent } from './onboardingConsent.js';
import { healthReadDiagnostic } from './healthReadDiagnostics.js';
import { responseRetryDelay } from './healthReadRetry.js';

export const PRODUCTION_ONBOARDING_ADAPTER = Object.freeze({
  status:'IMPLEMENTED', strategy:'BASE44_KEYED_UPSERT_VERIFIED_READBACK',
  nativeTransaction:false, rollback:false, crossInstanceEnforcement:'LIVE_VERIFICATION_REQUIRED',
});
const fail=(code,status=409)=>{throw new InternalError(code,status);};
const FIELDS=Object.fromEntries(Object.entries(DOMAIN_SCHEMAS).map(([entity,spec])=>[entity,Object.keys(spec.properties)]));
const identical=(entity,row,expected)=>FIELDS[entity].every(k=>(row[k]??null)===(expected[k]??null));
// A real, request-scoped service-role adapter. It deliberately does NOT implement
// domainAtomic.commitOwnerAction: Base44 upsert is not a multi-entity transaction.
export function createBase44OnboardingAdapter(client,principal,{now=()=>new Date(),consentVersion=HEALTH_CONSENT_VERSION,cycleGate=onboardingCycleGate,initial=null,confirmCaller=null,trace=(_phase)=>{}}={}) {
  assertAuthenticatedPrincipal(principal);
  const owner=principal.id,store=client.asServiceRole.entities;
  const read=async(entity,query={},columns=undefined)=>{
    const result=await store[physicalName(entity)].filter({...query,user_id:owner},'-created_date',2,0,columns);
    if(!Array.isArray(result))fail('ONBOARDING_READ_FAILED',503);
    result.forEach(row=>assertOwner(principal,row));
    if(result.length>1)fail('DUPLICATE_OWNER_STATE');
    return result[0]?normalizeDomainRead(entity,result[0]):null;
  };
  const active=async(allowAbsent=false)=>{
    const profile=await read('user_profile');
    if(profile||!allowAbsent)assertActiveAccount(owner,profile);
    return profile;
  };
  const unfinished=async()=>{
    const daily=await store.UserDailyMessage.filter({user_id:owner},'-created_date',1,0,['id','slot_key',...FIELDS.user_daily_message]);
    if(!Array.isArray(daily))fail('ONBOARDING_READ_FAILED',503);
    if(daily.length){assertOwner(principal,daily[0]);verifiedDailyRecord(daily[0],owner);fail('ONBOARDING_ALREADY_SAVED');}
    return daily;
  };
  const record=(entity,input)=>{
    if(input.user_id!==undefined&&input.user_id!==owner)fail('FORGED_OWNER',403);
    const validated=validateDomainRecord(entity,{...input,user_id:owner});
    // SDK updates merge. Explicit nulls are essential to clear optional fields.
    return Object.fromEntries(FIELDS[entity].map(k=>[k,validated[k]??null]));
  };
  const confirmed=(entity,saved,expected,expectedId=null)=>{
    if(!saved?.id||(expectedId && saved.id!==expectedId)||!identical(entity,saved,expected))fail('ONBOARDING_READBACK_CONFLICT');
    return saved;
  };
  const verify=async(entity,expected)=>confirmed(entity,await read(entity),expected);
  // Cycle proof uses the business timestamps, owner and native row ID. Platform
  // creation/update metadata is not part of the immutable consent evidence.
  const readCycle=entity=>read(entity,{},['id',...FIELDS[entity]]);
  const verifyCycle=async(entity,expected,expectedId=null)=>confirmed(entity,await readCycle(entity),expected,expectedId);
  let cyclePhase = 'ONBOARDING_CYCLE_PRECHECK';
  const unconfirmed = error => {
    if (error instanceof InternalError) throw error;
    const diagnostic = healthReadDiagnostic(error, { stage: cyclePhase });
    const failure = new InternalError('ONBOARDING_WRITE_UNCONFIRMED', diagnostic.httpStatus === 429 ? 429 : 503);
    failure.diagnostic = diagnostic;
    failure.retryAfterMs = responseRetryDelay(error);
    throw failure;
  };
  // Only the local path may reuse the two entry reads for planning. The
  // native writer checks fresh authority and the target after input validation.
  const writeProfileData=async (entity,method,args) => {
    const name=physicalName(entity);
    if (!initial || !client.shinkaJourneyWrite) return store[name][method](...args);
    return client.shinkaJourneyWrite(name,method,args,async()=>{
      const current=await read('user_profile',{},['id','user_id','account_status']);
      if (current) assertActiveAccount(owner,current);
      if ((current?.id??null)!==(initial.profile?.id??null)) fail('ONBOARDING_READBACK_CONFLICT');
      if (entity==='user_profile') await unfinished();
    });
  };
  const upsert=async(entity,expected,key,authority,{omitStatus=false}={})=>{
    assertProtectedRecordMutationAllowed(entity,'create',authority);
    const data={...expected};if(omitStatus)delete data.account_status;
    try {await writeProfileData(entity,'upsert',[[data],{key}]);}
    catch (error) { unconfirmed(error); } // A lost acknowledgement does not prove rollback.
  };
  const savePreferences=async (input, confirmation = null)=>{
    if (!initial) await active(true);
    const before=initial ? initial.preferences : await read('user_preferences');
    const expected=record('user_preferences',{
      ...input,timezone:resolveTimezone(input.timezone,before?.timezone),
      notifications_enabled:before?.notifications_enabled??false,notification_time:'06:00',
    });
    if(before&&identical('user_preferences',before,expected))return before;
    if(before){
      assertProtectedRecordMutationAllowed('user_preferences','update',S.PROFILE);
      if (!initial) await active(true);
      try {await writeProfileData('user_preferences','updateMany',[{id:before.id,user_id:owner,updated_date:before.updated_at},{$set:expected}]);}
      catch(error){unconfirmed(error);}
    }else await upsert('user_preferences',expected,'user_id',S.PROFILE);
    const saved=await verify('user_preferences',expected);
    if (confirmation) await confirmation.admit();
    const currentProfile = await active(true);
    confirmation?.observeProfile(currentProfile);
    return saved;
  };
  const saveProfile=async (input, { checkUnchanged = false } = {})=>{
    const before=initial ? initial.profile : await active(true);
    if (before) assertActiveAccount(owner,before);
    const preferences=initial ? initial.preferences : await read('user_preferences');
    if(!preferences)fail('PREFERENCES_INITIALIZATION_REQUIRED');
    const today=serverLocalDate(now(),resolveTimezone(null,preferences.timezone));
    const expected=record('user_profile',{
      ...input,display_name:optionalName(input.display_name),birth_date:validateBirthDate(input.birth_date,today),
      birth_time:optionalBirthTime(input.birth_time),account_status:'ACTIVE',
    });
    if(before&&identical('user_profile',before,expected)){
      if (checkUnchanged) await unfinished();
      return before;
    }
    // ON-05 → ON-04 back: a ready profile may be corrected only until the first daily
    // message exists (onboarding not finished). After that, onboarding is not the You editing endpoint.
    if (!initial || !client.shinkaJourneyWrite) await unfinished();
    if(before){
      assertProtectedRecordMutationAllowed('user_profile','update',S.PROFILE);
      const patch={...expected};delete patch.account_status;
      // Same-row predicate prevents reactivation and lost updates where supported;
      // readback still decides success. It is not a cross-entity transaction.
      const query={id:before.id,user_id:owner,account_status:'ACTIVE',updated_date:before.updated_at};
      try {await writeProfileData('user_profile','updateMany',[query,{$set:patch}]);}
      catch(error){unconfirmed(error);}
    }else{
      // ACTIVE is a schema create default; never send a status update through upsert.
      await upsert('user_profile',expected,'user_id',S.PROFILE,{omitStatus:true});
    }
    const saved=await verify('user_profile',expected);assertActiveAccount(owner,saved);return saved;
  };
  const healthAllowed=async(checkGrant=null)=>{
    if(!consentVersion)fail('HEALTH_CONSENT_SOURCE_REQUIRED',503);
    assertActiveAccount(owner,await read('user_profile',{},['id','user_id','account_status']));
    if(await read('health_data_deletion_job',{job_status:{$ne:'COMPLETED'}},['id','user_id','job_status']))fail('HEALTH_DELETION_PENDING');
    if(checkGrant)await checkGrant();
    return unfinished();
  };
  const writeCycleRow=async(entity,expected,key,authority,beforeWrite)=>{
    assertProtectedRecordMutationAllowed(entity,'create',authority);
    const name=physicalName(entity),method=key?'upsert':'create',args=key?[[expected],{key}]:[expected];
    let admitted=false;
    const admit=async()=>{await beforeWrite();admitted=true;};
    try {
      let receipt;
      const nextBoundary = entity==='user_health_consent' ? 'event'
        : entity==='user_period_record' && confirmCaller ? 'readback' : null;
      if(client.shinkaWriteOnboardingCycle)receipt=await client.shinkaWriteOnboardingCycle(name,method,args,admit,nextBoundary);
      else {await admit();receipt=await store[name][method](...args);}
      // SDK create returns a row and keyed upsert returns {created,updated,records}.
      // The ID binds the next independent storage read to the acknowledged row.
      const rows=receipt?.records;
      const row=key?(Array.isArray(rows)&&rows.length===1?rows[0]:null):receipt;
      if(typeof row?.id!=='string'||!row.id.trim()||!identical(entity,row,expected))fail('ONBOARDING_WRITE_UNCONFIRMED',503);
      return row.id;
    } catch(error) {
      // Failure in the pre-write admission cannot be an unacknowledged SDK write.
      if(!admitted)throw error;
      unconfirmed(error);
    }
  };
  const saveCycle=createOnboardingCyclePersistence({
    owner,now,consentVersion,gate:cycleGate,read:readCycle,record,verify:verifyCycle,writeCycleRow,confirmCaller,
    identical,fields:FIELDS,healthAllowed,trace:phase=>{cyclePhase=phase;trace(phase);},
  });
  const inspectCycle=async(expected=null)=>{
    const consent=await readCycle('user_health_consent');
    if(expected && consent?.consent_status==='WITHDRAWN')fail('CONSENT_REGRANT_WORKFLOW_REQUIRED');
    if(!consent||consent.consent_status==='WITHDRAWN')return {complete:false,verification:'MISSING'};
    const grant=validatedOnboardingGrant(consent,consentVersion);
    await healthAllowed();
    const period=await readCycle('user_period_record');
    if(!expected&&!period)return {complete:false,verification:'PARTIAL'};
    const event=await readCycle('user_health_consent_event');
    if(!expected&&!event)return {complete:false,verification:'PARTIAL'};
    if(event)confirmed('user_health_consent_event',event,onboardingGrantEvent(grant));
    if(period)record('user_period_record',{period_start_date:period.period_start_date});
    const settings=await readCycle('user_cycle_settings');
    if(settings)record('user_cycle_settings',{period_duration_days:settings.period_duration_days,initial_cycle_length_days:settings.initial_cycle_length_days});
    await healthAllowed(()=>verifyCycle('user_health_consent',grant,consent.id));
    const complete=!!period&&!!event;
    if (!expected) return {complete,verification:complete?'VERIFIED':'PARTIAL'};
    const expectsSettings=expected.period_duration_days!=null || expected.initial_cycle_length_days!=null;
    if ((period && period.period_start_date!==expected.period_start_date) || (settings &&
      ((settings.period_duration_days??null)!==expected.period_duration_days || (settings.initial_cycle_length_days??null)!==expected.initial_cycle_length_days))) {
      return {complete,verification:'CONFLICT'};
    }
    // A missing row is not proof that a physical write failed. Return only
    // the parts of this intent that can be used to skip an acknowledged row.
    const confirmedParts=['grant',...(event?['event']:[]),...(settings?['settings']:[]),...(period?['period']:[])];
    return {complete,verification:complete&&(!expectsSettings||settings)?'VERIFIED':'PARTIAL',confirmedParts};
  };
  const hasVerifiedCycle=async()=> (await inspectCycle()).complete;
  return {kind:PRODUCTION_ONBOARDING_ADAPTER.strategy,read,saveProfile,savePreferences,saveCycle,hasVerifiedCycle,inspectCycle};
}