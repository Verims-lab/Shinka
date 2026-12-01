import { CALENDAR_READBACK_TESTS } from './calendarReadbackTests';
import { handleCalendarRequest } from '../../../base44/shared/calendarOperation.js';
import { check, rejects } from './dataModelTests';
import { nativeFixture } from './nativeFixture';
import { createCalendarController } from '@/features/calendar/calendarController';
import { calendarRequest } from '@/services/calendarService';
import { withTestClock, testEventTurn } from './testClock';
const controller=f=>createCalendarController((action,body)=>f.cal({action,...body}));
/** @type {import('./testTypes').FoundationTest[]} */
export const CALENDAR_RECOVERY_TESTS = [
 ...CALENDAR_READBACK_TESTS,
 ['RC30','An explicit Check validates compact pending proof, preserves the inspected grid and refuses mismatched receipt or unsolicited status responses',async()=>{
   const f=nativeFixture();
   const intent={action_id:crypto.randomUUID(),revision:(await f.cal()).revision};
   f.once('after',c=>c.name==='UserCalendarAction'&&c.method==='create');
   await rejects(()=>f.cal({action:'add',date:'2026-10-01',...intent}));
   const body={month:'2026-10',status_only:true,...intent}, initial=await f.cal({action:'read',month:body.month});
   const compact=await f.cal({action:'read',...body});
   check('view' in compact && compact.view==='RECEIPT_STATUS' && !('starts' in compact) && !('predictedDays' in compact));
   const transport=value=>({functions:{invoke:async()=>({data:value})}});
   const count=f.state.calls.length;
   const client=createCalendarController(async(action,payload)=>{
     if(!payload.action_id)return initial;
     check(action==='read' && payload.status_only===true);
     return calendarRequest(action,payload,transport(compact));
   });
   try{
     await client.load(body.month);client.chooseDay('2026-10-08');await client.retry();
     const ui=client.getSnapshot();
     check(ui.canContinue && ui.pendingOperation.action_id===intent.action_id && ui.value===initial && ui.selected==='2026-10-08');
     for(const invalid of [{...compact,mutationConfirmed:true},{...compact,checkedAction:{...compact.checkedAction,status:'APPLIED'}},
       {...compact,recovery:{...compact.recovery,date:'2026-10-02'}},{...compact,checkedAction:{...compact.checkedAction,action_id:crypto.randomUUID()}}]){
       await rejects(()=>calendarRequest('read',body,transport(invalid)),'CALENDAR_READBACK_CONFLICT');
     }
     await rejects(()=>calendarRequest('read',intent,transport(compact)),'CALENDAR_READBACK_CONFLICT');
     check(f.state.calls.length===count && f.tables.UserCalendarAction[0].status==='PENDING');
   }finally{client.dispose();}
 }],
 ['RC31','Only explicit unchanged ABSENT proof replays the same local write once; stale or disappeared server intents cannot continue',async()=>{
   const legacy=nativeFixture();
   const absent={month:'2026-10',action_id:crypto.randomUUID(),revision:(await legacy.cal()).revision,status_only:true};
   const invoke=async(_name,body)=>({data:await legacy.cal(body)});
   const legacyReply=await calendarRequest('read',absent,{functions:{invoke}});
   check(!legacyReply.view && Array.isArray(legacyReply.starts) && legacyReply.checkedAction.status==='ABSENT',
     '099 callers must receive their full ABSENT response');
   const compactReply=await calendarRequest('read',{...absent,checked_absence:true},{functions:{invoke}});
   check(compactReply.view==='RECEIPT_STATUS' && compactReply.checkedAction.status==='ABSENT');
   await rejects(()=>calendarRequest('read',absent,{functions:{invoke:async()=>({data:compactReply})}}));
   for(const mode of ['unchanged','changed','disappeared','competing','privacy-at-final','account-switch']){
     const f=nativeFixture(), trace=[];
     if(mode==='disappeared'){
       f.once('after', c=>c.name==='UserCalendarAction' && c.method==='create');
       await rejects(()=>f.change('add',{date:'2026-10-01'}));
     }
     let drop=mode!=='disappeared',owner='ownerA';
     const c=createCalendarController(async(action,body)=>{
       trace.push({action,body});
       if(action!=='read' && drop){drop=false;throw {code:'NETWORK'};}
       return calendarRequest(action,body,{functions:{invoke:async(_fn,payload)=>({data:await f.cal(payload,owner)})}});
     });
     try {
       await c.load();
       if(mode==='disappeared')f.tables.UserCalendarAction.length=0;
       else{c.select('2026-10-01');await c.submit('add');}
       const intent=c.getSnapshot().pendingOperation, initial=c.getSnapshot().value;
       if(mode==='changed')await f.change('add',{date:'2026-09-01'});
       if(mode==='competing'){
         f.once('after',call=>call.name==='UserCalendarAction' && call.method==='create');
         await rejects(()=>f.change('add',{date:'2026-09-01'}));
       }
       if(mode==='privacy-at-final'){
         f.state.after=call=>{
           if(call.name!=='UserCalendarAction' || !call.args[0].$or)return;
           f.state.after=null;
           f.tables.HealthDataDeletionJob.push({id:'withdrawal',user_id:owner,job_status:'PENDING'});
         };
       }
       trace.length=0;await c.retry();
       check(trace.length===1 && trace[0].action==='read');
       if(mode==='account-switch'){
         check(c.getSnapshot().canContinue);
         c.invalidate();owner='ownerB';await c.continueIntent();
         check(!c.getSnapshot().pendingOperation && trace.every(call=>call.action==='read') && !f.tables.UserPeriodRecord.length);
       }else if(mode==='unchanged'){
         check(c.getSnapshot().canContinue && c.getSnapshot().value===initial);
         await Promise.all([c.continueIntent(),c.continueIntent()]);
         check(trace.map(r=>r.action).join()==='read,add' && trace[1].body.action_id===intent.action_id &&
           trace[1].body.revision===intent.revision && c.getSnapshot().success==='saved' && f.tables.UserPeriodRecord.length===1);
       }else{
         check(!c.getSnapshot().canContinue && !c.getSnapshot().success);
         if(mode==='privacy-at-final')check(c.getSnapshot().value===null);
         if(mode==='competing')check(f.tables.UserCalendarAction.length===1 && f.tables.UserCalendarAction[0].action_id!==intent.action_id);
         await c.continueIntent();check(trace.every(r=>r.action==='read') && !c.getSnapshot().success);
       }
     }finally{c.dispose();}
   }
 }],
 ['RC32','Refresh 429 and write/Check 503 honor the whole provider interval; expiry requires explicit same-intent action',withTestClock(async clock=>{
   for(const phase of ['refresh','write','check']){
     const f=nativeFixture(), calls=[];
     let nextError=null;
     const c=createCalendarController(async(action,body)=>{
       calls.push({action,body});
       if(nextError){const error=nextError;nextError=null;throw error;}
       return f.cal({action,...body});
     },clock.now,clock.timers);
     try{
       await c.load();c.select('2026-10-01');
       if(phase==='check'){
         nextError={code:'NETWORK'};
         await c.submit('add');
       }
       nextError=phase==='refresh'?{code:'RATE_LIMITED',retryAfterMs:11000}:{code:'SERVICE_UNAVAILABLE',retryAfterMs:11000};
       if(phase==='refresh')await c.refresh();
       else if(phase==='write')await c.submit('add');
       else await c.retry();
       check(c.getSnapshot().waitingToCheck && !!c.getSnapshot().value);
       const attempts=calls.length;
       await clock.advance(10999);await Promise.all([c.submit('add'),c.retry(),c.refresh(),c.continueIntent()]);
       check(calls.length===attempts && !f.tables.UserCalendarAction.length);
       await clock.advance(1);check(calls.length===attempts && !c.getSnapshot().waitingToCheck);
       if(phase==='refresh'){await c.submit('add');check(calls.length===attempts,'stale view admitted a new write');await c.refresh();await c.submit('add');}
       else{await c.retry();await c.continueIntent();}
       const writes=calls.filter(call=>call.action!=='read');
       check(writes.length===(phase==='refresh'?1:2) && writes.every(call=>call.body.action_id===writes[0].body.action_id) &&
         c.getSnapshot().success==='saved' && f.tables.UserPeriodRecord.length===1);
     }finally{c.dispose();}
   }
 })],
 ['RC16','Unsaved consent survives only unchanged admitted empty-calendar reads and is cleared by revised, restricted or private state',async()=>{
   for(const changed of ['revision','paused','pending','privacy']){
     const f=nativeFixture({granted:false}),before=JSON.stringify(f.tables);let mode=null;
     const c=createCalendarController(async(action,body)=>{
       check(action==='read','inspection attempted a write');
       if(mode==='privacy')throw{code:'HEALTH_DELETION_PENDING'};
       return{...await f.cal({action,...body}),...(mode==='revision'?{revision:'a'.repeat(64)}:mode==='paused'?{writable:false}:mode==='pending'?{pendingReview:true,writable:false}: {})};
     });
     try{
       await c.load('2026-10');c.consent(true);await c.load('2026-09');check(c.getSnapshot().consent,'unchanged month read lost explicit intent');
       c.chooseDay('2026-09-19');check(c.getSnapshot().consent&&c.getSnapshot().selected==='2026-09-19');
       mode=changed;await c.refresh();check(!c.getSnapshot().consent,'changed or restricted response retained consent intent');
       c.invalidate();check(!c.getSnapshot().consent&&c.getSnapshot().value===null);check(JSON.stringify(f.tables)===before,'consent inspection mutated persisted fixtures');
     }finally{c.dispose();}
   }
 }],
 ['RC14','Read-only inspection survives an in-flight status check or continuation and ignores the old month projection',async()=>{
   for(const phase of ['check','write']){
     const f=nativeFixture();f.state.time='2026-11-27T12:00:00Z';f.once('before',x=>x.name==='UserPeriodRecord'&&x.method==='create');await rejects(()=>f.change('add',{date:'2026-11-11'}));
     let arm=false,release=()=>{},started=()=>{};const gate=new Promise(resolve=>{started=()=>resolve(undefined);}),calls=[];
     const c=createCalendarController(async(action,body)=>{calls.push({action,...body});if(arm&&(phase==='check'?action==='read':action!=='read')){arm=false;const value=phase==='check'?await f.cal({action,...body}):null;started();await new Promise(resolve=>{release=()=>resolve(undefined);});return value||f.cal({action,...body});}return f.cal({action,...body});});
     try{
       await c.load('2026-11');c.chooseDay('2026-11-15');if(phase==='write')await c.retry();
       arm=true;const work=phase==='check'?c.retry():c.continueIntent();await gate;
       c.chooseDay('2026-11-20');check(c.getSnapshot().selected==='2026-11-20'&&c.getSnapshot().pendingOperation.date==='2026-11-11','busy task blocked inspection');
       await c.load('2026-12');c.chooseDay('2026-12-02');release();await work;await c.refresh();
       check(c.getSnapshot().month==='2026-12'&&c.getSnapshot().value.month==='2026-12'&&c.getSnapshot().selected==='2026-12-02','late old-month response overwrote inspection');
       check(calls.filter(x=>x.action!=='read').length===(phase==='write'?1:0)&&f.tables.UserPeriodRecord.length===(phase==='write'?1:0),'inspection repeated a mutation');
       check(phase==='write'?!c.getSnapshot().pendingOperation&&!c.getSnapshot().serverPending:c.getSnapshot().pendingOperation.date==='2026-11-11');
     }finally{release();c.dispose();}
   }
 }],
 ['RC15','ABSENT, PENDING, APPLIED and conflicting receipts preserve inspection without unsafe clearing or automatic writes',async()=>{
   for(const status of ['ABSENT','PENDING','APPLIED','CONFLICT','PENDING_CONFLICT','PENDING_REJECTED']){
     const f=nativeFixture();f.state.time='2026-11-27T12:00:00Z';let first=true;const writes=[];
     const c=createCalendarController(async(action,body)=>{
       if(action==='read')return f.cal({action,...body});writes.push({action,...body});
       if(first){first=false;if(status.startsWith('PENDING'))f.once(status==='PENDING'?'after':'before',x=>x.name==='UserPeriodRecord'&&x.method==='create');
         if(status!=='ABSENT'){try{await f.cal({action,...body});}catch(error){if(!status.startsWith('PENDING'))throw error;}}
         if(status==='CONFLICT')await f.change('add',{date:'2026-10-01'});
         if(status==='PENDING_CONFLICT')f.tables.UserPeriodRecord.push({id:'other-client',user_id:'ownerA',period_start_date:'2026-10-01'});
         throw {code:'NETWORK'};
       }if(status==='PENDING_REJECTED')f.state.time='2026-11-01T12:00:00Z';return f.cal({action,...body});
     });
     try{
       await c.load('2026-11');c.select('2026-11-11');await c.submit('add');const original=writes[0];
       await c.load('2026-12');c.chooseDay('2026-12-01');
       if(['ABSENT','PENDING','PENDING_CONFLICT','PENDING_REJECTED'].includes(status)){
         await c.retry();check(c.getSnapshot().outcome==='unknown'&&c.getSnapshot().pendingOperation.action_id===original.action_id&&c.getSnapshot().selected==='2026-12-01');
         await c.submit('add');await c.submit('edit');await c.submit('delete');check(writes.length===1,'unresolved state allowed another write');
         if(status==='PENDING_CONFLICT'){check(!c.getSnapshot().canContinue&&c.getSnapshot().pendingOperation.status==='CONFLICT');await c.continueIntent();check(writes.length===1);}
         else if(status==='PENDING_REJECTED'){await c.continueIntent();check(c.getSnapshot().outcome==='unknown'&&c.getSnapshot().pendingOperation.action_id===original.action_id&&c.getSnapshot().pendingOperation.date==='2026-11-11'&&c.getSnapshot().error==='PERIOD_START_FUTURE');await c.submit('add');await c.retry();check(!c.getSnapshot().canContinue);await c.continueIntent();check(writes.length===2&&f.tables.UserCalendarAction[0].status==='PENDING'&&!f.tables.UserPeriodRecord.length);}
         else{await c.continueIntent();await c.refresh();
           check(writes.length===2&&writes[1].action_id===original.action_id&&writes[1].revision===original.revision);
           check(status==='ABSENT'?writes[1].action==='add'&&writes[1].date===original.date:writes[1].action==='resume'&&!('date' in writes[1]));
           check(f.tables.UserPeriodRecord.length===1&&f.tables.UserPeriodRecord[0].period_start_date==='2026-11-11');}
       }else check(!c.getSnapshot().pendingOperation&&writes.length===1,'checked terminal receipt replayed');
       check(c.getSnapshot().month==='2026-12'&&c.getSnapshot().selected==='2026-12-01');
       check(['PENDING_CONFLICT','PENDING_REJECTED'].includes(status)||!c.getSnapshot().pendingOperation);
     }finally{c.dispose();}
   }
 }],
 ['RC13','November 11 pending recovery allows read-only day/month inspection without replacing its original operation',async()=>{
   const f=nativeFixture();f.state.time='2026-11-27T12:00:00Z';
   f.once('before',call=>call.name==='UserPeriodRecord'&&call.method==='create');
   await rejects(()=>f.change('add',{date:'2026-11-11'}));
   const receipt=structuredClone(f.tables.UserCalendarAction[0]),calls=[];
   const c=createCalendarController((action,body)=>{calls.push({action,...body});return f.cal({action,...body});});
   try{
     await c.load('2026-11');check(c.getSnapshot().outcome==='unknown'&&c.getSnapshot().value.recovery.date==='2026-11-11'&&!c.getSnapshot().value.starts.length,'missing original November 11 fixture');
     c.chooseDay('2026-11-15');check(c.getSnapshot().selected==='2026-11-15','November 11 recovery blocks read-only date inspection');
     const pending=c.getSnapshot().pendingOperation;check(Object.isFrozen(pending)&&pending.action_id===receipt.action_id&&pending.date==='2026-11-11'&&pending.revision===receipt.base_revision);
     await c.load('2026-12');c.chooseDay('2026-12-01');await c.retry();
     check(c.getSnapshot().month==='2026-12'&&c.getSnapshot().selected==='2026-12-01'&&c.getSnapshot().pendingOperation.action_id===receipt.action_id,'status check changed inspection or intent');
     for(const action of ['add','edit','delete'])await c.submit(action);
     check(calls.every(call=>call.action==='read')&&JSON.stringify(f.tables.UserCalendarAction[0])===JSON.stringify(receipt)&&!f.tables.UserPeriodRecord.length,'browsing or check wrote');
     await c.continueIntent();check(f.tables.UserPeriodRecord.length===1&&f.tables.UserPeriodRecord[0].period_start_date==='2026-11-11'&&!c.getSnapshot().pendingOperation&&c.getSnapshot().outcome==='confirmed');
     check(calls.filter(call=>call.action!=='read').length===1&&calls.find(call=>call.action!=='read').action_id===receipt.action_id&&c.getSnapshot().month==='2026-12'&&c.getSnapshot().selected==='2026-12-01','continuation replaced original intent or inspection');
     await c.load('2026-11');c.chooseDay('2026-11-27');await c.submit('add');check(c.getSnapshot().success==='saved'&&f.tables.UserPeriodRecord.length===2);
   }finally{c.dispose();}
 }],
 ['RC12','An APPLIED receipt at a conflicting later revision clears continuation without claiming success or repeating a write',async()=>{
   const f=nativeFixture(),calls=[];
   const c=createCalendarController((action,body)=>{calls.push({action,...body});if(action!=='read')throw {code:'NETWORK'};return f.cal({action,...body});});
   try{
     await c.load();c.select('2026-10-01');await c.submit('add');await c.retry();check(c.getSnapshot().canContinue&&c.getSnapshot().outcome==='unknown');
     const original=calls.find(row=>row.action==='add');await f.cal(original);await f.change('add',{date:'2026-09-01'});
     await c.retry();check(!c.getSnapshot().canContinue&&c.getSnapshot().outcome==='rejected'&&c.getSnapshot().error==='CALENDAR_STATE_CHANGED'&&!c.getSnapshot().success);
     await c.continueIntent();check(calls.filter(row=>row.action!=='read').length===1&&f.tables.UserPeriodRecord.length===2);
   }finally{c.dispose();}
 }],
 ['RC11','A rejected change with an ABSENT receipt never becomes an uncertain-write continuation or a duplicate mutation',async()=>{
   const f=nativeFixture();await f.change('add',{date:'2026-10-01'});const calls=[];
   const c=createCalendarController((action,body)=>{calls.push({action,...body});return f.cal({action,...body});});
   try{
     await c.load();c.select('2026-09-25');await c.submit('add');
     check(c.getSnapshot().outcome==='rejected'&&c.getSnapshot().error==='PERIOD_CONFLICT');
     const before=JSON.stringify(f.tables);await c.retry();
     check(!c.getSnapshot().canContinue&&c.getSnapshot().outcome!=='unknown','ABSENT validation rejection was presented as an uncertain write');
     await c.continueIntent();check(calls.filter(row=>row.action!=='read').length===1&&JSON.stringify(f.tables)===before,'rejected action was replayed');
   }finally{c.dispose();}
 }],
 ['RC10','Native failures preserve safe period/receipt/readback stage and request ID without raw provider details',async()=>{
   for(const [name,method,stage] of [['UserCalendarAction','create','CALENDAR_RECEIPT_CREATE'],['UserPeriodRecord','create','CALENDAR_PERIOD_WRITE'],['UserCalendarAction','updateMany','CALENDAR_RECEIPT_FINISH']]) {
     const f=nativeFixture(),view=await f.cal();f.state.before=async c=>{if(c.name===name&&c.method===method)throw {response:{status:503,data:{private_detail:'PRIVATE_SENTINEL'}},message:'PRIVATE_SENTINEL'};};
     const response=await handleCalendarRequest(new Request('https://fixture.invalid',{method:'POST',body:JSON.stringify({action:'add',date:'2026-10-01',action_id:crypto.randomUUID(),revision:view.revision})}),()=>f.client(),{native:true,now:f.now});
     const data=await response.json();check(data.diagnostic.stage===stage&&data.diagnostic.httpStatus===503&&data.diagnostic.durationMs>=0&&/^[a-f0-9-]{36}$/.test(data.diagnostic.requestId));
     check(!JSON.stringify(data).includes('PRIVATE_SENTINEL')&&!JSON.stringify(data).includes('2026-10-01'));
   }
 }],
 ['RC06','Read-only receipt checks distinguish ABSENT/PENDING/APPLIED/CONFLICT for add/edit/delete without mutating',async()=>{
   for(const operation of ['add','edit','delete'])for(const fault of ['before','after','applied']) {
     const f=nativeFixture();if(operation!=='add')await f.change('add',{date:'2026-10-01'});
     const body={action:operation,action_id:crypto.randomUUID(),revision:(await f.cal()).revision,...(operation!=='add'?{period_id:f.tables.UserPeriodRecord[0].id}:{}),...(operation!=='delete'?{date:operation==='edit'?'2026-10-02':'2026-10-01'}:{})};
     const read=()=>f.cal({action:'read',action_id:body.action_id,revision:body.revision});
     check((await read()).checkedAction.status==='ABSENT');
     if(fault!=='applied')f.once(fault,c=>c.name==='UserPeriodRecord'&&c.method===({add:'create',edit:'updateMany',delete:'deleteMany'}[operation]));
     if(fault==='applied')await f.cal(body);else {try{await rejects(()=>f.cal(body));}catch(error){throw new Error(`${operation}/${fault}: ${error.message}`);}}
     const before=JSON.stringify(f.tables),calls=f.state.calls.length,view=await read();
     check(view.checkedAction.status===(fault==='applied'?'APPLIED':'PENDING')&&view.checkedAction.action_id===body.action_id);
     check(JSON.stringify(f.tables)===before&&f.state.calls.slice(calls).every(c=>c.method==='filter'),'status check wrote');
     const writes=()=>f.state.calls.filter(c=>c.name==='UserPeriodRecord'&&c.method!== 'filter').length;
     const count=writes();await f.cal({action:'resume',action_id:body.action_id,revision:body.revision});
     check(writes()===count+(fault==='before'?1:0),'repeated completed period mutation');
     check((await read()).checkedAction.status==='APPLIED');
     check((await f.cal({action:'read',action_id:body.action_id,revision:'f'.repeat(64)})).checkedAction.status==='CONFLICT');
   }
 }],
 ['RC07','Passive read confirms lost APPLIED response without a write; pending checks never write; separate continuation coalesces despite double tap and foreground events',async()=>{
   for(const fault of ['applied','pending']) {
     const f=nativeFixture();await f.change('add',{date:'2026-10-01'});
     const calls=[];let first=true,time=0,hold=null,release=()=>{};
     const c=createCalendarController(async(action,body)=>{
       calls.push({action,...body});
       if(calls.length===1){time+=1300;}
       if(hold===action){hold=null;await new Promise(resolve=>{release=()=>resolve(undefined);});}
       if(action!=='read'&&first){first=false;if(fault==='pending')f.once('after',x=>x.name==='UserPeriodRecord'&&x.method==='deleteMany');await f.cal({action,...body});throw {code:'NETWORK'};}
       return f.cal({action,...body});
     },()=>time);
     async function duringForeground(action,start) {
       const before=calls.length;hold=action;
       const active=start();
       try {
         check(c.getSnapshot().busy&&hold===null,'explicit operation did not start');
         // Cross the passive debounce while the real request is still in flight.
         time+=1100;
         await Promise.all([start(),c.refresh({background:true}),c.refresh({background:true})]);
         check(calls.slice(before).map(call=>call.action).join()===action,'foreground started a competing read during '+action);
       } finally {release();await active;}
     }
     try {
       await c.load();await c.refresh({background:true});
       check(calls.length===1,'immediate focus duplicated a slow opening read');
       c.select('2026-10-01');c.deletePrompt(true);await duringForeground('delete',()=>c.submit('delete'));check(c.getSnapshot().outcome==='unknown'&&c.getSnapshot().confirmDelete);
       const id=calls.find(x=>x.action==='delete').action_id;
       if(fault==='applied')await c.refresh();else {
         const before=JSON.stringify(f.tables);
         await duringForeground('read',()=>c.retry());
         check(JSON.stringify(f.tables)===before&&calls.filter(x=>x.action!=='read').length===1&&c.getSnapshot().canContinue,'status check wrote');
         await duringForeground('resume',()=>c.continueIntent());
       }
       check(c.getSnapshot().success==='deleted'&&!c.getSnapshot().confirmDelete&&!c.getSnapshot().busy&&c.getSnapshot().outcome==='confirmed');
       check(calls.filter(x=>x.action!=='read').length===(fault==='applied'?1:2));check(calls.filter(x=>x.action!=='read').every(x=>x.action_id===id));
       check(f.state.calls.filter(x=>x.name==='UserPeriodRecord'&&x.method==='deleteMany').length===1);
       const count=calls.length;time+=1100;await c.refresh({background:true});
       check(calls.slice(count).map(call=>call.action).join()==='read','idle foreground did not refresh');
       c.select('2026-10-05');check(c.getSnapshot().selected==='2026-10-05'&&c.getSnapshot().outcome===null);
     }finally{c.dispose();}
   }
 }],
 ['RC08','Status read gates and conflicts never grant write authority; validation rejection remains editable',async()=>{
   const f=nativeFixture(),c=controller(f);
   try {await c.load();c.select('2026-10-01');await c.submit('add');c.select('2026-10-08');await c.submit('add');check(c.getSnapshot().error==='PERIOD_CONFLICT'&&c.getSnapshot().outcome==='rejected');c.select('2026-09-01');await c.submit('add');check(c.getSnapshot().success==='saved'&&!c.getSnapshot().error);}finally{c.dispose();}
   const receipt=f.tables.UserCalendarAction[0],body={action:'read',action_id:receipt.action_id,revision:receipt.base_revision};
   check((await f.cal(body)).checkedAction.status==='CONFLICT','later revision silently accepted');
   const before=JSON.stringify(f.tables);await rejects(()=>f.cal({...body,user_id:'ownerB'}),'FORGED_OWNER');
   f.tables.UserProfile[0].account_status='INACTIVE';await rejects(()=>f.cal(body),'ACTIVE_ACCOUNT_REQUIRED');f.tables.UserProfile[0].account_status='ACTIVE';
   f.tables.UserHealthConsent[0].consent_status='WITHDRAWN';f.tables.UserHealthConsent[0].withdrawn_at='2026-10-20T13:00:00Z';
   const hidden=await f.cal(body);check(hidden.state==='CONSENT_REQUIRED'&&!hidden.checkedAction&&!hidden.starts.length);
   check(before.includes(receipt.action_id)&&f.tables.UserCalendarAction.length===2);
   const other=nativeFixture();let writeCalls=0;
   const d=createCalendarController(async(action,body)=>{if(action!=='read'){writeCalls++;throw {code:'NETWORK'};}return other.cal({action,...body});});
   try {
     await d.load();d.select('2026-09-01');await d.submit('add');
     other.once('before',x=>x.name==='UserPeriodRecord'&&x.method==='create');await rejects(()=>other.change('add',{date:'2026-10-01'}));
     await d.retry();check(writeCalls===1&&other.tables.UserCalendarAction.length===1&&d.getSnapshot().error==='CALENDAR_ACTION_CONFLICT'&&d.getSnapshot().outcome==='unknown'&&!d.getSnapshot().canContinue,'competing pending intent caused another write or unlocked uncertainty');
     d.chooseDay('2026-10-02');await d.submit('add');check(writeCalls===1&&d.getSnapshot().selected==='2026-10-02'&&d.getSnapshot().pendingOperation.date==='2026-09-01','inspection after failed check replaced the original intent');
   }finally{d.dispose();}
 }],
 ['RC09','Explicit reconciliation shares the 20s budget, ignores old account check and never writes after failed/budget-exhausted status',withTestClock(async clock=>{
   for(const mode of ['timeout','exhausted','account']) {
     const f=nativeFixture(),view=await f.cal();let now=0,writes=0;
     /** @type {(value:any)=>void} */
     let release=()=>{};
     const c=createCalendarController(async(action,body)=>{
       if(action!=='read'){writes++;throw {code:'NETWORK'};}
       if(!body.action_id)return view;
       if(mode==='timeout')throw {code:'TIMEOUT'};
       if(mode==='account')return new Promise(resolve=>{release=resolve;});
       now=20001;return {...view,checkedAction:{action_id:body.action_id,status:'ABSENT'}};
     },()=>now);
     try{await c.load();c.select('2026-10-01');await c.submit('add');const checkWork=c.continueIntent();if(mode==='account'){c.invalidate();release(view);}await checkWork;check(writes===1&&!c.getSnapshot().busy&&!c.getSnapshot().checking);check(mode==='account'?c.getSnapshot().value===null:c.getSnapshot().outcome==='unknown');}finally{c.dispose();}
   }
   for(const mode of ['read','resume','invalidate','dispose']){
     const f=nativeFixture();
     f.once('before',call=>call.name==='UserPeriodRecord'&&call.method==='create');
     await rejects(()=>f.change('add',{date:'2026-10-01'}));
     const receipt=f.tables.UserCalendarAction[0],trace=[],hint=mode==='resume'?26000:11000;
     let limited=false;
     const c=createCalendarController(async(action,body,options)=>{
       trace.push({action,id:body.action_id,timeout:options.timeoutMs});
       if(limited){limited=false;throw {code:'CALENDAR_OPERATION_FAILED',diagnostic:{code:'RATE_LIMITED',httpStatus:429},retryAfterMs:hint};}
       return f.cal({action,...body});
     },clock.now,clock.timers);
     try{
       await c.load();
       if(mode==='resume')await c.retry();
       limited=true;await (mode==='resume'?c.continueIntent():c.retry());
       const count=trace.length;
       check(c.getSnapshot().waitingToCheck&&c.getSnapshot().pendingOperation?.action_id===receipt.action_id&&clock.pending()===1);
       await clock.advance(hint-1);
       await Promise.all([c.retry(),c.continueIntent(),c.refresh({background:true})]);
       check(trace.length===count&&c.getSnapshot().waitingToCheck&&!c.getSnapshot().success);
       if(mode==='invalidate'||mode==='dispose'){
         if(mode==='invalidate')c.invalidate();else c.dispose();
         check(clock.pending()===0);await clock.advance(1);check(trace.length===count);
         if(mode==='invalidate'){check(!c.getSnapshot().waitingToCheck&&!c.getSnapshot().pendingOperation);await c.load();check(trace.length===count+1);}
         continue;
       }
       await clock.advance(1);
       check(!c.getSnapshot().waitingToCheck&&!clock.pending()&&trace.length===count,'expiry sent an automatic request');
       await c.retry();await c.continueIntent();
       check(trace.slice(count).map(call=>call.action).join()==='read,resume'&&trace.slice(count).every(call=>call.id===receipt.action_id&&call.timeout===20000));
       check(c.getSnapshot().success==='saved'&&f.tables.UserPeriodRecord.length===1&&f.tables.UserCalendarAction.length===1);
     }finally{c.dispose();}
   }
 })],

 ['RC27','Only an explicit fresh same-session PENDING Check can skip the next read once; a lost resume still needs verified readback',async()=>{
   const f=nativeFixture();
   f.once('before',c=>c.name==='UserPeriodRecord'&&c.method==='create');
   await rejects(()=>f.change('add',{date:'2026-10-01'}));
   const receipt=f.tables.UserCalendarAction[0], calls=[];
   let time=0, lose=false;
   const c=createCalendarController(async(action,body,options)=>{
     calls.push({action,body,timeout:options.timeoutMs});
     const value=await f.cal({action,...body});
     if(action==='read'&&body.action_id)time+=9000;
     if(lose&&action==='resume'){lose=false;throw {code:'NETWORK'};}
     return value;
   },()=>time);
   try{
     await c.load();calls.length=0;await c.retry();
     check(c.getSnapshot().canContinue&&calls.length===1&&calls[0].action==='read'&&!f.tables.UserPeriodRecord.length);
     lose=true;await Promise.all([c.continueIntent(),c.continueIntent()]);
     check(calls.map(call=>call.action).join() === 'read,resume','explicit Continue repeated the checked read or submitted twice');
     const resume=calls[1];
     check(resume.timeout===20000&&resume.body.action_id===receipt.action_id&&resume.body.revision===receipt.base_revision&&
       Object.keys(resume.body).sort().join()==='action_id,month,revision');
     check(c.getSnapshot().outcome==='unknown'&&!c.getSnapshot().success&&f.tables.UserPeriodRecord.length===1);
     await c.continueIntent();
     check(calls.map(call=>call.action).join()==='read,resume,read'&&c.getSnapshot().success==='saved');
   }finally{c.dispose();}

   for(const mode of ['load-only','expired','clock-back','passive','overlap','slow-check','offline','session','unmount','restricted','mismatch','failed-check','absent','false-success','revoked-after-check','rival-after-check']){
     const g=nativeFixture(), trace=[];let tick=1, deny=false, hold=false, release=()=>{};
     if(mode!=='absent'){
       g.once('before',e=>e.name==='UserPeriodRecord'&&e.method==='create');
       await rejects(()=>g.change('add',{date:'2026-10-01'}));
     }
     const client=createCalendarController(async(action,body)=>{
       trace.push(action);
       if(action==='add'&&mode==='absent')throw {code:'NETWORK'};
       if(deny)throw {code:'RATE_LIMITED'};
       if(hold){hold=false;await new Promise(resolve=>{release=()=>resolve(undefined);});}
       if(mode==='slow-check'&&body.action_id)tick+=20001;
       if(mode==='false-success'&&action==='resume')return {...await g.cal(),mutationConfirmed:true};
       const transmitted={action,...body};
       if(mode==='absent')check(!body.checked_absence,'legacy backend received an unadvertised option');
       const v=await g.cal(transmitted);
       if(mode==='absent' && 'supportsCheckedAbsence' in v)delete v.supportsCheckedAbsence;
       if(mode==='restricted'&&body.action_id)return {...v,state:'RECOVERY_REQUIRED'};
       return mode==='mismatch'&&body.action_id?{...v,writable:true}:v;
     },()=>tick);
     try{
       await client.load();
       if(mode==='absent'){client.select('2026-10-01');await client.submit('add');}
       if(mode==='overlap'){
         hold=true;const background=client.refresh();
         await client.retry();release();await background;
       }else if(mode!=='load-only')await client.retry();
       if(mode==='expired')tick+=20000;
       if(mode==='clock-back')tick=0;
       if(mode==='passive')await client.refresh();
       if(mode==='offline'){client.connectionLost();await client.continueIntent();client.connectionRestored();}
       if(mode==='session')client.invalidate();
       if(mode==='unmount')client.dispose();
       if(mode==='false-success'){
         await client.continueIntent();
         check(!client.getSnapshot().success&&client.getSnapshot().error==='CALENDAR_READBACK_CONFLICT'&&
           client.getSnapshot().pendingOperation?.action_id===g.tables.UserCalendarAction[0].action_id);
         continue;
       }
       if(mode==='revoked-after-check'||mode==='rival-after-check'){
         if(mode==='revoked-after-check')g.tables.UserProfile.find(row=>row.user_id==='ownerA').account_status='INACTIVE';
         else g.tables.UserCalendarAction.push({...g.tables.UserCalendarAction[0],id:'other-pending',action_id:crypto.randomUUID()});
         const start=g.state.calls.length;
         trace.length=0;await client.continueIntent();
         check(trace.join()==='resume'&&!client.getSnapshot().success&&g.state.calls.slice(start).every(call=>call.method==='filter')&&
           !g.tables.UserPeriodRecord.length,mode+' bypassed server admission');
         continue;
       }
       deny=true;
       if(mode==='failed-check')await client.retry();
       trace.length=0;await client.continueIntent();
       check(trace.join()===(mode==='unmount'?'':'read')&&!g.tables.UserPeriodRecord.length,mode+' reused an unchecked or invalidated result');
     }finally{release();client.dispose();}
   }
 }],

 ['RC01','Past/today native save readback/reopen and duplicate/near-date rejection preserve exact counts',async()=>{
   const f=nativeFixture(),c=controller(f);
   try {
     await c.load();c.select('2026-10-01');await c.submit('add');check(c.getSnapshot().success==='saved'&&c.getSnapshot().value.starts.some(r=>r.date==='2026-10-01'));
     c.select('2026-10-20');await c.submit('add');check(f.tables.UserPeriodRecord.length===2&&f.tables.UserCalendarAction.length===2);
     const before=JSON.stringify(f.tables);
     for(const [date,code] of [['2026-10-01','PERIOD_DUPLICATE'],['2026-10-08','PERIOD_CONFLICT']]) await rejects(()=>f.change('add',{date}),code);
     check(JSON.stringify(f.tables)===before,'validation wrote data');
     const reopened=controller(f);try{await reopened.load();check(reopened.getSnapshot().value.starts.length===2&&!reopened.getSnapshot().value.pendingReview);}finally{reopened.dispose();}
     const g=nativeFixture(),past=controller(g);
     try{await past.load();past.select('2026-09-01');await past.submit('add');check(past.getSnapshot().value.month==='2026-09'&&past.getSnapshot().value.starts[0].date==='2026-09-01');await past.load('2026-09');check(past.getSnapshot().value.starts.length===1&&g.tables.UserPeriodRecord.length===1);}finally{past.dispose();}
   }finally{c.dispose();}
 }],
 ['RC02','No-write and lost entire response retry same ID; partial add/edit/delete resumes saved receipt after reload',async()=>{
   for(const fault of ['no-write','lost-response']) {
     const f=nativeFixture();let first=true;const ids=[];
     const c=createCalendarController(async(action,body)=>{if(action==='read')return f.cal({action,...body});ids.push(body.action_id);if(first){first=false;if(fault==='lost-response')await f.cal({action,...body});throw {code:'NETWORK'};}return f.cal({action,...body});});
     try{await c.load();c.select('2026-10-01');await c.submit('add');check(c.getSnapshot().outcome==='unknown'&&!c.getSnapshot().busy&&!c.getSnapshot().success);check(f.tables.UserPeriodRecord.length===(fault==='no-write'?0:1));await c.retry();check(ids.length===1,'status retry wrote');if(fault==='no-write')await c.continueIntent();check(ids.length===(fault==='no-write'?2:1)&&(ids.length===1||ids[0]===ids[1])&&c.getSnapshot().success==='saved'&&f.tables.UserPeriodRecord.length===1&&f.tables.UserCalendarAction.length===1);}finally{c.dispose();}
   }
   for(const operation of ['add','edit','delete']) {
     const f=nativeFixture();if(operation!=='add')await f.change('add',{date:'2026-10-01'});
     const body={action:operation,action_id:crypto.randomUUID(),revision:(await f.cal()).revision,...(operation!=='add'?{period_id:f.tables.UserPeriodRecord[0].id}:{}),...(operation!=='delete'?{date:operation==='edit'?'2026-10-02':'2026-10-01'}:{})};
     f.once('after',c=>c.name==='UserPeriodRecord'&&c.method===({add:'create',edit:'updateMany',delete:'deleteMany'}[operation]));await rejects(()=>f.cal(body));
     const count=f.tables.UserCalendarAction.length,c=controller(f);
     try{await c.load();check(c.getSnapshot().value.recovery.action_id===body.action_id&&c.getSnapshot().outcome==='unknown');const before=JSON.stringify(f.tables);await c.retry();check(JSON.stringify(f.tables)===before,'reopen status wrote');await c.continueIntent();check(c.getSnapshot().outcome==='confirmed'&&!c.getSnapshot().busy&&f.tables.UserCalendarAction.length===count&&f.tables.UserPeriodRecord.length===(operation==='delete'?0:1));if(operation!=='delete')check(c.getSnapshot().value.starts[0].date===body.date);}finally{c.dispose();}
   }
 }],
 ['RC03','Explicit retry supersedes hung passive read; old read and old mutation finally cannot change new account',async()=>{
   const f=nativeFixture();let hold=false,first=true;
   /** @type {(value:any)=>void} */
   let releaseRead;const oldView=await f.cal();
   const c=createCalendarController(async(action,body)=>{if(action==='read'&&hold){hold=false;return new Promise(resolve=>{releaseRead=resolve;});}if(action!=='read'&&first){first=false;throw {code:'TIMEOUT'};}return f.cal({action,...body});});
   try{await c.load();c.select('2026-10-01');await c.submit('add');hold=true;const read=c.refresh();check(c.getSnapshot().loading);await c.retry();check(!c.getSnapshot().success&&c.getSnapshot().canContinue);await c.continueIntent();check(!c.getSnapshot().busy&&!c.getSnapshot().loading&&c.getSnapshot().success==='saved');releaseRead(oldView);await read;check(c.getSnapshot().value.starts.length===1);}finally{c.dispose();}
   let n=0;
   /** @type {(value:any)=>void} */
   let releaseOld;
   /** @type {(value:any)=>void} */
   let releaseNew;
   const d=createCalendarController(async action=>action==='read'?oldView:new Promise(resolve=>{if(++n===1)releaseOld=resolve;else releaseNew=resolve;}));
   try{await d.load();d.select('2026-10-01');const old=d.submit('add');d.invalidate();check(!d.getSnapshot().busy&&!d.getSnapshot().value);await d.load();d.select('2026-10-02');const next=d.submit('add');releaseOld({...oldView,mutationConfirmed:true,starts:[{id:'old',date:'2026-10-01'}]});await old;check(d.getSnapshot().busy&&!d.getSnapshot().success,'old finally ended new request');releaseNew({...oldView,mutationConfirmed:true,starts:[{id:'new',date:'2026-10-02'}]});await next;check(!d.getSnapshot().busy&&d.getSnapshot().value.starts[0].id==='new');}finally{d.dispose();}
 }],
 ['RC04','Actual service 20s controlled deadline clears timer; late SDK response cannot confirm or reuse aborted view',withTestClock(async clock=>{
   const f=nativeFixture(),view=await f.cal();
   /** @type {(value:any)=>void} */
   let release;
   const work=calendarRequest('read',{}, {functions:{invoke:()=>new Promise(resolve=>{release=resolve;})}},clock.timers);
   const observed=rejects(()=>work,'TIMEOUT');await clock.advance(20000);await observed;check(clock.pending()===0);
   release({data:view});await testEventTurn();check(clock.pending()===0);
   const next=await calendarRequest('read',{}, {functions:{invoke:async()=>({data:view})}},clock.timers);check(next.revision===view.revision&&clock.pending()===0);
 })],
 ['RC05','Pending intent exposes no health after withdrawal; current owner/active/lifecycle gates still prevent resume',async()=>{
   const f=nativeFixture(),view=await f.cal();f.once('before',c=>c.name==='UserPeriodRecord'&&c.method==='create');
   const body={action:'add',date:'2026-10-01',action_id:crypto.randomUUID(),revision:view.revision};await rejects(()=>f.cal(body));
   f.tables.UserHealthConsent[0].consent_status='WITHDRAWN';f.tables.UserHealthConsent[0].withdrawn_at='2026-10-20T13:00:00Z';
   const hidden=await f.cal();check(hidden.state==='CONSENT_REQUIRED'&&!hidden.recovery&&!hidden.starts.length&&!hidden.recordedDays.length&&!hidden.predictedDays.length);
   const before=JSON.stringify(f.tables);await rejects(()=>f.cal({action:'resume',action_id:body.action_id,revision:body.revision}));check(JSON.stringify(f.tables)===before);
   for(const code of ['AUTH_REQUIRED','ACTIVE_ACCOUNT_REQUIRED','HEALTH_CONSENT_REQUIRED','CONSENT_STATE_CHANGED','ACCOUNT_DELETION_IN_PROGRESS','ONBOARDING_RESTART_REQUIRED','OWNER_REQUIRED']) {
     let deny=false;const c=createCalendarController(async()=>{if(deny)throw {code};return view;});
     try{await c.load();deny=true;await c.refresh();check(c.getSnapshot().value===null&&c.getSnapshot().error===code&&!c.getSnapshot().busy);}finally{c.dispose();}
   }
 }],
];
