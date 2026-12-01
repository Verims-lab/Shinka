import { calendarOperation } from '../../../base44/shared/calendarOperation.js';
import { createCalendarClient } from '../../../base44/shared/nativeCalendarClient.js';
import { createCalendarReadContext } from '../../../base44/shared/calendarReadContext.js';
import { TERMS_URL } from '../../../base44/shared/termsAcceptance.js';
import { nativeFixture } from './nativeFixture';
import { check, rejects } from './dataModelTests';

function fixture() {
  const f = nativeFixture({ granted: false });
  f.tables.UserTermsAcceptance.push({ id:'terms', user_id:'ownerA', terms_version:'fixture', status:'ACCEPTED',
    intent_id:crypto.randomUUID(), document_url:TERMS_URL, accepted_at:f.now().toISOString() });
  let auth=0;
  const raw=f.raw(), me=raw.auth.me;
  raw.auth.me=()=>{auth++;return me();};
  const run=async body=>{
    const reads=createCalendarReadContext({emit:()=>{}});
    try{return await calendarOperation(createCalendarClient(raw,reads,()=> 'fixture'),
      {timezone:'Europe/Istanbul',...body},{native:true,now:f.now,stage:reads.stage});}
    finally{reads.close();}
  };
  const counts=()=>({auth,reads:f.state.calls.filter(c=>c.method==='filter').length,writes:f.state.calls.filter(c=>c.method!=='filter').length});
  const start=async()=>({action_id:crypto.randomUUID(),revision:(await run({action:'read'})).revision});
  const prepare=async()=>{
    const intent=await start();
    f.once('after',c=>c.name==='UserHealthConsent'&&c.method==='create');
    await rejects(()=>run({action:'add',date:'2026-10-01',health_consent:true,...intent}));
    check(f.tables.UserCalendarAction[0].status==='PENDING'&&f.tables.UserHealthConsent.length===1&&!f.tables.UserHealthConsentEvent.length);
    return intent;
  };
  return {f,run,start,prepare,counts};
}

