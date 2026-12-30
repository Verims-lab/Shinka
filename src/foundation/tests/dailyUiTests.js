import { recoveryFixture } from './dailyRecoveryTests';
import { REOPEN_DAILY_TESTS } from './reopenDailyTests';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import FirstShinka from '@/features/daily/FirstShinka';
import Home from '@/pages/Home';
import { dailyFixture } from './dailyFixture';
import { dailyMessageOperation } from '../../../base44/shared/dailyMessageOperation.js';
import { check } from './dataModelTests';
import { useDailyMessage } from '@/features/daily/useDailyMessage';
import { admitFirstDailyResume, firstFallbackFailure, reserveFirstDaily, showFirstFallback, holdFirstFallback, getFirstFallback, clearFirstFallback } from '@/features/daily/firstFallbackSession';
const pause = () => new Promise(resolve => setTimeout(resolve, 30));
async function eventually(predicate) { for (let i = 0; i < 60; i++) { if (predicate()) return; await pause(); } throw new Error('DAILY_UI_TIMEOUT'); }
async function renderProbe(run) {
  const host = document.createElement('div'); host.style.cssText = 'position:fixed;left:-10000px;width:360px'; document.body.appendChild(host);
  const root = createRoot(host); try { await run(root, host); } finally { root.unmount(); host.remove(); }
}
/** @type {import('./testTypes').FoundationTest[]} */
export const DAILY_UI_TESTS = [
 ...REOPEN_DAILY_TESTS,
 ['DU155','First reopen and Home pull resume a bound row; passive confirmation never fills it',async()=>renderProbe(async(root,host)=>{
   for (const mode of ['first','bound','unbound']) {
     const first = mode === 'first';
     const f = recoveryFixture(), calls = [], ready = [], owner = 'ownerA';
     if (mode !== 'unbound') await f.interrupt();
     const snapshot = await f.hydrate(), now = Date.now(), id = f.tables.UserDailyMessage[0]?.id;
     const request = options => {
       const action = options.readExisting ? 'existing' : options.resume ? 'resume' : 'today';
       calls.push(action);
       return f.run(action);
     };
     clearFirstFallback(owner);
     try {
       check(reserveFirstDaily(owner));
       showFirstFallback(owner, now-300001, now+5000);
       admitFirstDailyResume(owner, snapshot, now);
       check(!!getFirstFallback(owner));
       admitFirstDailyResume(owner, {...snapshot,pendingDaily:false}, now+6000);
       check(!!getFirstFallback(owner));
       if (first) {
         admitFirstDailyResume(owner,snapshot,now+6000);
         check(!getFirstFallback(owner));
         root.render(createElement(FirstShinka,{owner,language:'tr',request,onReady:value=>ready.push(value)}));
       } else {
         root.render(createElement(Home,{key:mode,language:'tr',request,fallback:{shownAt:now-300001},onFallbackVerified:value=>ready.push(value)}));
         await eventually(()=>calls.length === 1 && host.querySelector('[data-refresh-control][aria-busy=false]'));
         check(calls[0] === 'existing' && !ready.length && !host.querySelector('[data-daily-id]'));
         check(!f.tables.UserDailyMessage[0]?.user_id && (mode !== 'unbound' || f.tables.UserDailyMessage.length === 0));
         const surface = host.querySelector('[data-home-root]');
         for (const [type,y] of [['touchstart',10],['touchmove',92],['touchend',null]]) {
           surface.dispatchEvent(Object.assign(new Event(String(type),{bubbles:true}),{touches:y===null?[]:[{clientX:10,clientY:y}]}));
         }
       }
       await eventually(()=>ready.length===1);
       check(calls.join() === (first ? 'today' : mode === 'bound' ? 'existing,resume' : 'existing,today'));
       check(ready[0].persisted && ready[0].daily.id===(id ?? f.tables.UserDailyMessage[0].id) && f.tables.UserDailyMessage.length===1);
       check(f.tables.UserDailyMessage[0].user_id===owner && (await f.hydrate()).completionReady);
     } finally { clearFirstFallback(owner); }
   }
 })],
 ['DU12','First fallback is temporary, localized and uses only read-only confirmation',async()=>renderProbe(async(root,host)=>{
  for(const language of ['tr','en']){
   const seen=[],calls=[];let fail=true;
   const request=async options=>{calls.push(options.readExisting);if(fail)throw Object.assign(new Error('limited'),{code:'RATE_LIMITED',retryAfterMs:0});return {persisted:true,state:'ACTIVE_EXISTING_USER',daily:{id:'verified',message_tr_snapshot:'gerçek',suggestion_tr_snapshot:'öneri',message_en_snapshot:'real',suggestion_en_snapshot:'suggestion'}};};
   const render=(shownAt,retryAt=0)=>root.render(createElement(Home,{key:language,language,profile:{display_name:'Fixture'},fallback:{shownAt,retryAt},request,onFallbackVerified:value=>seen.push(value)}));
   render(Date.now());await eventually(()=>host.querySelector('[data-daily-state=fallback][lang='+language+']')).catch(()=>{throw new Error('FALLBACK_NOT_RENDERED');});
   check(calls.length===0&&!host.querySelector('[data-daily-id]'),'fallback caused a request or looked persisted');
   check(host.querySelector('[data-daily-message]').textContent===(language==='tr'?'Bugün kendine biraz alan açmak iyi gelebilir':'Today, giving yourself a little space may feel good'),'fallback message mismatch: '+language);
   check(host.querySelector('[data-daily-suggestion]').textContent===(language==='tr'?'Gün içinde kısa bir mola ver ve nasıl hissettiğine kulak ver':'Take a short pause during your day and notice how you feel'),'fallback suggestion mismatch: '+language);
   render(Date.now()-299000);await new Promise(resolve=>setTimeout(resolve,100));check(calls.length===0,'five minute minimum ignored');
   render(Date.now()-300001,Date.now()+60000);await new Promise(resolve=>setTimeout(resolve,100));check(calls.length===0,'server cooldown ignored');
   render(Date.now()-300001);await eventually(()=>calls.length===1&&host.querySelector('[data-error-code=RATE_LIMITED]')).catch(()=>{throw new Error('FIRST_CHECK_FAILED calls='+calls.length);});check(calls[0]===true&&!seen.length&&host.querySelector('[data-daily-state=fallback]'),'failed check hid fallback or wrote');
   fail=false;await new Promise(resolve=>setTimeout(resolve,1050));window.dispatchEvent(new Event('focus'));await eventually(()=>seen.length===1).catch(()=>{throw new Error('SECOND_CHECK_FAILED calls='+calls.length+' html='+host.innerHTML.slice(0,500));});check(calls.every(Boolean)&&seen[0].daily.id==='verified','confirmation was not read-only or verified');
  }
 })],
 ['DU15','First Shinka blocks a contract failure without assigning, completing or offering a technical retry',async()=>renderProbe(async(root,host)=>{
  for(const [language,code] of [['tr','CONTENT_MAPPING_CONFLICT'],['en','INVALID_DOMAIN_RECORD'],['tr','CONTENT_NOT_READY']]){
   const owner='fixture-'+crypto.randomUUID(),calls=[],events=[];
   const fail=async options=>{calls.push(options.readExisting);throw Object.assign(new Error('PRIVATE_DETAIL'),{code,diagnostic:{code,stage:'DAILY_SELECTION'}});};
   const props={owner,language,onReady:()=>events.push('ready'),onFallback:()=>events.push('fallback'),onRestricted:()=>events.push('restricted')};
   try{
    root.render(createElement(FirstShinka,{...props,key:owner,request:fail}));
    await eventually(()=>host.querySelector('[role=alert][data-error-code='+code+']')&&firstFallbackFailure(owner));
    check(host.querySelector('[data-error-stage=DAILY_SELECTION]')&&!host.querySelector('button,[data-daily-id]'));
    check(!host.textContent.includes(code)&&!host.textContent.includes('PRIVATE')&&!getFirstFallback(owner));
    root.render(createElement(FirstShinka,{...props,key:owner+'-again',request:async options=>{
      calls.push(options.readExisting);return {state:'NO_CURRENT_DAILY',persisted:false};
    }}));
    await eventually(()=>calls.length===2&&host.querySelector('[role=alert][data-error-code='+code+']'));
    check(calls.join()==='false,true'&&!events.length&&!getFirstFallback(owner)&&!reserveFirstDaily(owner));
   }finally{clearFirstFallback(owner);}
  }
 })],
 ['DU16','Temporary cards stop on a permanent reference error during read-only confirmation',async()=>renderProbe(async(root,host)=>{
   const stopped=[],calls=[];
   const request=async options=>{calls.push(options.readExisting);throw Object.assign(new Error(),{code:'DAILY_CONTENT_REFERENCE_INVALID',diagnostic:{stage:'DAILY_CONTENT_REFERENCE'}});};
   root.render(createElement(Home,{language:'tr',fallback:{shownAt:Date.now()-300001},request,onFallbackStopped:(code,stage)=>stopped.push([code,stage])}));
   await eventually(()=>stopped.length>0);
   check(calls.join()==='true'&&stopped[0].join()==='DAILY_CONTENT_REFERENCE_INVALID,DAILY_CONTENT_REFERENCE');
   check(!host.querySelector('[data-daily-message],[data-daily-id],[data-daily-state=fallback]'));
 })],
 ['DU14','Preparation shows a spinner, advances on success, and never bypasses access denial',async()=>renderProbe(async(root,host)=>{
  const owner='fixture-'+crypto.randomUUID(),events=[];let resolve=(_value)=>{};
  const pending=new Promise(done=>{resolve=done;});clearFirstFallback(owner);
  try{
   root.render(createElement(FirstShinka,{owner,language:'en',request:()=>pending,onReady:()=>events.push('ready'),onFallback:()=>events.push('fallback'),onRestricted:()=>events.push('restricted')}));
   await eventually(()=>host.textContent.includes('Your Shinka is being prepared')&&host.querySelector('.animate-spin'));
   resolve({persisted:true,state:'ACTIVE_EXISTING_USER',daily:{id:'verified'}});await eventually(()=>events.includes('ready'));
   check(!events.includes('fallback')&&reserveFirstDaily(owner),'success retained pending fence');clearFirstFallback(owner);
   const denied=async()=>{throw Object.assign(new Error(),{code:'AUTH_REQUIRED'});};
   root.render(createElement(FirstShinka,{key:'denied',owner,language:'tr',request:denied,onReady:()=>events.push('wrong-ready'),onFallback:()=>events.push('wrong-fallback'),onRestricted:()=>events.push('restricted')}));
   await eventually(()=>events.includes('restricted'));check(!events.includes('wrong-ready')&&!events.includes('wrong-fallback'),'access denial bypassed');
  }finally{clearFirstFallback(owner);}
 })],
 ['DU13','First preparation reserves pending work and falls back on 429 without retrying a write',async()=>renderProbe(async(root,host)=>{
  const owner='fixture-'+crypto.randomUUID(),events=[];clearFirstFallback(owner);
  try{
   check(reserveFirstDaily(owner)&&!reserveFirstDaily(owner),'pending attempt not fenced');
   const first=showFirstFallback(owner,1000,5000);holdFirstFallback(owner,10000,2000);check(first.shownAt===1000&&showFirstFallback(owner,2000).shownAt===1000&&getFirstFallback(owner).retryAt===12000,'five minute start or retry hold was reset');
   const request=async()=>{throw Object.assign(new Error('limit'),{code:'RATE_LIMITED'});};
   root.render(createElement(FirstShinka,{language:'tr',request,onReady:()=>events.push('ready'),onFallback:()=>events.push('fallback')}));
   await eventually(()=>events.length===1);check(events[0]==='fallback'&&!host.textContent.includes('Tekrar dene'),'technical retry shown');
  }finally{clearFirstFallback(owner);}
 })],
 ['DU10','A confirmed or explicitly cleared profile name wins over the retained daily response without changing the assignment',async()=>renderProbe(async(root,host)=>{
  const initialDaily={persisted:true,state:'ACTIVE_EXISTING_USER',profile:{display_name:'Previous name'},daily:{id:'same-assignment',message_en_snapshot:'Original content'}};
  let calls=0;const request=async()=>{calls++;return initialDaily;};
  const render=(name,language)=>root.render(createElement(Home,{language,initialDaily,profile:{display_name:name},profileVerifiedAt:performance.now(),request}));
  render('Verified name','en');await eventually(()=>host.querySelector('[data-daily-id]'));
  check(host.querySelector('h1').textContent==='Hello, Verified name','retained assignment supplied a superseded profile name');
  render(null,'tr');await eventually(()=>host.querySelector('[data-home-root][lang=tr]'));
  check(host.querySelector('h1').textContent==='Merhaba','an explicitly cleared name fell back to the old daily projection');
  check(host.querySelector('[data-daily-id]').getAttribute('data-daily-id')==='same-assignment'&&calls===0,'profile change requested or replaced the existing assignment');
  const laterRead=async()=>{calls++;return {...initialDaily,profile:{display_name:null}};};
  root.render(createElement(Home,{key:'fresh-read',language:'en',profile:{display_name:'Verified earlier'},profileVerifiedAt:performance.now()-1,request:laterRead}));
  await eventually(()=>host.querySelector('[data-home-root][lang=en] [data-daily-id]'));
  check(host.querySelector('h1').textContent==='Hello'&&calls===1,'a profile observation overrode a later verified clear');
 })],
 ['DU06','Same-day foreground return retries failed Home without a stale loading lock or duplicate request',async()=>renderProbe(async(root,host)=>{
  let calls=0;const f=dailyFixture();
  const request=async({readExisting})=>{calls++;check(readExisting===(calls>1));const value=await dailyMessageOperation(f.client,{action:readExisting?'existing':'today',timezone:'Europe/Istanbul'},f.dependencies);if(calls===1)throw Object.assign(new Error(),{code:'NETWORK'});return value;};
  root.render(createElement(Home,{language:'en',request}));await eventually(()=>host.querySelector('[data-daily-state="empty"]'));
  await new Promise(resolve=>setTimeout(resolve,1050));
  window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'));
  await eventually(()=>host.querySelector('[data-daily-id]'));
  check(calls===2&&f.rows.user_daily_message.length===1,'foreground retry duplicated or did not run');
 })],
 ['DU05','Reopened kept-mounted Home reads current MessagePair text and retains daily ID',async()=>renderProbe(async(root,host)=>{
  const f=dailyFixture();const request=({readExisting})=>dailyMessageOperation(f.client,{action:readExisting?'existing':'today',timezone:'Europe/Istanbul'},f.dependencies);
  root.render(createElement(Home,{language:'tr',request,active:true}));await eventually(()=>host.querySelector('[data-daily-id]'));
  const id=host.querySelector('[data-daily-id]').getAttribute('data-daily-id');
  root.render(createElement(Home,{language:'tr',request,active:false}));await new Promise(resolve=>setTimeout(resolve,1050));
  const pair=f.rows.message_pair.find(p=>p.id===f.rows.user_daily_message[0].message_pair_id);pair.message_tr='current updated TR';
  root.render(createElement(Home,{language:'tr',request,active:true}));await eventually(()=>host.querySelector('[data-daily-message]')?.textContent==='current updated TR');
  check(host.querySelector('[data-daily-id]').getAttribute('data-daily-id')===id&&f.rows.user_daily_message.length===1);
 })],
 ['DU01', 'ON-06 failed write, retry readback, Home and locale retain same pair', async () => renderProbe(async (root, host) => {
  const f = dailyFixture(); let fail = true, requests = 0, advances = 0; /** @type {any} */ let ready = null;
  const request = async () => { requests++; if (fail) throw Object.assign(new Error(), { code: 'DAILY_ATOMIC_CAPABILITY_REQUIRED' }); return dailyMessageOperation(f.client, { action: 'today', timezone: 'Europe/Istanbul' }, f.dependencies); };
  root.render(createElement(FirstShinka, { language: 'en', request, onReady: result => { advances++; ready = result; root.render(createElement(Home, { language: 'en', initialDaily: result, request })); } }));
  await eventually(() => host.querySelector('[data-daily-state="notReady"]'));
  check(advances === 0 && f.rows.user_daily_message.length === 0);
  fail = false; host.querySelector('button').click();
  await eventually(() => host.querySelector('[data-daily-id]'));
  check(advances === 1 && f.rows.user_daily_message.length === 1 && requests === 2);
  const before = host.querySelector('[data-daily-id]').getAttribute('data-daily-id');
  check(![...host.querySelectorAll('header button')].some(button => ['TR', 'EN'].includes(button.textContent)));
  root.render(createElement(Home, { language: 'tr', initialDaily: ready, request })); await pause();
  check(host.querySelector('[data-daily-message]').textContent === f.rows.message_pair.find(p=>p.id===f.rows.user_daily_message[0].message_pair_id).message_tr);
  check(host.querySelector('[data-daily-id]').getAttribute('data-daily-id') === before && requests === 2);
 })],
 ['DU02', 'Completed Home error stays Home; late unmounted preparation cannot navigate', async () => renderProbe(async (root, host) => {
  const failure = async () => { throw Object.assign(new Error(), { code: 'NETWORK' }); };
  root.render(createElement(Home, { language: 'tr', request: failure }));
  await eventually(() => host.querySelector('[data-daily-state="empty"]'));
  check(host.querySelector('[data-home-root]') && !host.querySelector('[data-onboarding-state]'));
  const onlineDescriptor = Object.getOwnPropertyDescriptor(navigator, 'onLine');
  try {
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    root.render(createElement(Home, { key: 'offline', language: 'tr', request: failure }));
    await eventually(() => host.querySelector('[data-daily-state="empty"]'));
  } finally {
    if (onlineDescriptor) Object.defineProperty(navigator, 'onLine', onlineDescriptor);
    else Reflect.deleteProperty(navigator, 'onLine');
  }
  /** @type {(value:any)=>void} */
  let release = () => { throw new Error("NOT_WAITING"); };
  let waiting = false, advanced = false;
  const delayed = () => new Promise(resolve => { release = resolve; waiting = true; });
  root.render(createElement(FirstShinka, { language: 'tr', request: delayed, onReady: () => { advanced = true; } }));
  await eventually(() => waiting); root.render(createElement('div', null, 'left')); await pause();
  release({ persisted: true, state: 'ACTIVE_EXISTING_USER', daily: { id: 'late' } }); await pause(); check(!advanced);
 })],
 ['DU03', 'A day or timezone change during preparation discards the stale response', async () => renderProbe(async (root, host) => {
  let context = 'day-a/zone-a', calls = 0;
  const readContext = () => context;
  const request = async () => {
    calls++; const id = calls === 1 ? 'old-day' : 'current-day';
    if (calls === 1) context = 'day-b/zone-b';
    return { persisted: true, state: 'ACTIVE_EXISTING_USER', daily: { id } };
  };
  function Probe() { const state = useDailyMessage(request, null, readContext); return createElement('div', { 'data-current': state.value?.daily.id || '' }); }
  root.render(createElement(Probe));
  await eventually(() => host.querySelector('[data-current="current-day"]'));
  check(calls === 2 && !host.querySelector('[data-current="old-day"]'));
 })],
 ['DU04', 'Reconciled daily success shows no technical notice; same ID, TR/EN content, no extra request', async () => renderProbe(async (root, host) => {
  let requests = 0; const request = async () => { requests++; throw new Error('UNEXPECTED_REQUEST'); };
  const result = { persisted: true, state: 'ACTIVE_EXISTING_USER', notice: 'DAILY_DUPLICATE_RECONCILED', daily: { id: 'earlier', message_tr_snapshot: 'TR mesaj', suggestion_tr_snapshot: 'TR öneri', message_en_snapshot: 'EN message', suggestion_en_snapshot: 'EN suggestion' } };
  const technical = ['DAILY_DUPLICATE_RECONCILED','Different versions were saved', 'farklı içerikler kaydedilmiş'];
  for (const language of ['en', 'tr']) {
    root.render(createElement(Home, { language, initialDaily: result, request })); await eventually(() => host.querySelector('[data-daily-message]')?.textContent === (language === 'tr' ? 'TR mesaj' : 'EN message'));
    check(host.querySelector('[data-daily-id]').getAttribute('data-daily-id') === 'earlier');
    check(host.querySelector('[data-daily-message]').textContent === (language === 'tr' ? 'TR mesaj' : 'EN message'));
    check(host.querySelector('[data-daily-suggestion]').textContent === (language === 'tr' ? 'TR öneri' : 'EN suggestion'));
    const cards=host.querySelectorAll('[data-home-card]');check(cards.length===2,'two separate Home surfaces');
    for(const el of cards){const css=getComputedStyle(el);check(css.backgroundColor.endsWith(', 0.8)')&&css.borderRadius==='20px'&&parseFloat(css.borderTopWidth)===0&&css.boxShadow==='none','soft Home surface');}
    for(const el of host.querySelectorAll('[data-home-card] section')){const css=getComputedStyle(el);check(css.backgroundColor==='rgba(0, 0, 0, 0)'&&parseFloat(css.borderTopWidth)===0&&css.boxShadow==='none','shared plain card remains unchanged');}
    check(!technical.some(text => host.textContent.includes(text)) && ![...host.querySelectorAll('[data-home-root] [role="status"]:empty')].some(node=>node.getClientRects().length));
  }
  check(requests === 0 && result.notice === 'DAILY_DUPLICATE_RECONCILED');
  const failure = async () => { throw Object.assign(new Error(), { code: 'NETWORK' }); };
  // A failed refresh keeps a previously verified pair; an empty mount has none.
  root.render(createElement(Home, { language: 'en', request: failure }));
  await eventually(() => host.querySelector('[data-home-root][data-error-code="NETWORK"]'));
  check(host.querySelector('[data-daily-state="ready"] [data-daily-id]')?.getAttribute('data-daily-id')==='earlier' &&
    host.querySelector('[data-daily-message]')?.textContent==='EN message','a transient refresh replaced the verified card');
  root.render(createElement(Home, { key:'fresh',language:'en',request:failure }));
  await eventually(() => host.querySelector('[data-daily-state="empty"]'));
  check(!host.querySelector('[data-daily-id]') && host.querySelector('[data-daily-state="empty"] main p[role="status"]')?.textContent==='No Shinka to show right now');
 })],
];
