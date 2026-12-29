import test from 'node:test';
import assert from 'node:assert/strict';
import { createUserStateExperiment, createMemoryUserStore, userSchemaSpecimen } from './prototype.mjs';
import { withUserLifecycle } from '../../../base44/shared/userLifecycle.js';
import { withTermsAdmission, TERMS_URL } from '../../../base44/shared/termsAcceptance.js';
import { calendarReader } from '../../../base44/shared/base44CalendarReader.js';
import { requireAuthenticatedUser } from '../../../base44/shared/internalAuthorization.js';
const stamp='2026-12-29T08:30:00.000Z', terms='terms-v1', health='health-consent-v1.0';
function fixture(verifier=async()=>true, getTermsVersion=()=>terms) {
  const store=createMemoryUserStore('synthetic-owner');
  const service=createUserStateExperiment({store,authenticate:async request=>request?.owner,verifyEvidence:verifier,getTermsVersion});
  const request={owner:'synthetic-owner'};
  return {store,service,request};
}
async function ready(f) {
  await f.service.transition(f.request,'INITIALIZE');
  await f.service.transition(f.request,'ACCEPT_TERMS',{version:terms,at:stamp});
}
const grant = f => f.service.transition(f.request,'GRANT_HEALTH',{currentTerms:terms,version:health,at:stamp});

