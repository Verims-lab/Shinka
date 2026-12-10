import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import You from '@/pages/You';
import Home from '@/pages/Home';
import { notificationFixture } from './notificationFixture';
import { youRequest } from '@/services/youService';
import { youCopy } from '../i18n/youCopy';
import { waitForFixture } from './domWait';
import { testEventTurn } from './testClock';
import { youFixture } from './youFixture';
import { check } from './dataModelTests';

const pause = () => testEventTurn();
const button = (host,text) => [...host.querySelectorAll('button')].find(el=>el.textContent===text);
const submit = host => host.querySelector('[data-you-preferences-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
const trigger = host => host.querySelector('#you-theme');
const notificationCopy = [
  'Günlük Bildirimler','Hedef yerel saat 06:00','Kayıtlı tercih','Telefon izni','Telefonunun ayarlarından Shinka bildirimlerini kontrol et',
  'Bildirim gönderimi henüz hazır değil','Daily Notifications','06:00 local target time','Saved choice','Phone permission',
  'Check Shinka notifications in your phone','Notifications are not ready to send yet',
];
function checkHidden(host) {
  check(!host.querySelector('#you-notifications,[data-notification-status],input[type="checkbox"]'));
  check(notificationCopy.every(text=>!host.textContent.includes(text)));
}
async function chooseTheme(host, until, theme) {
  trigger(host).click();
  const option = () => document.querySelector('[data-pref-sheet="you-theme"] [data-option="'+theme+'"]');
  await until(option);
  const choice = option();
  if (!(choice instanceof HTMLButtonElement)) throw new Error('Missing theme choice');
  choice.click();
  await until(()=>trigger(host)?.getAttribute('data-value')===theme && !option());
}
const protectedRows=f=>JSON.stringify(Object.fromEntries(Object.entries(f.tables).filter(([name])=>name!=='UserPreferences')));
const gate=()=>{let resolve=()=>{};const promise=new Promise(r=>{resolve=()=>r(undefined);});return {promise,resolve};};
async function probe(run,context={}) {
  const host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;width:320px';document.body.appendChild(host);
  const root=createRoot(host);let closed=false;
  const dispose=()=>{if(!closed){closed=true;root.unmount();host.remove();}};
  context.cleanup?.(dispose);
  try{await run(root,host,fn=>waitForFixture(fn,host,context));}finally{dispose();}
}
/** @type {import('./testTypes').FoundationTest[]} */
export const NOTIFICATION_UI_TESTS=[
 ['NU03','Old notification Home URL cannot choose old content; session ending removes the snapshot',async(context={})=>probe(async(root,host,until)=>{
  const old=location.href,f=notificationFixture(),calls=[];
  f.tables.UserDailyMessage.push({...f.daily,id:'old',shinka_date:'2020-01-01'});
  const originalRows=structuredClone(f.tables.UserDailyMessage);
  try{
   history.replaceState(history.state,'','/?date=2020-01-01&daily_message_id=old');
   const request=async(...args)=>{calls.push(args);return f.today();};
   root.render(createElement(Home,{language:'en',request}));await until(()=>host.querySelector('[data-daily-id]'));
   check(calls.length===1 && calls[0].length===1);
   const [options]=calls[0];
   check(JSON.stringify(Object.keys(options).sort())===JSON.stringify(['readExisting','signal','timeoutMs']) &&
     options.readExisting===false && options.signal instanceof AbortSignal && options.timeoutMs>0 && options.timeoutMs<=20000,
     'the first Home request must select today with a bounded deadline and no URL-selected date or record');
   check(host.querySelector('[data-daily-id]').dataset.dailyId===f.daily.id && f.daily.shinka_date==='2026-10-20' &&
     JSON.stringify(f.tables.UserDailyMessage)===JSON.stringify(originalRows),'old notification selected or changed a daily assignment');
   window.dispatchEvent(new Event('shinka-session-ended'));await until(()=>!host.querySelector('[data-daily-id]'));
   check(calls.length===1,'session teardown dispatched another daily request');
  }finally{history.replaceState(history.state,'',old);}
 },context)],
 ['NU01','TR/EN hidden notification UI stays absent during an uncertain preferences save',async(context={})=>probe(async(root,host,until)=>{
  for(const language of ['tr','en']){
    const f=youFixture();
    f.tables.UserPreferences[0].notifications_enabled=true;
    root.render(createElement(You,{key:language,language,request:f.request}));
    await until(()=>trigger(host));
    checkHidden(host);
    await chooseTheme(host,until,'dark');
    f.once('before',c=>c.name==='UserPreferences'&&c.method==='updateMany');
    submit(host);await until(()=>button(host,youCopy('check',language)));
    checkHidden(host);
    check(trigger(host).disabled && trigger(host).getAttribute('data-value')==='dark' &&
      f.tables.UserPreferences[0].theme_code!=='dark' && f.tables.UserPreferences[0].notifications_enabled);
    window.dispatchEvent(new Event('shinka-session-ended'));await until(()=>!trigger(host));
  }
 },context)],
 ['NU02','Stored on and off values both leave You free of notification controls and copy in TR and EN',async(context={})=>probe(async(root,host,until)=>{
  for(const language of ['tr','en'])for(const enabled of [false,true]){
    const f=youFixture();f.tables.UserPreferences[0].notifications_enabled=enabled;
    root.render(createElement(You,{key:language+enabled,language,request:f.request}));
    await until(()=>f.state.calls.length>0&&trigger(host));
    checkHidden(host);
    check(host.querySelectorAll('nav a').length===3&&!button(host,youCopy('edit',language)).disabled);
    check(f.state.calls.every(c=>c.method==='filter')&&f.tables.UserPreferences[0].notifications_enabled===enabled);
  }
 },context)],
 ['NU04','Verified appearance saves and reopen preserve both notification fields and protected rows',async(context={})=>probe(async(root,host,until)=>{
  for(const {language,enabled} of [{language:'tr',enabled:true},{language:'en',enabled:false}]){
    const f=youFixture(),hold=gate(),started=gate(),payloads=[];let savedCalls=0,loaded=0;
    context.cleanup?.(hold.resolve);
    f.tables.UserPreferences[0].notifications_enabled=enabled;
    const before=protectedRows(f);
    const request=async(action,payload)=>{
      if(action==='savePreferences'){payloads.push(structuredClone(payload));started.resolve();await hold.promise;}
      return f.request(action,payload);
    };
    const props={language,request,onSaved:()=>{savedCalls++;},onLoaded:()=>{loaded++;}};
    root.render(createElement(You,{...props,key:language}));
    await until(()=>loaded===1&&trigger(host));
    await chooseTheme(host,until,'dark');
    check(host.querySelector('[data-you-pref-draft]')&&!host.textContent.includes(youCopy('preferencesSaved',language)));
    submit(host);
    await started.promise;await until(()=>trigger(host).disabled);
    checkHidden(host);
    check(savedCalls===0&&f.tables.UserPreferences[0].theme_code!=='dark');
    hold.resolve();await until(()=>savedCalls===1&&host.textContent.includes(youCopy('preferencesSaved',language)));
    root.render(createElement(You,{...props,key:language+'reopen'}));
    await until(()=>loaded===2&&trigger(host)?.getAttribute('data-value')==='dark');
    checkHidden(host);
    check(payloads.length===1 && !('notifications_enabled' in payloads[0]) && !('notification_time' in payloads[0]));
    check(f.tables.UserPreferences[0].notifications_enabled===enabled&&f.tables.UserPreferences[0].notification_time==='06:00'&&protectedRows(f)===before);
  }
 },context)],
 ['NU05','Hidden notifications survive failed or lost preferences saves, read-only checks and same-intent retry',async(context={})=>probe(async(root,host,until)=>{
  for(const language of ['tr','en'])for(const mode of ['before','after-check','after-retry']){
    const f=youFixture(),saves=[],checks=[];let verifyFailure=true,accepted=0;
    f.tables.UserPreferences[0].notifications_enabled=true;
    const request=async(action,payload)=>{
      if(action==='savePreferences')saves.push(structuredClone(payload));
      if(action==='verifyPreferences'){checks.push(structuredClone(payload));if(verifyFailure){verifyFailure=false;throw {code:'YOU_READ_FAILED'};}}
      return f.request(action,payload);
    };
    root.render(createElement(You,{key:language+mode,language,request,onSaved:()=>{accepted++;}}));
    await until(()=>f.state.calls.length>0&&trigger(host));await chooseTheme(host,until,'dark');
    f.once(mode==='before'?'before':'after',c=>c.name==='UserPreferences'&&c.method==='updateMany');submit(host);
    const checkResult=()=>button(host,youCopy('check',language));
    await until(()=>checkResult() && !checkResult().disabled);
    check(trigger(host).disabled&&trigger(host).getAttribute('data-value')==='dark'&&accepted===0);
    checkHidden(host);
    checkResult().click();await pause();
    await until(()=>checks.length===1&&checkResult()&&!checkResult().disabled);
    check(accepted===0&&saves.length===1);
    if(mode!=='after-retry'){
      checkResult().click();await pause();
      await until(()=>mode==='after-check'?accepted===1:checks.length===2&&checkResult()&&!checkResult().disabled);
    }
    if(mode!=='after-check'){
      const retry=()=>button(host,youCopy('retry',language));
      await until(()=>retry()&&!retry().disabled);
      retry().click();await until(()=>accepted===1);
      check(saves.length===2&&JSON.stringify(saves[0])===JSON.stringify(saves[1]));
    }
    check(f.tables.UserPreferences[0].theme_code==='dark'&&f.tables.UserPreferences[0].notifications_enabled&&checks.every(p=>JSON.stringify(p)===JSON.stringify(saves[0])));
    check(f.state.calls.filter(c=>c.name==='UserPreferences'&&c.method==='updateMany').length===(mode==='before'?2:1));
    checkHidden(host);
  }
 },context)],
 ['NU06','Session or privacy invalidation ignores a late appearance save and never leaks the prior owner preference',async(context={})=>probe(async(root,host,until)=>{
  for(const event of ['shinka-session-ended','shinka-health-access-changed']){
    const a=youFixture(),b=youFixture(),hold=gate(),started=gate();let accepted=0;context.cleanup?.(hold.resolve);
    a.tables.UserPreferences[0].notifications_enabled=true;
    for(const rows of Object.values(b.tables))for(const row of rows)if(row.user_id==='ownerA'){row.user_id='ownerB';row.id='B-'+row.id;}
    const nextRequest=(action,payload={})=>youRequest(action,payload,{functions:{invoke:async(_name,body)=>({data:await(await b.http(body,'ownerB')).json()})}});
    const request=async(action,payload)=>{const result=await a.request(action,payload);if(action==='savePreferences'){started.resolve();await hold.promise;}return result;};
    root.render(createElement(You,{key:event,language:'en',request,onSaved:()=>{accepted++;}}));
    await until(()=>a.state.calls.length>0&&trigger(host));
    await chooseTheme(host,until,'dark');submit(host);await started.promise;
    window.dispatchEvent(new Event(event));await until(()=>!trigger(host));
    root.render(createElement(You,{key:event+'next',language:'tr',request:nextRequest,onSaved:()=>{accepted++;}}));
    await until(()=>b.state.calls.length>0&&trigger(host));
    hold.resolve();await pause();
    check(accepted===0&&trigger(host).getAttribute('data-value')==='light'&&a.tables.UserPreferences[0].notifications_enabled&&!b.tables.UserPreferences[0].notifications_enabled);
    checkHidden(host);
    check(host.querySelector('[data-you-root]').lang==='tr'&&!host.textContent.includes(youCopy('preferencesSaved','tr')));
  }
 },context)],
];
