import { CONSENT_PERSISTENCE_TESTS } from './consentPersistenceTests';
import { check, rejects, NOW } from './dataModelTests';
import { sdkOnboardingFixture } from './base44OnboardingFixture';
import { createBase44OnboardingAdapter, PRODUCTION_ONBOARDING_ADAPTER } from '../../../base44/shared/base44OnboardingAdapter.js';
import { requireAuthenticatedUser } from '../../../base44/shared/internalAuthorization.js';
import { onboardingOperation, handleOnboardingRequest } from '../../../base44/shared/onboardingOperations.js';
import { normalizeGeoNamesPlace } from '../../../base44/shared/onboardingValidation.js';
import { fixturePlace } from './onboardingFixture';
const ID='production-test-action',settings={action:'initialize',action_id:ID,language_code:'en',timezone:'Europe/Istanbul'};
const profile={action:'saveProfile',action_id:ID,display_name:' Ada ',birth_date:'1990-01-01',birth_time:null,birthplace_geonames_id:null};
const cycle={action:'saveCycle',action_id:ID,period_start_date:'2026-10-01',period_duration_days:null,initial_cycle_length_days:null,health_consent:true};
const operation=(f,body,options={})=>onboardingOperation(f.client,body,{now:()=>new Date(NOW),cycleGate:f.cycleGate,...options});
async function initialized(){const f=sdkOnboardingFixture();await operation(f,settings);return f;}
async function profiled(){const f=await initialized();await operation(f,profile);return f;}
const adapter=async(f,options={})=>createBase44OnboardingAdapter(f.client,await requireAuthenticatedUser(f.client),{now:()=>new Date(NOW),cycleGate:f.cycleGate,...options});
const writes=f=>f.calls.filter(c=>['create','upsert','updateMany'].includes(c.method));
/** @type {import('./testTypes').FoundationTest[]} */
export const PRODUCTION_ONBOARDING_TESTS=[
 ...CONSENT_PERSISTENCE_TESTS,
 ['P33','Cycle admission, partial storage and post-write 429 are distinct and confirmed by an admitted read',async()=>{
  const input={...cycle,period_duration_days:4,initial_cycle_length_days:29}, {action,action_id,...cycle_intent}=input;
  for(const scenario of ['before','partial','readback']){
   const f=await profiled(), store=f.client.asServiceRole.entities;
   const options={now:()=>new Date(NOW),cycleGate:f.cycleGate};
   const limited={status:429,data:{error_code:'SECRET_SAMPLE'},headers:{'Retry-After':'2'},message:'PRIVATE_SAMPLE'};
   let failed=false;
   if(scenario==='before'){
    const prior=store.UserProfile.filter;
    store.UserProfile.filter=(...args)=>{if(!failed){failed=true;throw limited;}return prior(...args);};
   }else if(scenario==='partial'){
    const prior=store.UserHealthConsentEvent.upsert;
    store.UserHealthConsentEvent.upsert=(...args)=>{if(!failed){failed=true;throw {...limited,status:503};}return prior(...args);};
   }else{
    const prior=store.UserPeriodRecord.filter;
    store.UserPeriodRecord.filter=(...args)=>{if(!failed&&f.rows.user_period_record.length){failed=true;throw limited;}return prior(...args);};
   }
   const response=await handleOnboardingRequest(new Request('https://fixture.invalid',{method:'POST',body:JSON.stringify(input)}),()=>f.client,options);
   const result=await response.json(), counts=writes(f).length;
   check(failed&&response.status===(scenario==='partial'?503:429)&&result.retry_after_ms===2000&&response.headers.get('Retry-After')==='2','HTTP or cooldown lost');
   check(result.diagnostic.stage===({before:'ONBOARDING_PROFILE_READ',partial:'ONBOARDING_CYCLE_EVENT',readback:'ONBOARDING_CYCLE_READBACK'})[scenario],'wrong server phase');
   check(result.diagnostic.requestId&&!JSON.stringify(result).includes('PRIVATE_SAMPLE')&&!JSON.stringify(result).includes('SECRET_SAMPLE'),'unsafe diagnostic');
   const verified=await operation(f,{action:'hydrate',cycle_intent});
   check(verified.cycleVerification===({before:'MISSING',partial:'PARTIAL',readback:'VERIFIED'})[scenario]&&writes(f).length===counts,'read confused the three outcomes or wrote');
   if(scenario==='readback'){
    check(verified.state==='FIRST_SHINKA_DEPENDENCY');
    for(const change of [{period_start_date:'2026-10-02'},{period_duration_days:5},{initial_cycle_length_days:30}]){
     const conflict=await operation(f,{action:'hydrate',cycle_intent:{...cycle_intent,...change}});
     check(conflict.cycleVerification==='CONFLICT'&&writes(f).length===counts,'different intent was confirmed or written');
    }
   }else{
    const grant=f.rows.user_health_consent[0]?.granted_at;
    await operation(f,input);
    if(grant)check(f.rows.user_health_consent[0].granted_at===grant&&f.rows.user_health_consent_event[0].occurred_at===grant,'partial grant changed');
   }
   for(const name of ['user_health_consent','user_health_consent_event','user_cycle_settings','user_period_record'])check(f.rows[name].length===1,name);
  }
 }],
 ['P34','Cycle proof requires unchanged admitted owner and lifecycle and never accepts a competing consent',async()=>{
  for(const restriction of ['owner','deletion','withdrawal']){
   const f=await profiled(),{action,action_id,...cycle_intent}=cycle;
   await operation(f,cycle);
   const initial=writes(f).length, target=f.client.asServiceRole.entities.UserHealthConsent, read=target.filter;
   let observed=false;
   target.filter=(...args)=>{observed=true;return read(...args);};
   if(restriction==='owner')f.client.auth.me=async()=>({id:observed?'ownerB':'ownerA',role:'user'});
   if(restriction==='deletion')f.client.shinkaLifecycle=async()=> observed?{operation:'DELETE_USER'}:null;
   if(restriction==='withdrawal')f.rows.user_health_consent[0].consent_status='WITHDRAWN';
   await rejects(()=>operation(f,{action:'hydrate',cycle_intent}),({owner:'AUTH_REQUIRED',deletion:'ACCOUNT_DELETION_IN_PROGRESS',withdrawal:'CONSENT_REGRANT_WORKFLOW_REQUIRED'})[restriction]);
   check(writes(f).length===initial,'verification wrote while authority changed');
  }
 }],

 ['P01','Production path uses real SDK keyed upsert and server owner',async()=>{const f=await initialized();await operation(f,profile);check(PRODUCTION_ONBOARDING_ADAPTER.status==='IMPLEMENTED'&&!PRODUCTION_ONBOARDING_ADAPTER.nativeTransaction&&!PRODUCTION_ONBOARDING_ADAPTER.rollback);check(writes(f).every(c=>c.records?.[0]?.user_id==='ownerA'));check(f.rows.user_profile[0].display_name==='Ada');}],
 ['P02','Forged owner/admin fields rejected before production mutations',async()=>{for(const extra of [{user_id:'ownerB'},{admin:true},{role:'admin'}]){const f=sdkOnboardingFixture();await rejects(()=>operation(f,{...settings,...extra}),extra.user_id?'FORGED_OWNER':'CLIENT_AUTHORITY_REJECTED');check(!writes(f).length);}await rejects(()=>operation(sdkOnboardingFixture({owner:null}),settings),'AUTH_REQUIRED');}],
 ['P03','Preferences retry/reload/concurrent requests create one singleton',async()=>{const f=sdkOnboardingFixture();await Promise.all(Array.from({length:12},()=>operation(f,settings)));await operation(f,{...settings,action_id:'another-browser-request'});check(f.rows.user_preferences.length===1);const row=f.rows.user_preferences[0];check(row.notifications_enabled===false&&row.notification_time==='06:00'&&row.timezone==='Europe/Istanbul');row.notifications_enabled=true;await operation(f,{...settings,action_id:'existing-preference'});check(f.rows.user_preferences[0].notifications_enabled===true&&f.rows.user_preferences.length===1);}],
 ['P04','Profile repeat and concurrent submit create one singleton with approved Sun',async()=>{const f=await initialized();const result=await Promise.all(Array.from({length:10},()=>operation(f,profile)));await operation(f,{...profile,action_id:'another-browser-request'});check(f.rows.user_profile.length===1&&f.rows.user_profile[0].sun_sign_code==='CAPRICORN');check(result.every(r=>r.persisted&&r.completionReady===false&&r.dependencies.length===0));}],
 ['P05','Production partial profile readback cannot report completion',async()=>{const f=await initialized();f.omit('birth_date');await rejects(()=>operation(f,profile),'ONBOARDING_READBACK_CONFLICT');check(f.rows.user_profile.length===1);f.omit(null);check((await operation(f,profile)).persisted&&f.rows.user_profile.length===1);}],
 ['P06','Inactive account cannot be recreated/reactivated through real adapter',async()=>{const f=await profiled();f.rows.user_profile[0].account_status='INACTIVE';const count=writes(f).length;check((await operation(f,profile)).state==='INACTIVE_ACCOUNT');await rejects(async()=> (await adapter(f)).saveProfile(profile),'ACTIVE_ACCOUNT_REQUIRED');check(writes(f).length===count&&f.rows.user_profile[0].account_status==='INACTIVE');}],
 ['P07','Profile update uses owner/active/revision predicate and clears full place',async()=>{const f=await profiled(),row=f.rows.user_profile[0];row.sun_sign_code=null;Object.assign(row,normalizeGeoNamesPlace(fixturePlace));await operation(f,{...profile,display_name:'Updated',birth_time:'23:59'});check(row.birthplace_geonames_id===null&&row.birthplace_name===null&&row.birthplace_latitude===null&&row.birthplace_longitude===null&&row.birthplace_country_code===null&&row.birth_time==='23:59');const call=writes(f).find(c=>c.method==='updateMany');check(call.query.user_id==='ownerA'&&call.query.account_status==='ACTIVE'&&!Object.hasOwn(call.patch.$set,'account_status'));}],
 ['P08','Preferences update and valid persisted timezone fallback are verified',async()=>{const f=await initialized();const saved=await (await adapter(f)).savePreferences({language_code:'tr',timezone:'invalid/zone'});check(saved.timezone==='Europe/Istanbul'&&saved.language_code==='tr'&&f.rows.user_preferences.length===1);const g=sdkOnboardingFixture();await rejects(()=>operation(g,{...settings,timezone:null}),'TIMEZONE_INITIALIZATION_REQUIRED');check(!writes(g).length);}],
 ['P09','Explicit missing-source fixture blocks before health writes',async()=>{const f=await profiled();await rejects(()=>operation(f,cycle,{consentVersion:null}),'HEALTH_CONSENT_SOURCE_REQUIRED');await rejects(async()=> (await adapter(f,{consentVersion:null})).saveCycle({...cycle}),'HEALTH_CONSENT_SOURCE_REQUIRED');for(const e of ['user_health_consent','user_health_consent_event','user_cycle_settings','user_period_record'])check(f.rows[e].length===0);}],
 ['P10','Approved profile and no-health Skip defer Home until actual daily state',async()=>{const f=await profiled();const hydrated=await operation(f,{action:'hydrate'});check(hydrated.state==='AUTHENTICATED_CYCLE_STEP'&&hydrated.dependencies.length===0);const skipped=await operation(f,{action:'skipCycle'});check(skipped.state==='FIRST_SHINKA_DEPENDENCY'&&!skipped.completionReady&&skipped.dependencies.length===0);for(const e of ['user_period_record','user_health_consent','user_cycle_settings','user_daily_message'])check(!f.rows[e].length);check((await operation(f,{action:'hydrate'})).state==='AUTHENTICATED_CYCLE_STEP');}],
 ['P11','Lost write response stays unconfirmed; retry reads the same saved row',async()=>{const f=await initialized();f.fail('user_profile',true);await rejects(()=>operation(f,profile),'ONBOARDING_WRITE_UNCONFIRMED');check(f.rows.user_profile.length===1);f.fail(null);check((await operation(f,profile)).persisted&&f.rows.user_profile.length===1);}],
 ['P12','Storage failure is sanitized by production HTTP boundary',async()=>{const f=await initialized();f.fail('user_profile');const res=await handleOnboardingRequest(new Request('http://fixture/onboarding',{method:'POST',body:JSON.stringify(profile)}),()=>f.client);const body=await res.json();check(res.status===500&&!JSON.stringify(body).includes('private')&&!f.rows.user_profile.length);}],
 ['P13','Duplicate rows fail closed instead of selecting an arbitrary identity',async()=>{const f=await profiled();f.rows.user_profile.push({...f.rows.user_profile[0],id:'duplicate'});await rejects(()=>operation(f,{action:'hydrate'}),'DUPLICATE_OWNER_STATE');}],
 ['P14','Guarded adapter refuses forged principal and invalid dates/Sun values',async()=>{const f=await initialized();await rejects(()=>createBase44OnboardingAdapter(f.client,{id:'ownerA',role:'admin'}),'AUTH_REQUIRED');await rejects(()=>operation(f,{...profile,birth_date:'2008-10-20'}),'AGE_UNDER_18');await rejects(()=>operation(f,profile,{sunSign:async()=> 'UNCERTAIN'}),'SUN_SIGN_RESOLVER_INVALID');check(!f.rows.user_profile.length);}],
 ['P15','Approved-fixture health path uses real adapter and stable grant/event keys',async()=>{const f=await profiled();const options={consentVersion:'SYNTHETIC_TEST_ONLY'};await operation(f,{...cycle,period_duration_days:4},options);await operation(f,{...cycle,period_duration_days:4},options);for(const e of ['user_health_consent','user_health_consent_event','user_cycle_settings','user_period_record'])check(f.rows[e].length===1);check(f.rows.user_cycle_settings[0].initial_cycle_length_days===null);check(!writes(f).some(c=>c.entity==='user_health_consent_event'&&c.method==='updateMany'));}],
 ['P16','Health partial failure leaves durable evidence; retry repairs without rollback',async()=>{const f=await profiled();f.fail('user_cycle_settings',true);const body={...cycle,period_duration_days:4},options={consentVersion:'SYNTHETIC_TEST_ONLY'};await rejects(()=>operation(f,body,options),'ONBOARDING_WRITE_UNCONFIRMED');check(f.rows.user_health_consent.length===1&&f.rows.user_health_consent_event.length===1&&!f.rows.user_period_record.length);check((await operation(f,{action:'hydrate'},options)).state==='AUTHENTICATED_CYCLE_STEP');f.fail(null);await operation(f,body,options);check(f.rows.user_health_consent_event.length===1&&f.rows.user_period_record.length===1);}],
 ['P17','Same-worker duplicate grants coalesce on first persisted backend grant time',async()=>{const f=await profiled();await Promise.all(Array.from({length:10},(_,i)=>operation(f,cycle,{consentVersion:'SYNTHETIC_TEST_ONLY',now:()=>new Date(Date.parse(NOW)+i*100)})));check(f.rows.user_health_consent.length===1&&f.rows.user_health_consent_event.length===1&&f.rows.user_period_record.length===1);check(f.rows.user_health_consent[0].granted_at===NOW&&f.rows.user_health_consent_event[0].occurred_at===NOW);}],
 ['P18','Timezone-less native metadata preserves durable UTC business consent and resumes',async()=>{const f=await profiled();f.rows.user_health_consent.push({id:'ambiguous',user_id:'ownerA',consent_status:'GRANTED',consent_version:'SYNTHETIC_TEST_ONLY',granted_at:NOW,created_date:'2026-10-19T09:00:00'});await operation(f,cycle,{consentVersion:'SYNTHETIC_TEST_ONLY',now:()=>new Date('2026-10-20T00:00:00Z')});check(f.rows.user_health_consent[0].granted_at===NOW&&f.rows.user_health_consent_event[0].occurred_at===NOW&&f.rows.user_period_record.length===1);check(!writes(f).some(c=>c.entity==='user_health_consent'));}],
 ['P19','Initialization repairs invalid persisted timezone using current valid IANA',async()=>{const f=await initialized();f.rows.user_preferences[0].timezone='invalid/zone';check((await operation(f,{action:'hydrate'})).today===null);await operation(f,settings);check(f.rows.user_preferences.length===1&&f.rows.user_preferences[0].timezone==='Europe/Istanbul'&&(await operation(f,{action:'hydrate'})).today==='2026-10-19');}],
 ['P20','Conditional profile update cannot reactivate a concurrently inactive row',async()=>{const f=await profiled();f.rows.user_profile[0].sun_sign_code=null;const original=f.client.asServiceRole.entities.UserProfile.updateMany;f.client.asServiceRole.entities.UserProfile.updateMany=async(query,patch)=>{f.rows.user_profile[0].account_status='INACTIVE';return original(query,patch);};await rejects(()=>operation(f,{...profile,display_name:'changed'}),'ONBOARDING_READBACK_CONFLICT');check(f.rows.user_profile[0].account_status==='INACTIVE'&&f.rows.user_profile[0].display_name==='Ada');}],
];
