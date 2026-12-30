import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import { useDailyMessage } from '@/features/daily/useDailyMessage';
import { loadStaticEvidence } from '../inspection/sourceScanner';
import { calendarOperation } from '../../../base44/shared/calendarOperation.js';
import { createCalendarClient } from '../../../base44/shared/nativeCalendarClient.js';
import { dailyMessageOperation } from '../../../base44/shared/dailyMessageOperation.js';
import { journeyBoundaries } from '../../../base44/shared/journeyAdmission.js';
import { recoveryFixture } from './dailyRecoveryTests';
import { youFixture, profileIntent, preferencesIntent } from './youFixture';
import { check, rejects } from './dataModelTests';
import { waitForFixture } from './domWait';

const zone = 'Europe/Istanbul';
const version = () => 'terms-v1';
const writes = rows => rows.filter(row => !['filter','get'].includes(row.method));
const totals = (f, start = 0) => {
  const calls = f.state.calls.slice(start);
  return { reads: calls.filter(c => c.method==='filter').length, get: calls.filter(c => c.method==='get').length,
    writes: writes(calls).length };
};
function calendar(f, owner = 'ownerA') {
  return body => calendarOperation(createCalendarClient(f.raw(owner), null, version),
    { timezone:zone, ...body }, {native:true, now:f.now});
}
function hold(f, test) {
  let ready, release;
  const reached = new Promise(resolve => { ready = () => resolve(true); });
  const wait = new Promise(resolve => { release = () => resolve(true); });
  f.state.before = async call => {
    if (!test(call)) return;
    f.state.before = null;
    ready();
    await wait;
  };
  return { reached, release: () => release() };
}

