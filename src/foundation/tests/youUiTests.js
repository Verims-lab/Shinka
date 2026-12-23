import Home from '@/pages/Home';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import You from '@/pages/You';
import { PRIVACY_URL, TERMS_URL } from '@/foundation/termsPolicy';
import { check } from './dataModelTests';
import { youFixture } from './youFixture';
const pause=()=>new Promise(resolve=>setTimeout(resolve,20));
async function until(fn){for(let i=0;i<100;i++){if(fn())return;await pause();}throw new Error('YOU_UI_TIMEOUT');}
const button=(host,text)=>[...host.querySelectorAll('button')].find(el=>el.textContent===text);
const setInput=(el,value)=>{Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set.call(el,value);el.dispatchEvent(new Event('input',{bubbles:true}));};
async function probe(run){const host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;width:320px';document.body.appendChild(host);const root=createRoot(host);try{await run(root,host);}finally{root.unmount();host.remove();}}
const places=async()=>{throw new Error('synthetic provider offline');};
/** @type {import('./testTypes').FoundationTest[]} */
export const YOU_UI_TESTS=[
 ['YU06','Cleared name in fresh Home response never falls back to an older hydrated name',async()=>probe(async(root,host)=>{
   const f=youFixture();f.tables.UserProfile[0].display_name=null;
   root.render(createElement(Home,{language:'en',profile:{display_name:'Stale name'},request:()=>f.today()}));
   await until(()=>host.querySelector('[data-daily-id]'));
   check(!host.querySelector('h1').textContent.includes('Stale name')&&f.tables.UserDailyMessage.length===1);
   check(f.state.calls.every(call=>call.method==='filter'));
 })],

 ['YU01','Real You form save/cancel, error retains draft, field focus, saved readback and no protected writes',async()=>probe(async(root,host)=>{
   const f=youFixture();root.render(createElement(You,{language:'en',request:f.request,placeRequest:places}));
   await until(()=>button(host,'Edit profile'));const before=JSON.stringify(f.tables.UserDailyMessage);
   button(host,'Edit profile').click();await until(()=>host.querySelector('#display_name'));await until(()=>document.activeElement===host.querySelector('#display_name'));
   setInput(host.querySelector('#display_name'),'Draft');setInput(host.querySelector('#birth_date'),'');await pause();host.querySelector('[data-you-profile-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
   await until(()=>host.querySelector('#birth_date-error'));await until(()=>document.activeElement===host.querySelector('#birth_date'));check(host.querySelector('#display_name').value==='Draft','draft after invalid DOB');
   setInput(host.querySelector('#birth_date'),'1990-01-01');await pause();host.querySelector('[data-you-profile-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
   await until(()=>host.querySelector('[data-you-profile-status]')?.textContent === 'Profile saved.');check(f.tables.UserProfile[0].display_name==='Draft'&&before===JSON.stringify(f.tables.UserDailyMessage));
   check(host.querySelector('[data-you-profile-status]').closest('section').querySelector('h2').textContent==='Personal details');
   check(!host.querySelector('[data-you-preferences-status]').textContent);
   await until(()=>document.activeElement===button(host,'Edit profile'));button(host,'Edit profile').click();await until(()=>host.querySelector('#display_name'));setInput(host.querySelector('#display_name'),'Discard');button(host,'Cancel').click();await until(()=>!host.querySelector('[data-you-profile-form]'));check(f.tables.UserProfile[0].display_name==='Draft');
 })],
 ['YU02','Saved place survives provider outage and explicit clear remains coherent through actual form',async()=>probe(async(root,host)=>{
   const f=youFixture();Object.assign(f.tables.UserProfile[0],f.place);root.render(createElement(You,{language:'en',request:f.request,placeRequest:places}));
   await until(()=>button(host,'Edit profile'));button(host,'Edit profile').click();await until(()=>host.querySelector('#birthplace[role=combobox]'));
   check(host.querySelector('#birthplace[role=combobox]').value.includes('Synthetic Settlement'));
   setInput(host.querySelector('#birthplace'),'Edited label');await pause();host.querySelector('[data-you-profile-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
   await until(()=>host.querySelector('#birthplace-error'));check(f.tables.UserProfile[0].birthplace_geonames_id===123&&f.resolves===0);
   button(host,'Cancel').click();await until(()=>!host.querySelector('[data-you-profile-form]'));button(host,'Edit profile').click();await until(()=>host.querySelector('#birthplace'));
   check(host.querySelector('#birthplace').value.includes('Synthetic Settlement'),'cancel/re-edit did not restore persisted selection');setInput(host.querySelector('#display_name'),'Preserved');await pause();host.querySelector('[data-you-profile-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
   await until(()=>host.querySelector('[data-you-profile-status]')?.textContent === 'Profile saved.');check(f.tables.UserProfile[0].birthplace_geonames_id===123&&f.resolves===0);
   button(host,'Edit profile').click();await until(()=>host.querySelector('[data-place-clear]'));host.querySelector('[data-place-clear]').click();await pause();host.querySelector('[data-you-profile-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));await until(()=>f.tables.UserProfile[0].birthplace_geonames_id===null);
 })],
 ['YU03','Unconfirmed save locks draft, readonly result check confirms; logout invalidates a late response',async()=>probe(async(root,host)=>{
   const f=youFixture();let logout=0;root.render(createElement(You,{language:'en',request:f.request,placeRequest:places,onLogout:()=>{logout++;window.dispatchEvent(new Event('shinka-session-ended'));}}));
   await until(()=>button(host,'Edit profile'));button(host,'Edit profile').click();await until(()=>host.querySelector('#display_name'));setInput(host.querySelector('#display_name'),'Lost response');await pause();
   f.once('after',c=>c.name==='UserProfile'&&c.method==='updateMany');host.querySelector('[data-you-profile-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
   await until(()=>button(host,'Check saved result'));check(host.querySelector('#display_name').disabled&&!host.querySelector('[data-you-profile-status]')?.textContent);
   button(host,'Check saved result').click();await until(()=>host.querySelector('[data-you-profile-status]')?.textContent === 'Profile saved.');button(host,'Sign Out').click();await until(()=>!host.querySelector('[data-you-consent]'));check(logout===1&&!host.textContent.includes('Lost response'));
 })],
 ['YU04','TR/EN 320px 200% real form labels, min touch, approved legal links and no fake notification actions',async()=>probe(async(root,host)=>{
   for(const language of ['tr','en']) {
     const f=youFixture();root.render(createElement(You,{key:language,language,request:f.request,placeRequest:places}));await until(()=>host.querySelector('[data-you-root]')?.lang===language&&button(host,language==='tr'?'Profili düzenle':'Edit profile'));
     const labels=[...host.querySelectorAll('[data-you-profile-summary] dt')].map(el=>el.textContent);
     const expected=language==='tr'?['İsim','Doğum tarihi','Doğum saati','Doğum yeri','Güneş burcu']:['Name','Date of birth','Birth time','Birthplace','Sun sign'];
     check(labels.join('|')===expected.join('|'));
     button(host,language==='tr'?'Profili düzenle':'Edit profile').click();await until(()=>host.querySelector('[data-you-profile-form]'));
     check(host.querySelector('label[for="display_name"]').textContent.includes(language==='tr'?'(isteğe bağlı)':'(optional)'));
     const legal=[...host.querySelectorAll('a[href^="https:"]')];
     check(legal.length===2&&legal[0].getAttribute('href')===`${PRIVACY_URL}?lang=${language}`&&legal[1].getAttribute('href')===`${TERMS_URL}?lang=${language}`);
     const iso=f.tables.UserProfile[0].birth_date, [year,month,day]=iso.split('-');
     check(host.querySelector('#birth_date').value===iso);
     check(host.querySelector('#you-edit-birth-date').textContent===(language==='tr'?`${day}.${month}.${year}`:new Intl.DateTimeFormat('en-GB',{dateStyle:'long',timeZone:'UTC'}).format(new Date(iso))));
     const withdraw=host.querySelector('[data-you-withdraw]'), deleteLink=host.querySelector('a[href^="/account-privacy?intent=delete"]');
     check(host.querySelector('[data-you-consent]')?.textContent===(language==='tr'?'Onam verildi':'Consent granted'));
     check(withdraw?.textContent===(language==='tr'?'Onamı geri çek':'Withdraw consent')&&withdraw?.getAttribute('href')===`/account-privacy?intent=withdraw&lang=${language}`);
     check(withdraw.parentElement!==deleteLink.parentElement&&deleteLink.getBoundingClientRect().top-withdraw.getBoundingClientRect().bottom>=16);
     check(!host.querySelector('[role=switch],[data-you-consent-toggle]'));
     const picker=host.querySelector('#birth_time');
     check(picker.tagName==='BUTTON'&&picker.getAttribute('aria-haspopup')==='dialog');
     picker.querySelector('svg').dispatchEvent(new MouseEvent('click',{bubbles:true}));await until(()=>document.querySelector('[data-time-dialog][open]'));
     check(!document.querySelector('[data-time-dialog] input,[data-time-dialog] textarea'));
     /** @type {HTMLSelectElement} */ (document.querySelector('[data-time-dialog] select[name=hour]')).value='23';/** @type {HTMLSelectElement} */ (document.querySelector('[data-time-dialog] select[name=minute]')).value='59';
     /** @type {HTMLButtonElement} */ (document.querySelector('button[data-time-set]')).click();await until(()=>!document.querySelector('[data-time-dialog]'));check(picker.value==='23:59');
     picker.click();await until(()=>document.querySelector('[data-time-dialog][open]'));
     check(/** @type {HTMLSelectElement} */ (document.querySelector('[data-time-dialog] select[name=hour]')).value==='23');
     /** @type {HTMLButtonElement} */ (document.querySelector('button[data-time-cancel]')).click();await until(()=>!document.querySelector('[data-time-dialog]'));check(picker.value==='23:59');
     picker.click();await until(()=>document.querySelector('[data-time-dialog][open]'));
     check(!document.querySelector('[data-time-clear]'));
     /** @type {HTMLSelectElement} */ (document.querySelector('[data-time-dialog] select[name=hour]')).value='';
     /** @type {HTMLSelectElement} */ (document.querySelector('[data-time-dialog] select[name=minute]')).value='';
     /** @type {HTMLButtonElement} */ (document.querySelector('button[data-time-set]')).click();await until(()=>!document.querySelector('[data-time-dialog]'));check(picker.value==='');
     check(legal.every(link=>link.getAttribute('target')==='_blank'&&link.getAttribute('rel')?.includes('noopener')));
     check(legal[1].textContent===(language==='tr'?'Kullanım Koşulları':'Terms of Service'));
     check(!host.textContent.includes('yayımlanmadı')&&!host.textContent.includes('not been published'));
     check(host.querySelectorAll('input[type="checkbox"]').length===0&&host.querySelectorAll('input[type="time"]').length===0);
     check([...host.querySelectorAll('input,select')].every(el=>el.closest('label')||host.querySelector(`label[for="${el.id}"]`)));
     for(const scale of [1,2]) {
       if(scale===2){const sizes=[...host.querySelectorAll('h1,h2,p,dt,dd,button,a,span,label,input,select,legend')].map(el=>({el,size:parseFloat(getComputedStyle(el).fontSize)}));for(const {el,size} of sizes)el.style.fontSize=`${size*2}px`;}
       check(host.scrollWidth<=321,'you horizontal overflow');
       check([...host.querySelectorAll('button,a,select,input:not([type="checkbox"])')].every(el=>{const r=el.getBoundingClientRect();return r.width>=44&&r.height>=44;}),'you touch geometry');
       }
       Object.assign(f.tables.UserHealthConsent[0],{consent_status:'WITHDRAWN',withdrawn_at:f.now().toISOString()});
       root.render(createElement(You,{key:`${language}-withdrawn`,language,request:f.request,placeRequest:places}));
       await until(()=>host.querySelector('[data-you-consent]')?.textContent===(language==='tr'?'Onam verilmedi':'Consent not granted'));
       check(!host.querySelector('[data-you-withdraw]'));
       }
 })],
 ['YU05','Admin link only current verified prop; unsaved preferences never switch locale and reopen persisted state',async()=>probe(async(root,host)=>{
   const f=youFixture();let saved=0;const render=isAdmin=>root.render(createElement(You,{language:'en',request:f.request,placeRequest:places,isAdmin,onSaved:()=>{saved++;}}));
   render(false);await until(()=>host.querySelector('#you-language'));check(!host.querySelector('a[href="/internal"]'));
   host.querySelector('#you-language').click();const pickEn=()=>/** @type {HTMLElement|null} */(document.querySelector('[data-pref-sheet="you-language"] [data-option="en"]'));await until(pickEn);pickEn().click();await pause();check(saved===0&&host.querySelector('[data-you-root]').lang==='en');
   const submit=()=>host.querySelector('[data-you-preferences-form]').dispatchEvent(new Event('submit',{bubbles:true,cancelable:true}));
   submit();await until(()=>saved===1&&host.querySelector('[data-you-preferences-status]')?.textContent==='Preferences saved.');
   check(f.tables.UserPreferences[0].language_code==='en'&&!host.querySelector('[data-you-profile-status]').textContent);
   const calls=f.state.calls.length;
   submit();await until(()=>!host.querySelector('[data-you-preferences-status]').textContent);
   check(saved===1&&f.state.calls.length===calls&&!host.querySelector('[data-you-profile-status]').textContent);
   render(true);await until(()=>host.querySelector('a[href="/internal"]'));render(false);await until(()=>!host.querySelector('a[href="/internal"]'));
 })],
];