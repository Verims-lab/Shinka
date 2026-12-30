import { handleCalendarRequest } from '../../../base44/shared/calendarOperation.js';
import { createCalendarClient } from '../../../base44/shared/nativeCalendarClient.js';
import { createCalendarReadContext } from '../../../base44/shared/calendarReadContext.js';
import { TERMS_URL } from '../../../base44/shared/termsAcceptance.js';
import { calendarRequest } from '@/services/calendarService';
import { nativeFixture } from './nativeFixture';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import Calendar from '@/pages/Calendar';
import { calendarFixture } from './calendarFixture';
import { check } from './dataModelTests';
import { calendarCopy } from '@/foundation/i18n/calendarCopy';
const pause = () => new Promise(resolve => setTimeout(resolve, 30));
async function until(predicate, stage = '', attempts = 80) { for(let i=0;i<attempts;i++){if(predicate())return;await pause();}throw new Error('CALENDAR_UI_TIMEOUT'+(stage?' '+stage:'')); }
async function probe(run) {
  const host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;width:360px';document.body.appendChild(host);
  const root=createRoot(host);try{await run(root,host);}finally{root.unmount();host.remove();}
}
const button=(host,text)=>[...host.querySelectorAll('button')].find(row=>row.textContent===text);
const day=(host,date)=>host.querySelector(`[data-calendar-date="${date}"]`);
const choose=async(host,date)=>{day(host,date).click();await pause();};
const loading = host => !!host.querySelector('[data-calendar-loading]');
const cooling = host => !!host.querySelector('[data-calendar-cooldown]');
const pull = host => {
  const target = host.querySelector('main h1');
  window.scrollTo(0, 0);
  for (const [type,y] of [['touchstart',10],['touchmove',100],['touchend',100]]) {
    const event = new Event(String(type),{bubbles:true});
    Object.defineProperty(event,'touches',{value:type==='touchend'?[]:[{clientX:20,clientY:y}]});
    target.dispatchEvent(event);
  }
};
const refresh = host => {
  if (CSS.supports('overscroll-behavior-y', 'contain')) pull(host);
  else {
    // Use the production reconnect read when this engine cannot pull to refresh.
    window.dispatchEvent(new Event('offline'));
    window.dispatchEvent(new Event('online'));
  }
};
const ordinary = (host, reloadExpected = false) => {
  const reload = host.querySelector('[data-calendar-reload]');
  check(!!reload === reloadExpected, 'unexpected calendar reload visibility');
  const baseView = reload ? host.cloneNode(true) : host;
  if (reload) baseView.querySelector('[data-calendar-reload]').remove();
  const text = baseView.textContent;
  check(!host.querySelector('[data-calendar-refresh],[data-calendar-feedback=refresh]') && !/Takvimi yenile\b|Reload calendar|Refresh calendar|Takvim (güncelleniyor|henüz yenilenemedi)|Updating the calendar|calendar couldn’t refresh/i.test(text),'legacy refresh UI');
  const labels = [...host.querySelectorAll('[aria-label],[title]')].map(node => [node.getAttribute('aria-label'),node.getAttribute('title')].join(' '));
  const technical = /Durumu kontrol et|Aynı işleme devam et|Önceki (takvim )?işlem|Yeni kayıt işlemleri bekliyor|Check status|Continue the same change|Previous (calendar )?change|New changes are paused|Deletion status|Silme durumu|Son doğrulanan|Takvimdeki güncellemeler kontrol ediliyor|last verified view|Checking for updates to this calendar view/i;
  check(!technical.test([host.textContent,...labels].join(' '))&&!host.querySelector('[data-calendar-check],[data-calendar-continue],[data-calendar-recovery]'),'technical Calendar UI is exposed');
};
/** @type {import('./testTypes').FoundationTest[]} */
export const CALENDAR_UI_TESTS = [
 ['CU22','A fresh app completes an existing-grant pending result with only its receipt, including another month',async()=>probe(async(root,host)=>{
   const f=nativeFixture(),calls=[];
   f.tables.UserTermsAcceptance.push({id:'terms',user_id:'ownerA',terms_version:'fixture',status:'ACCEPTED',
     document_url:TERMS_URL,intent_id:crypto.randomUUID(),accepted_at:f.now().toISOString()});
   const request=async(action,body)=>{
     const {calendarOperation}=await import('../../../base44/shared/calendarOperation.js');
     calls.push({action,...body});
     return calendarOperation(createCalendarClient(f.raw(),null,()=> 'fixture'),{timezone:'Europe/Istanbul',action,...body},{native:true,now:f.now});
   };
   const intent={action_id:crypto.randomUUID(),revision:(await request('read',{})).revision};
   f.once('after',c=>c.name==='UserPeriodRecord'&&c.method==='create');
   await request('add',{...intent,date:'2026-09-27'}).then(()=>check(false),e=>check(e.message==='SYNTHETIC_LOST_RESPONSE'));
   const period=f.tables.UserPeriodRecord[0];
   calls.length=0;
   root.render(createElement(Calendar,{language:'en',request}));
   await until(()=>day(host,'2026-10-01')&&host.querySelector('[data-calendar-feedback=success]'),'app recovery');
   check(calls.map(c=>c.action).join()==='read,finalize,read'&&calls[1].action_id===intent.action_id);
   check(f.tables.UserCalendarAction[0].status==='APPLIED'&&f.tables.UserPeriodRecord.length===1&&period.id===f.tables.UserPeriodRecord[0].id);
   check(f.state.calls.filter(c=>c.name==='UserPeriodRecord'&&c.method!=='filter').length===1);ordinary(host);
 })],
 ['CU21','First grant survives a real handler readback 429 and reopens with one applied native period',async()=>probe(async(root,host)=>{
   const f=nativeFixture({granted:false}),calls=[],logs=[];
   f.state.time='2026-12-30T20:52:00Z';
   f.tables.UserTermsAcceptance.push({id:'terms',user_id:'ownerA',terms_version:'fixture',status:'ACCEPTED',
     document_url:TERMS_URL,intent_id:crypto.randomUUID(),accepted_at:f.now().toISOString()});
   const client={functions:{invoke:async(_name,body)=>{
     calls.push(body);
     let time=0;
     const reads=createCalendarReadContext({now:()=>time,sleep:async ms=>{time+=ms;},emit:(event,data)=>logs.push([event,data])});
     f.state.before=c=>{
       if(body.action==='add'&&f.tables.UserPeriodRecord.length&&c.name==='UserHealthConsent'&&c.method==='filter')
         throw {response:{status:429,headers:{'retry-after':'1'}}};
     };
     const response=await handleCalendarRequest(new Request('https://fixture.invalid/calendar',{method:'POST',body:JSON.stringify(body)}),
       ()=>createCalendarClient(f.raw(),reads,()=> 'fixture'),{native:true,now:f.now,reads});
     const data=await response.json();
     if(!response.ok)throw {response:{status:response.status,data,headers:response.headers}};
     return {data};
   }}};
   const request=(action,body,options)=>calendarRequest(action,body,client,undefined,options);
   const open=async key=>{
     root.render(createElement(Calendar,{key,language:'tr',request}));
     await until(()=>host.querySelector('[data-calendar-root]')&&day(host,'2026-12-25')&&!loading(host),'calendar ready');
   };
   await open('first');await choose(host,'2026-12-25');
   const add=host.querySelector('[data-calendar-add]');
   check(add.disabled&&calls.length===1);
   host.querySelector('input[type=checkbox]').click();await pause();
   check(!add.disabled);add.click();add.click();
   await until(()=>logs.some(([,m])=>m.httpStatus===429&&m.failedStage==='CALENDAR_READBACK'&&m.periodWrite==='ACKNOWLEDGED'),'post-write 429');
   const [receipt]=f.tables.UserCalendarAction,[period]=f.tables.UserPeriodRecord;
   check(receipt.status==='PENDING'&&period.period_start_date==='2026-12-25'&&!host.querySelector('[data-calendar-feedback=success]'));
   await until(()=>host.querySelector('[data-calendar-feedback=success]'),'persisted period left PENDING after 429',280);
   check(receipt.status==='APPLIED'&&!!receipt.result_revision&&calls.filter(c=>c.action==='add').length===1);
   check(calls.slice(1).every(c=>c.action_id===receipt.action_id&&c.revision===receipt.base_revision));
   root.render(null);await until(()=>!host.firstChild);await open('reopen');await choose(host,'2026-12-25');
   check(host.querySelector('[data-calendar-move]')&&f.tables.UserPeriodRecord[0].id===period.id,'reopened native start missing');
   check(['UserHealthConsent','UserHealthConsentEvent','UserPeriodRecord','UserCalendarAction'].every(n=>f.tables[n].length===1));
   check(f.state.calls.filter(c=>c.name==='UserPeriodRecord'&&c.method!=='filter').length===1);
   ordinary(host);
 })],
 ['CU18','An uncertain first save gets at most two read-only checks; a saved period is never replayed',async()=>probe(async(root,host)=>{
   const f=nativeFixture(),calls=[];
   f.once('after',call=>call.name==='UserPeriodRecord'&&call.method==='create');
   const request=async(action,body)=>{
     calls.push({action,...body});
     if(action==='add'){
       try{await f.cal({action,...body});}catch(error){
         if(error.message!=='SYNTHETIC_LOST_RESPONSE')throw error;
         throw {code:'RATE_LIMITED',retryAfterMs:300};
       }
       throw new Error('expected lost reply');
     }
     return f.cal({action,...body});
   };
   root.render(createElement(Calendar,{language:'tr',request}));
   await until(()=>day(host,'2026-10-01'));
   await choose(host,'2026-10-01');host.querySelector('[data-calendar-add]').click();
   await until(()=>host.querySelector('[data-calendar-feedback=pending]'),'saving indicator');
   const count=calls.length;await new Promise(resolve=>setTimeout(resolve,200));check(calls.length===count,'Retry-After ignored');
   await until(()=>calls.length>=4&&host.querySelector('[data-calendar-feedback=failed]'),'two read-only checks',260);
   const receipt=f.tables.UserCalendarAction[0];
   check(calls.map(x=>x.action).join()==='read,add,read,read','unexpected replay or extra verification');
   check(calls.slice(1).every(x=>x.action_id===receipt.action_id&&x.revision===receipt.base_revision));
   check(receipt.status==='PENDING'&&f.tables.UserPeriodRecord.length===1&&!host.querySelector('[data-calendar-feedback=success]'));
   check(!host.querySelector('[data-calendar-retry-entry]')&&!/Tekrar deneyin/.test(host.textContent));
   check(f.state.calls.filter(x=>x.name==='UserPeriodRecord'&&x.method!=='filter').length===1);
 })],
 ['CU17','Uncertain responses show one simple notice after two read-only checks in TR and EN',async()=>probe(async(root,host)=>{
   for(const language of ['tr','en']){
     const f=nativeFixture(),calls=[];
     const request=async(action,body)=>{calls.push({action,...body});if(action==='add')throw {code:'NETWORK'};return f.cal({action,...body});};
     root.render(createElement(Calendar,{key:language,language,request}));
     await until(()=>host.querySelector('[data-calendar-root]')?.lang===language&&day(host,'2026-10-19'));
     await choose(host,'2026-10-19');host.querySelector('[data-calendar-add]').click();
     await until(()=>host.querySelector('[data-calendar-feedback=failed]'),'two checks',260);
     check(host.querySelector('[data-calendar-feedback=failed]').textContent===calendarCopy('entryUnconfirmed',language));
     check(calls.map(x=>x.action).join()==='read,add,read,read','unexpected request');
     check(!host.querySelector('[data-calendar-retry-entry],[data-calendar-add],[data-calendar-feedback=success]'));
     check(!f.tables.UserPeriodRecord.length&&!f.tables.UserCalendarAction.length,'unexpected write');ordinary(host);
   }
 })],
 ['CU19','A 429 during automatic verification honors the full Retry-After before the second and final read',async()=>probe(async(root,host)=>{
   const f=nativeFixture(),calls=[];let checked=0;
   const request=async(action,body)=>{
     calls.push({action,at:performance.now()});
     if(action==='add')throw {code:'NETWORK'};
     if(body.action_id && ++checked===1)throw {code:'RATE_LIMITED',retryAfterMs:2600};
     return f.cal({action,...body});
   };
   root.render(createElement(Calendar,{language:'en',request}));
   await until(()=>day(host,'2026-10-19'));await choose(host,'2026-10-19');host.querySelector('[data-calendar-add]').click();
   await until(()=>checked===1,'first check',160);
   await until(()=>host.querySelector('[data-calendar-feedback=failed]'),'second check',300);
   check(checked===2&&calls.map(row=>row.action).join()==='read,add,read,read');
   check(calls[3].at-calls[2].at>=2600,'Retry-After was shortened');
   check(!host.querySelector('[data-calendar-retry-entry],[data-calendar-feedback=success]')&&!f.tables.UserPeriodRecord.length);
 })],
 ['CU20','A proven admission 429 remains write-locked until a fresh read, then the normal save is available',async()=>probe(async(root,host)=>{
   const f=nativeFixture(),calls=[];let first=true;
   const request=async(action,body)=>{
     calls.push({action,...body});
     if(action==='add'&&first){first=false;throw {code:'RATE_LIMITED',retryAfterMs:350,diagnostic:{code:'RATE_LIMITED',httpStatus:429,stage:'CALENDAR_ADMISSION'}};}
     return f.cal({action,...body});
   };
   root.render(createElement(Calendar,{language:'en',request}));
   await until(()=>day(host,'2026-10-19'));await choose(host,'2026-10-19');host.querySelector('[data-calendar-add]').click();
   await until(()=>host.querySelector('[data-calendar-feedback=failed]'));
   check(cooling(host)&&!host.querySelector('[data-calendar-add],[data-calendar-retry-entry]'),'admission feedback or cooldown');
   const count=calls.length;await until(()=>!cooling(host));check(calls.length===count,'cooldown issued work');
   refresh(host);await until(()=>calls.length>=3&&!loading(host));
   check(calls[2].action==='read'&&calls[2].action_id===calls[1].action_id,'fresh read changed intent');
   await until(()=>host.querySelector('[data-calendar-add]')?.disabled===false,'save after verified read');
   host.querySelector('[data-calendar-add]').click();await until(()=>host.querySelector('[data-calendar-feedback=success]'));
   check(f.tables.UserPeriodRecord.length===1&&f.tables.UserCalendarAction[0].status==='APPLIED','save result');
 })],
 ['CU16','TR/EN verified save and stale refresh show separate feedback without announcing old data as current',async()=>probe(async(root,host)=>{
   for(const language of ['tr','en']){
     const f=nativeFixture();f.state.time='2026-12-01T12:00:00Z';
     let fail=false,writes=0;
     const request=async(action,body)=>{
       if(action==='read'&&fail){fail=false;throw{code:'NETWORK'};}
       if(action!=='read')writes++;
       return f.cal({action,...body,month:body.month||'2026-12'});
     };
     root.render(createElement(Calendar,{key:language,language,request}));
     await until(()=>day(host,'2026-12-01'));
     await choose(host,'2026-12-01');host.querySelector('[data-calendar-add]').click();
     await until(()=>host.querySelector('[data-calendar-feedback=success]'));
     check(writes===1&&f.tables.UserCalendarAction[0].status==='APPLIED');
     fail=true;refresh(host);
     await until(()=>host.querySelector('[data-calendar-stale]:not([data-calendar-loading])'));
     check(!host.querySelector('[data-calendar-feedback=refresh],[data-calendar-feedback=success],[data-calendar-blocked],[data-calendar-error]'));
     check(host.querySelector('[data-refresh-control]').textContent.trim()===''&&host.querySelector('[data-calendar-root]').getAttribute('data-calendar-stale')==='true');
     await choose(host,'2026-12-01');check(host.querySelector('[data-calendar-add]')?.disabled!==false&&f.tables.UserPeriodRecord.length===1);
     check(day(host,'2026-12-01').dataset.start==='true' && !day(host,'2026-12-01').disabled);
     fail=true;host.querySelector('button[aria-label="'+(language==='tr'?'Önceki ay':'Previous month')+'"]').click();
     await until(()=>host.querySelector('[data-calendar-month="2026-11"]')&&host.querySelector('[data-calendar-view=failed]'));
     check(host.querySelector('[data-calendar-placeholder-date="2026-11-01"]')&&
       !host.querySelector('[data-calendar-date],[data-calendar-start-marker],[data-predicted=true],[data-calendar-save]')&&
       f.tables.UserPeriodRecord.length===1&&writes===1,'failed month read leaked the previous month or changed its record');
     ordinary(host, true);
     check(host.querySelector('[data-calendar-view=failed]').textContent.trim()===calendarCopy('monthLoadFailed',language));
     button(host,calendarCopy('reloadCalendar',language)).click();
     await until(()=>day(host,'2026-11-01')&&!host.querySelector('[data-calendar-reload],[data-calendar-feedback=refresh]'));
     check(!host.querySelector('[data-calendar-feedback=success]')&&writes===1);
     await choose(host,'2026-11-11');host.querySelector('[data-calendar-add]').click();
     await until(()=>host.querySelector('[data-calendar-feedback=success]'));
     check(writes===2&&f.tables.UserPeriodRecord.length===2);
     ordinary(host);
   }
 })],
 ['CU14','TR/EN empty Calendar consent is unchecked, survives date/month selection and persists once only through explicit save',async()=>probe(async(root,host)=>{
   for(const language of ['tr','en']){
     const f=nativeFixture({granted:false});let writes=0;
     root.render(createElement(Calendar,{key:language,language,request:(action,body)=>{if(action!=='read')writes++;return f.cal({action,...body});}}));
     await until(()=>host.querySelector('[data-calendar-root]')?.getAttribute('lang')===language&&day(host,'2026-10-19'));
     const intro=language==='tr'?'Döngüne dair daha kişisel yorumlar için son regl başlangıç tarihini ekleyebilirsin.':'For more personalized insights into your cycle, you can add the start date of your last period.';
     check(host.querySelector('[data-calendar-empty-intro]')?.textContent===intro,'empty introduction is missing');
     check(host.querySelectorAll('input[type=checkbox]').length===1&&!host.querySelector('input[type=checkbox]').checked&&!host.querySelector('[data-calendar-add]'));
     host.querySelector('input[type=checkbox]').click();await pause();check(host.querySelector('input[type=checkbox]').checked&&!writes&&!f.tables.UserHealthConsent.length&&!f.tables.UserHealthConsentEvent.length);
     host.querySelector('button[aria-label="'+(language==='tr'?'Önceki ay':'Previous month')+'"]').click();await until(()=>day(host,'2026-09-19')&&host.querySelector('[data-calendar-empty-intro]'));
     check(host.querySelector('input[type=checkbox]').checked,'safe month inspection lost consent intent');
     await choose(host,'2026-09-19');check(!host.querySelector('[data-calendar-empty-intro]')&&host.querySelectorAll('input[type=checkbox]').length===1&&host.querySelector('input[type=checkbox]').checked&&!host.querySelector('[data-calendar-add]').disabled);
     await choose(host,'2026-09-18');check(host.querySelector('input[type=checkbox]').checked&&!writes);
     host.querySelector('input[type=checkbox]').click();await pause();check(host.querySelector('[data-calendar-add]').disabled);host.querySelector('input[type=checkbox]').click();await pause();host.querySelector('[data-calendar-add]').click();
     await until(()=>host.textContent.includes(language==='tr'?'Kaydedildi':'Saved'));
     check(writes===1&&f.tables.UserPeriodRecord.length===1&&f.tables.UserHealthConsent.length===1&&f.tables.UserHealthConsentEvent.length===1&&!host.querySelector('input[type=checkbox],[data-calendar-empty-intro]'));
     const granted=nativeFixture(),events=JSON.stringify(granted.tables.UserHealthConsentEvent);
     root.render(createElement(Calendar,{key:language+'-granted',language,request:(action,body)=>granted.cal({action,...body})}));await until(()=>host.querySelector('[data-calendar-empty-intro]')&&day(host,'2026-10-19'));
     check(!host.querySelector('input[type=checkbox]'),'verified GRANTED consent requested again');await choose(host,'2026-10-19');check(!host.querySelector('input[type=checkbox]')&&!host.querySelector('[data-calendar-add]').disabled);host.querySelector('[data-calendar-add]').click();
     await until(()=>granted.tables.UserPeriodRecord.length===1&&host.querySelector('[data-calendar-move]'));check(JSON.stringify(granted.tables.UserHealthConsentEvent)===events&&granted.tables.UserHealthConsent.length===1,'existing consent was duplicated');
   }
 })],
 ['CU15','Calendar intro uses whole-history server evidence and yields to withdrawal, pending receipts, restrictions and unverified reads',async()=>probe(async(root,host)=>{
   const existing=nativeFixture();await existing.change('add',{date:'2026-10-01'});
   root.render(createElement(Calendar,{key:'existing',language:'en',request:(action,body)=>existing.cal({action,...body,month:body.month||'2026-11'})}));await until(()=>day(host,'2026-11-01'));check(!host.querySelector('[data-calendar-empty-intro],input[type=checkbox]'),'empty month was mistaken for empty history');
   for(const [key,extra]of /** @type {[string, {hasPeriods?:boolean, writable?:boolean}][]} */ ([['unverified',{hasPeriods:undefined}],['blocked',{writable:false}]])){
     const f=nativeFixture({granted:false});root.render(createElement(Calendar,{key,language:'en',request:async(action,body)=>({...await f.cal({action,...body}),...extra})}));await until(()=>day(host,'2026-10-19')&&!day(host,'2026-11-01'));await pause();check(!host.querySelector('[data-calendar-empty-intro],input[type=checkbox]'));
   }
   const pending=nativeFixture();pending.once('before',call=>call.name==='UserPeriodRecord'&&call.method==='create');try{await pending.change('add',{date:'2026-10-11'});}catch{/* durable synthetic receipt */}
   root.render(createElement(Calendar,{key:'pending',language:'en',request:(action,body)=>pending.cal({action,...body})}));await until(()=>host.querySelector('[data-calendar-feedback=failed]'));check(!host.querySelector('[data-calendar-empty-intro],input[type=checkbox]')&&!pending.tables.UserPeriodRecord.length&&pending.tables.UserCalendarAction[0].status==='PENDING');
   const blocked=nativeFixture();blocked.state.time='2026-10-21T12:00:00Z';blocked.tables.UserHealthConsent[0].consent_status='WITHDRAWN';blocked.tables.UserHealthConsent[0].withdrawn_at='2026-10-20T13:00:00Z';
   blocked.tables.UserHealthConsentEvent.push({id:'withdrawal',user_id:'ownerA',event_type:'WITHDRAWN',consent_version:blocked.tables.UserHealthConsent[0].consent_version,occurred_at:'2026-10-20T13:00:00Z'});
   blocked.tables.HealthDataDeletionJob.push({id:'deletion',user_id:'ownerA',job_status:'PENDING',protection_event_id:'withdrawal',requested_at:'2026-10-20T13:00:00Z',retry_count:0});
   root.render(createElement(Calendar,{key:'withdrawal-job',language:'en',request:(action,body)=>blocked.cal({action,...body})}));await until(()=>host.querySelector('[data-calendar-error=HEALTH_DELETION_PENDING]'));check(!host.querySelector('[data-calendar-empty-intro],input[type=checkbox]')&&blocked.tables.UserHealthConsent[0].consent_status==='WITHDRAWN'&&blocked.tables.UserHealthConsentEvent.length===2&&!blocked.tables.UserPeriodRecord.length);
   const withdrawn=nativeFixture({granted:false});let denied=false;
   const request=(action,body)=>{if(denied)throw{code:'HEALTH_DELETION_PENDING'};return withdrawn.cal({action,...body});};
   root.render(createElement(Calendar,{key:'withdrawn',language:'en',request}));await until(()=>host.querySelector('[data-calendar-empty-intro]'));host.querySelector('input[type=checkbox]').click();await pause();check(host.querySelector('input[type=checkbox]').checked);
   denied=true;window.dispatchEvent(new Event('shinka-health-access-changed'));await until(()=>host.querySelector('[data-calendar-error=HEALTH_DELETION_PENDING]'));check(!host.querySelector('[data-calendar-empty-intro],input[type=checkbox],[data-calendar-selection]')&&!withdrawn.tables.UserHealthConsent.length&&!withdrawn.tables.UserHealthConsentEvent.length);
   denied=false;window.dispatchEvent(new Event('shinka-health-access-changed'));await until(()=>host.querySelector('[data-calendar-empty-intro]'));check(!host.querySelector('input[type=checkbox]').checked,'privacy invalidation retained consent intent');
 })],
 ['CU13','TR/EN Calendar omits redundant absence messages while retaining consent, date restrictions and confirmed saving feedback',async()=>probe(async(root,host)=>{
   for(const language of ['tr','en']){
     const f=nativeFixture();let writes=0;
     root.render(createElement(Calendar,{key:language,language,request:(action,body)=>{if(action!=='read')writes++;return f.cal({action,...body});}}));
     await until(()=>host.querySelector('[data-calendar-root]')?.getAttribute('lang')===language&&day(host,'2026-10-19'));
     check(host.querySelector('[data-calendar-selection-hint]').textContent===(language==='tr'?'Döngüne dair daha kişisel yorumlar için son regl başlangıç tarihini ekleyebilirsin.':'For more personalized insights into your cycle, you can add the start date of your last period.'),'empty calendar must use the approved introduction');
     await choose(host,'2026-10-19');
     const details=host.querySelector('[data-calendar-selection]'),status=details.querySelector('[data-calendar-day-status]');
     check(status.hidden&&!status.textContent,'unrecorded date must not display an absence message');
     check(details.textContent===details.querySelector('h3').textContent+(language==='tr'?'Regl başlangıcı olarak kaydet':'Save as period start'),'eligible day must show only its heading and save action');
     check([...day(host,'2026-10-19').getAttribute('aria-describedby').split(' ')].every(id=>host.querySelector('#'+id)),'selected day has a dangling description');
     check(!host.querySelector('[data-calendar-add]').disabled&&writes===0);
     await choose(host,'2026-10-21');check(host.querySelector('[data-calendar-day-status]').textContent.includes(language==='tr'?'Gelecek':'Future')&&!host.querySelector('[data-calendar-add]')&&writes===0);
     await choose(host,'2026-10-19');host.querySelector('[data-calendar-add]').click();await until(()=>host.textContent.includes(language==='tr'?'Kaydedildi':'Saved'));
     check(writes===1&&host.querySelector('[data-calendar-day-status]').textContent===(language==='tr'?'Regl başlangıcı kaydedilmiş':'Period start recorded')&&host.querySelector('[data-calendar-move]')&&host.querySelector('[data-calendar-delete]'));
     await choose(host,'2026-10-20');check(host.querySelector('[data-calendar-day-status]').textContent.includes(language==='tr'?'aralığında':'interval')&&!host.querySelector('[data-calendar-add]'));
     const consent=nativeFixture({granted:false});
     root.render(createElement(Calendar,{key:language+'-consent',language,request:(action,body)=>consent.cal({action,...body})}));
     await until(()=>host.querySelector('[data-calendar-selection-hint]')&&day(host,'2026-10-19'));await choose(host,'2026-10-19');
     check(host.querySelector('input[type=checkbox]')&&!host.querySelector('input[type=checkbox]').checked&&host.querySelector('[data-calendar-add]').disabled&&host.querySelector('[data-calendar-day-status]').textContent.includes(language==='tr'?'rıza':'consent'),'consent information or guard was hidden');
     check(!consent.tables.UserPeriodRecord.length&&!consent.tables.UserCalendarAction.length);
   }
 })],
 ['CU12','PENDING Calendar stays browsable with one ordinary notice and only reads the original action until verified',async()=>probe(async(root,host)=>{
   for(const language of ['tr','en']){
     const f=nativeFixture();f.state.time='2026-11-27T12:00:00Z';f.once('before',x=>x.name==='UserPeriodRecord'&&x.method==='create');try{await f.change('add',{date:'2026-11-11'});}catch{/* intentional isolated pending receipt */}
     const receipt=f.tables.UserCalendarAction[0];
     check(receipt.status==='PENDING'&&!f.tables.UserPeriodRecord.length);
     let hold=false,held=false,release=()=>{};const calls=[];
     const request=async(action,body)=>{calls.push({action,...body});const value=await f.cal({action,...body});if(hold&&action==='read'){hold=false;await new Promise(resolve=>{release=()=>resolve(undefined);held=true;});}return value;};
     try{
       root.render(createElement(Calendar,{key:language,language,request}));
       await until(()=>host.querySelector('[data-calendar-root]')?.getAttribute('lang')===language&&day(host,'2026-11-11'));
       check(!day(host,'2026-11-11').disabled&&host.querySelectorAll('[data-calendar-feedback=failed]').length===1&&!host.querySelector('[data-calendar-selection]'));
       await choose(host,'2026-11-11');check(day(host,'2026-11-11').dataset.start==='false'&&host.querySelector('[data-calendar-day-status]').hidden&&!host.querySelector('[data-calendar-day-status]').textContent);
       hold=true;refresh(host);await until(()=>held&&loading(host));
       await choose(host,'2026-11-15');check(host.querySelector('[data-calendar-selection]').dataset.selectedDate==='2026-11-15'&&!host.querySelector('[data-calendar-add],[data-calendar-move],[data-calendar-delete]'));
       release();await until(()=>!loading(host) && !cooling(host));
       check(calls.every(call=>call.action==='read')&&calls.some(call=>call.action_id===receipt.action_id&&call.revision===receipt.base_revision));
       check(!host.querySelector('[data-calendar-feedback=success]')&&receipt.status==='PENDING'&&!f.tables.UserPeriodRecord.length);
       ordinary(host);
       root.render(createElement(Calendar,{key:language,language,request,active:false}));await pause();root.render(createElement(Calendar,{key:language,language,request,active:true}));await pause();
       check(host.querySelector('[data-calendar-selection]').dataset.selectedDate==='2026-11-15'&&host.querySelectorAll('[data-calendar-feedback=failed]').length===1&&calls.every(call=>call.action==='read'));
       // A separate synthetic actor completes the durable receipt. Calendar only observes.
       await f.cal({action:'resume',action_id:receipt.action_id,revision:receipt.base_revision,month:'2026-11'});
       refresh(host);
       await until(()=>host.querySelector('[data-calendar-feedback=success]'));
       check(calls.every(call=>call.action==='read')&&f.tables.UserPeriodRecord.length===1&&f.tables.UserPeriodRecord[0].period_start_date==='2026-11-11'&&host.querySelector('[data-calendar-selection]').dataset.selectedDate==='2026-11-15');
       ordinary(host);
     }finally{release();}
   }
 })],
 ['CU11','Selected-day actions, accurate intervals, move/month draft and delete confirmation never confuse selection with a saved start',async()=>probe(async(root,host)=>{
   const f=nativeFixture();await f.change('add',{date:'2026-10-01'});let writes=0;
   root.render(createElement(Calendar,{language:'en',request:(action,body)=>{if(action!=='read')writes++;return f.cal({action,...body});}}));
   await until(()=>day(host,'2026-10-01'));check(!host.querySelector('[data-calendar-edit],input[type=date],form'),'dedicated editor appeared');
   check(host.querySelectorAll('[data-calendar-legend] li').length===2,'legend changed');
   await choose(host,'2026-10-20');check(host.querySelector('[data-calendar-selection]').dataset.selectedDate==='2026-10-20'&&!host.querySelector('[data-calendar-add]').disabled&&!writes,'today should be eligible without a write');
   check(day(host,'2026-10-20').dataset.start==='false'&&day(host,'2026-10-20').getAttribute('aria-current')==='date','today was presented as a saved start');
   await choose(host,'2026-10-20');check(!writes,'second selection wrote');
   await choose(host,'2026-10-03');check(host.querySelector('[data-calendar-day-status]').textContent.includes('interval')&&!host.querySelector('[data-calendar-add]'),'derived day presented as a start');
   await choose(host,'2026-10-08');check(host.querySelector('[data-calendar-save]').disabled&&host.querySelector('#calendar-draft-error').textContent.includes('15'),'spacing validation is missing');
   await choose(host,'2026-10-29');check(!day(host,'2026-10-29').disabled&&day(host,'2026-10-29').dataset.predicted==='true'&&day(host,'2026-10-29').dataset.start==='false','future date marker or readability changed');
   check(!host.querySelector('[data-calendar-add]')&&host.querySelector('[data-calendar-day-status]').textContent.includes('estimated'),'future prediction offered as a start');
   await choose(host,'2026-10-01');check(host.querySelector('[data-calendar-day-status]').textContent==='Period start recorded','recorded date status missing');
   const id=f.tables.UserPeriodRecord[0].id;
   host.querySelector('[data-calendar-move]').click();await until(()=>host.querySelector('[data-calendar-save]')?.disabled===true&&document.activeElement===day(host,'2026-10-01'),'move focus and disabled save');
   await choose(host,'2026-10-02');check(day(host,'2026-10-01').dataset.draft==='from'&&day(host,'2026-10-02').dataset.draft==='edit'&&!writes,'choosing a replacement date wrote or lost the draft');
   for(const [label,months] of [['Previous month',['2026-09','2026-08','2026-07','2026-06','2026-05','2026-04','2026-03','2026-02','2026-01','2025-12']],['Next month',['2026-01','2026-02','2026-03','2026-04','2026-05','2026-06','2026-07','2026-08','2026-09','2026-10']]])for(const month of months){host.querySelector(`button[aria-label="${label}"]`).click();await until(()=>day(host,`${month}-01`)&&!host.querySelector('[data-calendar-save]').disabled);check(host.querySelector('[data-calendar-selection]').dataset.selectedDate==='2026-10-02'&&!writes,'month/year lost or wrote move');}
   host.querySelector('[data-calendar-cancel]').click();await until(()=>host.querySelector('[data-calendar-move]')&&!host.querySelector('[data-draft]'),'move cancellation');check(!writes,'cancelling a draft wrote');
   host.querySelector('[data-calendar-move]').click();await pause();await choose(host,'2026-10-02');host.querySelector('[data-calendar-save]').click();host.querySelector('[data-calendar-save]')?.click();
   await until(()=>host.textContent.includes('Saved'));check(writes===1&&f.tables.UserPeriodRecord.length===1&&f.tables.UserPeriodRecord[0].id===id&&f.tables.UserPeriodRecord[0].period_start_date==='2026-10-02','verified move changed the record identity or wrote twice');
   await choose(host,'2026-10-20');host.querySelector('[data-calendar-add]').click();await until(()=>f.tables.UserPeriodRecord.length===2&&host.querySelector('[data-calendar-delete]'));check(writes===2,'adding or opening the delete confirmation wrote an unexpected count');
   host.querySelector('[data-calendar-delete]').click();await until(()=>host.querySelector('dialog'));button(host.querySelector('dialog'),'Cancel').click();await until(()=>!host.querySelector('dialog'));check(writes===2,'adding or opening the delete confirmation wrote an unexpected count');
   host.querySelector('[data-calendar-delete]').click();await until(()=>host.querySelector('dialog'));button(host.querySelector('dialog'),'Delete period start').click();await until(()=>host.textContent.includes('Period start deleted'));check(writes===3&&f.tables.UserPeriodRecord.length===1&&f.tables.UserPeriodRecord[0].id===id&&!host.querySelector('[data-calendar-error]'),'normal delete was not verified exactly once');
 })],
 ['CU10','Unknown delete closes its confirmation and a Calendar read verifies removal without a duplicate delete in TR/EN',async()=>probe(async(root,host)=>{
   for(const language of ['tr','en']){
     const f=nativeFixture();await f.change('add',{date:'2026-10-01'});let first=true,writes=0;
     const request=async(action,body)=>{if(action!=='read'){writes++;if(first){first=false;await f.cal({action,...body});throw {code:'NETWORK'};}}return f.cal({action,...body});};
     root.render(createElement(Calendar,{key:language,language,request}));await until(()=>host.querySelector('[data-calendar-root]')?.getAttribute('lang')===language&&day(host,'2026-10-01'));await choose(host,'2026-10-01');host.querySelector('[data-calendar-delete]').click();await until(()=>host.querySelector('dialog[open]'));
     const label=language==='tr'?'Regl başlangıcını sil':'Delete period start';button(host.querySelector('dialog'),label).click();button(host.querySelector('dialog'),label)?.click();await until(()=>host.querySelector('[data-calendar-feedback=limited]'));
     check(writes===1&&!f.tables.UserPeriodRecord.length&&!host.querySelector('dialog,[data-calendar-delete],[data-calendar-feedback=success]'));
     ordinary(host);pull(host);
     await until(()=>host.querySelector('[data-calendar-feedback=success]'));
     check(writes===1&&host.textContent.includes(language==='tr'?'Regl başlangıcı silindi':'Period start deleted')&&!host.querySelector('[data-calendar-error]'));ordinary(host);
   }
 })],
 ['CU09','TR/EN Calendar read failure is distinct from loading and verified empty; cooldown and offline fence reload',async()=>probe(async(root,host)=>{
   for(const language of ['tr','en']){
     let calls=0,release=()=>{};const f=nativeFixture();
     const request=async(action,body)=>{calls++;check(action==='read');if(calls===1){
       await new Promise(resolve=>{release=()=>resolve(undefined);});
       throw {code:'RATE_LIMITED',retryAfterMs:350,diagnostic:{code:'RATE_LIMITED',httpStatus:429,stage:'CALENDAR_SNAPSHOT'}};
     }return f.cal({action,...body});};
     root.render(createElement(Calendar,{key:language,language,request}));
     await until(()=>calls===1&&host.querySelector('[data-calendar-view=loading]'));
     check(!host.querySelector('[data-calendar-reload],[data-calendar-empty-intro]'));
     release();await until(()=>host.querySelector('[data-calendar-view=failed]'));
     check(host.querySelector('[data-calendar-view=failed]').textContent.trim()===calendarCopy('monthRetryWait',language));
     const reload=button(host,calendarCopy('reloadCalendar',language));
     const arrows=[...host.querySelectorAll('[data-calendar-month-header] button')];
     check(host.querySelector('[data-calendar-root]').dataset.httpStatus==='429'&&reload.disabled&&arrows.length===2&&arrows.every(arrow=>!arrow.disabled)&&
       host.querySelector('[data-calendar-placeholder-date]')&&!host.querySelector('[data-calendar-date],[data-calendar-start-marker],[data-predicted=true],[role=alert],[data-calendar-save],[data-calendar-empty-intro]')&&!loading(host));ordinary(host,true);
     await until(()=>!reload.disabled);check(calls===1,'terminal read cooldown dispatched IO');
     check(host.querySelector('[data-calendar-view=failed]').textContent.trim()===calendarCopy('monthLoadFailed',language));
     window.dispatchEvent(new Event('offline'));await until(()=>reload.disabled);
     check(calls===1&&host.querySelector('[data-calendar-view=failed]').textContent.trim()===calendarCopy('offline',language));
     window.dispatchEvent(new Event('online'));await until(()=>day(host,'2026-10-01')&&host.querySelector('[data-calendar-empty-intro]'));
     check(calls===2&&!host.querySelector('[data-calendar-placeholder-date],[data-calendar-view],[data-calendar-error],[data-calendar-reload]'));ordinary(host);
   }
 })],
 ['CU08','Selection, pending, uncertain and confirmed starts are distinct; matched receipt clears all recovery UI without a rewrite',async()=>probe(async(root,host)=>{
   for(const language of ['tr','en']){
     const f=nativeFixture(),calls=[];let release=()=>{},first=true;const gate=new Promise(resolve=>{release=()=>resolve(undefined);});
     const checks=[];
     const request=async(action,body={})=>{
       if(action==='read'){
         if(body.action_id){
           checks.push(body);
           // The mutation committed, but both automatic status reads lose their replies.
           if(checks.length<=2)throw {code:'NETWORK'};
         }
         return f.cal({action,...body});
       }
       calls.push({action,...body});
       if(first){first=false;await gate;await f.cal({action,...body});throw {code:'NETWORK'};}
       return f.cal({action,...body});
     };
     try{
       root.render(createElement(Calendar,{key:language,language,request}));await until(()=>host.querySelector('[data-calendar-root]')?.getAttribute('lang')===language&&day(host,'2026-10-01'));check(!host.querySelector('[data-calendar-feedback]'));
       await choose(host,'2026-10-01');check(!f.tables.UserPeriodRecord.length&&day(host,'2026-10-01').dataset.start==='false');host.querySelector('[data-calendar-add]').click();await until(()=>calls.length===1);await pause();
       const pending=host.querySelector('[data-calendar-feedback=pending]');
       check(pending?.getAttribute('role')==='status'&&pending.textContent===(language==='tr'?'Kaydınız tamamlanıyor…':'Your entry is being saved…')&&!pending.closest('[aria-busy=true]')&&host.querySelectorAll('[data-calendar-feedback]').length===1&&!host.querySelector('[data-calendar-day-status]:not([hidden]),[data-calendar-add],[data-calendar-move],[data-calendar-delete]'));
       await choose(host,'2026-10-05');check(host.querySelector('[data-calendar-selection]').dataset.selectedDate==='2026-10-05'&&calls[0].date==='2026-10-01','in-flight add replaced inspection or intent');
       release();
       await until(()=>checks.length===1,'first status read');
       check(host.querySelector('[data-calendar-feedback=pending]')&&!host.querySelector('[data-calendar-feedback=success],[data-calendar-add]'));
       await until(()=>host.querySelector('[data-calendar-feedback=failed]'),'second status read');
       check(checks.length===2&&checks.every(read=>read.status_only===true),'expected two read-only checks');
       check(host.querySelector('[data-calendar-feedback=failed]').textContent===calendarCopy('entryUnconfirmed',language));
       check(f.tables.UserPeriodRecord.length===1&&!day(host,'2026-10-01').disabled&&!host.querySelector('[data-calendar-add],[data-calendar-feedback=success]'));ordinary(host);
       pull(host);await until(()=>host.textContent.includes(language==='tr'?'Kaydedildi':'Saved'),'pull readback');
       check(checks.length===3&&checks.every(read=>read.action_id===calls[0].action_id&&read.revision===calls[0].revision));
       check(f.tables.UserCalendarAction.length===1&&f.tables.UserCalendarAction[0].status==='APPLIED'&&f.tables.UserPeriodRecord.length===1);
       check(calls.length===1&&f.tables.UserCalendarAction[0].action_id===calls[0].action_id&&day(host,'2026-10-01').dataset.start==='true'&&host.querySelector('[data-calendar-selection]').dataset.selectedDate==='2026-10-05'&&!host.querySelector('[data-calendar-error],[data-calendar-feedback=pending],[data-calendar-feedback=refresh]')&&host.querySelector('[data-calendar-feedback=success]')?.getAttribute('role')==='status');ordinary(host);
     }finally{release();}
   }
 })],
 ['CU06','Partial consent shows one ordinary notice and no checkbox or mutation on reopening',async()=>probe(async(root,host)=>{
   const f=nativeFixture({granted:false}),view=await f.cal();f.once('before',c=>c.name==='UserHealthConsentEvent'&&c.method==='create');
   try{await f.cal({action:'add',date:'2026-10-01',health_consent:true,action_id:crypto.randomUUID(),revision:view.revision});}catch{/* isolated interruption */}
   const stamp=f.tables.UserHealthConsent[0].granted_at, receipt=f.tables.UserCalendarAction[0], calls=[];
   const request=(action,body)=>calendarRequest(action,body,{functions:{invoke:async(_name,payload)=>{calls.push(payload);return{data:await f.cal(payload)};}}});
   root.render(createElement(Calendar,{language:'tr',request}));await until(()=>host.querySelector('[data-calendar-feedback=failed]'));check(!host.querySelector('input[type=checkbox],[data-calendar-add]'));
   root.render(createElement(Calendar,{language:'en',request}));await until(()=>host.querySelector('[data-calendar-root]')?.lang==='en');ordinary(host);
   const initial=JSON.stringify(f.tables);refresh(host);
   await until(()=>calls.some(call=>call.action_id===receipt.action_id)&&!loading(host) && !cooling(host));
   check(JSON.stringify(f.tables)===initial&&calls.every(call=>call.action==='read')&&!host.querySelector('[data-calendar-feedback=success],input[type=checkbox]'));
   await f.cal({action:'resume',action_id:receipt.action_id,revision:receipt.base_revision,month:'2026-10'});
   refresh(host);await until(()=>host.querySelector('[data-calendar-feedback=success]'));
   check(calls.every(call=>call.action==='read')&&f.tables.UserPeriodRecord.length===1&&f.tables.UserHealthConsent[0].granted_at===stamp&&f.tables.UserHealthConsentEvent.length===1&&f.tables.UserCalendarAction[0].status==='APPLIED');
   ordinary(host);
 })],
 ['CU07','Remount discovers a durable intent, never writes it, and reflects the same verified record after refresh',async()=>probe(async(root,host)=>{
   const f=nativeFixture(),view=await f.cal();f.once('before',c=>c.name==='UserPeriodRecord'&&c.method==='create');try{await f.cal({action:'add',date:'2026-09-01',action_id:crypto.randomUUID(),revision:view.revision});}catch{/* isolated interruption */}
   const receipt=f.tables.UserCalendarAction[0],calls=[];
   const request=(action,body)=>{calls.push({action,...body});return f.cal({action,...body});};
   for(const key of ['first','reopened']){
     root.render(createElement(Calendar,{key,language:'en',request}));
     await until(()=>host.querySelector('[data-calendar-feedback=failed]'));await pause();
     check(!f.tables.UserPeriodRecord.length&&!host.querySelector('[data-calendar-feedback=success]'));ordinary(host);
   }
   await f.cal({action:'resume',action_id:receipt.action_id,revision:receipt.base_revision,month:'2026-09'});
   refresh(host);await until(()=>host.querySelector('[data-calendar-feedback=success]'));
   host.querySelector('button[aria-label="Previous month"]').click();await until(()=>day(host,'2026-09-01'));
   check(calls.every(call=>call.action==='read')&&calls.some(call=>call.action_id===receipt.action_id&&call.revision===receipt.base_revision));
   check(f.tables.UserPeriodRecord.length===1&&f.tables.UserCalendarAction.length===1&&f.tables.UserCalendarAction[0].action_id===receipt.action_id&&f.tables.UserCalendarAction[0].status==='APPLIED'&&day(host,'2026-09-01').getAttribute('aria-label').includes('Recorded period start'));
   ordinary(host);
 })],
 ['CU05','Unsupported estimates preserve real dates and central TR/EN information without stale predictions',async()=>probe(async(root,host)=>{
   const f=calendarFixture();await f.change('add',{date:'2026-01-01'});await f.change('add',{date:'2026-04-01'});root.render(createElement(Calendar,{language:'tr',request:f.request}));await until(()=>host.querySelector('[data-calendar-estimate-unavailable]'));
   check(host.querySelector('[data-calendar-estimate-unavailable]').getAttribute('role')==='status'&&host.textContent.includes('60 günden uzun')&&!host.querySelector('[data-predicted=true]'));
   root.render(createElement(Calendar,{language:'en',request:f.request}));await until(()=>host.textContent.includes('longer than 60 days'));await choose(host,'2026-10-01');check(!host.querySelector('[data-calendar-add]').disabled);
 })],
 ['CU01','Two-key legend, distinct saved/derived/predicted/today/selection labels, 44px keyboard targets and zero selection writes',async()=>probe(async(root,host)=>{
   const f=calendarFixture();await f.change('add',{date:'2026-10-01'});root.render(createElement(Calendar,{language:'en',request:f.request}));await until(()=>day(host,'2026-10-01'));const before=JSON.stringify(f.rows);await choose(host,'2026-10-01');const start=day(host,'2026-10-01');
   check(JSON.stringify(f.rows)===before&&start.getAttribute('aria-label').includes('Selected')&&start.getAttribute('aria-label').includes('Recorded period start')&&start.querySelector('[data-calendar-start-marker]'));
   check(day(host,'2026-10-02').dataset.start==='false'&&day(host,'2026-10-02').getAttribute('aria-label').includes('interval')&&day(host,'2026-10-29').getAttribute('aria-label').includes('estimated period interval'));
   check(start.getBoundingClientRect().width>=44&&start.getBoundingClientRect().height>=44&&host.querySelectorAll('[data-calendar-legend] li').length===2);
   start.focus();start.dispatchEvent(new KeyboardEvent('keydown',{key:'ArrowRight',bubbles:true}));check(document.activeElement===day(host,'2026-10-02'));
   root.render(createElement(Calendar,{language:'tr',request:f.request}));await until(()=>host.querySelector('nav a[aria-current=page]')?.getAttribute('href')==='/calendar?lang=tr');check(host.textContent.includes('Regl başlangıcı kaydedilmiş')&&!host.querySelector('[data-calendar-edit],input[type=date]'));
   for(const kind of ['recorded','predicted']){
     const boundary=calendarFixture();await boundary.change('add',{date:kind==='recorded'?'2026-09-29':'2026-09-01'});
     root.render(createElement(Calendar,{key:kind,language:'en',request:boundary.request}));await until(()=>day(host,'2026-10-01')?.dataset[kind==='recorded'?'period':'predicted']==='true'&&day(host,'2026-10-01')?.dataset.start==='false');
     const before=JSON.stringify(boundary.rows);await choose(host,'2026-10-01');check(!day(host,'2026-10-01').querySelector('[data-calendar-start-marker]')&&host.querySelector('[data-calendar-day-status]').textContent.includes('interval'),'month boundary was labelled as a start');
     check(kind==='recorded'?!host.querySelector('[data-calendar-add]'):!host.querySelector('[data-calendar-add]').disabled,'wrong interval eligibility');check(JSON.stringify(boundary.rows)===before,'interval selection wrote');
   }
 })],
 ['CU02','Delete confirmation names the actual date, Cancel restores focus and last deletion removes predictions',async()=>probe(async(root,host)=>{
   const f=calendarFixture();await f.change('add',{date:'2026-10-01'});root.render(createElement(Calendar,{language:'en',request:f.request}));await until(()=>day(host,'2026-10-01'));await choose(host,'2026-10-01');const trigger=host.querySelector('[data-calendar-delete]');trigger.click();await until(()=>host.querySelector('dialog[open]'));check(host.querySelector('dialog').textContent.includes('1 October 2026'));
   button(host.querySelector('dialog'),'Cancel').click();await until(()=>!host.querySelector('dialog'));check(f.rows.user_period_record.length===1&&document.activeElement===trigger);trigger.click();await until(()=>host.querySelector('dialog[open]'));button(host.querySelector('dialog'),'Delete period start').click();await until(()=>!host.querySelector('dialog')&&host.textContent.includes('Period start deleted'));check(!f.rows.user_period_record.length&&!f.rows.user_cycle_phase_day.length);
 })],
 ['CU03','Consent is explicit, unchecked and temporary; unavailable writes never grant or save data',async()=>probe(async(root,host)=>{
   const f=calendarFixture({granted:false}),request=async(action,body)=>({...await f.request(action,body),writable:false});root.render(createElement(Calendar,{language:'tr',request}));await until(()=>host.querySelector('[data-calendar-blocked]'));await choose(host,'2026-10-01');check(host.querySelector('[data-calendar-add]').disabled&&host.querySelector('input[type=checkbox]').disabled&&!f.rows.user_health_consent.length);
   root.render(createElement(Calendar,{key:'consent',language:'tr',request:f.request}));await until(()=>day(host,'2026-10-01')&&!host.querySelector('[data-calendar-blocked]'));await choose(host,'2026-10-01');check(!host.querySelector('input[type=checkbox]').checked&&host.textContent.includes('Shinka’nın döngü verilerimi')&&host.querySelector('[data-calendar-add]').disabled);
   host.querySelector('input[type=checkbox]').click();await pause();check(!host.querySelector('[data-calendar-add]').disabled&&!f.rows.user_health_consent.length);host.querySelector('input[type=checkbox]').click();await pause();check(host.querySelector('[data-calendar-add]').disabled&&!f.rows.user_period_record.length);
   host.querySelector('input[type=checkbox]').click();await pause();host.querySelector('[data-calendar-add]').click();await until(()=>host.textContent.includes('Kaydedildi'));check(f.rows.user_period_record.length===1&&f.rows.user_health_consent.length===1);
 })],
 ['CU04','Known withdrawal hides health immediately and selecting a date cannot revive it or grant consent',async()=>probe(async(root,host)=>{
   const f=calendarFixture();await f.change('add',{date:'2026-10-01'});root.render(createElement(Calendar,{language:'en',request:f.request}));await until(()=>day(host,'2026-10-01'));f.rows.user_health_consent[0].consent_status='WITHDRAWN';f.rows.user_health_consent[0].withdrawn_at='2026-10-20T13:00:00.000Z';window.dispatchEvent(new Event('shinka-health-access-changed'));await until(()=>day(host,'2026-10-01')&&!host.querySelector('[data-start=true]'));await choose(host,'2026-10-01');check(!host.querySelector('[data-start=true],[data-predicted=true]')&&!host.querySelector('input[type=checkbox]').checked);
 })],
];