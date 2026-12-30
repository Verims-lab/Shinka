import { journeyBoundaries } from '../../base44/shared/journeyAdmission.js';
import { seedLegacyReset } from '../../src/foundation/tests/historicalResetFixture';
// Node-only real operations with synthetic native SDK. No hosted requests.
import { nativeFixture } from '../../src/foundation/tests/nativeFixture';
import { withUserLifecycle } from '../../base44/shared/userLifecycle.js';
import { readMessageTextMap } from '../../base44/shared/dailyContent.js';
import { createTestRepository } from '../../base44/shared/adminTestRepository.js';
import { onboardingOperation } from '../../base44/shared/onboardingOperations.js';
import { onboardingCycleAccess } from '../../base44/shared/onboardingCycleAccess.js';
import { TERMS_URL, withTermsAdmission } from '../../base44/shared/termsAcceptance.js';
import { withNativeWriteChecks } from '../../base44/shared/nativeWriteChecks.js';
import { dailyMessageOperation } from '../../base44/shared/dailyMessageOperation.js';
import { youOperation } from '../../base44/shared/youOperation.js';
import { InternalError } from '../../base44/shared/internalAuthorization.js';
import { profileIntent, preferencesIntent } from '../../src/foundation/tests/youFixture';

const check = (ok, message) => { if (!ok) throw new Error(message); };
function counted(f, identities) {
  const raw = f.raw(); let calls = 0;
  raw.auth.me = async () => { const id = identities[Math.min(calls, identities.length - 1)]; calls++; return id ? { id, role: 'user' } : null; };
  return { client: withNativeWriteChecks(withUserLifecycle(raw)), calls: () => calls };
}
const home = (f, client) => dailyMessageOperation(client, { action:'today',timezone:'Europe/Istanbul' }, {native:true,now:f.now,library:f.library,random:()=>0});
const you = (f, client, body={action:'read'}) => youOperation(client,body,{now:f.now});
const writes = f => f.state.calls.filter(c=>c.method!=='filter');
async function rejected(run, code='AUTH_REQUIRED', status=401) {
  try { await run(); } catch (e) {
    check(e instanceof InternalError && e.code===code && e.status===status, `Expected ${code}/${status}; got ${e?.code}/${e?.status}: ${e?.message}`);
    return e;
  }
  throw new Error(`Expected ${code} rejection`);
}
const snapshot = f => JSON.stringify(f.tables);
const seedTerms = (f,owner='ownerA') => f.tables.UserTermsAcceptance.push({
  id:'accept-'+owner,user_id:owner,terms_version:'fixture',status:'ACCEPTED',document_url:TERMS_URL,
  intent_id:crypto.randomUUID(),accepted_at:f.now().toISOString(),
});
const nativeOnboarding = f => {
  const raw=f.raw(), version=()=> 'fixture', id='00000000-0000-4000-8000-000000000023';
  seedTerms(f);
  const client=withNativeWriteChecks(withTermsAdmission(withUserLifecycle(raw,{ownerById:true}),version));
  const access=onboardingCycleAccess(raw,version,{ownerById:true});
  return body=>onboardingOperation({...client,...access,...journeyBoundaries(raw,version,true)},{...body,action_id:id},{now:f.now});
};

