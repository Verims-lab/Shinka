import { createCalendarController } from '@/features/calendar/calendarController';
import { handleCalendarRequest } from '../../../base44/shared/calendarOperation.js';
import { createCalendarReadContext, withCalendarReads } from '../../../base44/shared/calendarReadContext.js';
import { withUserLifecycle } from '../../../base44/shared/userLifecycle.js';
import { withNativeWriteChecks } from '../../../base44/shared/nativeWriteChecks.js';
import { hashToolValue } from '../../../base44/shared/adminTestPolicy.js';
import { check, rejects } from './dataModelTests';
import { nativeFixture } from './nativeFixture';
import { checkCalendarSiblingRetry } from './calendarSiblingRetry';

const limited = (delay = '0') => ({ response: { status: 429, headers: { 'retry-after': delay }, data: { private: 'PRIVATE_SENTINEL' } }, message: 'PRIVATE_SENTINEL' });
const writes = (f, name) => f.state.calls.filter(c => c.name === name && c.method !== 'filter');
const request = body => new Request('https://fixture.invalid/calendar', { method: 'POST', body: JSON.stringify(body) });
const run = (f, body, diagnostics = []) => {
  let time = 0;
  const reads = createCalendarReadContext({ now: () => time, sleep: async ms => { time += ms; }, emit: (event, data) => diagnostics.push([event, data]) });
  return handleCalendarRequest(request(body), (_req, context) => withNativeWriteChecks(withUserLifecycle(withCalendarReads(f.raw(), context))), { native: true, now: f.now, reads });
};
/** @type {import('./testTypes').FoundationTest[]} */
export const CALENDAR_READBACK_TESTS = [
 ['RC150', 'Read instrumentation handles symbol properties without classifying them as SDK reads', async () => {
   const key=Symbol('custom'), calls=[];
   const entity={filter:()=>['filter'],get:()=>['get'],[key]:()=>['custom']};
   const client={auth:{me:()=>null},asServiceRole:{entities:{Fixture:entity}}};
   const context={invoke:(name,method,run,read)=>{calls.push({name,method,read});return run();}};
   const proxy=withCalendarReads(client,context).asServiceRole.entities.Fixture;
   check(proxy.filter()[0]==='filter'&&proxy.get()[0]==='get'&&proxy[key]()[0]==='custom');
   check(calls.length===3&&calls[0].read&&calls[1].read&&!calls[2].read);
 }],
 ['RC17', 'A written November 3 period and exhausted readback 429 recover the same receipt without another period or consent write', async () => {
   /** @type {[boolean, boolean][]} */
   const cases = [[false, true], [true, false], [true, true]];
   for (const [granted, requestConsent] of cases) {
     const f = nativeFixture({ granted }); f.state.time = '2026-11-27T18:43:00Z';
     const body = { action: 'add', date: '2026-11-03', health_consent: requestConsent, action_id: crypto.randomUUID(), revision: (await f.cal()).revision };
     let afterWrite = false;
     f.state.after = async c => { if (c.name === 'UserPeriodRecord' && c.method === 'create') afterWrite = true; };
     f.state.before = async c => { if (afterWrite && c.name === 'UserPeriodRecord' && c.method === 'filter') throw limited('2'); };
     const logs = [], failed = await run(f, body, logs), data = await failed.json();
     check(failed.status === 429 && failed.headers.get('retry-after') === '2' && data.diagnostic.code === 'RATE_LIMITED' && data.retry_after_ms === 2000, 'readback throttle was disguised as HTTP500');
     check(data.retry_scope === 'CALENDAR_BACKEND' && failed.headers.get('x-shinka-calendar-version') === 'calendar-readback/158' && failed.headers.get('Cache-Control') === 'no-store');
     check(f.tables.UserPeriodRecord.length === 1 && f.tables.UserCalendarAction[0].status === 'PENDING');
     check(!JSON.stringify([data, logs]).includes('PRIVATE_SENTINEL') && !JSON.stringify(logs).includes(body.date) && !JSON.stringify(logs).includes('ownerA'), 'diagnostics leaked private values');
     check(logs.some(([, d]) => d.entity === 'UserPeriodRecord' && d.stage === 'CALENDAR_READBACK' && d.code === 'RATE_LIMITED'), 'missing precise readback query evidence');
     const terminal = logs.filter(([event]) => event === 'SHINKA_CALENDAR_FAILURE');
     check(terminal.length === 1 && terminal[0][1].requestId === data.diagnostic.requestId &&
       terminal[0][1].reads > 0 && terminal[0][1].writes > 0 &&
       terminal[0][1].observedFailures.some(failure => failure.entity === 'UserPeriodRecord' && failure.method === 'filter' &&
         failure.httpStatus === 429 && failure.stage === 'CALENDAR_READBACK') && !('observedFailures' in data),
       'terminal server log lost the failed native operation or exposed it in the response');
     const metrics = logs.filter(([event]) => event === 'SHINKA_CALENDAR_MUTATION_METRICS');
     const m = metrics[0]?.[1];
     check(metrics.length === 1 && m.requestId === data.diagnostic.requestId && m.periodWrite === 'ACKNOWLEDGED' &&
       m.verification === 'NOT_VERIFIED' && m.failedStage === 'CALENDAR_READBACK' && m.sdk429 > 0 &&
       m.retryAfterMs === 2000 && m.maxSdkRetryAfterMs === 2000 && m.sdk503 === 0 && m.sdkTimeouts === 0,
       'mutation trace failed to separate durable-period acknowledgement, throttling, and incomplete readback');
     check(m.stages.reduce((n, row) => n + row.reads, 0) === m.reads && m.stages.reduce((n, row) => n + row.writes, 0) === m.writes &&
       m.stages.every((row, i) => row.durationMs >= 0 && (i === 0 || row.reads <= m.stages[i - 1].reads)) &&
       !JSON.stringify(m).includes(body.action_id) && !('stages' in data), 'phase counts, order, or evidence minimization regressed');
     f.state.before = null; f.state.after = null;
     const period = JSON.stringify(f.tables.UserPeriodRecord), consent = JSON.stringify([f.tables.UserHealthConsent, f.tables.UserHealthConsentEvent]);
     const count = f.state.calls.length;
     const controller = createCalendarController(async (action, payload) => {
       const response = await run(f, { action, ...payload }, logs), value = await response.json();
       if (!response.ok) throw Object.assign(new Error(), { code: value.error_code, status: response.status, retryAfterMs: value.retry_after_ms });
       return value;
     });
     try {
       await controller.load('2026-11'); await controller.retry();
       check(controller.getSnapshot().outcome === 'unknown' && controller.getSnapshot().canContinue && !controller.getSnapshot().success);
       check(logs.some(([event, d]) => event === 'SHINKA_CALENDAR_MUTATION_METRICS' && d.path === 'STATUS_CHECK' && d.writes === 0 &&
         d.verification === 'RESULT_OBSERVED_RECEIPT_PENDING'), 'readonly observation did not report matching period and pending receipt');
       check(f.state.calls.slice(count).every(c => c.method === 'filter'), 'status inspection completed a receipt or repeated a write');
       await controller.continueIntent();
       check(controller.getSnapshot().outcome === 'confirmed' && controller.getSnapshot().value.mutationConfirmed && f.tables.UserCalendarAction[0].status === 'APPLIED');
     } finally { controller.dispose(); }
     check(JSON.stringify(f.tables.UserPeriodRecord) === period && JSON.stringify([f.tables.UserHealthConsent, f.tables.UserHealthConsentEvent]) === consent);
     check(f.state.calls.slice(count).filter(c => c.method !== 'filter').every(c => c.name === 'UserCalendarAction') && writes(f, 'UserPeriodRecord').length === 1, 'recovery repeated a data write');
     const saved = JSON.stringify(f.tables); await run(f, { action: 'resume', action_id: body.action_id, revision: body.revision }); check(JSON.stringify(f.tables) === saved, 'APPLIED replay wrote');
   }
 }],
 ['RC18', 'Matching-result recovery refuses competing intent, changed receipt, unrelated revision and withdrawn consent without writing', async () => {
   const blocked=nativeFixture();blocked.once('before',c=>c.name==='UserPeriodRecord'&&c.method==='create');
   await rejects(()=>blocked.change('add',{date:'2026-10-01'}));
   const unchanged=JSON.stringify(blocked.tables);
   await rejects(()=>blocked.change('add',{date:'2026-09-01'}),'CALENDAR_ACTION_CONFLICT');
   check(JSON.stringify(blocked.tables)===unchanged,'a new intent poisoned the existing pending receipt');
   for (const fault of ['rival', 'revision', 'receipt', 'withdrawn', 'foreign']) {
     const f = nativeFixture(), body = { action: 'add', date: '2026-10-01', action_id: crypto.randomUUID(), revision: (await f.cal()).revision };
     f.once('after', c => c.name === 'UserPeriodRecord' && c.method === 'create'); await rejects(() => f.cal(body));
     const receipt = f.tables.UserCalendarAction[0];
     if (fault === 'rival') f.tables.UserCalendarAction.push({ ...receipt, id: 'rival', action_id: crypto.randomUUID(), fingerprint: 'f'.repeat(64) });
     if (fault === 'revision') f.tables.UserPeriodRecord.push({ id: 'unrelated', user_id: 'ownerA', period_start_date: '2026-09-01' });
     if (fault === 'withdrawn') { f.tables.UserHealthConsent[0].consent_status = 'WITHDRAWN'; f.tables.UserHealthConsent[0].withdrawn_at = '2026-10-20T13:00:00Z'; }
     if (fault === 'foreign') receipt.user_id = 'ownerB';
     let lookups = 0;
     if (fault === 'receipt') f.state.before = async c => {
       const q = c.args[0];
       if (c.name === 'UserCalendarAction' && c.method === 'filter' && (q.action_id || q.$or?.some(part => part.action_id)) && ++lookups === 2) receipt.base_revision = 'f'.repeat(64);
     };
     const count = f.state.calls.length;
     if (fault === 'revision') check((await f.cal({ action: 'read', action_id: body.action_id, revision: body.revision })).checkedAction.status === 'CONFLICT', 'status check offered impossible revision recovery');
     await rejects(() => f.cal({ action: 'resume', action_id: body.action_id, revision: body.revision }));
     check(f.state.calls.slice(count).every(c => c.method === 'filter') && receipt.status === 'PENDING', `${fault} allowed a write`);
   }
 }],
 ['RC19', 'Parallel reads honor the longest Retry-After and the shared budget; authorization errors and writes are never retried', async context => {
   let time = 0, attempts = 0; const waits = [], logs = [];
   const ctx = createCalendarReadContext({ now: () => time, sleep: async ms => { waits.push(ms); time += ms; }, emit: (e, d) => logs.push([e, d]) });
   const raw = { auth: { me: async () => ({ id: 'secret-owner' }) }, asServiceRole: { entities: { UserPeriodRecord: {
     filter: async () => { if (++attempts === 1) throw limited('2'); return []; }, create: async () => { attempts++; throw limited('2'); },
   } } } };
   const wrapped = withCalendarReads(raw, ctx); ctx.stage('CALENDAR_READBACK');
   await wrapped.asServiceRole.entities.UserPeriodRecord.filter({ user_id: 'secret-owner' }); check(attempts === 2 && waits[0] >= 2000 && waits[0] < 2500);
   await rejects(() => wrapped.asServiceRole.entities.UserPeriodRecord.create({ privateSample: 'PRIVATE_SENTINEL' })); check(attempts === 3, 'SDK mutation retried');
   time += 2000; // Let the failed write's provider window expire before testing real refusals.
   for (const status of [401, 403, 500]) {
     attempts = 0; raw.asServiceRole.entities.UserPeriodRecord.filter = async () => { attempts++; throw { status }; };
     await rejects(() => wrapped.asServiceRole.entities.UserPeriodRecord.filter({})); check(attempts === 1, 'non-429 read retried');
   }
   attempts = 0; raw.asServiceRole.entities.UserPeriodRecord.filter = async () => { attempts++; throw limited('60'); };
   await rejects(() => wrapped.asServiceRole.entities.UserPeriodRecord.filter({})); check(attempts === 1 && waits.length === 1, 'Retry-After was shortened to fit');
   await rejects(() => wrapped.asServiceRole.entities.UserPeriodRecord.filter({}), 'RATE_LIMITED');
   check(attempts === 1 && waits.length === 1, 'a new physical read was sent during a long provider wait'); ctx.close();
   let physical = 0, clock = 0;
   const shared = createCalendarReadContext({ now: () => clock, sleep: async ms => { clock += ms; }, emit() {} });
   for (let i = 0; i < 3; i++) await rejects(() => shared.invoke('UserPeriodRecord', 'filter', async () => { physical++; throw limited(); }, true));
   check(physical === 5 && clock === 1000, 'three reads exceeded their shared two-retry budget'); shared.close();
   check(!JSON.stringify(logs).includes('PRIVATE_SENTINEL') && !JSON.stringify(logs).includes('secret-owner'));
   await checkCalendarSiblingRetry(context);
   for (const [status, code, hint, readOnly, expected] of [
     [503,'database_unavailable','2',true,2000], [503,'database_unavailable',null,true,5000],
     [503,'database_unavailable','60',true,0], [503,'unknown','2',true,0],
     [403,'database_unavailable','2',true,0], [503,'database_unavailable','2',false,0],
   ]) {
     let calls=0, elapsed=0;
     const budget=createCalendarReadContext({now:()=>elapsed,sleep:async ms=>{elapsed+=ms;},emit:()=>{}});
     const invoke=()=>budget.invoke('UserPeriodRecord',readOnly?'filter':'create',async()=>{
       if (++calls === 1) throw {status,code,originalError:{response:{headers:{'retry-after':hint}}}};
       return [];
     },readOnly);
     if (expected) await invoke(); else await rejects(invoke);
     check(calls===(expected?2:1) && elapsed===expected);
     budget.close();
   }
   for (const [status, code, expectedStatus, expectedCalls] of [
     [503,'database_unavailable',503,2], [503,'unknown',500,1], [403,'database_unavailable',403,1], [429,'busy',429,2],
   ]) {
     const fixture = nativeFixture();
     let calls=0;
     fixture.state.before = call => {
       if (call.name !== 'UserProfile') return;
       calls++;
       throw {status,code,originalError:{response:{headers:{'retry-after':'2'}}},message:'PRIVATE_SENTINEL'};
     };
     const response=await run(fixture,{action:'read'}), body=await response.json();
     check(response.status===expectedStatus && calls===expectedCalls && body.diagnostic.httpStatus===status);
     check(response.headers.get('retry-after')===(expectedCalls===2?'2':null) && body.retry_scope==='CALENDAR_BACKEND');
     check(!JSON.stringify(body).includes('PRIVATE_SENTINEL') && fixture.state.calls.every(call=>call.method==='filter'));
   }
   for (const [entity, status, innerCode, innerStatus, expected, callsExpected] of [
     ['UserProfile',503,'RATE_LIMITED',429,500,1],
     ['UserProfile',401,'RATE_LIMITED',429,401,1],
     ['User',429,'SERVICE_UNAVAILABLE',503,429,2],
   ]) {
     const fixture = nativeFixture(); let calls = 0;
     fixture.state.before = call => {
       if (call.name !== entity) return;
       calls++;
       throw {response: {status, headers:{'retry-after':'2'}, data:{diagnostic:{code:innerCode,httpStatus:innerStatus}}}};
     };
     const response = await run(fixture, {action:'read'}), body = await response.json();
     check(response.status === expected && body.diagnostic.httpStatus === status && calls === callsExpected, 'native status was replaced by conflicting SDK response metadata');
     check(body.diagnostic.code === ({401:'ACCESS_DENIED',429:'RATE_LIMITED',503:'SERVICE_UNAVAILABLE'})[status]);
     check(response.headers.get('retry-after') === (status === 429 ? '2' : null));
     if (entity === 'User') check(body.error_code === 'TEST_LIFECYCLE_UNAVAILABLE', 'lost the verified 429 from the lifecycle wrapper');
   }
 }],
 ['RC20', 'Receipt write 429 or lost applied acknowledgement never repeats the written period and explicit recovery reads APPLIED', async () => {
   for (const when of ['before', 'after']) {
     const f = nativeFixture(), body = { action: 'add', date: '2026-10-01', action_id: crypto.randomUUID(), revision: (await f.cal()).revision };
     f.state[when] = async c => { if (c.name === 'UserCalendarAction' && c.method === 'updateMany') throw limited(); };
     const failed = await run(f, body); check(failed.status === 429 && writes(f, 'UserCalendarAction').filter(c => c.method === 'updateMany').length === 1, 'uncertain receipt write retried');
     check(f.tables.UserCalendarAction[0].status === (when === 'before' ? 'PENDING' : 'APPLIED') && f.tables.UserPeriodRecord.length === 1);
     f.state[when] = null; const responses = await Promise.all([run(f, { action: 'resume', action_id: body.action_id, revision: body.revision }), run(f, { action: 'resume', action_id: body.action_id, revision: body.revision })]);
     check(responses.every(response => response.status === 200) && f.tables.UserCalendarAction[0].status === 'APPLIED' && writes(f, 'UserPeriodRecord').length === 1);
   }
 }],
 ['RC21', 'Receipt-only recovery refuses duplicate periods, missing grant evidence, wrong grant timestamp and new pending work', async () => {
   for (const fault of ['duplicate','event','grant','other-base']) {
     const f=nativeFixture({granted:false}),body={action:'add',date:'2026-10-01',health_consent:true,action_id:crypto.randomUUID(),revision:(await f.cal()).revision};
     f.once('before',c=>c.name==='UserCalendarAction'&&c.method==='updateMany');await rejects(()=>f.cal(body));
     if(fault==='duplicate')f.tables.UserPeriodRecord.push({...f.tables.UserPeriodRecord[0],id:'duplicate'});
     if(fault==='event')f.tables.UserHealthConsentEvent[0].event_type='WITHDRAWN';
     if(fault==='grant')f.tables.UserCalendarAction[0].grant_at='2026-10-19T12:00:00Z';
     if(fault==='other-base')f.tables.UserCalendarAction.push({...f.tables.UserCalendarAction[0],id:'other',action_id:crypto.randomUUID(),base_revision:'a'.repeat(64)});
     const count=f.state.calls.length;await rejects(()=>f.cal({action:'resume',action_id:body.action_id,revision:body.revision}));
     check(f.state.calls.slice(count).every(c=>c.method==='filter')&&f.tables.UserCalendarAction[0].status==='PENDING',fault+' changed health or receipt');
   }
 }],
 ['RC22', 'A cancelled or changed receipt at the final SDK boundary is fenced without overwriting its status or rewriting health', async () => {
   for(const fault of ['cancel','intent']){
     const f=nativeFixture(),body={action:'add',date:'2026-10-01',action_id:crypto.randomUUID(),revision:(await f.cal()).revision};
     f.once('after',c=>c.name==='UserPeriodRecord'&&c.method==='create');await rejects(()=>f.cal(body));
     f.state.before=async c=>{if(c.name==='UserCalendarAction'&&c.method==='updateMany'){if(fault==='cancel')f.tables.UserCalendarAction[0].status='CANCELLED';else f.tables.UserCalendarAction[0].previous_date='2026-09-01';}};
     await rejects(()=>f.cal({action:'resume',action_id:body.action_id,revision:body.revision}));
     check(f.tables.UserCalendarAction[0].status===(fault==='cancel'?'CANCELLED':'PENDING')&&writes(f,'UserPeriodRecord').length===1,'changed receipt overwritten');
   }
 }],
 ['RC23', 'Closing or exhausting a Calendar request during retry waiting cannot dispatch another GET, including HTTP-date Retry-After', async () => {
   for(const mode of ['closed','elapsed','http-date']){
     let time=Date.parse('2026-11-27T18:43:00Z'),attempts=0,context;const waits=[];
     context=createCalendarReadContext({now:()=>time,sleep:async ms=>{waits.push(ms);if(mode==='closed')context.close();time+=mode==='elapsed'?18000:ms;},emit:()=>{}});
     const raw={auth:{me:async()=>{attempts++;throw limited(mode==='http-date'?'Fri, 27 Nov 2026 18:43:02 GMT':'0');}},asServiceRole:{entities:{}}};
     await rejects(()=>withCalendarReads(raw,context).auth.me());
     check(attempts===(mode==='http-date'?2:1)&&waits.length===1&&(mode!=='http-date'||waits[0]===2000));context.close();
   }
   let started = () => {}, attempts = 0;
   const retryScheduled = new Promise(resolve => { started = () => resolve(undefined); });
   const ctx = createCalendarReadContext({emit: event => { if (event === 'SHINKA_CALENDAR_READ_RETRY') started(); }});
   const sleeping = rejects(() => ctx.invoke('UserPeriodRecord','filter',async () => { attempts++; throw limited('15'); }, true));
   await retryScheduled; ctx.close(); await sleeping;
   await rejects(() => ctx.invoke('UserPeriodRecord','filter',async () => { attempts++; }, true), 'CALENDAR_REQUEST_CLOSED');
   await rejects(() => ctx.invoke('UserPeriodRecord','updateMany',async () => { attempts++; }, false), 'CALENDAR_REQUEST_CLOSED');
   check(attempts === 1, 'closed request dispatched SDK work');
 }],
 ['RC24', 'Receipt-only resume guards both observed periods, the receipt write and the response; withdrawal during either observation or the history proof stops completion', async () => {
   const f=nativeFixture(),body={action:'add',date:'2026-10-01',action_id:crypto.randomUUID(),revision:(await f.cal()).revision};
   f.once('after',c=>c.name==='UserPeriodRecord'&&c.method==='create');await rejects(()=>f.cal(body));
   const start=f.state.calls.length;await f.cal({action:'resume',action_id:body.action_id,revision:body.revision});
   const calls=f.state.calls.slice(start),firstPeriod=calls.findIndex(c=>c.name==='UserPeriodRecord');
   check(calls.slice(0,firstPeriod).filter(c=>c.name==='UserCalendarAction'&&c.args[0].action_id).length===1,'duplicate initial lookup retained');
   check(calls.filter(c=>c.name==='UserPeriodRecord'&&c.method==='filter').length===2,'confirmation pass removed or cached');
   const lastPeriod = calls.findLastIndex(c => c.name === 'UserPeriodRecord');
   const receiptWrite = calls.findIndex(c => c.name === 'UserCalendarAction' && c.method === 'updateMany');
   for (const segment of [calls.slice(0,firstPeriod), calls.slice(firstPeriod+1,lastPeriod),
     calls.slice(lastPeriod+1,receiptWrite), calls.slice(receiptWrite+1)]) {
     check(['UserProfile','HealthDataDeletionJob','UserHealthConsent','UserHealthConsentEvent'].every(
       name => segment.some(call => call.name === name && call.method === 'filter')), 'missing fresh domain boundary');
   }
   check(calls.filter(c=>c.name==='UserProfile').every(c=>c.args[4]?.join()==='id,user_id,account_status'));
   check(calls.filter(c=>c.name==='UserPreferences').every(c=>c.args[4]?.join()==='id,user_id,timezone'));
   check(calls.filter(c=>c.method!=='filter').length===1&&f.tables.UserCalendarAction[0].status==='APPLIED');
   for (const boundary of ['first-period','second-period','history']) {
     const race = nativeFixture(), add = { ...body, action_id: crypto.randomUUID(), revision: (await race.cal()).revision };
     race.once('after', c => c.name === 'UserPeriodRecord' && c.method === 'create');
     await rejects(() => race.cal(add));
     const startRace = race.state.calls.length;
     let passes = 0, changed = false;
     race.state.after = call => {
       if (call.method !== 'filter' || changed) return;
       const period = call.name === 'UserPeriodRecord';
       if (period) passes++;
       if (boundary === 'first-period' && period && passes === 1 || boundary === 'second-period' && period && passes === 2 ||
           boundary === 'history' && passes === 2 && call.name === 'UserCalendarAction' && call.args[0].$or) {
         changed = true;
         Object.assign(race.tables.UserHealthConsent[0], { consent_status: 'WITHDRAWN', withdrawn_at: race.now().toISOString() });
       }
     };
     await rejects(() => race.cal({ action:'resume', action_id:add.action_id, revision:add.revision }));
     check(changed && race.tables.UserCalendarAction[0].status === 'PENDING' &&
       race.state.calls.slice(startRace).every(call => call.method === 'filter'), 'withdrawal during ' + boundary + ' allowed a write');
   }
 }],
 ['RC25', 'A restored Calendar revision admits a fresh change, fences altered or unwitnessed receipt history, and recovers the original operation after response loss', async () => {
   const f = nativeFixture();
   const initial = (await f.cal()).revision;
   await f.change('add', { date: '2026-10-01' });
   const first = f.tables.UserPeriodRecord[0].id;
   await f.change('edit', { period_id: first, date: '2026-10-02' });
   check(f.tables.UserPeriodRecord.length === 1 && f.tables.UserPeriodRecord[0].id === first);
   const restored = await f.change('delete', { period_id: first });
   check(restored.revision === initial && f.tables.UserPeriodRecord.length === 0);
   const journal = f.tables.UserCalendarAction, history = JSON.stringify(journal);
   const action_id = crypto.randomUUID(), revision = restored.revision;
   const add = { action: 'add', action_id, revision, date: '2026-10-04' };
   f.once('after', c => c.name === 'UserPeriodRecord' && c.method === 'create');
   await rejects(() => f.cal(add));
   const receipt = journal.find(row => row.action_id === action_id);
   check(receipt?.status === 'PENDING' && f.tables.UserPeriodRecord.length === 1);
   const discovery = f.state.calls.find(c => c.name === 'UserCalendarAction' && c.args[0]?.$or);
   check(!!discovery?.args[4] && !['desired_date','previous_date','period_id','grant_at'].some(field => discovery.args[4].includes(field)));
   const second = f.tables.UserPeriodRecord[0].id, stored = receipt.fingerprint;
   const status = async () => (await f.cal({ action: 'read', action_id, revision })).checkedAction.status;
   const resume = () => f.cal({ action: 'resume', action_id, revision });
   const originalResult = journal[0].result_revision;
   const since = f.state.calls.length;
   for (const fault of ['legacy', 'changed', 'new-peer']) {
     if (fault === 'legacy') receipt.fingerprint = stored.split(':')[1];
     if (fault === 'changed') journal[0].result_revision = 'a'.repeat(64);
     if (fault === 'new-peer') journal.push({ ...journal[0], id: 'later-peer', action_id: crypto.randomUUID() });
     check(await status() === 'CONFLICT', fault + ' was described as resumable');
     await rejects(resume, 'CALENDAR_ACTION_CONFLICT');
     if (fault === 'new-peer') journal.pop();
     receipt.fingerprint = stored; journal[0].result_revision = originalResult;
   }
   check(await status() === 'PENDING' && f.state.calls.slice(since).every(c => c.method === 'filter'));
   check((await resume()).mutationConfirmed && await status() === 'APPLIED');
   check(f.tables.UserPeriodRecord.length === 1 && f.tables.UserPeriodRecord[0].id === second);
   check(journal.length === 4 && JSON.stringify(journal.slice(0, 3)) === history);
   const writesSinceLoss = f.state.calls.slice(since).filter(c => c.method !== 'filter');
   check(writesSinceLoss.length === 1 && writesSinceLoss[0].name === 'UserCalendarAction' && writesSinceLoss[0].method === 'updateMany');

   await f.change('delete', { period_id: second });
   const periodsBeforeRace = writes(f, 'UserPeriodRecord').length;
   f.state.before = c => {
     if (c.name === 'UserCalendarAction' && c.method === 'create') {
       f.state.before = null;
       journal.push({ ...journal[0], id: 'concurrent-completion', action_id: crypto.randomUUID() });
     }
   };
   let writeRequests = 0;
   const controller = createCalendarController(async (action, payload) => {
     if (action !== 'read') writeRequests++;
     const response = await run(f, { action, ...payload }), value = await response.json();
     if (!response.ok) throw { code: value.error_code, diagnostic: value.diagnostic };
     return value;
   });
   try {
     await controller.load();
     controller.select('2026-10-05'); await controller.submit('add');
     const failed = controller.getSnapshot();
     check(failed.error === 'CALENDAR_ACTION_CONFLICT' && failed.readDiagnostic?.stage === 'CALENDAR_RECEIPT_HISTORY');
     check(failed.outcome === 'unknown' && failed.pendingOperation?.action_id === journal.at(-1).action_id, 'post-issuance conflict discarded the unresolved intent');
     controller.select('2026-10-08'); await controller.submit('add'); await controller.retry();
     check(writeRequests === 1 && !controller.getSnapshot().canContinue && controller.getSnapshot().pendingOperation?.status === 'CONFLICT');
     check(writes(f, 'UserPeriodRecord').length === periodsBeforeRace, 'a peer first visible after admission was accepted as old history');
   } finally { controller.dispose(); }
 }],
 ['RC26', 'An earlier unversioned PENDING add can resume only across a uniquely proved retired-period cycle; status and repeated continuation preserve the same ID', async () => {
   for (const move of [false, true]) {
     const f = nativeFixture(), journal = f.tables.UserCalendarAction;
     const initial = (await f.cal()).revision;
     await f.change('add', { date: '2026-10-01' });
     const retired = f.tables.UserPeriodRecord[0].id;
     f.state.time = '2026-10-20T12:01:00.000Z';
     if (move) await f.change('edit', { period_id: retired, date: '2026-10-02' });
     f.state.time = '2026-10-20T12:02:00.000Z';
     check((await f.change('delete', { period_id: retired })).revision === initial);
     if (move) journal[1].started_at = '2026-10-20T15:01:00.000000+03:00';
     const last = journal.at(-1);
     last.started_at = '2026-10-20T12:02:00.000000Z';
     const old = JSON.stringify(journal);
     const action_id = crypto.randomUUID(), date = '2026-10-04';
     const fingerprint = await hashToolValue(['add', null, date, false]);
     // Persisted shape from 094: the receipt exists, the period does not.
     const pending = { id: 'existing-receipt', user_id: 'ownerA', action_id, base_revision: initial,
       operation: 'add', desired_date: date, initial_grant: false, fingerprint, status: 'PENDING', started_at: '2026-10-20T12:03:00.000Z' };
     journal.push(pending);
     const status = async () => (await f.cal({ action: 'read', action_id, revision: initial })).checkedAction.status;
     const resume = () => f.cal({ action: 'resume', action_id, revision: initial });
     const before = f.state.calls.length;
     if (move) {
       const original = { ...last };
       for (const fault of ['order', 'zone', 'offset-tie', 'unknown-offset', 'rollover', 'period-id', 'return', 'fork', 'fingerprint']) {
         if (fault === 'order') last.started_at = pending.started_at;
         if (fault === 'zone') last.started_at = last.started_at.replace('Z', '');
         if (fault === 'offset-tie') last.started_at = '2026-10-20T15:03:00.000000+03:00';
         if (fault === 'unknown-offset') last.started_at = '2026-10-20T12:02:00-00:00';
         if (fault === 'rollover') last.started_at = '2026-10-19T36:02:00Z';
         if (fault === 'period-id') last.period_id = 'different-period';
         if (fault === 'return') last.result_revision = 'e'.repeat(64);
         if (fault === 'fork') journal.push({ ...last, id: 'fork', action_id: crypto.randomUUID() });
         if (fault === 'fingerprint') last.fingerprint = 'e'.repeat(64);
         check(await status() === 'CONFLICT', 'unproven cycle allowed for ' + fault);
         await rejects(resume, 'CALENDAR_ACTION_CONFLICT');
         if (fault === 'fork') journal.pop();
         Object.assign(last, original);
       }
     }
     check(await status() === 'PENDING' && f.state.calls.slice(before).every(c => c.method === 'filter'));
     f.once('after', c => c.name === 'UserPeriodRecord' && c.method === 'create');
     await rejects(resume);
     const created = f.tables.UserPeriodRecord[0]?.id;
     check(!!created && created !== retired && await status() === 'PENDING');
     check((await resume()).mutationConfirmed && await status() === 'APPLIED' && (await resume()).mutationConfirmed);
     const mutations = f.state.calls.slice(before).filter(c => c.method !== 'filter');
     check(mutations.length === 2 && mutations[0].name === 'UserPeriodRecord' && mutations[0].method === 'create' &&
       mutations[1].name === 'UserCalendarAction' && mutations[1].method === 'updateMany');
     check(f.tables.UserPeriodRecord.length === 1 && f.tables.UserPeriodRecord[0].id === created &&
       pending.id === 'existing-receipt' && pending.action_id === action_id && pending.fingerprint === fingerprint &&
       JSON.stringify(journal.slice(0, -1)) === old);
   }
 }],
];
