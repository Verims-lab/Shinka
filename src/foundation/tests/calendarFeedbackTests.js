import { createCalendarController } from '@/features/calendar/calendarController';
import { nativeFixture } from './nativeFixture';
import { check, rejects } from './dataModelTests';
import { withTestClock, testEventTurn } from './testClock';

/** @type {import('./testTypes').FoundationTest[]} */
export const CALENDAR_FEEDBACK_TESTS = [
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
