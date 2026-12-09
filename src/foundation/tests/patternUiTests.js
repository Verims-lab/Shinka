import { createTestClock } from './testClock';
import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import Pattern from '@/pages/Pattern';
import { check } from './dataModelTests';
import { calculateLunarTimeline } from '../../../base44/shared/patternCalculation.js';
import LunarTimeline from '@/features/pattern/LunarTimeline';
import { patternFixture, patternRow } from './patternFixture';
import { LUNAR_PHASES, projectLunarWindow } from '@/features/pattern/lunarWindow';
import { MoonPhase } from 'astronomy-engine';
const pause=()=>new Promise(resolve=>setTimeout(resolve,20));
async function until(predicate) { for(let i=0;i<100;i++){if(predicate())return;await pause();}throw new Error('PATTERN_UI_TIMEOUT'); }
const button=(host,text)=>[...host.querySelectorAll('button')].find(row=>row.textContent===text);
async function probe(run) {
  const host=document.createElement('div');host.style.cssText='position:fixed;left:-10000px;width:320px';document.body.appendChild(host);
  const root=createRoot(host);try{await run(root,host);}finally{root.unmount();host.remove();}
}
/** @type {import('./testTypes').FoundationTest[]} */
export const PATTERN_UI_TESTS=[
 ['PU08','Returning to a kept Pattern tab refreshes stale sections while retaining confirmed cards',async()=>probe(async(root,host)=>{
   const clock=createTestClock(),runtime={...clock.timers,now:clock.now},f=patternFixture({ astronomical:true });f.tables.UserDailyMessage.push(patternRow('2026-10-19'));
   let hold=false,calls=0;const releases=[];
   const request=async section=>{calls++;if(hold)await new Promise(resolve=>releases.push(resolve));return f.request(section);};
   const render=active=>root.render(createElement(Pattern,{language:'en',request,runtime,active}));
   try {
     render(true);await until(()=>host.querySelector('[data-theme-id]')&&host.querySelector('[data-lunar-timeline]'));
     render(false);await pause();await clock.advance(300000);check(calls===2,'hidden tab polled');
     hold=true;render(true);await until(()=>calls>=4);check(calls===4,'kept tab did not refresh on return');
     check(host.querySelector('[data-theme-id]')&&host.querySelector('[data-lunar-timeline]'),'return blanked cards');
     hold=false;releases.splice(0).forEach(fn=>fn());await until(()=>[...host.querySelectorAll('[data-pattern-section]')].every(el=>el.getAttribute('aria-busy')==='false'));
     check(calls===4&&f.state.calls.every(c=>c.method==='filter'));
   }finally{releases.splice(0).forEach(fn=>fn());clock.dispose();}
 })],
 ['PU01','Real Pattern TR/EN preserves selected IDs without refetch or writes; active nav and four lunar phases',async()=>probe(async(root,host)=>{
   const f=patternFixture({ astronomical: true });f.tables.UserDailyMessage.push(patternRow('2026-10-19'),patternRow('2026-10-18'),patternRow('2026-10-17','category-1'));let calls=0;
   const counted=section=>{calls++;return f.request(section);};
   root.render(createElement(Pattern,{language:'en',request:counted}));
   await until(()=>host.querySelector('[data-theme-id]')&&host.querySelector('[data-lunar-timeline]'));
   check([...host.querySelectorAll('[data-theme-id]')].map(el=>el.dataset.themeId).join(',')==='category-0');
   const id=host.querySelector('[data-theme-id]').dataset.themeId;check(host.textContent.includes('Take a Breath'));check(!host.querySelector('[data-theme-id] span')&&!host.textContent.includes('1 day')&&!host.textContent.includes('2 days'));
   check(![...host.querySelectorAll('header button')].some(b=>['TR','EN'].includes(b.textContent.trim())),'no header language buttons');
   root.render(createElement(Pattern,{language:'tr',request:counted}));await until(()=>host.textContent.includes('Kendine Bir Nefes'));
   check(host.querySelector('[data-theme-id]').dataset.themeId===id&&calls===2&&host.querySelectorAll('[data-lunar-label]').length===4);
   check(host.querySelector('nav a[aria-current="page"]').getAttribute('href')==='/pattern?lang=tr');
   check([...host.querySelectorAll('[data-lunar-label]')].map(el=>el.textContent).join('|')==='İlk Dördün|Büyüyen Şişkin Ay|Dolunay|Küçülen Şişkin Ay');
   check([...host.querySelectorAll('[data-lunar-node] time')].map(el=>el.textContent).join(',')==='20.10,22.10,26.10,29.10');
   check(!/1 gün|2 gün|Bugün|Today|Europe\/Istanbul|Next/.test(host.textContent));
   check(f.state.calls.every(c=>c.method==='filter'));
 })],
 ['PU02','Real component failure is not empty; section retry leaves successful lunar data visible',async()=>probe(async(root,host)=>{
   const f=patternFixture({ astronomical:true });let fail=true;
   root.render(createElement(Pattern,{language:'en',request:section=>section==='themes'&&fail?Promise.reject({code:'PATTERN_READ_FAILED'}):f.request(section)}));
   await until(()=>host.querySelector('[data-lunar-timeline]')&&host.querySelector('[role="alert"]'));
   check(!host.textContent.includes('Your themes will appear after your first Shinka'));
   fail=false;button(host,'Try again').click();await until(()=>host.textContent.includes('Your themes will appear after your first Shinka'));
   check(host.querySelector('[data-lunar-timeline]')&&!host.querySelector('[role="alert"]'));
 })],
 ['PU03','Both locales fit four aligned phases at mobile widths with no horizontal scroll',async()=>probe(async(root,host)=>{
   const f=patternFixture({ astronomical:true }),request=section=>f.request(section);
   for(const language of ['tr','en']) {
     root.render(createElement(Pattern,{language,request}));
     await until(()=>host.querySelector('[data-pattern-root]')?.getAttribute('lang')===language&&host.querySelectorAll('[data-lunar-node]').length===4);
     for(const width of [320,360,390,430]) {
       host.style.width=`${width}px`;
       const nodes=[...host.querySelectorAll('[data-lunar-node]')],dates=nodes.map(node=>node.querySelector('time').getBoundingClientRect());
       const center=r=>(r.left+r.right)/2;
       check(host.scrollWidth<=width+1,'horizontal overflow');
       nodes.forEach((node,i)=>{
         const r=node.getBoundingClientRect(), name=node.querySelector('[data-lunar-label]'), css=getComputedStyle(name);
         check(name.scrollWidth<=name.clientWidth+1&&name.getBoundingClientRect().height<=2*parseFloat(css.lineHeight)+1,'phase label did not fit in two lines');
         check(Math.abs(center(r)-center(dates[i]))<=1&&Math.abs(dates[i].top-dates[0].top)<=1,'date is not aligned under Moon');
         if(i)check(nodes[i-1].getBoundingClientRect().right<=r.left,'phase slots overlap');
       });
       check([...host.querySelectorAll('button,a')].every(el=>{const r=el.getBoundingClientRect();return r.width>=44&&r.height>=44;}),'touch target');
     }
   }
 })],
 ['PU05','Lunar error preserves themes; offline retains confirmed sections, access change clears both immediately',async()=>probe(async(root,host)=>{
   const f=patternFixture({ astronomical:true });f.tables.UserDailyMessage.push(patternRow('2026-10-19'));let fail=true;
   const request=section=>section==='lunar'&&fail?Promise.reject({code:'MOON_LOOKUP_COVERAGE_REQUIRED'}):f.request(section);
   root.render(createElement(Pattern,{language:'en',request}));
   await until(()=>host.querySelector('[data-theme-id]')&&host.textContent.includes('Moon phase information is temporarily unavailable'));
   fail=false;button(host,'Try again').click();await until(()=>host.querySelector('[data-lunar-timeline]'));
   window.dispatchEvent(new Event('offline'));await until(()=>host.querySelectorAll('[role="alert"]').length===2);
   check(host.querySelector('[data-theme-id]')&&host.querySelector('[data-lunar-timeline]'));
   window.dispatchEvent(new Event('online'));await until(()=>host.querySelector('[data-theme-id]')&&host.querySelector('[data-lunar-timeline]'));
   f.tables.UserProfile[0].account_status='INACTIVE';window.dispatchEvent(new Event('shinka-health-access-changed'));
   await until(()=>host.querySelectorAll('[role="alert"]').length===2);
   check(!host.querySelector('[data-theme-id]')&&!host.querySelector('[data-lunar-timeline]'));
 })],
 ['PU06','Real hook/component keeps both cards through 120s idle, 300s refresh and failed section retry',async()=>probe(async(root,host)=>{
   const clock=createTestClock(),f=patternFixture({ astronomical:true });f.tables.UserDailyMessage.push(patternRow('2026-10-19'));
   let hold=false,fail=false,calls=0;const releases=[];
   const request=async section=>{calls++;if(hold)await new Promise(resolve=>releases.push(resolve));if(fail&&section==='lunar')throw {code:'PATTERN_READ_FAILED'};return f.request(section);};
   try {
     root.render(createElement(Pattern,{language:'en',request,runtime:{...clock.timers,now:clock.now}}));
     await until(()=>host.querySelector('[data-theme-id]')&&host.querySelector('[data-lunar-timeline]'));
     const name=host.querySelector('[data-theme-id]').textContent,moon=host.querySelector('[data-lunar-timeline]').textContent;
     await clock.advance(120000);check(calls===2&&host.querySelector('[data-theme-id]').textContent===name&&host.querySelector('[data-lunar-timeline]').textContent===moon);
     hold=true;await clock.advance(180000);check(calls===4);check(host.querySelector('[data-theme-id]')&&host.querySelector('[data-lunar-timeline]')&&!host.textContent.includes('Loading…'));
     fail=true;hold=false;releases.splice(0).forEach(fn=>fn());await until(()=>host.querySelector('[role="alert"]'));
     check(host.querySelector('[data-theme-id]').textContent===name&&host.querySelector('[data-lunar-timeline]').textContent===moon);
     fail=false;button(host,'Try again').click();await until(()=>!host.querySelector('[role="alert"]'));check(calls===5);
     root.render(createElement('div',null,'replacement'));await until(()=>host.textContent==='replacement');check(clock.pending()===0);
   }finally{clock.dispose();}
 })],
 ['PU07','Partial Moon coverage keeps known phase and no invented completed graph in either language',async()=>probe(async(root,host)=>{
   const f=patternFixture(),request=section=>f.request(section);f.tables.MoonPhaseLookup=f.tables.MoonPhaseLookup.slice(0,3);
   root.render(createElement(Pattern,{language:'en',request}));await until(()=>host.querySelector('[data-lunar-timeline]'));
   check(host.querySelector('[data-lunar-current]').textContent.includes('Full Moon')&&!host.querySelector('[data-lunar-timeline] time'));
   check(host.querySelector('[data-lunar-timeline] [role="status"]').textContent.includes('temporarily unavailable'));
   root.render(createElement(Pattern,{language:'tr',request}));await until(()=>host.querySelector('[data-lunar-current]').textContent.includes('Dolunay'));
   check(host.querySelector('[data-lunar-timeline] [role="status"]').textContent.includes('kullanılamıyor')&&!host.querySelector('[data-lunar-timeline] svg, [data-lunar-timeline] ol'));
 })],
 ['PU09','Lunar windows roll through all eight crossings, retain major dates and format the owner’s local day',async()=>probe(async(root,host)=>{
   const rows=patternFixture({ astronomical:true }).tables.MoonPhaseLookup;
   const at=(instant,zone='Europe/Istanbul')=>calculateLunarTimeline(rows,new Date(instant),zone);
   const month=at('2026-12-09T12:00:00Z'),first=projectLunarWindow(month);
   check(first.map(p=>p.index).join(',')==='0,1,2,3');
   const events=[...first,...projectLunarWindow(at('2026-12-24T12:00:00Z'))];
   check(events.length===8);
   for(const [i,event] of events.entries()) {
     const lunar=at(event.startsAt+1000), window=projectLunarWindow(lunar);
     check(event.index===i&&window.map(p=>p.index).join(',')===Array.from({length:4},(_,j)=>(i+j)%8).join(','),'invalid cyclic window');
     check(projectLunarWindow(at(event.startsAt-1000))[0].index===(i+7)%8,'phase changed before the crossing');
     const angle=MoonPhase(new Date(event.startsAt)), delta=Math.abs(((angle-i*45+540)%360)-180);
     check(delta<.01,'not an astronomical longitude crossing');
     for(const p of window) {
       const stored=rows.find(r=>Date.parse(r.start_at_utc)===p.startsAt);
       if(p.index%2===0&&p.startsAt<=Date.parse(lunar.timeline.nodes[4].instant))check(stored,'stored major transition changed');
     }
     root.render(createElement('div',{className:'lunar-card'},createElement(LunarTimeline,{lunar,language:'en'})));
     await until(()=>host.querySelector('[data-lunar-node]')?.getAttribute('data-phase')===LUNAR_PHASES[i]);
     const nodes=[...host.querySelectorAll('[data-lunar-node]')];
     check(nodes.length===4&&nodes.map(n=>n.dataset.phase).join(',')===window.map(p=>LUNAR_PHASES[p.index]).join(','));
     nodes.forEach((node,j)=>{
       check(Boolean(node.querySelector('[data-lunar-halo]'))===(j===0)&&(node.getAttribute('aria-current')==='step')===(j===0));
       if(j)check(node.querySelector('time').dateTime===new Date(window[j].startsAt).toISOString());
     });
     check([...host.querySelectorAll('svg')].every(el=>el.getAttribute('aria-hidden')==='true'),'decoration exposed');
   }
   for(const [zone,instant,day] of [['America/Los_Angeles','2026-11-01T00:30:00Z','2026-10-31'],['Europe/Berlin','2026-11-01T00:30:00Z','2026-11-01'],['Europe/Istanbul','2026-12-31T22:30:00Z','2027-01-01']]) {
     root.render(createElement(LunarTimeline,{key:zone,lunar:at(instant,zone),language:'tr'}));
     await until(()=>host.querySelector('time')?.dateTime===day);
     check(host.querySelector('time').textContent===`${day.slice(8)}.${day.slice(5,7)}`);
   }
   check(projectLunarWindow(at('2027-01-04T12:00:00Z'))[3].startsAt>Date.parse('2027-01-07T20:25:00Z'),'missing next-cycle first quarter');
   const bad={...month,timeline:{...month.timeline,nodes:month.timeline.nodes.map((n,i)=>i===1?{...n,instant:'2026-12-10T00:00:00Z'}:n)}};
   check(!projectLunarWindow(bad),'unreliable crossing produced a date');
 })],
 ['PU04' ,'Unmount discards pending response in real component',async()=>probe(async(root,host)=>{
   const f=patternFixture();
   /** @type {(value: any) => void} */
   let release;
   const pending=new Promise(resolve=>{release=resolve;});
   root.render(createElement(Pattern,{language:'en',request:()=>pending}));await until(()=>host.querySelector('[role="status"]'));
   root.render(createElement('div',null,'replacement'));await pause();release(await f.request('themes'));await pause();
   check(host.textContent==='replacement'&&!host.querySelector('[data-pattern-root]'));
 })],
];