/** @type {import('./testTypes').FoundationTest[]} */
export const CALENDAR_GRANT_TESTS = [
 ['CG01','Initial Calendar grant keeps fresh admission and independent readback within the physical read ceiling',async()=>{
   const b=fixture(),intent=await b.start(),before=b.counts();
   const result=await b.run({action:'add',date:'2026-10-01',health_consent:true,...intent}),after=b.counts();
   check(after.auth-before.auth+after.reads-before.reads<=145,'first grant physical read ceiling');
   check(after.writes-before.writes===5&&result.mutationConfirmed&&b.f.tables.UserCalendarAction[0].status==='APPLIED');
   check(b.f.tables.UserHealthConsentEvent.length===1&&b.f.tables.UserPeriodRecord.length===1);
 }],
 ['CG02','Partial initial grant rejects withdrawal, deletion, stale identity, Terms, changed intent and a competing receipt before appending its event',async()=>{
   for(const reason of ['consent','job','profile','privacy','identity','terms','receipt','rival']){
     const b=fixture(),intent=await b.prepare(),receipt=b.f.tables.UserCalendarAction[0],snapshot=structuredClone(receipt);
     const consent=b.f.tables.UserHealthConsent[0];
     if(reason==='consent')Object.assign(consent,{consent_status:'WITHDRAWN',withdrawn_at:b.f.now().toISOString()});
     if(reason==='job')b.f.tables.HealthDataDeletionJob.push({id:'job',user_id:'ownerA',job_status:'PROCESSING'});
     if(reason==='profile')b.f.tables.UserProfile[0].account_status='INACTIVE';
     if(reason==='privacy')b.f.tables.UserPrivacyRequest.push({id:'privacy',user_id:'ownerA',request_key:'fixture',status:'IN_PROGRESS',kind:'WITHDRAW_HEALTH',requested_at:b.f.now().toISOString()});
     if(reason==='identity')b.f.state.signedOut=true;
     if(reason==='terms')b.f.tables.UserTermsAcceptance.length=0;
     if(reason==='receipt')receipt.desired_date='2026-10-02';
     if(reason==='rival')b.f.tables.UserCalendarAction.push({...snapshot,id:'rival',action_id:crypto.randomUUID(),base_revision:'a'.repeat(64)});
     const count=b.counts().writes;
     await rejects(()=>b.run({action:'resume',...intent}));
     check(b.counts().writes===count&&!b.f.tables.UserHealthConsentEvent.length&&!b.f.tables.UserPeriodRecord.length&&receipt.status==='PENDING',reason);
   }
 }],
 ['CG03','Consent/event/period/receipt lost replies recover the same action and grant instant without duplicating any persisted row',async()=>{
   for(const lost of ['UserHealthConsent','UserHealthConsentEvent','UserPeriodRecord','UserCalendarAction']){
     const b=fixture(),intent=await b.start();
     b.f.once('after',c=>c.name===lost&&(lost==='UserCalendarAction'?c.method==='updateMany':c.method==='create'));
     await rejects(()=>b.run({action:'add',date:'2026-10-01',health_consent:true,...intent}));
     const receipt=b.f.tables.UserCalendarAction[0],stamp=receipt.grant_at,before=b.counts().writes;
     const status=await b.run({action:'read',status_only:true,...intent});
     check(b.counts().writes===before,'read-only check wrote data');
     check(['PENDING','APPLIED'].includes(status.checkedAction.status));
     await b.run({action:'resume',...intent});
     check(receipt.action_id===intent.action_id&&receipt.status==='APPLIED'&&b.f.tables.UserHealthConsent.length===1&&b.f.tables.UserHealthConsent[0].granted_at===stamp);
     check(b.f.tables.UserHealthConsentEvent.length===1&&b.f.tables.UserHealthConsentEvent[0].occurred_at===stamp&&b.f.tables.UserPeriodRecord.length===1);
     const writes=b.counts().writes;await b.run({action:'resume',...intent});check(b.counts().writes===writes,'APPLIED replay wrote again');
   }
 }],
 ['CG04','A withdrawal, rival or new event during the event write Terms check is fenced at the physical write boundary',async()=>{
   for(const reason of ['consent','profile','job','privacy','rival','event']){
     const b=fixture(),intent=await b.prepare(),receipt=b.f.tables.UserCalendarAction[0];
     let atEvent=false,changed=false;
     // The stage is a real helper substage; the injected change occurs during
     // the asynchronous Terms filter, before the raw event create can execute.
     const reads=createCalendarReadContext({emit:(event,data)=>{if(event==='SHINKA_CALENDAR_STAGE'&&data.phase==='START')atEvent=data.stage==='CALENDAR_GRANT_EVENT';}});
     b.f.state.after=c=>{
       if(changed||!atEvent||c.name!=='UserTermsAcceptance'||c.method!=='filter')return;
       changed=true;
       if(reason==='consent')Object.assign(b.f.tables.UserHealthConsent[0],{consent_status:'WITHDRAWN',withdrawn_at:b.f.now().toISOString()});
       if(reason==='profile')b.f.tables.UserProfile[0].account_status='INACTIVE';
       if(reason==='job')b.f.tables.HealthDataDeletionJob.push({id:'job',user_id:'ownerA',job_status:'PROCESSING'});
       if(reason==='privacy')b.f.tables.UserPrivacyRequest.push({id:'privacy',user_id:'ownerA',request_key:'fixture',status:'IN_PROGRESS',kind:'DELETE_ACCOUNT',requested_at:b.f.now().toISOString()});
       if(reason==='rival')b.f.tables.UserCalendarAction.push({...receipt,id:'rival',action_id:crypto.randomUUID(),base_revision:'b'.repeat(64)});
       if(reason==='event')b.f.tables.UserHealthConsentEvent.push({id:'other',user_id:'ownerA',event_type:'GRANTED',consent_version:'health-consent-v1.0',occurred_at:receipt.grant_at});
     };
     const writes=b.counts().writes;
     try{await rejects(()=>calendarOperation(createCalendarClient(b.f.raw(),reads,()=> 'fixture'),{action:'resume',timezone:'Europe/Istanbul',...intent},{native:true,now:b.f.now,stage:reads.stage}));}
     finally{reads.close();}
     check(changed&&b.counts().writes===writes&&receipt.status==='PENDING'&&!b.f.tables.UserPeriodRecord.length,reason);
     check(b.f.tables.UserHealthConsentEvent.length===(reason==='event'?1:0),'duplicate event');
   }
 }],
 ['CG05','Initial consent creation still requires a domain proof and cannot accept health residue or a competing receipt during admission',async()=>{
   for(const reason of ['residue','rival','consent']){
     const b=fixture(),intent=await b.start();let atConsent=false,changed=false;
     const reads=createCalendarReadContext({emit:(event,data)=>{if(event==='SHINKA_CALENDAR_STAGE'&&data.phase==='START')atConsent=data.stage==='CALENDAR_GRANT_CONSENT';}});
     b.f.state.after=c=>{
       if(changed||!atConsent||c.name!=='UserTermsAcceptance'||c.method!=='filter')return;
       changed=true;
       if(reason==='residue')b.f.tables.UserPeriodRecord.push({id:'unexpected',user_id:'ownerA',period_start_date:'2026-09-01'});
       if(reason==='rival')b.f.tables.UserCalendarAction.push({...b.f.tables.UserCalendarAction[0],id:'rival',action_id:crypto.randomUUID(),base_revision:'b'.repeat(64)});
       if(reason==='consent')b.f.tables.UserHealthConsent.push({id:'other',user_id:'ownerA',consent_status:'GRANTED',consent_version:'health-consent-v1.0',granted_at:b.f.now().toISOString(),withdrawn_at:null});
     };
     try{await rejects(()=>calendarOperation(createCalendarClient(b.f.raw(),reads,()=> 'fixture'),{action:'add',date:'2026-10-01',health_consent:true,timezone:'Europe/Istanbul',...intent},{native:true,now:b.f.now,stage:reads.stage}));}
     finally{reads.close();}
     check(changed&&b.f.tables.UserHealthConsentEvent.length===0&&b.f.tables.UserCalendarAction[0].status==='PENDING');
     check(b.f.state.calls.filter(c=>c.name==='UserHealthConsent'&&c.method==='create').length===0,'consent write escaped fresh domain proof');
   }
   const b=fixture(),client=createCalendarClient(b.f.raw(),null,()=> 'fixture');
   await rejects(()=>client.shinkaCalendarWrite('UserPeriodRecord','create',[{user_id:'ownerA',period_start_date:'2026-10-01'}]),'WRITE_TARGET_UNCONFIRMED');
   await rejects(()=>client.shinkaCalendarWrite('UserCalendarAction','create',[{user_id:'ownerA'}]),'WRITE_TARGET_UNCONFIRMED');
   check(b.counts().writes===0,'required proof weakened');
 }],
];
