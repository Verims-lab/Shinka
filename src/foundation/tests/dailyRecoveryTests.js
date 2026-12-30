import { journeyBoundaries } from '../../../base44/shared/journeyAdmission.js';
import { dailyMessageOperation } from '../../../base44/shared/dailyMessageOperation.js';
import { onboardingOperation } from '../../../base44/shared/onboardingOperations.js';
import { TERMS_URL } from '../../../base44/shared/termsAcceptance.js';
import { nativeFixture } from './nativeFixture';
import { check, rejects } from './dataModelTests';

const bind = c => c.name === 'UserProfile' && c.method === 'updateMany' && c.args[1].$set.daily_slots;
const fill = c => c.name === 'UserDailyMessage' && c.method === 'updateMany';
const allocate = c => c.name === 'UserDailyMessage' && c.method === 'create';
const writes = calls => calls.filter(c => !['filter','get'].includes(c.method));
export function recoveryFixture(granted = false) {
  const f = nativeFixture({granted}), version = 'terms-v1';
  f.tables.UserTermsAcceptance.push({id:'terms',user_id:'ownerA',terms_version:version,status:'ACCEPTED',
    document_url:TERMS_URL,intent_id:crypto.randomUUID(),accepted_at:f.now().toISOString()});
  // New admission and SDK clients on every entry. Only the fixture database survives.
  const run = (action, timezone = 'Europe/Istanbul', draw = 0, owner = 'ownerA') =>
    dailyMessageOperation({...f.client(owner),...journeyBoundaries(f.raw(owner),()=>version,false)},
      {action,timezone},{native:true,now:f.now,random:()=>draw,library:f.library});
  const hydrate = () => onboardingOperation(f.client(),{action:'hydrate'},{now:f.now});
  const interrupt = async () => {
    f.once('after', bind);
    await rejects(()=>run('today'));
    check(f.tables.UserProfile[0].daily_slots && f.tables.UserDailyMessage.length === 1);
    check(!f.tables.UserDailyMessage[0].user_id && !f.state.calls.some(fill));
  };
  return {...f, run, hydrate, interrupt};
}

