import { createCalendarController } from '@/features/calendar/calendarController';
import { nativeFixture } from './nativeFixture';
import { check, rejects } from './dataModelTests';
import { withTestClock, testEventTurn } from './testClock';

/** @type {import('./testTypes').FoundationTest[]} */
export const CALENDAR_FEEDBACK_TESTS = [
 ['RC37','A confirmed add or edit satisfies a queued return to the same month and a tab return without a second read',withTestClock(async clock=>{
   for(const action of ['add','edit']){
     const f=nativeFixture(),calls=[];
     if(action==='edit')await f.change('add',{date:'2026-10-01'});
     let release=()=>{};
     const gate=new Promise(resolve=>{release=()=>resolve(undefined);});
     const c=createCalendarController(async(kind,body)=>{
       calls.push(kind);
       if(kind!=='read')await gate;
       return f.cal({action:kind,...body});
     },clock.now,clock.timers,()=>true,'ownerA');
     try{
       await c.load('2026-10');
       if(action==='edit'){c.chooseDay('2026-10-01');c.beginMove();}
       c.chooseDay('2026-10-03');
       const saving=c.submit(action);
       c.browseMonth(-1);c.browseMonth(1);
       await clock.advance(6000);
       release();await saving;
       const state=c.getSnapshot();
       check(!state.loading&&!state.viewStale&&state.success==='saved','confirmed month still loading');
       check(state.value.starts.length===1&&state.value.starts[0].date==='2026-10-03');
       check(state.value.starts[0].id===f.tables.UserPeriodRecord[0].id);
       await clock.advance(1100);await c.refresh({background:true,tabReturn:true});
       check(calls.join()===('read,'+action),'confirmed projection refetched');
       await c.refresh();check(calls.length===3,'explicit refresh must remain available');
     }finally{release();c.dispose();}
   }
 })],
 ['RC38','An uncertain add/edit waits for Retry-After and reconciles a lost reply with the same action and no second period write',withTestClock(async clock=>{
   for(const action of ['add','edit'])for(const status of [429,503]){
     const f=nativeFixture(),calls=[];
     if(action==='edit')await f.change('add',{date:'2026-10-01'});
     const previousId=f.tables.UserPeriodRecord[0]?.id;
     const c=createCalendarController(async(kind,body)=>{
       calls.push({action:kind,...body});
       const result=await f.cal({action:kind,...body});
       if(kind!=='read')throw {code:status===429?'RATE_LIMITED':'SERVICE_UNAVAILABLE',retryAfterMs:5000};
       return result;
     },clock.now,clock.timers);
     try{
       await c.load();
       if(previousId){c.chooseDay('2026-10-01');c.beginMove();}
       c.chooseDay('2026-10-03');
       const from=f.state.calls.length;
       await Promise.all([c.submit(action),c.submit(action)]);
       check(c.getSnapshot().outcome==='unknown'&&!c.getSnapshot().success);
       await clock.advance(4999);await c.refresh();await c.continueIntent();
       check(calls.length===2,'early IO');
       await clock.advance(1);await c.refresh();
       const state=c.getSnapshot();
       check(calls.length===3&&calls[2].action==='read'&&calls[1].action_id===calls[2].action_id);
       check(state.success==='saved'&&state.value.starts.length===1&&state.value.starts[0].date==='2026-10-03');
       check(!previousId||state.value.starts[0].id===previousId);
       check(f.state.calls.slice(from).filter(x=>x.name==='UserPeriodRecord'&&x.method!=='filter').length===1);
     }finally{c.dispose();}
   }
 })],
 ['RC39','Ambiguous move projections cannot remove the intent or announce success',async()=>{
   const f=nativeFixture();await f.change('add',{date:'2026-10-01'});
   const c=createCalendarController(async(kind,body)=>{
     const value=await f.cal({action:kind,...body});
     if(kind==='edit')value.starts.push({...value.starts[0],date:'2026-10-01'});
     return value;
   });
   try{
     await c.load();c.chooseDay('2026-10-01');c.beginMove();c.chooseDay('2026-10-03');
     await c.submit('edit');
     check(!c.getSnapshot().success&&c.getSnapshot().pendingOperation,'duplicate ID accepted');
     await c.refresh();
     check(c.getSnapshot().success==='saved'&&c.getSnapshot().value.starts.length===1);
   }finally{c.dispose();}
 }],

 ['RC34','APPLIED recovery remains confirmed when the inspected month refresh fails; retained data stays locked until a fresh read',withTestClock(async clock=>{
   const f=nativeFixture();f.state.time='2026-12-01T12:00:00Z';
   f.once('before',call=>call.name==='UserPeriodRecord'&&call.method==='create');
   await rejects(()=>f.change('add',{date:'2026-11-16'}));
   const original=structuredClone(f.tables.UserCalendarAction[0]),trace=[];
   let applied=false,fail=true;
   const c=createCalendarController(async(action,body)=>{
     trace.push({action,...body});
     if(action==='read'&&applied&&fail){fail=false;throw{code:'RATE_LIMITED',retryAfterMs:11000};}
     const value=await f.cal({action,...body});if(action==='resume')applied=true;return value;
   },clock.now,clock.timers);
   try{
     await c.load('2026-12');c.chooseDay('2026-12-01');await c.retry();await c.continueIntent();
     await testEventTurn();await c.refresh();
     let state=c.getSnapshot();
     check(state.outcome==='confirmed'&&!state.pendingOperation&&f.tables.UserCalendarAction[0].status==='APPLIED');
     check(f.tables.UserPeriodRecord.length===1&&f.tables.UserPeriodRecord[0].period_start_date==='2026-11-16');
     check(!state.success,'a later refresh error retained the saved announcement');
     check(state.viewStale&&state.refreshError==='RATE_LIMITED'&&state.waitingToCheck,'retained view was not identified as stale');
     const count=trace.length;await c.submit('add');await clock.advance(10999);await c.refresh();check(trace.length===count);
     await clock.advance(1);check(trace.length===count,'cooldown expiry performed IO');
     await c.refresh();state=c.getSnapshot();
     check(!state.viewStale&&!state.refreshError&&!state.success&&state.value.writable&&!state.waitingToCheck);
     check(state.month==='2026-12'&&state.value.month==='2026-12'&&state.selected==='2026-12-01');
     check(trace.filter(call=>call.action!=='read').length===1&&trace.find(call=>call.action==='resume').action_id===original.action_id);
   }finally{c.dispose();check(clock.pending()===0);}
 })],

 ['RC35','Saved feedback expires after four seconds without IO, never clears a newer result and is cancelled on privacy invalidation/dispose',withTestClock(async clock=>{
   const f=nativeFixture(),trace=[];
   const c=createCalendarController((action,body)=>{trace.push(action);return f.cal({action,...body});},clock.now,clock.timers);
   try{
     await c.load();c.chooseDay('2026-10-01');await c.submit('add');
     const count=trace.length;check(c.getSnapshot().success==='saved');
     await clock.advance(3999);check(c.getSnapshot().success==='saved'&&trace.length===count);
     await clock.advance(1);check(!c.getSnapshot().success&&c.getSnapshot().outcome==='confirmed'&&trace.length===count);
     c.chooseDay('2026-10-01');c.deletePrompt(true);await c.submit('delete');
     check(c.getSnapshot().success==='deleted');await clock.advance(1000);
     c.chooseDay('2026-10-19');await c.submit('add');check(c.getSnapshot().success==='saved');
     await clock.advance(3000);check(c.getSnapshot().success==='saved','old timer cleared a newer result');
     await clock.advance(1000);check(!c.getSnapshot().success);
     c.chooseDay('2026-10-19');c.deletePrompt(true);await c.submit('delete');check(clock.pending()===1);
     c.invalidate();check(!c.getSnapshot().success&&!c.getSnapshot().value&&clock.pending()===0);
   }finally{c.dispose();check(clock.pending()===0);}
 })],
 ['RC36','A failed refresh of a formerly writable view blocks every new mutation until a verified read; month changes and access loss cannot announce success',async()=>{
   const f=nativeFixture();let failure=null,writes=0;
   const c=createCalendarController(async(action,body)=>{
     if(action!=='read')writes++;else if(failure)throw{code:failure};
     return f.cal({action,...body});
   });
   try{
     await c.load();c.chooseDay('2026-10-01');await c.submit('add');check(c.getSnapshot().success==='saved');
     failure='RATE_LIMITED';await c.refresh();check(!c.getSnapshot().success&&c.getSnapshot().viewStale&&c.getSnapshot().value.writable);
     c.chooseDay('2026-10-19');c.beginMove();c.deletePrompt(true);
     for(const action of ['add','edit','delete'])await c.submit(action);
     check(writes===1&&!c.getSnapshot().confirmDelete&&!c.getSnapshot().moving);
     failure=null;await c.refresh();check(!c.getSnapshot().viewStale&&!c.getSnapshot().refreshError);
     await c.submit('add');check(writes===2&&c.getSnapshot().success==='saved');
     await c.load('2026-09');check(!c.getSnapshot().success&&c.getSnapshot().value.month==='2026-09');
     failure='HEALTH_DELETION_PENDING';await c.refresh();check(!c.getSnapshot().value&&!c.getSnapshot().success&&!c.getSnapshot().pendingOperation);
   }finally{c.dispose();}
 }],
];
