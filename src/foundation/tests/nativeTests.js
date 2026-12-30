import { DAILY_RECOVERY_TESTS } from './dailyRecoveryTests';
import { journeyBoundaries } from '../../../base44/shared/journeyAdmission.js';
import { dailyMessageOperation, handleDailyMessageRequest } from '../../../base44/shared/dailyMessageOperation.js';
import { seedLegacyReset } from './historicalResetFixture';
import { ONBOARDING_CYCLE_ACCESS_TESTS } from './onboardingCycleAccessTests';
import { nativeFixture, barrier } from './nativeFixture';
import { check } from './dataModelTests';
import { reconcileDailyRows } from '../../../base44/shared/nativeDailyPersistence.js';
import { onboardingOperation } from '../../../base44/shared/onboardingOperations.js';
import { withUserLifecycle } from '../../../base44/shared/userLifecycle.js';
import { withTermsAdmission, TERMS_URL } from '../../../base44/shared/termsAcceptance.js';
import { withNativeWriteChecks } from '../../../base44/shared/nativeWriteChecks.js';
import { HEALTH_CONSENT_VERSION } from '../../../base44/shared/onboardingDependencies.js';
const rejects = async (work, code) => { try { await work(); } catch (e) { check(!code || e.code === code, `expected ${code}, got ${e.code}`); return; } throw new Error(`expected ${code || 'failure'}`); };
const add = f => f.change('add', { date: '2026-10-01' });
const request = async (f, action, extra = {}) => ({ action, action_id: crypto.randomUUID(), revision: (await f.cal()).revision, ...extra });
/** @type {import('./testTypes').FoundationTest[]} */
export const NATIVE_TESTS = [
 ...ONBOARDING_CYCLE_ACCESS_TESTS,
 ...DAILY_RECOVERY_TESTS,
 ['NA154A','Combined owner restrictions deny mixed rows, closed deletion, concurrent reset and withdrawal',async()=>{
  const f=nativeFixture(), now=f.now().toISOString(), raw=f.raw();
  const privacy={id:'privacy',user_id:'ownerA',kind:'WITHDRAW_HEALTH',request_key:'key',requested_at:now,status:'IN_PROGRESS'};
  f.tables.OwnerRestriction.push({...privacy,user_id:'ownerB',kind:'DELETE_ACCOUNT'});
  const client=()=>withUserLifecycle(raw,{calendar:true}).auth.me();
  check((await client()).id==='ownerA'&&f.state.calls.filter(c=>c.name==='OwnerRestriction').length===1);
  const reset=seedLegacyReset(f);
  await rejects(client,'ONBOARDING_RESTART_REQUIRED');
  f.tables.OwnerRestriction.push(privacy);
  await rejects(client,'HEALTH_DELETION_PENDING');
  privacy.status='COMPLETED';
  await rejects(client,'ONBOARDING_RESTART_REQUIRED');
  f.tables.OwnerRestriction=f.tables.OwnerRestriction.filter(r=>r!==reset);
  check((await client()).id==='ownerA');
  privacy.kind='DELETE_ACCOUNT';
  await rejects(client,'ACCOUNT_DELETION_IN_PROGRESS');
  Object.assign(privacy,{target_id:'ownerB'});
  await rejects(client,'PRIVACY_STATE_UNCONFIRMED');
  check(f.state.calls.every(c=>c.method==='filter'));
 }],
 ['NA154B','Interrupted binding and assignment resume the same physical row without read-only repair',async()=>{
  for(const edge of ['before','after'])for(const status of [429,503,504])for(const target of ['UserProfile','UserDailyMessage']){
   const f=nativeFixture({granted:false}), version='terms-v1';
   f.tables.UserTermsAcceptance.push({id:'terms',user_id:'ownerA',terms_version:version,status:'ACCEPTED',document_url:TERMS_URL,intent_id:crypto.randomUUID(),accepted_at:f.now().toISOString()});
   const run=action=>dailyMessageOperation({...f.client(),...journeyBoundaries(f.raw(),()=>version,false)},
    {action,timezone:'Europe/Istanbul'},{native:true,now:f.now,random:()=>0,library:f.library});
   let hit=false;
   f.state[edge]=c=>{if(!hit&&c.name===target&&c.method==='updateMany'){hit=true;throw Object.assign(new Error('synthetic loss'),{status});}};
   await rejects(()=>run('today'));check(hit);
   const before=f.state.calls.length, observed=await run('existing');
   const committed=edge==='after'&&target==='UserDailyMessage';
   const bound=target==='UserDailyMessage'||edge==='after';
   check(observed.persisted===committed);
   check(f.state.calls.slice(before).every(c=>['filter','get'].includes(c.method)));
   const id=f.tables.UserDailyMessage[0].id;
   check(f.tables.UserDailyMessage.length===1&&!!f.tables.UserDailyMessage[0].user_id===committed);
   const restored=await run('today');
   check(restored.persisted&&restored.created===!committed);
   check(!bound||restored.daily.id===id);
   check(f.tables.UserDailyMessage.length===(bound?1:2));
   check(f.tables.UserDailyMessage.filter(row=>row.user_id==='ownerA'&&row.shinka_date===restored.daily.shinka_date).length===1);
   check(f.tables.UserDailyMessage.filter(row=>!row.user_id).every(row=>row.slot_key&&!row.shinka_date&&!row.message_pair_id));
   const after=f.state.calls.length;
   check((await run('today')).daily.id===restored.daily.id&&f.state.calls.slice(after).every(c=>['get','filter'].includes(c.method)));
  }
 }],
 ['NA154C','Claim does not authorize a later write after owner, Terms, grant or deletion changes',async()=>{
  for(const changed of ['owner','terms','consent','deletion','profile']){
   const f=nativeFixture(), version='test-terms', raw=f.raw();
   f.tables.UserTermsAcceptance.push({id:'terms',user_id:'ownerA',terms_version:version,status:'ACCEPTED',document_url:TERMS_URL,intent_id:crypto.randomUUID(),accepted_at:f.now().toISOString()});
   f.state.after=c=>{
    if(c.name!=='UserProfile'||c.method!=='updateMany')return;
    f.state.after=null;
    if(changed==='owner')raw.auth.me=async()=>({id:'ownerB',role:'user'});
    if(changed==='terms')f.tables.UserTermsAcceptance.length=0;
    if(changed==='consent')f.tables.UserHealthConsent[0].consent_status='WITHDRAWN';
    if(changed==='profile')f.tables.UserProfile[0].id='different';
    if(changed==='deletion')f.tables.OwnerRestriction.push({id:'delete',user_id:'ownerA',request_key:'key',kind:'DELETE_ACCOUNT',status:'IN_PROGRESS',requested_at:f.now().toISOString()});
   };
   await rejects(()=>dailyMessageOperation({...f.client(),...journeyBoundaries(raw,()=>version,false)},
     {action:'today',timezone:'Europe/Istanbul'},{native:true,now:f.now,random:()=>0,library:f.library}));
   check(f.tables.UserProfile[0].daily_slots&&!f.state.calls.some(c=>c.name==='UserDailyMessage'&&c.method==='updateMany'));
  }
 }],
 ['NA146','Post-write Terms reuse is owner/version scoped and expires at the boundary',async()=>{
  for(const mode of ['stable','version','version-between','logout','owner','privacy','rate','service']){
   const f=nativeFixture(),version='fixture-terms';let currentVersion=version,afterWrite=false,postTerms=0,postAuth=0;
   f.tables.UserTermsAcceptance.push({id:'terms',user_id:'ownerA',terms_version:version,status:'ACCEPTED',document_url:TERMS_URL,intent_id:crypto.randomUUID(),accepted_at:'2026-10-20T10:00:00.000Z'});
   const raw=f.raw();raw.auth.me=async()=>{if(afterWrite)postAuth++;return mode==='logout'&&postAuth>=2?null:{id:mode==='owner'&&postAuth>=2?'ownerB':'ownerA',role:'user'};};
   const client=withNativeWriteChecks(withTermsAdmission(withUserLifecycle(raw),()=>currentVersion));
   f.state.before=async c=>{if(afterWrite&&c.name==='UserTermsAcceptance'&&c.method==='filter'&&['rate','service'].includes(mode))throw Object.assign(new Error('unavailable'),{status:mode==='rate'?429:503});};
   f.state.after=async c=>{
    if(c.name==='UserPreferences'&&c.method==='create')afterWrite=true;
    if(afterWrite&&c.name==='UserTermsAcceptance'&&c.method==='filter'){
     postTerms++;
     if(mode==='version')currentVersion='new-version';
     if(mode==='privacy')f.tables.OwnerRestriction.push({id:'delete',user_id:'ownerA',request_key:'test',kind:'DELETE_ACCOUNT',status:'IN_PROGRESS',requested_at:'2026-10-20T12:00:00.000Z'});
    }
    if(afterWrite&&postTerms===1&&mode==='version-between'&&c.name==='OwnerRestriction'&&c.method==='filter')currentVersion='new-version';
   };
   const write=()=>client.asServiceRole.entities.UserPreferences.create({user_id:'ownerA',language_code:'en'});
   if(mode==='stable'){
    await write();check(postTerms===1&&postAuth===2,'post-write sequence did not reuse only Terms');
    f.tables.UserTermsAcceptance=[];afterWrite=false;
    await rejects(()=>client.auth.me(),'TERMS_REQUIRED');
   } else {
    await rejects(write);
    check(f.state.calls.filter(c=>c.name==='UserPreferences'&&c.method==='create').length===1,mode+' retried or skipped the write');
    if(['rate','service'].includes(mode))check(postAuth===1,'post-write read failure was retried');
   }
  }
 }],
 ['NA145','A failed lifecycle read cannot be treated as no pending deletion or reset',async()=>{
  const f=nativeFixture();
  f.state.before=async c=>{if(c.name==='OwnerRestriction'&&c.method==='filter')throw Object.assign(new Error('unavailable'),{status:503});};
  await rejects(()=>f.client().auth.me(),'TEST_LIFECYCLE_UNAVAILABLE');
  check(!f.state.calls.some(c=>c.method!=='filter'),'lifecycle outage caused a write');
 }],
 ['NA144','Direct-owner writes retain Terms, identity, deletion and post-write checks',async()=>{
  const terms='fixture-terms';
  const setup=()=>{const f=nativeFixture();f.tables.UserTermsAcceptance.push({id:'terms',user_id:'ownerA',terms_version:terms,status:'ACCEPTED',document_url:TERMS_URL,intent_id:crypto.randomUUID(),accepted_at:'2026-10-20T10:00:00.000Z'});return f;};
  for(const mode of ['ok','terms','identity','privacy','after']){
   const f=setup();let signedOut=false;
   const raw=f.raw();raw.auth.me=async()=>signedOut?null:{id:'ownerA',role:'user'};
   const client=withNativeWriteChecks(withTermsAdmission(withUserLifecycle(raw),()=>terms));
   if(mode==='terms')f.tables.UserTermsAcceptance=[];
   if(mode==='identity')signedOut=true;
   if(mode==='privacy')f.tables.OwnerRestriction.push({id:'delete',user_id:'ownerA',request_key:'test',kind:'DELETE_ACCOUNT',status:'IN_PROGRESS',requested_at:'2026-10-20T12:00:00.000Z'});
   if(mode==='after')f.state.after=async c=>{if(c.name==='UserPreferences'&&c.method==='create')signedOut=true;};
   const write=()=>client.asServiceRole.entities.UserPreferences.create({user_id:'ownerA',language_code:'en'});
   if(mode==='ok')await write();else await rejects(write);
   const calls=f.state.calls.filter(c=>c.name==='UserPreferences'&&c.method==='create');
   check(calls.length===(['ok','after'].includes(mode)?1:0),mode+' crossed write boundary');
  }
  const f=setup(),client=withNativeWriteChecks(withTermsAdmission(withUserLifecycle(f.raw()),()=>terms));
  await rejects(()=>client.asServiceRole.entities.UserPreferences.create({user_id:'ownerB'}),'OWNER_REQUIRED');
  check(!f.state.calls.some(c=>c.name==='UserPreferences'&&c.method==='create'),'other owner was written');
  f.state.signedOut=true;
  await rejects(()=>client.asServiceRole.entities.UserPreferences.create({}),'AUTH_REQUIRED');
 }],
 ['NA139','Final daily readback retries only reads and rechecks account and Terms',async()=>{
  for(const mode of ['429','503','long','deadline','repeat','logout','privacy','terms','reset','consent','competitor','missing']){
   const f=nativeFixture({granted:mode==='consent'}),version='synthetic-terms',waits=[];let clock=0,created=false,readback=false,failures=0;
   f.tables.UserTermsAcceptance.push({id:'terms',user_id:'ownerA',terms_version:version,status:'ACCEPTED',document_url:TERMS_URL,intent_id:crypto.randomUUID(),accepted_at:'2026-10-20T10:00:00.000Z'});
   const client=withNativeWriteChecks(withTermsAdmission(withUserLifecycle(f.raw()),()=>version));
   f.state.after=async c=>{if(c.name==='UserDailyMessage'&&c.method==='updateMany')created=true;else if(created&&c.name==='UserDailyMessage'&&c.method==='filter')readback=true;};
   f.state.before=async c=>{if(readback&&c.name==='OwnerRestriction'&&c.method==='filter'&&(!failures||mode==='repeat')){failures++;throw {response:{status:mode==='503'?503:429,headers:{'retry-after':mode==='long'?'3':'1'}}};}};
   const opts={native:true,now:f.now,library:f.library,random:()=>0,readbackRetry:{now:()=>clock,deadline:mode==='deadline'?500:10000,sleep:async ms=>{waits.push(ms);clock+=ms;if(mode==='logout')f.state.signedOut=true;if(mode==='privacy')f.tables.OwnerRestriction.push({id:'privacy',user_id:'ownerA',request_key:'fixture',kind:'DELETE_ACCOUNT',status:'IN_PROGRESS',requested_at:'2026-10-20T12:00:00.000Z'});if(mode==='terms')f.tables.UserTermsAcceptance=[];if(mode==='reset')seedLegacyReset(f);if(mode==='consent')f.tables.UserHealthConsent[0].consent_status='WITHDRAWN';if(mode==='competitor')f.tables.UserDailyMessage.push({...structuredClone(f.tables.UserDailyMessage[0]),id:'earlier',generated_at:'2026-10-20T11:00:00.000Z'});if(mode==='missing')f.tables.UserDailyMessage=[];}}};
   const request=new Request('https://fixture.invalid/daily',{method:'POST',body:JSON.stringify({action:'today',timezone:'Europe/Istanbul'})});
   const response=await handleDailyMessageRequest(request,()=>client,opts),body=await response.json();
   check(f.tables.UserDailyMessage.length===(mode==='competitor'?2:mode==='missing'?0:1)&&f.state.calls.filter(c=>c.name==='UserDailyMessage'&&c.method==='updateMany').length===1,'retry caused a second daily write');
   if(['429','503'].includes(mode))check(response.status===200&&waits.length===1&&waits[0]>=1000&&body.persisted,'paced retry did not recover');
   else if(mode==='competitor')check(response.status===200&&body.daily.id==='earlier','durable winner was not rechecked');
   else if(mode==='missing')check(response.status===409&&!body.assignment_not_attempted,'missing durable row accepted');
   else if(mode==='long')check(response.status===503&&waits.length===0&&body.retry_after_ms===3000,'long hint was shortened or lost');
   else if(mode==='deadline')check(response.status===503&&waits.length===0&&body.retry_after_ms===1000,'request deadline ignored');
   else if(mode==='repeat')check(response.status===503&&waits.length===1&&failures===2&&!body.assignment_not_attempted,'retry was not bounded');
   else check(response.status!==200&&waits.length===1&&!body.assignment_not_attempted,'changed authority was ignored');
  }
 }],
 ['NA138','Pre-allocation rejection is distinct from a lost assignment acknowledgement',async()=>{
  for(const mode of ['before','after']){
   const f=nativeFixture(),client=f.client();let attempted=false;
   check(typeof client.shinkaGuardedDaily==='function'&&!Object.hasOwn(f.raw(),'shinkaGuardedDaily'));
   if(mode==='before')f.once('before',c=>c.name==='OwnerRestriction'&&c.method==='filter');
   else f.once('after',c=>c.name==='UserDailyMessage'&&c.method==='updateMany');
   await rejects(()=>dailyMessageOperation(client,{action:'today',timezone:'Europe/Istanbul'},
    {native:true,now:f.now,library:f.library,assignmentStarted:()=>{attempted=true;}}));
   check(attempted===(mode==='after')&&f.tables.UserDailyMessage.length===(mode==='after'?1:0),'unsafe write outcome');
   await f.today();check(f.tables.UserDailyMessage.length===1,'retry duplicated daily record');
  }
 }],
 ['NA01','Current native User role and tombstone override cached identity',async()=>{
  const f=nativeFixture(); check((await f.client('adminA').auth.me()).role==='admin'); f.tables.User.find(r=>r.id==='adminA').role='user'; check((await f.client('adminA').auth.me()).role==='user');
  await rejects(()=>f.preview(),'FORBIDDEN_INTERNAL_TOOLING'); await rejects(()=>f.client(null).auth.me(),'AUTH_REQUIRED'); f.tables.User=f.tables.User.filter(r=>r.id!=='ownerA'); await rejects(()=>f.today(),'AUTH_REQUIRED');
 }],
 ['NA02','Daily assignment reused; current catalog text resolves after profile changes',async()=>{
  const f=nativeFixture(), first=await f.today(); f.tables.UserProfile[0].birth_date='1991-02-01'; f.tables.MessagePair.find(p=>p.id===first.daily.message_pair_id).message_tr='changed catalog';
  const second=await f.today(); check(first.daily.id===second.daily.id&&first.daily.message_pair_id===second.daily.message_pair_id&&second.daily.message_tr_snapshot==='changed catalog'&&f.tables.UserDailyMessage.length===1);
 }],
 ['NA03','Two independent clients race the binding and only one physical daily is assigned',async()=>{
  const f=nativeFixture(), wait=barrier(2);
  const claim=c=>c.name==='UserProfile'&&c.method==='updateMany';
  f.state.before=async c=>{if(claim(c))await wait();};
  const outcomes=await Promise.allSettled([f.today(),f.today()]);
  check(f.state.calls.filter(claim).length===2&&f.tables.UserDailyMessage.length===1);
  check(f.state.calls.filter(c=>c.name==='UserDailyMessage'&&c.method==='updateMany').length===1);
  check(outcomes.filter(r=>r.status==='fulfilled'&&r.value.created).length===1);
  const saved=f.tables.UserDailyMessage[0];
  check(outcomes.every(r=>r.status==='fulfilled'?r.value.daily.id===saved.id:r.reason.code==='DAILY_READBACK_CONFLICT'));
  check((await f.today()).daily.id===saved.id&&!f.state.calls.some(c=>c.method==='upsert'));
 }],
 ['NA04','Conflicting daily candidates and late visibility preserve all assignments',async()=>{
  const f=nativeFixture(), a=(await f.today()).daily, b={...a,id:'earlier',generated_at:'2026-10-20T10:00:00Z',message_pair_id:f.tables.MessagePair.find(p=>p.id!==a.message_pair_id).id};
  f.tables.UserDailyMessage.push(b); const value=await f.today(); check(value.daily.id==='earlier'&&value.notice==='DAILY_DUPLICATE_RECONCILED'); check(f.tables.UserDailyMessage[0].message_pair_id===a.message_pair_id);
  check(reconcileDailyRows([b,a],'ownerA',a.shinka_date).record.id===reconcileDailyRows([a,b],'ownerA',a.shinka_date).record.id);
 }],
 ['NA05','Lost daily assignment response recovered by reconstructed client with no extra write',async()=>{
  const f=nativeFixture(); f.once('after',c=>c.name==='UserDailyMessage'&&c.method==='updateMany'); await rejects(f.today); const value=await f.today(); check(value.persisted&&!value.created&&f.tables.UserDailyMessage.length===1);
 }],
 ['NA06','Every daily candidate counts toward the 40-day repeat exclusion',async()=>{
  const f=nativeFixture(), a=await f.today(); f.state.time='2026-10-21T12:00:00Z'; const b=await f.today(); check(a.daily.message_pair_id!==b.daily.message_pair_id);
 }],
 ['NA07','Inactive daily account and signed-out identity are rejected without creating a daily row',async()=>{
  const f=nativeFixture(); f.tables.UserProfile[0].account_status='INACTIVE'; await rejects(f.today,'ACTIVE_ACCOUNT_REQUIRED'); f.tables.UserProfile[0].account_status='ACTIVE'; f.state.signedOut=true; await rejects(f.today); check(!f.tables.UserDailyMessage.length); f.state.signedOut=false;
 }],
 ['NA08','Calendar actual add/edit/delete; same ID; no derived writes or duration defaults',async()=>{
  const f=nativeFixture(); await add(f); const id=f.tables.UserPeriodRecord[0].id; await f.change('edit',{period_id:id,date:'2026-10-02'}); check(f.tables.UserPeriodRecord[0].id===id); await f.change('delete',{period_id:id}); check(!f.tables.UserPeriodRecord.length&&!f.state.calls.some(c=>['UserCyclePrediction','UserCyclePhaseDay'].includes(c.name))&&!f.tables.UserCycleSettings.length);
 }],
 ['NA09','Calendar stale revision and changed action fingerprint do not silently overwrite',async()=>{
  const f=nativeFixture(), body=await request(f,'add',{date:'2026-10-01'}); await f.cal(body); await rejects(()=>f.cal({...body,date:'2026-10-02'}),'ACTION_CONFLICT'); await rejects(()=>f.cal({...body,action_id:crypto.randomUUID(),date:'2026-09-01'}),'CALENDAR_STATE_CHANGED'); check(f.tables.UserPeriodRecord.length===1);
 }],
 ['NA10','Lost period create response resumes same intent after reload with saved action ID',async()=>{
  const f=nativeFixture(), body=await request(f,'add',{date:'2026-10-01'}); f.once('after',c=>c.name==='UserPeriodRecord'&&c.method==='create'); await rejects(()=>f.cal(body)); const v=await f.cal();check(v.pendingReview&&v.recovery.action_id===body.action_id); await f.cal({action:'resume',action_id:v.recovery.action_id,revision:v.recovery.revision}); check(f.tables.UserPeriodRecord.length===1&&f.tables.UserCalendarAction.length===1&&f.tables.UserCalendarAction[0].status==='APPLIED');
 }],
 ['NA11','Lost edit/delete acknowledgements recover without repeating actual mutation',async()=>{
  for(const action of ['edit','delete']){const f=nativeFixture();await add(f);const body=await request(f,action,{period_id:f.tables.UserPeriodRecord[0].id,...(action==='edit'?{date:'2026-10-02'}:{})});f.once('after',c=>c.name==='UserPeriodRecord'&&c.method===(action==='edit'?'updateMany':'deleteMany'));await rejects(()=>f.cal(body));await f.cal(body);check(f.tables.UserPeriodRecord.length===(action==='edit'?1:0));}
 }],
 ['NA12','Two simultaneous distinct date intents conflict visibly and retain intent records',async()=>{
  const f=nativeFixture(), a=await request(f,'add',{date:'2026-10-01'}),wait=barrier(2);f.state.after=async c=>{if(c.name==='UserCalendarAction'&&c.method==='create')await wait();};
  const values=await Promise.allSettled([f.cal(a),f.cal({...a,action_id:crypto.randomUUID(),date:'2026-09-01'})]);check(values.every(r=>r.status==='rejected'));check(f.tables.UserCalendarAction.length===2&&!f.tables.UserPeriodRecord.length); f.state.after=null;const view=await f.cal();check(view.pendingReview&&view.predictedDays.length===0);const before=JSON.stringify(f.tables);await rejects(()=>f.cal({action:'acknowledge',action_id:crypto.randomUUID(),revision:view.revision}),'INVALID_REQUEST');check((await f.cal()).pendingReview&&JSON.stringify(f.tables)===before&&!view.recovery);
 }],
 ['NA13','Readback failure leaves intent pending; retry completes without false rollback',async()=>{
  const f=nativeFixture(),body=await request(f,'add',{date:'2026-10-01'});f.once('before',c=>c.name==='UserCalendarAction'&&c.method==='updateMany');await rejects(()=>f.cal(body));check(f.tables.UserPeriodRecord.length===1&&f.tables.UserCalendarAction[0].status==='PENDING');await f.cal(body);check(f.tables.UserCalendarAction[0].status==='APPLIED');
 }],
 ['NA14','Initial grant event failure survives reload; resume preserves business timestamp',async()=>{
  const f=nativeFixture({granted:false}),body=await request(f,'add',{date:'2026-10-01',health_consent:true});f.once('before',c=>c.name==='UserHealthConsentEvent'&&c.method==='create');await rejects(()=>f.cal(body));const timestamp=f.tables.UserHealthConsent[0].granted_at;f.state.time='2026-10-21T12:00:00Z';const view=await f.cal();check(view.state==='RECOVERY_REQUIRED'&&view.recovery);await f.cal({action:'resume',action_id:view.recovery.action_id,revision:view.recovery.revision});
  check(f.tables.UserHealthConsent[0].granted_at===timestamp&&f.tables.UserHealthConsentEvent.length===1&&f.tables.UserPeriodRecord.length===1&&!f.tables.UserCycleSettings.length);
 }],
 ['NA15','Consent-free request, inactive account and open deletion job cannot write health',async()=>{
  const f=nativeFixture({granted:false});await rejects(()=>add(f),'HEALTH_CONSENT_REQUIRED');check(!f.tables.UserCalendarAction.length&&!f.tables.UserPeriodRecord.length);f.tables.UserProfile[0].account_status='INACTIVE';await rejects(()=>f.cal(),'ACTIVE_ACCOUNT_REQUIRED');
  const g=nativeFixture();g.tables.HealthDataDeletionJob.push({id:'open',user_id:'ownerA',job_status:'PENDING'});await rejects(()=>add(g),'HEALTH_DELETION_PENDING');check(!g.tables.UserPeriodRecord.length);
 }],
 ['NA16','Minimum interval and approved >60 actual dates remain unchanged',async()=>{
  const f=nativeFixture();await f.change('add',{date:'2026-07-01'});await rejects(()=>f.change('add',{date:'2026-07-14'}));await f.change('add',{date:'2026-10-01'});const view=await f.cal();check(f.tables.UserPeriodRecord[0].period_start_date==='2026-07-01'&&view.calculationNotice==='CYCLE_ESTIMATE_UNAVAILABLE');
 }],
 ['NA18','A historical reset blocks onboarding without updating the profile or the old receipt',async()=>{
  const f = nativeFixture(); seedLegacyReset(f);
  const before = JSON.stringify(f.tables);
  for (const body of [{ action: 'hydrate' }, { action: 'initialize', language_code: 'tr', timezone: 'Europe/Istanbul' }, { action: 'saveProfile', display_name: 'Not written', birth_date: '1990-01-01' }, { action: 'skipCycle' }]) {
    await rejects(() => onboardingOperation(f.client(), body), 'TEST_TARGET_BUSY');
  }
  check(JSON.stringify(f.tables) === before && !f.state.calls.some(c => /^(create|update|upsert|delete|bulk)/.test(c.method)));
 }],
 ['NA19','A historical reset cannot start, resume or expose even an existing daily assignment',async()=>{
  const f = nativeFixture(); const first = await f.today(); seedLegacyReset(f);
  const before = JSON.stringify(f.tables), start = f.state.calls.length;
  for (const action of ['today', 'resume', 'existing']) {
    await rejects(() => dailyMessageOperation(f.client(), { action }, { native: true }), 'ONBOARDING_RESTART_REQUIRED');
  }
  check(JSON.stringify(f.tables) === before && f.tables.UserDailyMessage[0].id === first.daily.id);
  check(!f.state.calls.slice(start).some(c => /^(create|update|upsert|delete|bulk)/.test(c.method)));
 }],
 ['NA20','Native target deletion needs no operator maintenance and leaves other users writable',async()=>{
  const f=nativeFixture();check((await f.preview('DELETE_USER')).enabled);check((await f.preview()).enabled);
  await f.execute(await f.preview('DELETE_USER'));
  check((await f.client('ownerB').auth.me()).id==='ownerB');
  await f.client('adminA').asServiceRole.entities.UserPreferences.create({user_id:'ownerB',language_code:'tr'});
  await rejects(()=>f.client('adminA').asServiceRole.entities.UserPreferences.create({user_id:'ownerA',language_code:'tr'}),'ACCOUNT_DELETION_IN_PROGRESS');
 }],
 ['NA21','Deletion staged failure resumes with fresh client and retains consent/audit evidence',async()=>{
  const f=nativeFixture();await add(f);const grant=JSON.stringify(f.tables.UserHealthConsent);f.once('after',c=>c.name==='UserPeriodRecord'&&c.method==='delete');await rejects(()=>f.preview('DELETE_USER').then(f.execute));check(f.tables.OwnerRestriction[0].status==='RETRY_REQUIRED');const result=await f.complete(await f.tools({action:'resume',target_id:'ownerA',operation_id:f.tables.OwnerRestriction[0].operation_id}));check(result.job.status==='COMPLETED'&&!f.tables.User.some(r=>r.id==='ownerA')&&!f.tables.UserCalendarAction.length&&JSON.stringify(f.tables.UserHealthConsent)===grant);await rejects(()=>f.today(),'AUTH_REQUIRED');
 }],
 ['NA22','Post-write identity re-check rejects sign-out after SDK assignment; the persisted daily row remains',async()=>{
  const f=nativeFixture();f.state.after=async c=>{if(c.name==='UserDailyMessage'&&c.method==='updateMany')f.state.signedOut=true;};await rejects(f.today);check(f.tables.UserDailyMessage.length===1);
 }],
 ['NA23','Fresh admin role revocation stops destructive stages',async()=>{
  const f=nativeFixture();const view=await f.preview('DELETE_USER');f.state.after=async c=>{if(c.name==='OwnerRestriction'&&c.method==='create')f.tables.User.find(row=>row.id==='adminA').role='user';};await rejects(()=>f.execute(view));check(f.tables.User.some(r=>r.id==='ownerA')&&f.tables.UserProfile.length===1);
 }],
 ['NA24','Native regrant never skips withdrawal cleanup proof',async()=>{
  const f=nativeFixture();Object.assign(f.tables.UserHealthConsent[0],{consent_status:'WITHDRAWN',withdrawn_at:'2026-10-20T11:00:00Z',granted_at:'2026-10-01T12:00:00Z',consent_version:HEALTH_CONSENT_VERSION});await rejects(()=>f.change('add',{date:'2026-10-01',health_consent:true}),'HEALTH_DELETION_UNCONFIRMED');check(!f.tables.UserPeriodRecord.length);
 }],
 ['NA25','Late residual write before final deletion verification cannot be success',async()=>{
  const f=nativeFixture();const view=await f.preview('DELETE_USER');f.state.after=async c=>{if(c.name==='User'&&c.method==='delete'){f.state.after=null;f.tables.UserPeriodRecord.push({id:'late',user_id:'ownerA',period_start_date:'2026-10-01'});}};
  const start=await f.tools({action:'execute',target_id:'ownerA',operation:'DELETE_USER',confirmation:true,preview_token:view.preview_token,request_id:crypto.randomUUID()});
  const partial=await f.tools({action:'resume',target_id:'ownerA',operation_id:start.job.operation_id});check(partial.result_state==='PARTIAL'&&'progress' in partial&&partial.progress.reason==='RESIDUAL_RECHECK_REQUIRED'&&f.tables.UserPeriodRecord.length===1,'residual concealed');check((await f.complete(await f.tools({action:'resume',target_id:'ownerA',operation_id:f.tables.OwnerRestriction[0].operation_id}))).job.status==='COMPLETED');
 }],
 ['NA26','Final VERIFY reruns after audit failure even with a persisted checkpoint',async()=>{
  const f=nativeFixture();f.once('before',c=>c.name==='AdminAuditLog'&&c.method==='create'&&c.args[0].action_status==='SUCCESS'&&c.args[0].error_code==='TEST_OPERATION_COMPLETED');await rejects(()=>f.preview('DELETE_USER').then(f.execute));check(f.tables.OwnerRestriction[0].checkpoints.includes('VERIFY'));
  f.tables.UserPeriodRecord.push({id:'residual',user_id:'ownerA',period_start_date:'2026-10-01'});check((await f.complete(await f.tools({action:'resume',target_id:'ownerA',operation_id:f.tables.OwnerRestriction[0].operation_id}))).job.status==='COMPLETED');check(f.tables.OwnerRestriction[0].status==='COMPLETED'&&!f.tables.UserPeriodRecord.length);
 }],
 ['NA27','Active and unfinished historical resets fence only their own owner',async()=>{
  for (const status of ['RUNNING', 'RESET_ACTIVE']) {
    const f = nativeFixture(); seedLegacyReset(f); f.tables.OwnerRestriction[0].status = status;
    const before = JSON.stringify(f.tables);
    await rejects(() => onboardingOperation(f.client(), { action: 'saveProfile', birth_date: '1990-01-01' }), 'TEST_TARGET_BUSY');
    await rejects(() => f.cal(), 'ONBOARDING_RESTART_REQUIRED');
    check((await f.client('ownerB').auth.me()).id === 'ownerB' && JSON.stringify(f.tables) === before);
  }
 }],
 ['NA28','New competing intent during resume is retained and blocks success without bulk clear',async()=>{
  const f=nativeFixture(),body=await request(f,'add',{date:'2026-10-01'});f.once('before',c=>c.name==='UserPeriodRecord'&&c.method==='create');await rejects(()=>f.cal(body));
  const view=await f.cal(),saved=f.tables.UserCalendarAction[0];
  f.tables.UserCalendarAction.push({...saved,id:'late-intent',action_id:crypto.randomUUID(),fingerprint:'other-intent',desired_date:'2026-09-01'});
  await rejects(()=>f.cal({action:'resume',revision:view.recovery.revision,action_id:view.recovery.action_id}),'CALENDAR_ACTION_CONFLICT');
  check(!f.tables.UserPeriodRecord.length&&f.tables.UserCalendarAction.length===2&&f.tables.UserCalendarAction.every(r=>r.status==='PENDING'));
 }],
 ['NA29','Calendar owner fields and unsupported affected-count results fail closed',async()=>{
  const f=nativeFixture();await rejects(()=>f.cal({action:'read',user_id:'ownerB'}),'FORGED_OWNER');await add(f);const body=await request(f,'edit',{period_id:f.tables.UserPeriodRecord[0].id,date:'2026-10-02'});f.state.before=async c=>{if(c.name==='UserPeriodRecord'&&c.method==='updateMany'){f.state.before=null;f.tables.UserPeriodRecord[0].period_start_date='2026-10-03';}};await rejects(()=>f.cal(body),'CALENDAR_WRITE_UNCONFIRMED');check(f.tables.UserPeriodRecord[0].period_start_date==='2026-10-03');
 }],
 ['NA30','Initial grant period failure resumes after process restart with no extra event',async()=>{
  const f=nativeFixture({granted:false}), body=await request(f,'add',{date:'2026-10-01',health_consent:true});f.once('before',c=>c.name==='UserPeriodRecord'&&c.method==='create');await rejects(()=>f.cal(body));const time=f.tables.UserHealthConsent[0].granted_at;await f.cal(body);check(f.tables.UserHealthConsent.length===1&&f.tables.UserHealthConsentEvent.length===1&&f.tables.UserPeriodRecord.length===1&&f.tables.UserHealthConsent[0].granted_at===time);
 }],
 ['NA34A','Stabilization 034: admin A deletes B; A record/role intact, B removed, no other user touched, result verified',async()=>{
  const f=nativeFixture();const others=JSON.stringify(f.tables.User.filter(u=>u.id!=='ownerA'));let result=await f.execute(await f.preview('DELETE_USER'));const id=result.job?.operation_id;
  for(let pass=0;result.result_state==='PARTIAL'&&pass<20;pass++)result=await f.tools({action:'resume',target_id:'ownerA',operation_id:id});
  check(result.result_state==='COMPLETED',`state ${result.result_state}`);check(!f.tables.User.some(u=>u.id==='ownerA'));check(JSON.stringify(f.tables.User)===others,'actor/other users unchanged');
  check(f.tables.OwnerRestriction.length===1&&f.tables.OwnerRestriction[0].operation_id===id,'single operation id');
 }],
 ['NA34B','Stabilization 034: admin role removed mid-deletion stops every later write; no COMPLETED shown',async()=>{
  const f=nativeFixture();const view=await f.preview('DELETE_USER');let writesAfter=0,demoted=false;
  f.state.after=async c=>{if(demoted&&['create','update','delete','deleteMany','updateMany'].includes(c.method)&&c.name!=='AdminAuditLog')writesAfter++;if(!demoted&&c.name==='UserProfile'&&['delete','deleteMany'].includes(c.method)){demoted=true;f.tables.User.find(u=>u.id==='adminA').role='user';}};
  let outcome=null;try{outcome=await f.execute(view);}catch(e){outcome={error:e.code};}
  check(demoted,'demotion triggered');check(outcome.result_state!=='COMPLETED','no success');check(writesAfter===0,`writes after demotion ${writesAfter}`);
  check(f.tables.User.some(u=>u.id==='adminA'&&u.role==='user')&&f.tables.User.some(u=>u.id==='ownerB'),'others intact');
 }],
 ['NA34C','Stabilization 034: late resume for another target/operation id cannot affect a different user',async()=>{
  const f=nativeFixture();const r=await f.execute(await f.preview('DELETE_USER'));const before=JSON.stringify(f.tables.User.filter(u=>u.id!=='ownerA'));
  let threw=false;try{await f.tools({action:'resume',target_id:'ownerB',operation_id:r.job?.operation_id});}catch{threw=true;}
  check(threw,'cross-target resume rejected');check(JSON.stringify(f.tables.User.filter(u=>u.id!=='ownerA'))===before,'other users untouched');
  const start=f.state.calls.length;
  await rejects(()=>f.tools({action:'resume',target_id:'ownerA',operation_id:crypto.randomUUID()}),'TEST_OPERATION_NOT_FOUND');
  check(f.state.calls.slice(start).every(c=>c.method==='filter'),'wrong operation wrote data');
 }],

];