/** @type {import('./testTypes').FoundationTest[]} */
export const DAILY_RECOVERY_TESTS = [
 ['NA155A','Delayed assignment and an independent resume contend for exactly one physical id',async()=>{
   const f = recoveryFixture();
   let wake = () => {}, release = () => {};
   const paused = new Promise(resolve=>{wake=()=>resolve(true);}), wait = new Promise(resolve=>{release=()=>resolve(true);});
   f.state.before = async c => {
     if (!fill(c)) return;
     f.state.before = null;
     wake();
     await wait;
   };
   const first = f.run('today');
   await Promise.race([paused, first.then(()=>{throw Error('MISSING_ASSIGNMENT_BARRIER');})]);
   let second;
   try {
     const start = f.state.calls.length;
     check(!(await f.run('existing')).persisted && !writes(f.state.calls.slice(start)).length);
     second = await f.run('resume','Europe/Istanbul',0.99);
   } finally { release(); }
   const late = await first;
   const rows = f.tables.UserDailyMessage, attempts = f.state.calls.filter(fill);
   check(second.persisted && second.created && late.persisted && !late.created);
   check(rows.length === 1 && rows[0].user_id === 'ownerA' && rows[0].slot_key == null);
   check(rows[0].id === second.daily.id && rows[0].id === late.daily.id);
   check(f.state.calls.filter(allocate).length === 1 && attempts.length === 2);
   check(attempts.every(c=>c.args[0].id === rows[0].id && c.args[1].$set.message_pair_id === rows[0].message_pair_id));

   // Transport replay after a lost ack returns a zero update. Never remove
   // the very allocation that the original profile CAS published.
   const g = recoveryFixture(), raw = g.raw(), stores = raw.asServiceRole.entities;
   const profile = Reflect.get(stores,'UserProfile');
   raw.asServiceRole.entities = new Proxy(stores,{get:(target,name)=>name!=='UserProfile'?target[name]:{
     ...profile,updateMany:async(query,change)=>{
       check((await profile.updateMany(query,change)).updated===1);
       return profile.updateMany(query,change);
     },
   }});
   const replay = await dailyMessageOperation({...g.client(),...journeyBoundaries(raw,()=>'terms-v1',false)},
     {action:'today',timezone:'Europe/Istanbul'},{native:true,now:g.now,library:g.library});
   check(replay.persisted && g.tables.UserDailyMessage.length===1 && replay.daily.id===g.tables.UserDailyMessage[0].id);
   check(g.state.calls.filter(bind).length===2 && g.state.calls.filter(fill).length===1 && !g.state.calls.some(c=>c.method==='deleteMany'));
 }],
 ['NA155B','Reopen after binding and reconcile a failed final read without writing on status',async()=>{
   const f = recoveryFixture();
   await f.interrupt();
   const start = f.state.calls.length, snapshot = await f.hydrate();
   check(snapshot.state === 'FIRST_SHINKA_DEPENDENCY' && snapshot.pendingDaily && !snapshot.completionReady);
   check(!JSON.stringify(snapshot).includes('daily_slots') && !(await f.run('existing')).persisted);
   check(!writes(f.state.calls.slice(start)).length);
   let sent = false, failed = false;
   f.state.after = c => { if (fill(c)) sent = true; };
   f.state.before = c => {
     if (sent && c.name === 'UserDailyMessage' && c.method === 'filter') {
       failed = true; throw Error('LOST_FINAL_VERIFICATION');
     }
   };
   await rejects(()=>f.run('today'));
   f.state.before = f.state.after = null;
   const verify = f.state.calls.length, rows = f.tables.UserDailyMessage;
   check(failed && rows.length === 1 && rows[0].user_id === 'ownerA');
   for (const action of ['existing','resume','today']) {
     const result = await f.run(action);
     check(result.persisted && !result.created && result.daily.id === rows[0].id);
   }
   const complete = await f.hydrate();
   check(complete.state === 'ACTIVE_EXISTING_USER' && complete.completionReady && !complete.pendingDaily);
   check(!writes(f.state.calls.slice(verify)).length);
 }],
 ['NA155C','An elapsed local date cannot authorize a stale fill or consume another day',async()=>{
   const f = recoveryFixture();
   f.state.after = c => { if (bind(c)) f.state.time = '2026-10-21T12:00:00.000Z'; };
   await rejects(()=>f.run('today'),'DAILY_CONTEXT_CHANGED');
   f.state.after = null;
   const before = f.state.calls.length;
   check(!(await f.run('resume')).persisted && !writes(f.state.calls.slice(before)).length);
   const tomorrow = await f.run('today'), rows = f.tables.UserDailyMessage;
   check(tomorrow.persisted && tomorrow.daily.shinka_date === '2026-10-21');
   check(rows.length === 2 && !rows[0].user_id && tomorrow.daily.id === rows[1].id);
   const g = recoveryFixture();
   await g.interrupt();
   const since = g.state.calls.length;
   check(!(await g.run('resume','Pacific/Kiritimati')).persisted && !writes(g.state.calls.slice(since)).length);
   const same = await g.run('resume','Europe/London',0.9);
   check(same.persisted && g.tables.UserDailyMessage.length === 1 && same.daily.timezone === 'Europe/Istanbul');
   check(same.daily.id === g.tables.UserDailyMessage[0].id && writes(g.state.calls.slice(since)).length === 1);
 }],
 ['NA155D','Allocation rejection or lost reply leaves no dated assignment or false completion',async()=>{
   for (const edge of ['before','after']) {
     const f = recoveryFixture();
     f.once(edge,allocate);
     await rejects(()=>f.run('today'));
     const start = f.state.calls.length, rows = f.tables.UserDailyMessage;
     check(rows.length === Number(edge==='after') && !f.tables.UserProfile[0].daily_slots);
     check(!(await f.run('resume')).persisted && !(await f.run('existing')).persisted);
     check(!(await f.hydrate()).completionReady && !writes(f.state.calls.slice(start)).length);
     const result = await f.run('today');
     check(result.persisted && rows.length === 1 + Number(edge==='after'));
     check(rows.filter(r=>r.user_id==='ownerA' && r.shinka_date===result.daily.shinka_date).length===1);
     if (edge==='after') check(rows[0].slot_key && Object.keys(rows[0]).every(k=>['id','created_date','slot_key'].includes(k)));
     check((await f.run('today')).daily.id === result.daily.id && f.state.calls.filter(fill).length === 1);
   }
 }],
 ['NA155E','Fresh admission after interruption refuses another account or Terms and drops withdrawn inputs',async()=>{
   const f = recoveryFixture(true);
   await f.interrupt();
   const since = f.state.calls.length, rows = f.tables.UserDailyMessage;
   await rejects(()=>f.run('resume','Europe/Istanbul',0,'ownerB'));
   f.tables.UserTermsAcceptance[0].terms_version = 'expired';
   await rejects(()=>f.run('resume'));
   check(!writes(f.state.calls.slice(since)).length && rows.length === 1 && !rows[0].user_id);
   f.tables.UserTermsAcceptance[0].terms_version = 'terms-v1';
   Object.assign(f.tables.UserHealthConsent[0],{consent_status:'WITHDRAWN',withdrawn_at:f.now().toISOString()});
   const start = f.state.calls.length, result = await f.run('resume');
   check(result.persisted && rows.length === 1 && rows[0].id === result.daily.id && rows[0].user_id === 'ownerA');
   check(!f.state.calls.slice(start).some(c=>['UserPeriodRecord','UserCycleSettings','UserHealthConsentEvent'].includes(c.name)));
   check((await f.run('today')).daily.id === rows[0].id && f.state.calls.filter(fill).length === 1);
 }],
];