function dailyJourney(f) {
  const raw=f.raw(), version=()=> 'fixture';
  for(const owner of ['ownerA','ownerB']) seedTerms(f,owner);
  return {raw,run:()=>home(f,{...withNativeWriteChecks(withTermsAdmission(withUserLifecycle(raw,{ownerById:true}),version)),
    ...journeyBoundaries(raw,version,false)})};
}
export const ADMISSION_REUSE_TESTS = [
 ['AR13','Daily admissions recheck after winner lookup, after create and before disclosure, including changing owners and consent',async()=>{
  for(const phase of ['before','after','final'])for(const mode of ['terms','owner','privacy','event','inactive','withdrawn']){
    const f=nativeFixture(),{raw,run}=dailyJourney(f);
    let reads=0,hit=false;
    f.state.after=c=>{
      if(c.name!=='UserDailyMessage')return;
      if(c.method==='filter')reads++;
      if(hit || !(phase==='before'?reads===3:phase==='after'?c.method==='updateMany':reads===4))return;
      hit=true;
      if(mode==='owner')raw.auth.me=async()=>({id:'ownerB',role:'admin'});
      if(mode==='terms')f.tables.UserTermsAcceptance.length=0;
      if(mode==='privacy')f.tables.OwnerRestriction.push({id:'privacy',user_id:'ownerA',kind:'WITHDRAW_HEALTH',status:'IN_PROGRESS',request_key:'request',requested_at:f.now().toISOString()});
      if(mode==='event')f.tables.UserHealthConsentEvent.length=0;
      if(mode==='inactive')f.tables.UserProfile[0].account_status='INACTIVE';
      if(mode==='withdrawn'){
        const grant=f.tables.UserHealthConsent[0],withdrawn_at=new Date(f.now().getTime()+1000).toISOString();
        Object.assign(grant,{consent_status:'WITHDRAWN',withdrawn_at});
        f.tables.UserHealthConsentEvent.push({id:'withdrawal',user_id:'ownerA',consent_version:grant.consent_version,event_type:'WITHDRAWN',occurred_at:withdrawn_at});
      }
    };
    const error=await run().then(()=>null,e=>e);
    check(hit && error instanceof InternalError,phase+'/'+mode+' bypassed');
    const expected={withdrawn:'CONSENT_REGRANT_WORKFLOW_REQUIRED',owner:'AUTH_REQUIRED',terms:'TERMS_REQUIRED',privacy:'HEALTH_DELETION_PENDING',event:'CONSENT_EVENT_UNCONFIRMED',inactive:'ACTIVE_ACCOUNT_REQUIRED'};
    check(error.code===expected[mode],phase+'/'+mode+' got '+error.code);
    check(f.tables.UserDailyMessage.length===(phase==='before'?0:1),phase+'/'+mode+' unexpected assignment');
  }
 }],
 ['AR14','Every fresh daily request reads current Terms and lifecycle. Lost response recovers the same immutable assignment',async()=>{
  const f=nativeFixture({granted:false}),{run}=dailyJourney(f);
  f.once('after',c=>c.name==='UserDailyMessage'&&c.method==='updateMany');
  const failed=await run().then(()=>false,()=>true);
  const id=f.tables.UserDailyMessage[0]?.id;
  check(failed&&id,'lost reply did not commit');
  const current=await run();
  check(!current.created&&current.daily.id===id&&f.tables.UserDailyMessage.length===1,'duplicate assignment');
  f.tables.UserTermsAcceptance.length=0;
  await rejected(run,'TERMS_REQUIRED',403);
  check(f.state.calls.filter(c=>c.name==='UserDailyMessage'&&c.method==='create').length===1,'rejected admission wrote');
 }],
 ['AR15','A withdrawal or a version change during Terms cannot reach the onboarding writer',async()=>{
  for(const mode of ['version','privacy']){
    const f=nativeFixture({granted:false}),raw=f.raw();
    let version='fixture',passes=0;
    seedTerms(f);
    f.state.after=c=>{
      if(c.name!=='UserTermsAcceptance'||++passes!==2)return;
      if(mode==='version')version='changed';
      else f.tables.OwnerRestriction.push({id:'privacy',user_id:'ownerA',kind:'WITHDRAW_HEALTH',status:'IN_PROGRESS',request_key:'request',requested_at:f.now().toISOString()});
    };
    const client={...f.client(),...journeyBoundaries(raw,()=>version,true),...onboardingCycleAccess(raw,()=>version)};
    const run=()=>onboardingOperation(client,{action:'saveProfile',display_name:'Changed',birth_date:'1990-01-01',birth_time:null,birthplace_geonames_id:null},{now:f.now});
    await rejected(run,mode==='version'?'TERMS_VERSION_CHANGED':'HEALTH_DELETION_PENDING',mode==='version'?409:403);
    check(passes===2&&f.state.calls.every(c=>['filter','get'].includes(c.method)),'stale authority crossed write');
  }
 }],
 ['AR01','Home reopen and You read each verify exactly two phases; no global write budget',async()=>{
  const f=nativeFixture();await f.today();const before=snapshot(f),n=writes(f).length;
  const a=counted(f,['ownerA']),daily=await home(f,a.client);
  const b=counted(f,['ownerA']),profile=await you(f,b.client);
  check(a.calls()===2&&b.calls()===2,`Expected two real checks home=${a.calls()} you=${b.calls()}`);
  check(daily.persisted&&daily.created===false&&profile.profile?.revision,'Expected product results');
  check(before===snapshot(f)&&writes(f).length===n,'Reads changed product state');
 }],
 ['AR02','Changed identity at later Home/You admission rejects without writes or state changes',async()=>{
  const f=nativeFixture();await f.today();
  for(const run of [home,you]){const before=snapshot(f),n=writes(f).length,a=counted(f,['ownerA','ownerB']);
   await rejected(()=>run(f,a.client));check(a.calls()===2&&writes(f).length===n&&before===snapshot(f),'Identity change side effect');}
 }],
 ['AR03','Logout is specifically AUTH_REQUIRED/401, with two checks and no writes',async()=>{
  const f=nativeFixture();await f.today();
  for(const run of [home,you]){const before=snapshot(f),n=writes(f).length,a=counted(f,['ownerA',null]);
   await rejected(()=>run(f,a.client));check(a.calls()===2&&writes(f).length===n&&before===snapshot(f),'Logout side effect');}
 }],
 ['AR04','First daily and profile/preference writes recheck identity before mutation and after write',async()=>{
  for(const mode of ['first','profile','preferences']) for(const lost of ['ownerB',null]){
   const f=nativeFixture();let body;
   if(mode!=='first'){await f.today();const view=await you(f,f.client());body=mode==='profile'?{action:'saveProfile',...profileIntent(view,{display_name:'Changed'})}:{action:'savePreferences',...preferencesIntent(view,{language_code:'en'})};}
   const before=snapshot(f),n=writes(f).length,a=counted(f,['ownerA',lost]);
   await rejected(()=>mode==='first'?home(f,a.client):you(f,a.client,body));
   check(a.calls()>=2&&writes(f).length===n&&snapshot(f)===before,`${mode}: mutation after identity loss`);
  }
  // Successful mutations require additional phases, not an artificial <=2 cap.
  for(const mode of ['first','profile','preferences']){
   const f=nativeFixture();let body;
   if(mode!=='first'){await f.today();const view=await you(f,f.client());body=mode==='profile'?{action:'saveProfile',...profileIntent(view,{display_name:'Changed'})}:{action:'savePreferences',...preferencesIntent(view,{language_code:'en'})};}
   const a=counted(f,['ownerA']);await(mode==='first'?home(f,a.client):you(f,a.client,body));
   check(a.calls()>2,`${mode}: later admission removed`);
  }
 }],
 ['AR05','Fresh account/consent gates survive first-daily principal reuse',async()=>{
  for(const mode of ['inactive','withdrawn','reset']){
   const f=nativeFixture();let changed=false;
   f.state.after=async c=>{if(c.name==='UserPeriodRecord'&&c.method==='filter'){
    f.state.after=null;changed=true;
    if(mode==='inactive')f.tables.UserProfile[0].account_status='INACTIVE';
    if(mode==='withdrawn')Object.assign(f.tables.UserHealthConsent[0],{consent_status:'WITHDRAWN',withdrawn_at:f.now().toISOString()});
    if(mode==='reset')seedLegacyReset(f);
   }};
   let error;try{await home(f,f.client());}catch(e){error=e;}
   check(changed&&error instanceof InternalError,`${mode}: missing domain rejection`);
   if(mode==='reset')check(error.code==='ONBOARDING_RESTART_REQUIRED'&&error.status===409,'Wrong reset boundary');
   check(!writes(f).some(c=>c.name==='UserDailyMessage'),`${mode}: daily persisted after gate changed`);
  }
 }],
 ['AR06','Reset first-daily path does not reuse the pre-reset principal across admission',async()=>{
  for(const lost of ['ownerB',null]){
   const f=nativeFixture();seedLegacyReset(f);
   const row=f.tables.OwnerRestriction[0];row.stage='FIRST_SHINKA';
   const before=snapshot(f),n=writes(f).length,a=counted(f,['ownerA',lost]);
   await rejected(()=>home(f,a.client),lost?'FORGED_OWNER':'AUTH_REQUIRED',lost?403:401);
   check(a.calls()>=2&&snapshot(f)===before&&writes(f).length===n,'Reset crossed identity or wrote after logout');
  }
 }],
 ['AR07','Identity loss after persisted first daily/profile/preference write never returns verified success or continues writes',async()=>{
  for(const mode of ['first','profile','preferences']) for(const lost of ['ownerB',null]){
   const f=nativeFixture();let body;
   if(mode!=='first'){await f.today();const view=await you(f,f.client());body=mode==='profile'?{action:'saveProfile',...profileIntent(view,{display_name:'Changed'})}:{action:'savePreferences',...preferencesIntent(view,{language_code:'en'})};}
   let owner='ownerA',boundary=0;
   const entity={first:'UserDailyMessage',profile:'UserProfile',preferences:'UserPreferences'}[mode];
   f.state.after=async c=>{if(c.name===entity&&c.method!=='filter'&&(mode!=='first'||c.method==='updateMany')){f.state.after=null;owner=lost;boundary=f.state.calls.length;}};
   const raw=f.raw();raw.auth.me=async()=>owner?{id:owner,role:'user'}:null;
   const client=withNativeWriteChecks(withUserLifecycle(raw));
   await rejected(()=>mode==='first'?home(f,client):you(f,client,body),mode==='first'?(lost?'OWNER_REQUIRED':'AUTH_REQUIRED'):'YOU_WRITE_UNCONFIRMED',mode==='first'?(lost?403:401):503);
   check(boundary>0&&f.state.calls.slice(boundary).every(c=>c.method==='filter'),'post-loss writes');
   check(f.tables[entity].length===1&&f.tables[entity][0].user_id==='ownerA','persisted row lost/rebound');
  }
 }],
 ['AR08','Profile/preference mutations recheck ACTIVE, health deletion and reset immediately before write',async()=>{
  for(const mode of ['profile','preferences']) for(const revoked of ['inactive','health-job','reset']){
   const f=nativeFixture();await f.today();const view=await you(f,f.client()),n=writes(f).length;
   const body=mode==='profile'?{action:'saveProfile',...profileIntent(view,{display_name:'Changed'})}:{action:'savePreferences',...preferencesIntent(view,{language_code:'en'})};
   let changed=false;
   f.state.after=async c=>{if(c.name==='UserDailyMessage'&&c.method==='filter'){
    f.state.after=null;changed=true;
    if(revoked==='inactive')f.tables.UserProfile[0].account_status='INACTIVE';
    if(revoked==='health-job')f.tables.HealthDataDeletionJob.push({id:'synthetic-job',user_id:'ownerA',job_status:'PENDING'});
    if(revoked==='reset')seedLegacyReset(f);
   }};
   const code={'inactive':'ACTIVE_ACCOUNT_REQUIRED','health-job':'HEALTH_DELETION_PENDING','reset':'ONBOARDING_RESTART_REQUIRED'}[revoked];
   await rejected(()=>you(f,f.client(),body),code,revoked==='inactive'?403:409);
   check(changed&&!writes(f).slice(n).some(c=>['UserProfile','UserPreferences'].includes(c.name)),'mutation after domain gate loss');
   }
   }],
   ['AR09','Exact owner reads distinguish a removed account, an upstream failure and a mismatched identity',async()=>{
   const f=nativeFixture(), raw=f.raw(), client=withUserLifecycle(raw,{ownerById:true});
   check((await client.auth.me()).id==='ownerA','expected owner');
   check(f.state.calls.filter(c=>c.name==='User').every(c=>c.method==='get'),'unexpected User.filter');
   const gone=await createTestRepository(raw,{ownerById:true}).user('ownerZ');
   check(gone===null,'confirmed 404 must be absence');
   f.tables.User=f.tables.User.filter(row=>row.id!=='ownerA');
   await rejected(()=>client.auth.me());
   for (const value of [null,{id:'ownerB',role:'user'}]) {
     const mismatched={...raw,asServiceRole:{entities:{User:{get:async()=>value}}}};
     await rejected(()=>withUserLifecycle(mismatched,{ownerById:true}).auth.me(),value?'TEST_USER_READ_UNCONFIRMED':'ENTITY_ID_READ_UNCONFIRMED',value?409:503);
   }
   f.state.before=c=>{if(c.name==='User'&&c.method==='get')throw {response:{status:429,headers:{'retry-after':'2'}}};};
   const error=await rejected(()=>client.auth.me(),'TEST_LIFECYCLE_UNAVAILABLE',503);
   check(error.diagnostic?.httpStatus===429 && error.retryAfterMs>=1900,'rate limit classified as missing');
   }],
   ['AR10','Daily pair ID reads still reject missing text, wrong IDs and upstream failures before use',async()=>{
   const f=nativeFixture(), pair=f.tables.MessagePair[0];
   const read=()=>readMessageTextMap(f.raw(),[pair.id],{exact:true});
   check((await read()).get(pair.id)?.message_en_snapshot===pair.message_en,'text reference mismatch');
   check(f.state.calls.every(c=>c.method==='get'),'expected exact SDK reads');
   f.tables.MessagePair=[];
   await rejected(read,'DAILY_CONTENT_REFERENCE_MISSING',409);
   const substitute={asServiceRole:{entities:{MessagePair:{get:async()=>({...pair,id:'unrelated'})}}}};
   await rejected(()=>readMessageTextMap(substitute,[pair.id],{exact:true}),'DAILY_CONTENT_REFERENCE_INVALID',409);
   f.state.before=()=>{throw {status:503};};
   try { await read(); } catch (e) { check(e.status===503,'service failure lost'); return; }
   throw new Error('expected service failure');
   }],
   ['AR11','Preference initialization returns an admitted snapshot or withholds it on a concurrent change',async()=>{
   for (const mode of ['complete','profile','signout','withdrawal']) {
     const f=nativeFixture({granted:false}), open=nativeOnboarding(f), profile=f.tables.UserProfile.pop();
     f.tables.UserPreferences[0].timezone='Invalid/Zone';
     let wrote=false, injected=false;
     f.state.after=c=>{
       if(c.name==='UserPreferences'&&c.method==='updateMany')wrote=true;
       if(!wrote||injected||c.name!=='UserPreferences'||c.method!=='filter')return;
       injected=true;
       if(mode==='profile')f.tables.UserProfile.push(profile);
       if(mode==='signout')f.state.signedOut=true;
       if(mode==='withdrawal')f.tables.OwnerRestriction.push({id:'privacy',user_id:'ownerA',kind:'WITHDRAW_HEALTH',status:'IN_PROGRESS',request_key:'request',requested_at:f.now().toISOString()});
     };
     const run=()=>open({action:'initialize',language_code:'tr',timezone:'Europe/Istanbul'});
     if(mode==='signout'||mode==='withdrawal') await rejected(run,mode==='signout'?'AUTH_REQUIRED':'HEALTH_DELETION_PENDING',mode==='signout'?401:403);
     else {
       const result=await run();
       if(mode==='profile')check(result.snapshot===undefined,'profile race must hydrate');
       else check(result.snapshot?.state==='AUTHENTICATED_NAME_REQUIRED' && result.snapshot.preferences.timezone==='Europe/Istanbul' && result.snapshot.completionReady===false,'expected verified initialization snapshot');
     }
     check(wrote && injected && f.state.calls.filter(c=>c.name==='UserPreferences'&&c.method==='updateMany').length===1,'unexpected preference write count');
   }
   }],
   ['AR12','A verified daily completion still closes the local profile writer, including an unchanged submission',async()=>{
   const f=nativeFixture({granted:false});
   await f.today();
   const open=nativeOnboarding(f), profile=f.tables.UserProfile[0], n=f.state.calls.length;
   await rejected(()=>open({action:'saveProfile',display_name:profile.display_name,birth_date:profile.birth_date,birth_time:null,birthplace_geonames_id:null}),'ONBOARDING_ALREADY_SAVED',409);
   const calls=f.state.calls.slice(n);
   check(calls.filter(c=>c.name==='UserDailyMessage'&&c.method==='filter').length===1,'completion boundary was duplicated or skipped');
   check(calls.every(c=>['filter','get'].includes(c.method)),'completed profile wrote data');
   }],
   ];