import { calendarOperation } from '../../../base44/shared/calendarOperation.js';
import { createCalendarClient } from '../../../base44/shared/nativeCalendarClient.js';
import { createCalendarReadContext } from '../../../base44/shared/calendarReadContext.js';
import { TERMS_URL } from '../../../base44/shared/termsAcceptance.js';
import { HEALTH_CONSENT_VERSION } from '../../../base44/shared/onboardingDependencies.js';
import { nativeFixture } from './nativeFixture';
import { check, rejects } from './dataModelTests';

function fixture() {
  const f = nativeFixture({ granted: false });
  f.tables.UserTermsAcceptance.push({ id:'terms', user_id:'ownerA', terms_version:'fixture', status:'ACCEPTED',
    intent_id:crypto.randomUUID(), document_url:TERMS_URL, accepted_at:f.now().toISOString() });
  let auth=0;
  const raw=f.raw(), me=raw.auth.me;
  raw.auth.me=()=>{auth++;return me();};
  const run=async (body, onStage = (_name) => {})=>{
    const reads=createCalendarReadContext({emit:()=>{}});
    try{return await calendarOperation(createCalendarClient(raw,reads,()=> 'fixture'),
      {timezone:'Europe/Istanbul',...body},{native:true,now:f.now,stage:name=>{reads.stage(name);onStage(name);}});}
    finally{reads.close();}
  };
  const counts=()=>({auth,reads:f.state.calls.filter(c=>c.method==='filter'||c.method==='get').length,
    quotaReads:f.state.calls.filter(c=>c.method==='filter').length,get:f.state.calls.filter(c=>c.method==='get').length,
    writes:f.state.calls.filter(c=>c.method!=='filter'&&c.method!=='get').length});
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
  ['CG159','Finalization needs an exact observed native result, owner and immutable receipt, never domain replay',async()=>{
    for (const mode of ['same','changedId','absent','partial','terms','withdrawn','peer','otherOwner','badProof','changedIntent','cancelled']) {
      const b=fixture(), intent=await b.start(), t=b.f.tables;
      b.f.once('after',c=>c.method==='create'&&c.name===(mode==='partial'?'UserHealthConsentEvent':'UserPeriodRecord'));
      await rejects(()=>b.run({action:'add',date:'2026-10-01',health_consent:true,...intent}));
      const before=b.counts().writes, receipt=t.UserCalendarAction[0];
      const status=await b.run({action:'read',status_only:true,...intent});
      const reopened=await b.run({action:'read'});
      check(b.counts().writes===before&&receipt.status==='PENDING'&&status.checkedAction.status==='PENDING');
      const observed = "observedRevision" in status ? status.observedRevision : undefined;
      check((mode==='partial'?!observed:observed===reopened.revision)&&
        ("observedRevision" in reopened ? reopened.observedRevision : undefined)===observed);
      const body={action:'finalize',...intent,observed_revision:observed || 'a'.repeat(64)};
      if(mode==='changedId')t.UserPeriodRecord[0].id='replacement';
      if(mode==='absent')t.UserPeriodRecord.length=0;
      if(mode==='terms')t.UserTermsAcceptance.length=0;
      if(mode==='withdrawn')t.UserHealthConsent[0].consent_status='WITHDRAWN';
      if(mode==='peer')t.UserCalendarAction.push({...receipt,id:'peer',action_id:crypto.randomUUID()});
      if(mode==='otherOwner')receipt.user_id='ownerB';
      if(mode==='badProof')body.observed_revision='b'.repeat(64);
      if(mode==='changedIntent')receipt.desired_date='2026-10-02';
      if(mode==='cancelled')receipt.status='CANCELLED';
      const index=b.f.state.calls.length;
      if(mode==='same'){
        const [one,two]=await Promise.all([b.run(body),b.run(body)]);
        check(one.mutationConfirmed&&two.mutationConfirmed&&receipt.status==='APPLIED'&&receipt.result_revision===observed);
        const after=b.counts().writes;
        check((await b.run(body)).mutationConfirmed&&b.counts().writes===after);
        check(t.UserPeriodRecord.length===1&&b.f.state.calls.slice(index).every(c=>['filter','get'].includes(c.method)||
          c.name==='UserCalendarAction'&&c.method==='updateMany'&&c.args[0].id===receipt.id&&c.args[0].status==='PENDING'));
      }else{
        await rejects(()=>b.run(body));
        check(b.counts().writes===before&&receipt.status!=='APPLIED',mode);
      }
    }
  }],
  ['CG154','All five first-consent write boundaries preserve a single action across transport failure',async()=>{
    for(const status of [429,503,504])for(const when of ['before','after'])for(let at=1;at<=5;at++){
      const b=fixture(), intent=await b.start();
      const add={action:'add',date:'2026-10-01',health_consent:true,...intent};
      let step=0;
      b.f.state[when]=call=>{
        if(!['filter','get'].includes(call.method)&&++step===at)
          throw Object.assign(new Error('synthetic interrupted write'),{status,headers:{'retry-after':'1'}});
      };
      await rejects(()=>b.run(add));
      check(step===at,'write failure not reached or implicitly retried');
      b.f.state[when]=null;
      const tables=b.f.tables, checkpoint=tables.UserCalendarAction[0];
      const before=b.counts().writes;
      if(checkpoint){
        const statusRead=await b.run({action:'read',status_only:true,...intent});
        check(statusRead.checkedAction.status===checkpoint.status&&b.counts().writes===before);
        if(checkpoint.status!=='APPLIED')check((await b.run({action:'resume',...intent})).mutationConfirmed);
      }else{
        check(at===1&&when==='before');
        check((await b.run(add)).mutationConfirmed);
      }
      const written=b.counts().writes;
      check((await b.run(add)).mutationConfirmed&&b.counts().writes===written);
      check(['UserCalendarAction','UserHealthConsent','UserHealthConsentEvent','UserPeriodRecord'].every(name=>tables[name].length===1));
      const receipt=tables.UserCalendarAction[0];
      check(receipt.status==='APPLIED'&&receipt.action_id===intent.action_id&&receipt.grant_at===tables.UserHealthConsent[0].granted_at&&receipt.grant_at===tables.UserHealthConsentEvent[0].occurred_at);
    }
  }],
  ['CG12','A new receipt acknowledgement cannot authorize consent without current intent and peer evidence',async()=>{
    for (const scenario of ['changed','cancelled','deleted','duplicate','lost reply']) {
      const b=fixture(), intent=await b.start();
      const journal=b.f.tables.UserCalendarAction;
      let injected=false;
      b.f.state.after=call=>{
        if (injected || call.name!=='UserCalendarAction' || call.method!=='create') return;
        injected=true; const [receipt]=journal;
        if (scenario==='changed') receipt.desired_date='2026-10-02';
        else if (scenario==='cancelled') receipt.status='CANCELLED';
        else if (scenario==='deleted') journal.length=0;
        else if (scenario==='duplicate') journal.push({...receipt,id:'duplicate'});
        else throw new Error('SYNTHETIC_LOST_RESPONSE');
      };
      await rejects(()=>b.run({action:'add',date:'2026-10-01',health_consent:true,...intent}));
      check(injected && b.counts().writes===1 && !b.f.tables.UserHealthConsent.length && !b.f.tables.UserHealthConsentEvent.length && !b.f.tables.UserPeriodRecord.length,scenario);
      if (scenario==='lost reply') {
        b.f.state.after=null;
        const status=await b.run({action:'read',status_only:true,...intent});
        check(status.checkedAction.status==='PENDING' && b.counts().writes===1);
        const done=await b.run({action:'resume',...intent});
        check(done.mutationConfirmed && journal.length===1 && journal[0].action_id===intent.action_id && journal[0].status==='APPLIED');
      }
    }
  }],
  ['CG13','Exact User reads deny removal, mismatched owner replies and outages before the first write',async()=>{
    for (const scenario of ['removed','different','busy']) {
      const b=fixture(), intent=await b.start();
      let stage, injected=false;
      b.f.state.before=call=>{
        if (injected || stage!=='CALENDAR_RECEIPT_CREATE' || call.name!=='User' || call.method!=='get') return;
        injected=true;
        if (scenario==='removed') b.f.tables.User.splice(b.f.tables.User.findIndex(row=>row.id==='ownerA'),1);
        if (scenario==='busy') throw Object.assign(new Error('provider unavailable'),{status:503});

      };
      // For a mismatched reply, make the fixture SDK return the wrong primary key.
      if (scenario==='different') b.f.state.after=call=>{
        if (stage==='CALENDAR_RECEIPT_CREATE' && call.name==='User' && call.method==='get') b.f.tables.User.find(row=>row.id==='ownerA').id='ownerB';
      };
      await rejects(()=>b.run({action:'add',date:'2026-10-01',health_consent:true,...intent},value=>{stage=value;}),
        { removed:'AUTH_REQUIRED',different:'TEST_USER_READ_UNCONFIRMED',busy:'TEST_LIFECYCLE_UNAVAILABLE' }[scenario]);
      check(injected && b.counts().writes===0,scenario);
    }
  }],
 ['CG11','Fresh grant detects newly appearing event or period before writing and resumes the same receipt',async()=>{
   for(const kind of ['event','period']){
     const b=fixture(),intent=await b.start();let injected=false;
     b.f.state.after=call=>{
       if(injected||call.name!=='UserHealthConsent'||call.method!=='create')return;
       injected=true;const receipt=b.f.tables.UserCalendarAction[0];
       if(kind==='event')b.f.tables.UserHealthConsentEvent.push({id:'concurrent-event',user_id:'ownerA',event_type:'GRANTED',consent_version:HEALTH_CONSENT_VERSION,occurred_at:receipt.grant_at});
       else b.f.tables.UserPeriodRecord.push({id:'concurrent-period',user_id:'ownerA',period_start_date:'2026-10-01'});
     };
     await rejects(()=>b.run({action:'add',date:'2026-10-01',health_consent:true,...intent}));
     check(injected&&b.f.tables.UserCalendarAction[0].status==='PENDING',kind+' did not stay safely pending');
     check(b.f.tables.UserHealthConsentEvent.length===1&&b.f.tables.UserPeriodRecord.length===(kind==='period'?1:0),'concurrent record was duplicated');
     check(!b.f.state.calls.some(c=>c.name===(kind==='event'?'UserHealthConsentEvent':'UserPeriodRecord')&&c.method==='create'),'unexpected duplicate write');
     b.f.state.after=null;
     await b.run({action:'resume',...intent});
     check(b.f.tables.UserCalendarAction[0].status==='APPLIED'&&b.f.tables.UserHealthConsentEvent.length===1&&b.f.tables.UserPeriodRecord.length===1,'same-receipt reconciliation failed');
   }
 }],
 ['CG10','First grant rechecks the actual event at the period write boundary even after an acknowledged create',async()=>{
   const b=fixture(),intent=await b.start();let changed=false;
   b.f.state.after=call=>{
     if(!changed && call.name==='UserHealthConsentEvent' && call.method==='create'){
       changed=true;b.f.tables.UserHealthConsentEvent[0].consent_version='changed';
     }
   };
   await rejects(()=>b.run({action:'add',date:'2026-10-01',health_consent:true,...intent}));
   check(changed && b.f.tables.UserPeriodRecord.length===0 && b.f.tables.UserCalendarAction[0].status==='PENDING','modified consent event was trusted');
 }],
 ['CG09','Bounded owner discovery includes the exact ID even outside the base revision and rejects reused or duplicate IDs before writes',async()=>{
   for(const action of ['add','edit'])for(const mode of ['cancelled','duplicate','applied']){
     const f=nativeFixture();
     if(action==='edit')await f.change('add',{date:'2026-10-01'});
     const body={action,date:'2026-10-03',action_id:crypto.randomUUID(),revision:(await f.cal()).revision,
       ...(action==='edit'?{period_id:f.tables.UserPeriodRecord[0].id}:{})};
     const from=f.state.calls.length;
     const saved=await f.cal(body);
     const calls=f.state.calls.slice(from);
     const firstWrite=calls.findIndex(c=>c.method!=='filter');
     const discovery=calls.slice(0,firstWrite).filter(c=>c.name==='UserCalendarAction');
     check(firstWrite>0&&discovery.length===1&&discovery[0].args[0].user_id==='ownerA');
     check(discovery[0].args[0].$or.some(q=>q.action_id===body.action_id));
     check(!discovery[0].args[4].includes('desired_date')&&!discovery[0].args[4].includes('grant_at'));
     const journal=f.tables.UserCalendarAction,receipt=journal.at(-1);
     if(mode==='cancelled'){receipt.status='CANCELLED';receipt.base_revision='c'.repeat(64);}
     if(mode==='duplicate')journal.push({...receipt,id:'duplicate',status:'CANCELLED',base_revision:'d'.repeat(64)});
     const next=f.state.calls.length;
     if(mode==='applied')check((await f.cal(body)).revision===saved.revision);
     else await rejects(()=>f.cal(body),mode==='cancelled'?'CALENDAR_STATE_CHANGED':'CALENDAR_ACTION_CONFLICT');
     check(f.state.calls.slice(next).every(call=>call.method==='filter'),'reused ID wrote again');
   }
 }],
 ['CG01','Initial Calendar grant keeps fresh admission and independent readback within the physical read ceiling',async()=>{
   const b=fixture(),intent=await b.start(),before=b.counts();
   const result=await b.run({action:'add',date:'2026-10-01',health_consent:true,...intent}),after=b.counts();
   check(after.auth-before.auth+after.reads-before.reads<=87,'first grant physical read ceiling');
   check(after.auth-before.auth===9,'each adjacent pair shares only its common boundary');
   check(after.get-before.get===9 && after.quotaReads-before.quotaReads<=69,'first grant list/filter/count budget');
   check(!b.f.state.calls.some(c=>c.name==='User'&&c.method==='filter'),'identity used list/filter/count');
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
     if(reason==='privacy')b.f.tables.OwnerRestriction.push({id:'privacy',user_id:'ownerA',request_key:'fixture',status:'IN_PROGRESS',kind:'WITHDRAW_HEALTH',requested_at:b.f.now().toISOString()});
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
       if(reason==='privacy')b.f.tables.OwnerRestriction.push({id:'privacy',user_id:'ownerA',request_key:'fixture',status:'IN_PROGRESS',kind:'DELETE_ACCOUNT',requested_at:b.f.now().toISOString()});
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

 ['CG07','An empty Calendar read and first receipt independently recheck access after the initial observation',async()=>{
   for (const action of ['read', 'add']) {
     for (const reason of ['privacy', 'profile', 'consent', 'job']) {
       const b = fixture(), intent = await b.start();
       const { tables } = b.f;
       const at = action === 'read' ? 'CALENDAR_RESPONSE_VERIFY' : 'CALENDAR_RECEIPT_CREATE';
       const entity = action === 'read' ? 'UserCalendarAction' : 'UserTermsAcceptance';
       let stage, changed = false;
       b.f.state.after = call => {
         if (changed || stage !== at || call.name !== entity || call.method !== 'filter') return;
         changed = true;
         if (reason === 'privacy') tables.OwnerRestriction.push({
           id: 'deletion', user_id: 'ownerA', kind: 'DELETE_ACCOUNT',
           request_key: 'fixture', status: 'IN_PROGRESS', requested_at: b.f.now().toISOString(),
         });
         if (reason === 'profile') tables.UserProfile[0].account_status = 'INACTIVE';
         if (reason === 'job') tables.HealthDataDeletionJob.push({ id: 'job', user_id: 'ownerA', job_status: 'PROCESSING' });
         if (reason === 'consent') {
           const grantedAt = b.f.now().toISOString();
           tables.UserHealthConsent.push({
             id: 'grant', user_id: 'ownerA', consent_status: 'GRANTED',
             consent_version: HEALTH_CONSENT_VERSION, granted_at: grantedAt, withdrawn_at: null,
           });
           tables.UserHealthConsentEvent.push({
             id: 'event', user_id: 'ownerA', event_type: 'GRANTED',
             consent_version: HEALTH_CONSENT_VERSION, occurred_at: grantedAt,
           });
         }
       };
       const body = action === 'read' ? { action } : { action, date: '2026-10-01', health_consent: true, ...intent };
       const code = { privacy: 'ACCOUNT_DELETION_IN_PROGRESS', profile: 'ACTIVE_ACCOUNT_REQUIRED', consent: 'CONSENT_STATE_CHANGED', job: 'HEALTH_DELETION_PENDING' }[reason];
       await rejects(() => b.run(body, value => { stage = value; }), code);
       check(changed && b.counts().writes === 0 && tables.UserCalendarAction.length === 0, action + '/' + reason);
     }
   }
 }],
 ['CG08','The first period readback independently rejects changed grant and access before reading health rows or finishing the receipt',async()=>{
   for (const reason of ['grant', 'withdrawn', 'event', 'profile', 'job', 'privacy']) {
     const b = fixture(), intent = await b.start();
     const { tables, state } = b.f;
     let stage, changed = false, laterProtectedRead = false;
     state.after = call => {
       if (changed && ['UserPeriodRecord', 'UserPreferences'].includes(call.name) && call.method === 'filter') laterProtectedRead = true;
       // After the period is durable, during the writer's post-write Terms read.
       if (changed || stage !== 'CALENDAR_GRANT_PERIOD' || call.name !== 'UserTermsAcceptance' ||
           call.method !== 'filter' || tables.UserPeriodRecord.length !== 1) return;
       changed = true;
       const consent = tables.UserHealthConsent[0], event = tables.UserHealthConsentEvent[0];
       if (reason === 'grant') {
         const next = new Date(Date.parse(consent.granted_at) + 1000).toISOString();
         consent.granted_at = next;
         event.occurred_at = next;
       }
       if (reason === 'withdrawn') Object.assign(consent, { consent_status: 'WITHDRAWN', withdrawn_at: b.f.now().toISOString() });
       if (reason === 'event') tables.UserHealthConsentEvent.push({ ...event, id: 'duplicate' });
       if (reason === 'profile') tables.UserProfile[0].account_status = 'INACTIVE';
       if (reason === 'job') tables.HealthDataDeletionJob.push({ id: 'job', user_id: 'ownerA', job_status: 'PROCESSING' });
       if (reason === 'privacy') tables.OwnerRestriction.push({
         id: 'withdrawal', user_id: 'ownerA', kind: 'WITHDRAW_HEALTH',
         request_key: 'fixture', status: 'IN_PROGRESS', requested_at: b.f.now().toISOString(),
       });
     };
     const code = { grant: 'CONSENT_STATE_CHANGED', withdrawn: 'CONSENT_STATE_CHANGED', event: 'CONSENT_EVENT_UNCONFIRMED',
       profile: 'ACTIVE_ACCOUNT_REQUIRED', job: 'HEALTH_DELETION_PENDING', privacy: 'HEALTH_DELETION_PENDING' }[reason];
     // Exercise the timezone fallback under a withdrawal that begins during Terms.
     const timezone = reason === 'privacy' ? null : 'Europe/Istanbul';
     await rejects(() => b.run({ action: 'add', date: '2026-10-01', timezone, health_consent: true, ...intent },
       value => { stage = value; }), code);
     check(changed && !laterProtectedRead && b.counts().writes === 4, reason);
     check(tables.UserCalendarAction[0].status === 'PENDING' && tables.UserPeriodRecord.length === 1, reason);
   }
 }],
];