// Independent clients always re-enter the backend. Only persisted fixture rows
// are shared. Counts here exclude auth and the injected content library. The
// journey and SDK loopback gates separately count physical transport costs.
/** @type {import('./testTypes').FoundationTest[]} */
export const MULTI_SESSION_TESTS = [
  ['MS01','Two phones one second apart, including Preview and Published over the same rows', async () => {
    const f = recoveryFixture();
    const gate = hold(f, c => c.name==='UserDailyMessage' && c.method==='updateMany');
    const first = f.run('today');
    await Promise.race([gate.reached, first.then(()=>{throw Error('assignment did not pause');})]);
    f.state.time = new Date(f.now().getTime()+1000).toISOString();
    let second;
    try { second = await f.run('today',zone,0.95); } finally { gate.release(); }
    const late = await first;
    check(late.persisted && second.persisted && !late.created && second.created);
    check(f.tables.UserDailyMessage.length===1 && late.daily.id===second.daily.id);
    const start = f.state.calls.length;
    const reopened = await Promise.all([f.run('existing'),f.run('today')]);
    check(reopened.every(r=>r.daily.id===late.daily.id) && totals(f,start).writes===0);
    check(totals(f,start).reads===17 && totals(f,start).get===4);
    check(totals(f).reads<=63 && totals(f).get<=14 && totals(f).writes===4);
    return {evidence:{all:totals(f),reopen:totals(f,start)}};
  }],
  ['MS02','Day and zone changes replace only the requested day, never an existing winner',async()=>{
    const f = recoveryFixture();
    f.state.time='2026-10-20T20:59:59.000Z';
    const old = await f.run('today');
    f.state.time='2026-10-20T21:00:00.000Z';
    const fresh = await f.run('today');
    const start = f.state.calls.length;
    const west = await f.run('existing','UTC');
    check(old.daily.shinka_date==='2026-10-20' && fresh.daily.shinka_date==='2026-10-21');
    check(old.daily.id===west.daily.id && fresh.daily.id!==west.daily.id && f.tables.UserDailyMessage.length===2);
    check(totals(f,start).writes===0 && totals(f,start).reads===8 && totals(f).reads<=60 && totals(f).get<=14 && totals(f).writes===6);
    return {evidence:totals(f)};
  }],
  ['MS03','Parallel owners and a separate application never share an assignment or response',async()=>{
    const f=recoveryFixture(), isolated=recoveryFixture();
    for (const name of ['UserProfile','UserPreferences','UserTermsAcceptance']) {
      const table=f.tables[name]; table.push({...table[0],user_id:'ownerB',id:'second-'+name});
    }
    const [a,b,other]=await Promise.all([f.run('today'), f.run('today',zone,0.7,'ownerB'), isolated.run('today')]);
    check(a.persisted && b.persisted && other.persisted && a.daily.id!==b.daily.id);
    check(f.tables.UserDailyMessage.length===2 && isolated.tables.UserDailyMessage.length===1);
    for (const {result,owner} of [{result:a,owner:'ownerA'},{result:b,owner:'ownerB'}]) {
      check(f.tables.UserDailyMessage.some(r=>r.id===result.daily.id && r.user_id===owner));
    }
    check(totals(f).writes===6 && totals(isolated).writes===3 && totals(f).reads<=52 && totals(isolated).reads<=26);
    return {evidence:{shared:totals(f),isolated:totals(isolated)}};
  }],
  ['MS04','Move versus move or delete has a single local issuer, a readable winner and a fresh retry',async()=>{
    const costs=[];
    for(const operation of ['edit','delete']){
      const f=recoveryFixture(true), a=calendar(f), b=calendar(f);
      f.tables.UserPeriodRecord.push({id:'period',user_id:'ownerA',period_start_date:'2026-10-01'});
      const {revision}=await a({action:'read'});
      const move={action:'edit',period_id:'period',date:'2026-10-02',action_id:crypto.randomUUID(),revision};
      const rival={action:operation,period_id:'period',action_id:crypto.randomUUID(),revision,
        ...(operation==='edit'?{date:'2026-10-03'}:{})};
      const gate=hold(f,c=>c.name==='UserCalendarAction'&&c.method==='create');
      const first=a(move);
      await Promise.race([gate.reached,first.then(()=>{throw Error('missing receipt gate');})]);
      try {
        const start=f.state.calls.length;
        await rejects(()=>b(rival),'CALENDAR_STATE_CHANGED');
        check(totals(f,start).writes===0 && totals(f,start).reads===2);
        check((await b({action:'read'})).starts[0].date==='2026-10-01');
      } finally { gate.release(); }
      check((await first).mutationConfirmed);
      const start=f.state.calls.length;
      await rejects(()=>b(rival),'CALENDAR_STATE_CHANGED');
      const observed=await b({action:'read'});
      check(observed.writable && observed.starts[0].date==='2026-10-02' && totals(f,start).writes===0);
      const saved=await b({...rival,revision:observed.revision,action_id:crypto.randomUUID()});
      check(saved.mutationConfirmed && !saved.pendingReview && f.tables.UserCalendarAction.every(r=>r.status==='APPLIED'));
      check(operation==='edit'?saved.starts[0].date==='2026-10-03':saved.starts.length===0);
      check(totals(f).writes===6 && f.tables.UserCalendarAction.length===2);
      check(totals(f).reads<=228 && totals(f).get<=22);
      costs.push(totals(f));
    }
    return {evidence:{costs}};
  }],
  ['MS05','A changed owner or withdrawn grant during assignment cannot cross the next physical boundary',async()=>{
    const costs=[];
    for(const reason of ['account','withdrawal','terms']){
      const f=recoveryFixture(true), raw=f.raw();
      f.tables.UserTermsAcceptance.push({...f.tables.UserTermsAcceptance[0],user_id:'ownerB',id:'termsB'});
      f.state.after=c=>{
        if(c.name!=='UserProfile'||c.method!=='updateMany')return;
        f.state.after=null;
        if(reason==='account')raw.auth.me=async()=>({id:'ownerB',role:'user'});
        if(reason==='withdrawal')f.tables.OwnerRestriction.push({id:'privacy',user_id:'ownerA',kind:'WITHDRAW_HEALTH',
          status:'IN_PROGRESS',request_key:'request',requested_at:f.now().toISOString()});
        if(reason==='terms')f.tables.UserTermsAcceptance.length=0;
      };
      await rejects(()=>dailyMessageOperation({...f.client(),...journeyBoundaries(raw,version,false)},
        {action:'today',timezone:zone},{native:true,now:f.now,library:f.library}),
        {account:'AUTH_REQUIRED',withdrawal:'HEALTH_DELETION_PENDING',terms:'TERMS_REQUIRED'}[reason]);
      check(totals(f).reads<=29 && totals(f).get<=4);
      check(totals(f).writes===2 && f.tables.UserDailyMessage.length===1 && !f.tables.UserDailyMessage[0].user_id);
      costs.push(totals(f));
    }
    return {evidence:{costs}};
  }],
  ['MS06','Independent Profile revisions preserve cross-device language, theme and profile changes',async()=>{
    const f=youFixture({native:true}), old=await f.request('read');
    const change={...preferencesIntent(old,{language_code:old.preferences.language_code==='en'?'tr':'en'}),theme_code:'dark'};
    const saved=await f.request('savePreferences',change);
    await f.request('saveProfile',profileIntent(old,{display_name:'New'}));
    const start=f.state.calls.length;
    const stale=await f.http({action:'savePreferences',...preferencesIntent(old),theme_code:'light'});
    check(stale.status===409 && (await stale.json()).error_code==='YOU_EDIT_CONFLICT');
    const fresh=await f.request('read');
    check(fresh.profile.display_name==='New' && fresh.preferences.language_code===change.language_code &&
      fresh.preferences.theme_code==='dark' && fresh.preferences.revision===saved.preferences.revision);
    check(totals(f,start).writes===0 && totals(f).writes===2 && totals(f).reads<=69);
    return {evidence:totals(f)};
  }],
  ['MS07','Ready Home suppresses hidden and repeated passive reads, but not a new day, access loss or a manual pull',async(context={})=>{
    const host=document.createElement('div');document.body.append(host);
    const root=createRoot(host);
    let day='d1',now=0;
    /** @type {ReturnType<typeof useDailyMessage>} */
    let hook;
    const calls=[];
    const request=async options=>{calls.push(options.readExisting);return {persisted:true,state:'ACTIVE_EXISTING_USER',daily:{id:day}};};
    const currentDay=()=>day,clock=()=>now;
    function Probe({active}){
      hook=useDailyMessage(request,null,currentDay,active,clock);
      return createElement('span',null,hook.value?.daily?.id);
    }
    const show=active=>flushSync(()=>root.render(createElement(Probe,{active})));
    const focus=()=>{window.dispatchEvent(new Event('focus'));document.dispatchEvent(new Event('visibilitychange'));};
    try {
      show(true);await waitForFixture(()=>host.textContent===day,host,context);
      show(false);now=500;focus();show(true);focus();
      check(calls.length===1,'ready Home re-read');
      await hook.reload();check(calls.length===2 && calls[1]===true);
      show(false);day='d2';focus();check(calls.length===2,'hidden tab requested content');
      show(true);focus();await waitForFixture(()=>host.textContent===day,host,context);
      check(calls.length===3 && calls[2]===false,'day change was delayed or duplicated');
      now+=1001;show(false);show(true);focus();
      check(calls.length===4 && calls[3]===true,'stale day did not refresh exactly once');
      flushSync(()=>window.dispatchEvent(new Event('shinka-session-ended')));
      focus();check(!host.textContent && calls.length===4);
    } finally {root.unmount();host.remove();}
  }],
  ['MS09','Simultaneous independently admitted moves and deletes leave a writable Calendar',async()=>{
    const costs=[];
    for (const operation of ['edit','delete']) {
      const f=recoveryFixture(true), a=calendar(f);
      // Separate process-local key spaces over the same persisted rows.
      // Both clients must reach the real receipt dispatch before either commits.
      const remote={...f.raw(),getConfig:()=>({appId:'other-worker'})};
      const b=body=>calendarOperation(createCalendarClient(remote,null,version),
        {timezone:zone,...body},{native:true,now:f.now});
      f.tables.UserPeriodRecord.push({id:'period',user_id:'ownerA',period_start_date:'2026-10-01'});
      const {revision}=await a({action:'read'});
      let arrived=0,release;
      const both=new Promise(resolve=>{release=()=>resolve(true);});
      f.state.before=async call=>{
        if(call.name!=='UserCalendarAction'||call.method!=='create')return;
        if(++arrived===2) release();
        await both;
      };
      const intent=()=>({period_id:'period',action_id:crypto.randomUUID(),revision});
      const requests=[a({...intent(),action:'edit',date:'2026-10-02'}),
        b({...intent(),action:operation,...(operation==='edit'?{date:'2026-10-03'}:{})})];
      const results=await Promise.allSettled(requests);
      const rows=f.tables.UserCalendarAction, current=await a({action:'read'});
      const applied=rows.filter(r=>r.status==='APPLIED'), cancelled=rows.filter(r=>r.status==='CANCELLED');
      check(arrived===2 && rows.length===2 && current.writable && !current.pendingReview);
      check(applied.length<=1 && cancelled.length+applied.length===2);
      check(cancelled.every(r=>r.recovery_started===false && !r.result_revision));
      check(results.filter(r=>r.status==='fulfilled').length===applied.length);
      results.forEach(r=>check(r.status==='fulfilled'?r.value.mutationConfirmed:r.reason.code==='CALENDAR_STATE_CHANGED'));
      const periodWrites=writes(f.state.calls).filter(c=>c.name==='UserPeriodRecord');
      check(periodWrites.length===applied.length);
      const winner=applied[0];
      check(winner?.operation==='delete'?current.starts.length===0:
        current.starts[0].date===(winner?.desired_date??'2026-10-01'));
      const cost=totals(f);
      check(cost.writes===4+applied.length && cost.reads<=158 && cost.get<=16);
      costs.push(cost);
      const start=f.state.calls.length;
      await rejects(()=>b({action:'resume',action_id:cancelled[0].action_id,revision}),'CALENDAR_STATE_CHANGED');
      check(totals(f,start).writes===0);
      if (!winner) check((await a({...intent(),action:'edit',date:'2026-10-04'})).mutationConfirmed);
    }
    return {evidence:{costs}};
  }],
  ['MS10','An original issuer cannot cancel an edit already taken over by a second worker',async()=>{
    const f=recoveryFixture(true), run=calendar(f);
    f.tables.UserPeriodRecord.push({id:'period',user_id:'ownerA',period_start_date:'2026-10-01'});
    const {revision}=await run({action:'read'}), action_id=crypto.randomUUID();
    let entered;
    /** @type {() => void} */
    let release = () => { throw Error('issuer was not suspended'); };
    const reached=new Promise(resolve=>{entered=()=>resolve(true);});
    const wait=new Promise(resolve=>{release=()=>resolve(true);});
    f.state.after=async c=>{
      if(c.name==='UserHealthConsentEvent' && c.method==='filter' && f.tables.UserCalendarAction.length===1){
        f.state.after=null;entered();await wait;
      }
    };
    const original=run({action:'edit',period_id:'period',date:'2026-10-02',action_id,revision});
    await Promise.race([reached,original.then(()=>{throw Error('issuer did not pause');})]);
    const gate=hold(f,c=>c.name==='UserPeriodRecord' && c.method==='updateMany');
    const resumed=run({action:'resume',action_id,revision});
    await Promise.race([gate.reached,resumed.then(()=>{throw Error('continuation did not pause');})]);
    const receipt=f.tables.UserCalendarAction[0];
    check(receipt.recovery_started===true && receipt.status==='PENDING');
    // An independently minted rival appears before the original preflight.
    const peer={...receipt,id:'peer',action_id:crypto.randomUUID(),recovery_started:false};
    f.tables.UserCalendarAction.push(peer);
    release();
    try {
      await rejects(()=>original,'CALENDAR_ACTION_CONFLICT');
      check(receipt.status==='PENDING' && peer.status==='PENDING');
      check(f.state.calls.some(c=>c.name==='UserCalendarAction'&&c.method==='updateMany'&&
        c.args[0].id===receipt.id && c.args[0].recovery_started===false && c.args[1].$set.status==='CANCELLED'));
    } finally {peer.status='CANCELLED';gate.release();}
    check((await resumed).mutationConfirmed && receipt.status==='APPLIED');
    check(writes(f.state.calls).filter(c=>c.name==='UserPeriodRecord').length===1);
    check(totals(f).writes===5 && totals(f).reads<=129 && totals(f).get<=14);
    return {evidence:totals(f)};
  }],
  ['MS08','No retired SDK import, metrics secret, reset writer, derived entity calls or parallel Health service',async()=>{
    const manifest=await loadStaticEvidence();
    check(Array.isArray(manifest.retired) && manifest.retired.length===0);
    check(manifest.boundaries.length===0 && manifest.domain.writeSurface.ok);
  }],
];
