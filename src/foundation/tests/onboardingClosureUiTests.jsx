import { createElement as h } from 'react';
import { createRoot } from 'react-dom/client';
import FirstShinka from '@/features/daily/FirstShinka';
import { onboardingRequest } from '@/services/onboardingService';
import { dailyMessageRequest } from '@/services/dailyMessageService';
import { auditProfile } from './onboardingAuditTests';
import { check } from './dataModelTests';
import { auditScreen } from './onboardingAuditUiTests';
import { closureFixture } from './onboardingClosureFixture';
import { onboardingProbe, selectFixtureBirthTime } from './onboardingUiTests';
import { waitForFixture } from './domWait';
import { testEventTurn, withTestClock } from './testClock';
import { BIRTHPLACE_FIELDS } from '../../../base44/shared/onboardingValidation.js';
const input=(host,id,value)=>{const el=host.querySelector(`#${id}`),win=el.ownerDocument.defaultView;Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new win.Event('input',{bubbles:true}));};
const button=(host,text)=>[...host.querySelectorAll('button')].find(b=>b.textContent.trim()===text);
const state=host=>host.querySelector('[data-onboarding-state]')?.getAttribute('data-onboarding-state');
/** @type {import('./testTypes').FoundationTest[]} */
export const ONBOARDING_CLOSURE_UI_TESTS=[
 ['OV15','First insight retries only a proven pre-write throttle and reads an ambiguous 429 without duplicate writes',async(context={})=>{
  for(const mode of ['before','after','ambiguous']){
   const backend=await closureFixture();await backend.request('saveProfile',auditProfile);await backend.request('skipCycle');
   const host=document.createElement('div');document.body.append(host);const root=createRoot(host),seen=[],calls=[];
   let first=true, hydrateCalls=0;
   const verify=async (...args)=>{hydrateCalls++;return backend.request(...args);};
   const request=async options=>{
    calls.push(options.readExisting===true?'existing':'today');
    if(first){first=false;if(mode==='after')await dailyMessageRequest(backend.client,undefined,options);
      throw Object.assign(new Error('synthetic limit'),{code:mode==='before'?'TEST_LIFECYCLE_UNAVAILABLE':'RATE_LIMITED',retryAfterMs:0,...(mode==='before'?{assignmentNotAttempted:true}:{})});
    }
    return dailyMessageRequest(backend.client,undefined,options);
   };
   try{
    root.render(h(FirstShinka,{language:'en',request,verify,onReady:value=>seen.push(value.state)}));
    if(mode==='after'){
     await waitForFixture(()=>seen.length===1,host,context);
     check(calls.join()==='today'&&backend.rows.user_daily_message.length===1,'committed assignment was replayed');
    }else{
     await waitForFixture(()=>host.querySelector(`[data-error-code=${mode==='before'?'TEST_LIFECYCLE_UNAVAILABLE':'RATE_LIMITED'}]`)&&button(host,'Retry'),host,context);
     if(mode==='before'){await new Promise(resolve=>setTimeout(resolve,2100));check(hydrateCalls===0,'pre-write throttling caused a redundant hydrate');}
     button(host,'Retry').click();button(host,'Retry').click();
     if(mode==='before'){
      await waitForFixture(()=>seen.length===1,host,context);
      check(calls.join()==='today,today'&&backend.rows.user_daily_message.length===1&&hydrateCalls===0,'safe retry failed, hydrated unnecessarily, or duplicated the assignment');
     }else{
      await waitForFixture(()=>calls.length===2&&!host.querySelector('[aria-busy=true]'),host,context);
      check(calls.join()==='today,existing'&&!seen.length&&!backend.rows.user_daily_message.length,'ambiguous write was repeated');
     }
    }
   }finally{root.unmount();host.remove();}
  }
 }],

 ['OV14','A refused Cycle save leaves the protected screen without sending a recovery request for the old intent',async(context={})=>{
  for(const status of [401,403]){
   const invocations=[],restrictions=[];
   const client={functions:{invoke:async(_name,body)=>{
    invocations.push(body.action);
    throw {status,data:{error_code:status===401?'AUTH_REQUIRED':'OWNER_REQUIRED'}};
   }}};
   await auditScreen('AUTHENTICATED_CYCLE_STEP',async(f,host,wait,turn)=>{
    input(host,'period_start_date','2026-10-01');host.querySelector('#health_consent').click();await turn();
    button(host,'Finish').click();
    await wait(()=>restrictions.length>0 || f.calls.some(row=>row.action==='hydrate') || host.querySelector('[data-onboarding-error]'));
    await turn();
    check(restrictions.length===1 && invocations.join(',')==='saveCycle' && !f.transitions.length,'access refusal retained or replayed an old Cycle intent');
   },context,{request:(action,payload)=>onboardingRequest(action,payload,client),props:{onRestricted:code=>restrictions.push(code)}});
  }
 }],
 ['OV07','Real cycle UI confirms a saved response loss in TR/EN without sending a second write',async(context={})=>{
  for(const language of ['tr','en']){
   const backend=await closureFixture();await backend.request('saveProfile',auditProfile);
   const invoke=backend.client.functions.invoke;
   backend.client.functions.invoke=async (name,body)=>{
    const result=await invoke(name,body);
    if(body.action==='saveCycle')throw Object.assign(new Error('PRIVATE_RESPONSE_LOSS'),{code:'ERR_NETWORK'});
    return result;
   };
   await auditScreen('AUTHENTICATED_CYCLE_STEP',async(f,host,wait,turn)=>{
    f.locale(language);await wait(()=>host.querySelector('main[lang='+language+']'));
    input(host,'period_start_date','2026-10-01');host.querySelector('#health_consent').click();await turn();
    const finish=button(host,language==='tr'?'Bitir':'Finish');
    finish.click();
    finish.form.requestSubmit(); // A second submit can arrive before React paints the busy state.
    await wait(()=>f.transitions.some(row=>row.next==='ACTIVE_EXISTING_USER'));
    const confirmations=f.calls.filter(row=>row.action==='hydrate'&&row.payload.cycle_intent);
    check(f.calls.filter(row=>row.action==='saveCycle').length===1&&confirmations.length===1&&confirmations[0].payload.cycle_intent.period_start_date==='2026-10-01','expected one save and one read-only confirmation');
    check(backend.rows.user_period_record.length===1&&backend.rows.user_health_consent_event.length===1&&backend.rows.user_health_consent.length===1&&backend.rows.user_daily_message.length===1);
    check(!host.textContent.includes('PRIVATE_RESPONSE_LOSS')&&!host.textContent.includes('ONBOARDING_OPERATION_FAILED')&&!host.querySelector('[data-provider]'));
   },context,{request:backend.request,props:{dailyRequest:backend.daily}});
  }
 }],
 ['OV08','Partial cycle waits through Retry-After, then the existing Finish retries the same ID once',async(context={})=>{
  const backend=await closureFixture();await backend.request('saveProfile',auditProfile);
  let interrupted=false;
  // The server definitively returns a read throttle after granting consent,
  // before the event writer is dispatched.
  const entities=backend.backendClient.asServiceRole.entities;
  const read=entities.UserHealthConsent.filter;
  entities.UserHealthConsent.filter=(...args)=>{
   if(!interrupted&&backend.rows.user_health_consent.length){
    interrupted=true;throw {status:429,data:{retry_after_ms:1000}};
   }
   return read(...args);
  };
  await auditScreen('AUTHENTICATED_CYCLE_STEP',async(f,host,wait,turn)=>{
   input(host,'period_start_date','2026-10-01');host.querySelector('#health_consent').click();await turn();button(host,'Finish').click();
   await wait(()=>host.querySelector('[data-onboarding-error=cycleUnconfirmed]'));
   check(button(host,'Finish').disabled&&host.querySelector('#period_start_date').disabled&&button(host,'Skip for now').disabled,'uncertain form or cooldown became writable');
   check(!f.calls.some(row=>row.action==='hydrate'),'recovery read ignored Retry-After');
   await wait(()=>f.calls.some(row=>row.action==='hydrate')&&!button(host,'Finish')?.disabled);
   check(f.calls.filter(row=>row.action==='saveCycle').length===1&&backend.rows.user_health_consent.length===1&&!backend.rows.user_period_record.length,'passive verification wrote');
   const stamp=backend.rows.user_health_consent[0].granted_at;
   const retry=button(host,'Finish');
   retry.click();
   retry.form.requestSubmit();
   await wait(()=>f.transitions.some(row=>row.next==='ACTIVE_EXISTING_USER'));
   const ids=f.calls.filter(row=>row.action==='saveCycle').map(row=>row.payload.action_id);
   check(f.calls.filter(row=>row.action==='hydrate'&&row.payload.cycle_intent).length===2,'expected one passive and one fresh explicit confirmation');
   check(ids.length===2&&ids[0]===ids[1]&&backend.rows.user_period_record.length===1&&backend.rows.user_health_consent_event.length===1&&backend.rows.user_health_consent_event[0].occurred_at===stamp,'explicit recovery lost original identity or duplicated storage');
  },context,{request:backend.request,props:{dailyRequest:backend.daily}});
 }],
 ['OV11','An unacknowledged physical grant is not repeated while the admitted read still cannot see it',async(context={})=>{
  const backend=await closureFixture();await backend.request('saveProfile',auditProfile);
  backend.failWrite('user_health_consent',false);
  let cleared=false, finishedReads=0;
  const request=async(action,payload)=>{
   try {
    const value=await backend.request(action,payload);
    if(action==='hydrate')finishedReads++;
    return value;
   }catch(error){
    if(action==='saveCycle'&&!cleared){cleared=true;backend.failWrite(null);}
    throw error;
   }
  };
  await auditScreen('AUTHENTICATED_CYCLE_STEP',async(f,host,wait,turn)=>{
   input(host,'period_start_date','2026-10-01');host.querySelector('#health_consent').click();await turn();button(host,'Finish').click();
   await wait(()=>finishedReads===1&&host.querySelector('[data-onboarding-error=cycleUnconfirmed]')&&!button(host,'Finish').disabled);
   button(host,'Finish').click();await wait(()=>finishedReads===2&&!button(host,'Finish').disabled);
   check(f.calls.filter(row=>row.action==='saveCycle').length===1&&!backend.rows.user_health_consent.length&&!backend.rows.user_period_record.length&&!f.transitions.length,'missing readback resent an unconfirmed grant or advanced');
  },context,{request,props:{dailyRequest:backend.daily}});
 }],
 ['OV10','Late save after the real browser deadline gets a second read without a repeated write',async(context={})=>{
  const backend=await closureFixture();await backend.request('saveProfile',auditProfile);
  const invoke=backend.client.functions.invoke;
  let expire=()=>{}, release=(_value=undefined)=>{}, beforeDispatch=false, readReturned=false;
  const gate=new Promise(resolve=>{release=()=>resolve(undefined);});
  backend.client.functions.invoke=async(name,body)=>{
   if(body.action==='saveCycle'){beforeDispatch=true;await gate;}
   const result=await invoke(name,body);
   if(body.action==='hydrate'&&result.data.cycleVerification==='MISSING')readReturned=true;
   return result;
  };
  const timers={set:fn=>{expire=fn;return 1;},clear:()=>{}};
  const request=(action,payload)=>action==='saveCycle'?onboardingRequest(action,payload,backend.client,{timers}):backend.request(action,payload);
  try {
   await auditScreen('AUTHENTICATED_CYCLE_STEP',async(f,host,wait,turn)=>{
    input(host,'period_start_date','2026-10-01');host.querySelector('#health_consent').click();await turn();
    button(host,'Finish').click();await wait(()=>beforeDispatch);expire();
    await wait(()=>readReturned&&host.querySelector('[data-onboarding-error=cycleUnconfirmed]')&&!button(host,'Finish').disabled);
    check(f.calls.filter(row=>row.action==='saveCycle').length===1&&!backend.rows.user_period_record.length,'initial read completed or repeated a held request');
    button(host,'Finish').click();
    await wait(()=>f.calls.filter(row=>row.action==='hydrate').length===2&&!button(host,'Finish').disabled);
    check(f.calls.filter(row=>row.action==='saveCycle').length===1,'retry started a second write while original invocation remained pending');
    release();await wait(()=>f.transitions.some(row=>row.next==='ACTIVE_EXISTING_USER'));
    check(f.calls.filter(row=>row.action==='saveCycle').length===1&&f.calls.filter(row=>row.action==='hydrate').length>=3&&backend.rows.user_period_record.length===1&&backend.rows.user_health_consent_event.length===1,'late commit was not verified exactly once');
   },context,{request,props:{dailyRequest:backend.daily}});
  }finally{release();}
 }],
 ['OV09','First Shinka verifies a lost daily reply by hydrate and handles an independent unavailable library',async(context={})=>{
  for(const mode of ['lost','content']){
   const backend=await closureFixture();await backend.request('saveProfile',auditProfile);
   const host=document.createElement('div');document.body.append(host);const root=createRoot(host),seen=[];
   backend.state.mode=mode;
   try{
    root.render(h(FirstShinka,{language:'tr',request:backend.daily,verify:backend.request,onReady:value=>seen.push(value.state)}));
    if(mode==='content'){
     await waitForFixture(()=>host.querySelector('[data-error-code=CONTENT_NOT_READY]'),host,context);
     check(!seen.length&&backend.state.dailyCalls===1&&!backend.rows.user_daily_message.length);
     check(host.querySelector('[data-error-stage=DAILY_SELECTION]')&&!host.textContent.includes('CONTENT_NOT_READY'));
     backend.state.mode='normal';await new Promise(resolve=>setTimeout(resolve,2100));button(host,'Tekrar dene').click();
    }
    await waitForFixture(()=>seen.length,host,context);
    check(seen.join()==='ACTIVE_EXISTING_USER'&&backend.rows.user_daily_message.length===1&&backend.state.dailyCalls===(mode==='lost'?1:2),'first insight repeated automatically or advanced without verified data');
    if(mode==='lost')check(backend.state.calls.some(row=>row.body.action==='hydrate'),'daily loss skipped read-only verification');
   }finally{root.unmount();host.remove();}
  }
 }],
 ['OV12','First Shinka reads again after a timed-out assignment settles and does not replay while it is still pending',async(context={})=>{
  const backend=await closureFixture();await backend.request('saveProfile',auditProfile);await backend.request('skipCycle');
  const host=document.createElement('div');document.body.append(host);const root=createRoot(host),seen=[];
  let release=()=>{},expire=()=>{},dispatched=()=>{},assigned=()=>{},settleRead=()=>{},reading=()=>{},assignments=0,reads=0;
  const pending=new Promise(resolve=>{release=()=>resolve(undefined);});
  const started=new Promise(resolve=>{dispatched=()=>resolve(undefined);});
  const persisted=new Promise(resolve=>{assigned=()=>resolve(undefined);});
  const earlyRead=new Promise(resolve=>{reading=()=>resolve(undefined);});
  const readGate=new Promise(resolve=>{settleRead=()=>resolve(undefined);});
  const client={functions:{invoke:async(name,body)=>{assignments++;dispatched();await pending;const result=await backend.client.functions.invoke(name,body);assigned();return result;}}};
  const timers={set:fn=>{expire=fn;return 1;},clear:()=>{}};
  const assign=options=>dailyMessageRequest(client,timers,options);
  const verify=async action=>{const result=await backend.request(action);if(++reads===2){reading();await readGate;}return result;};
  let disposed=false;const dispose=()=>{if(!disposed){disposed=true;release();settleRead();root.unmount();host.remove();}};
  context.cleanup?.(dispose);
  try {
   root.render(h(FirstShinka,{language:'en',request:assign,verify,onReady:value=>{seen.push(value.state);host.dataset.verified=String(seen.length);}}));
   await started;expire();
   await waitForFixture(()=>reads===1&&host.querySelector('[data-error-code=TIMEOUT]')&&button(host,'Retry'),host,context);
   check(seen.length===0&&backend.rows.user_daily_message.length===0,'the first read claimed a not-yet-stored assignment');
   button(host,'Retry').click();await earlyRead;
   check(assignments===1,'Retry while the original request is pending must only read');
   release();await persisted;await testEventTurn(context.signal);settleRead();
   await waitForFixture(()=>host.dataset.verified==='1',host,context).catch(()=>{throw new Error('LATE_DAILY_ASSIGNMENT_NOT_CONFIRMED');});
   check(seen.join()==='ACTIVE_EXISTING_USER'&&reads===3&&assignments===1&&backend.rows.user_daily_message.length===1,'late result must be independently hydrated once, not replayed');
  } finally {dispose();}
 }],
 ['OV13','A late assignment throttle holds the post-settlement read through the full Retry-After',withTestClock(async(clock,context)=>{
  for(const status of [429,503]){
   let start=()=>{},expire=()=>{},respond=()=>{},writes=0,reads=0;
   const started=new Promise(resolve=>{start=()=>resolve(undefined);});
   const reply=new Promise((_,reject)=>{respond=()=>reject({status,data:{retry_after_ms:250},headers:{'retry-after':'1'}});});
   const client={functions:{invoke:()=>{writes++;start();return reply;}}};
   const request=options=>dailyMessageRequest(client,{set:fn=>{expire=fn;return 1;},clear:()=>{}},options);
   const verify=async()=>{reads++;return {state:'FIRST_SHINKA_DEPENDENCY',completionReady:false,profile:{id:'synthetic-profile'},preferences:null};};
   const host=document.createElement('div');document.body.append(host);const root=createRoot(host);
   const retry=()=>button(host,'Retry');
   const setup={now:clock.now,set:clock.timers.set,clear:clock.timers.clear};
   let disposed=false;const dispose=()=>{if(!disposed){disposed=true;if(writes)respond();root.unmount();host.remove();}};
   context.cleanup?.(dispose);
   try {
    root.render(h(FirstShinka,{language:'en',request,verify,clock:setup,onReady:()=>{throw new Error('UNVERIFIED_PREPARATION');}}));
    await started;expire();await waitForFixture(()=>reads===1&&retry(),host,context);
    respond();await waitForFixture(()=>retry()?.disabled,host,context);
    await clock.advance(999);check(reads===1&&retry().disabled&&writes===1,'late Retry-After was shortened');
    await clock.advance(1);await waitForFixture(()=>reads===2&&retry()&&!retry().disabled,host,context);
    check(writes===1,'late throttle replayed an assignment');
   } finally {dispose();}
  }
 })],
 ['OV01','Onboarding has no language toggle; actual locale preference input rerenders without losing typed values',async(context={})=>{
  await auditScreen('AUTHENTICATED_PROFILE_REQUIRED',async(f,host,wait,turn)=>{
   check(!button(host,'TR')&&!button(host,'EN'),'manual language control');input(host,'birth_date','1980-02-01');await selectFixtureBirthTime(host.ownerDocument,'07:30',context);await turn();
   f.locale('tr');await wait(()=>host.querySelector('main[lang=tr]'));
   check(host.querySelector('#birth_date').value==='1980-02-01'&&host.querySelector('#birth_time').value==='07:30');
   f.locale('en');await wait(()=>host.querySelector('main[lang=en]'));check(!button(host,'TR')&&!button(host,'EN'));
  },context);
 }],
 ['OV02','DOB-only real form/service/native backend -> Skip -> transient error -> Retry -> verified daily; no provider or consent',async(context={})=>{
  const backend=await closureFixture();backend.state.mode='network';
  await auditScreen('AUTHENTICATED_PROFILE_REQUIRED',async(f,host,wait,turn)=>{
   host.ownerDocument.querySelector('[data-time-open]').click();await wait(()=>host.ownerDocument.querySelector('[data-time-dialog]'));host.ownerDocument.querySelector('[data-time-cancel]').click();await wait(()=>!host.ownerDocument.querySelector('[data-time-dialog]'));
   host.querySelector('#birthplace').focus();host.querySelector('#birth_date').focus();input(host,'birth_date','1980-02-01');await turn();
   button(host,'Continue').click();await wait(()=>state(host)==='AUTHENTICATED_CYCLE_STEP');
   const profile=backend.rows.user_profile[0];check(profile.birth_time===null&&BIRTHPLACE_FIELDS.every(k=>profile[k]===null));
   button(host,'Skip for now').click();await wait(()=>host.querySelector('[data-daily-state=failure]'));
   check(backend.rows.user_daily_message.length===0&&!f.transitions.some(t=>t.next==='ACTIVE_EXISTING_USER'));
   backend.state.mode='normal';const retry=button(host,'Retry');retry.click();retry.click();
   await wait(()=>f.transitions.some(t=>t.next==='ACTIVE_EXISTING_USER'));
   check(backend.state.dailyCalls===2&&backend.rows.user_daily_message.length===1&&backend.rows.user_health_consent.length===0&&backend.providerConstructions()===0);
   const id=backend.rows.user_daily_message[0].id;check((await backend.daily()).daily.id===id&&backend.rows.user_daily_message.length===1);
  },context,{request:backend.request,props:{dailyRequest:backend.daily}});
 }],
 ['OV03','Saved NULL name goes straight to ON-04 and preparation waits for daily readback within the same session',async(context={})=>{
  const backend=await closureFixture();let resolve;const gate=new Promise(r=>{resolve=r;});let dailyCalls=0,auth=0,started=false;
  context.cleanup?.(()=>resolve());
  const dailyRequest=async()=>{dailyCalls++;const result=await backend.daily();if(dailyCalls===1){started=true;await gate;}return result;};
  await auditScreen('AUTHENTICATED_PROFILE_REQUIRED',async(f,host,wait,turn)=>{
   input(host,'birth_date','1990-01-01');await selectFixtureBirthTime(host.ownerDocument,'23:59',context);await turn();
   check(host.querySelector('[data-onboarding-back]:disabled')&&!host.querySelector('#display_name,[data-provider]')&&f.calls.length===0,'saved profile must start at ON-04');
   button(host,'Continue').click();await wait(()=>host.querySelector('#period_start_date'));button(host,'Skip for now').click();while(!started)await turn();
   check(state(host)==='FIRST_SHINKA_DEPENDENCY'&&!host.querySelector('[data-onboarding-back],[data-provider]'),'preparation must stay pending');
   resolve();await wait(()=>f.transitions.some(t=>t.next==='ACTIVE_EXISTING_USER'));
   check(auth===0&&dailyCalls===1&&backend.rows.user_daily_message.length===1,'verified daily must advance once');
  },context,{profile:{display_name:null},request:backend.request,props:{authenticate:async()=>{auth++;},dailyRequest}});
 }],
 ['OV04','Picker-only birth time validates partial selections, preserves Cancel and clears with two empty choices',async(context={})=>{
  await auditScreen('AUTHENTICATED_PROFILE_REQUIRED',async(f,host,wait,turn)=>{
   input(host,'birth_date','1990-01-01');await turn();
   const doc=host.ownerDocument, trigger=host.querySelector('#birth_time');
   check(trigger.tagName==='BUTTON'&&trigger.getAttribute('aria-haspopup')==='dialog','no editable time input');
   trigger.querySelector('svg').dispatchEvent(new doc.defaultView.MouseEvent('click',{bubbles:true}));
   await wait(()=>doc.querySelector('[data-time-dialog][open]'));
   check(!doc.querySelector('[data-time-dialog] input,[data-time-dialog] textarea,[data-time-dialog] [contenteditable]'));
   for(const [name,n] of Object.entries({hour:24,minute:60})){
     const options=[...doc.querySelector(`[data-time-dialog] [name=${name}]`).options];
     check(options.length===n+1&&options.slice(1).every((option,index)=>option.value===String(index).padStart(2,'0')));
   }
   doc.querySelector('[data-time-cancel]').click();await wait(()=>!doc.querySelector('[data-time-dialog]'));
   await selectFixtureBirthTime(host.ownerDocument,'23:59',context);await turn();host.ownerDocument.querySelector('[data-time-open]').click();await wait(()=>host.ownerDocument.querySelector('[data-time-dialog]'));
   host.ownerDocument.querySelector('[name=hour]').value='00';host.ownerDocument.querySelector('[data-time-cancel]').click();await wait(()=>!host.ownerDocument.querySelector('[data-time-dialog]'));check(host.querySelector('#birth_time').value==='23:59','cancel overwrote');
   host.ownerDocument.querySelector('[data-time-open]').click();await wait(()=>host.ownerDocument.querySelector('[data-time-dialog]'));host.ownerDocument.querySelector('[name=hour]').value='00';host.ownerDocument.querySelector('[name=minute]').value='00';host.ownerDocument.querySelector('[data-time-set]').click();await wait(()=>!host.ownerDocument.querySelector('[data-time-dialog]'));check(host.querySelector('#birth_time').value==='00:00');
   host.ownerDocument.querySelector('[data-time-open]').click();await wait(()=>host.ownerDocument.querySelector('[data-time-dialog]'));check(!host.ownerDocument.querySelector('[data-time-clear]'));host.ownerDocument.querySelector('[name=hour]').value='';host.ownerDocument.querySelector('[name=minute]').value='';host.ownerDocument.querySelector('[data-time-set]').click();await wait(()=>!host.ownerDocument.querySelector('[data-time-dialog]'));check(host.querySelector('#birth_time').value==='');
   host.ownerDocument.querySelector('[data-time-open]').click();await wait(()=>host.ownerDocument.querySelector('[data-time-dialog]'));host.ownerDocument.querySelector('[name=hour]').value='12';host.ownerDocument.querySelector('[data-time-set]').click();await wait(()=>host.ownerDocument.querySelector('#time-selection-error'));check(host.querySelector('#birth_time').value==='','partial time was accepted');
   host.ownerDocument.querySelector('[name=hour]').value='';host.ownerDocument.querySelector('[name=minute]').value='30';host.ownerDocument.querySelector('[data-time-set]').click();await turn();check(!!host.ownerDocument.querySelector('#time-selection-error')&&host.querySelector('#birth_time').value==='','minute without hour was accepted');
   host.ownerDocument.querySelector('[data-time-cancel]').click();await wait(()=>!host.ownerDocument.querySelector('[data-time-dialog]'));input(host,'birthplace','Ka');await turn();button(host,'Continue').click();await wait(()=>host.querySelector('#birthplace-error'));
   host.querySelector('[data-place-clear]').click();await turn();button(host,'Continue').click();await wait(()=>state(host)==='AUTHENTICATED_CYCLE_STEP');check(f.backend.rows.user_profile[0].birth_time===null);
  },context);
 }],
 ['OV05','App time picker fits 320px/200% text and reduced height, scroll exposes all actions, focus and Escape close only layer',async(context={})=>{
  for(const language of ['en','tr'])await onboardingProbe('AUTHENTICATED_PROFILE_REQUIRED',320,async(doc,win)=>{
   doc.documentElement.style.fontSize='32px';doc.querySelector('[data-time-open]').click();await waitForFixture(()=>doc.querySelector('dialog[open]'),doc.body,context);
   const dialog=doc.querySelector('dialog'),rect=dialog.getBoundingClientRect();check(rect.left>=0&&rect.right<=321&&dialog.scrollWidth<=dialog.clientWidth+1,'picker overflow');
   check(!dialog.querySelector('[data-time-clear]'));
   for(const key of ['set','cancel']){const el=dialog.querySelector(`[data-time-${key}]`);el.scrollIntoView({block:'nearest'});const r=el.getBoundingClientRect();check(r.left>=rect.left&&r.right<=rect.right+1&&r.top>=rect.top&&r.bottom<=rect.bottom+1&&r.height>=44,`${key} clipped`);}
   dialog.dispatchEvent(new win.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));await waitForFixture(()=>!doc.querySelector('dialog'),doc.body,context);await testEventTurn(context.signal);
   check(doc.querySelector('#birth_time').value===''&&state(doc)==='AUTHENTICATED_PROFILE_REQUIRED','Escape changed form');
   check(doc.activeElement===doc.querySelector('[data-time-open]'),'Escape focus not restored');
  },{language,probeHeight:400},context);
 }],
 ['OV06','Account replacement during actual daily request ignores old response and delivers only the current owner readback',async(context={})=>{
  const a=await closureFixture('ownerA'),b=await closureFixture('ownerB');await a.request('saveProfile',auditProfile);await b.request('saveProfile',auditProfile);
  const host=document.createElement('div');document.body.append(host);const root=createRoot(host),seen=[];
  let release=(_value=undefined)=>{},started=false;const gate=new Promise(r=>{release=r;});
  const old=async()=>{const result=await a.daily();started=true;await gate;return result;};
  let disposed=false;const dispose=()=>{if(disposed)return;disposed=true;root.unmount();host.remove();};context.cleanup?.(dispose);
  try{
   root.render(h(FirstShinka,{key:'ownerA',language:'en',request:old,onReady:result=>seen.push(result.daily.user_id)}));
   while(!started)await testEventTurn(context.signal);
   root.render(h(FirstShinka,{key:'ownerB',language:'en',request:b.daily,onReady:result=>seen.push(result.daily.user_id)}));
   await waitForFixture(()=>seen.length===1,host,context);release();await testEventTurn(context.signal);await testEventTurn(context.signal);
   check(seen.join()==='ownerB'&&a.rows.user_daily_message.length===1&&b.rows.user_daily_message.length===1,'old account navigated or backend write assumed cancelled');
  }finally{release();dispose();}
 }],
];