test('specimen denies direct field write and unknown data fails closed',async()=>{
  assert.deepEqual(userSchemaSpecimen.properties.shinka_state.rls,{read:false,write:false});
  const f=fixture();await assert.rejects(f.store.updateMe({shinka_state:{account:'ACTIVE'}}),/FIELD_WRITE_DENIED/);
  assert.equal((await f.service.read(f.request,true)).allowed,false);
  await assert.rejects(f.service.read({owner:'other'},true),/OWNER_REQUIRED/);
});
test('admission is closed until exact verified Terms and health grants',async()=>{
  const f=fixture();await ready(f);
  const stricter=createUserStateExperiment({store:f.store,authenticate:async request=>request?.owner,verifyEvidence:async()=>true,getTermsVersion:()=> 'different'});
  assert.equal((await stricter.read(f.request,false)).allowed,false);
  const missingPolicy=createUserStateExperiment({store:f.store,authenticate:async request=>request?.owner,verifyEvidence:async()=>true,getTermsVersion:()=>undefined});
  assert.equal((await missingPolicy.read(f.request,false)).allowed,false);
  assert.equal((await f.service.read(f.request,true)).allowed,false);
  await grant(f);assert.equal((await f.service.read(f.request,true)).allowed,true);
});
test('unverified or missing grant evidence never authorizes',async()=>{
  const f=fixture(async({type})=>type!=='GRANT_HEALTH');await ready(f);
  await assert.rejects(grant(f),/UNVERIFIED/);assert.equal((await f.service.read(f.request,true)).allowed,false);
});
test('withdrawal and account deletion deny subsequent reads immediately in the model',async()=>{
  const f=fixture();await ready(f);await grant(f);
  await f.service.transition(f.request,'WITHDRAW_HEALTH');
  assert.equal((await f.service.read(f.request,true)).allowed,false);
  await assert.rejects(grant(f),/STATE_CONFLICT/);
  await f.service.transition(f.request,'DELETE_ACCOUNT');
  assert.equal((await f.service.read(f.request,false)).allowed,false);
});
test('a stale grant cannot overwrite a concurrent withdrawal',async()=>{
  let release,started;const gate=new Promise(r=>{release=r;}),entered=new Promise(r=>{started=r;});let delay=false;
  const f=fixture(async({type})=>{if(type==='GRANT_HEALTH'&&delay){started();await gate;}return true;});
  await ready(f);await grant(f);delay=true;
  const pending=grant(f);await entered;await f.service.transition(f.request,'WITHDRAW_HEALTH');release();
  await assert.rejects(pending,/WRITE_CONFLICT/);assert.equal((await f.service.read(f.request,true)).allowed,false);
});
test('an in-flight grant cannot undo an account deletion in the model',async()=>{
  let release,started;const gate=new Promise(r=>{release=r;}),entered=new Promise(r=>{started=r;});
  const f=fixture(async({type})=>{if(type==='GRANT_HEALTH'){started();await gate;}return true;});
  await ready(f);const pending=grant(f);await entered;await f.service.transition(f.request,'DELETE_ACCOUNT');release();
  await assert.rejects(pending,/WRITE_CONFLICT/);assert.equal((await f.service.read(f.request,true)).allowed,false);
});
test('stale policy and wrong health version cannot activate access',async()=>{
  const f=fixture();await ready(f);
  await assert.rejects(f.service.transition(f.request,'ACCEPT_TERMS',{version:'old',at:stamp}),/STATE_CONFLICT/);
  await assert.rejects(f.service.transition(f.request,'GRANT_HEALTH',{version:'old',at:stamp}),/STATE_CONFLICT/);
  assert.equal((await f.service.read(f.request,true)).allowed,false);
});
test('onboarding advances one validated step and missing state never implies completion',async()=>{
  const f=fixture();await ready(f);await assert.rejects(f.service.transition(f.request,'ADVANCE_ONBOARDING',{step:'COMPLETE'}),/STATE_CONFLICT/);
  for(const step of ['CYCLE','FIRST_SHINKA','COMPLETE'])await f.service.transition(f.request,'ADVANCE_ONBOARDING',{step});
  assert.equal((await f.service.read(f.request)).state.onboarding,'COMPLETE');
});
test('event history stays separate and grant requires a verified matching event in the fixture',async()=>{
  const audit=[];const f=fixture(async({type,input})=> type!=='GRANT_HEALTH'||audit.some(row=>row.type==='GRANTED'&&row.version===input.version&&row.at===input.at));
  await ready(f);await assert.rejects(grant(f),/UNVERIFIED/);audit.push({type:'GRANTED',version:health,at:stamp});
  await grant(f);await f.service.transition(f.request,'WITHDRAW_HEALTH');
  assert.deepEqual(audit,[{type:'GRANTED',version:health,at:stamp}]);
});
test('same admitted health decision: current guard fixture versus centralized model',async()=>{
  const f=fixture();await ready(f);await grant(f);let reads=0,auth=0;
  const owner='synthetic-owner';
  const tables={
    User:[{id:owner,role:'user'}], UserPrivacyRequest:[], AdminTestOperation:[],
    UserTermsAcceptance:[{id:'terms',user_id:owner,terms_version:terms,status:'ACCEPTED',document_url:TERMS_URL,intent_id:crypto.randomUUID(),accepted_at:stamp}],
    UserProfile:[{id:'profile',user_id:owner,account_status:'ACTIVE'}],
    UserHealthConsent:[{id:'consent',user_id:owner,consent_status:'GRANTED',consent_version:health,granted_at:stamp,withdrawn_at:null}],
    UserHealthConsentEvent:[{id:'event',user_id:owner,event_type:'GRANTED',consent_version:health,occurred_at:stamp}],
    HealthDataDeletionJob:[],
  };
  const entities=new Proxy({}, {get:(_,name)=>({filter:async query=>{reads++;return (tables[name] || []).filter(row=>
    Object.entries(query).every(([k,v])=>k==='job_status' || typeof v==='object' || row[k]===v));}})});
  const client=withTermsAdmission(withUserLifecycle({auth:{me:async()=>{auth++;return {id:owner,role:'user'};}},asServiceRole:{entities}},{calendar:true}),()=>terms);
  const principal=await requireAuthenticatedUser({auth:{me:async()=>({id:owner,role:'user'})}});
  const state=await calendarReader(client,principal).ownerAccess();
  const before=f.store.counts().reads;const actual=await f.service.read(f.request,true);const centralReads=f.store.counts().reads-before;
  assert.equal(state.consent.consent_status,'GRANTED');assert.equal(actual.allowed,true);
  assert.equal(reads,8);assert.equal(auth,1);assert.equal(centralReads,1);
  console.log(JSON.stringify({scope:'SYNTHETIC_GUARDS_NOT_SDK_NOT_ONBOARDING',legacyEntityReads:reads,legacyAuth:auth,centralUserReads:centralReads}));
});
