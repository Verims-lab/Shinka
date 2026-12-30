import { functionalHealth } from '../../../base44/shared/functionalHealth.js';
import { FUNCTIONAL_PLAN, functionalBoundary } from '../../../base44/shared/functionalPlan.js';
import { requireAuthenticatedUser } from '../../../base44/shared/internalAuthorization.js';
import { createPreviewSigner } from '../../../base44/shared/adminTestPreview.js';
import { functionalGate, runFunctional, verifyFunctionalStep } from '../health/functionalRunner';
import { nativeFixture } from './nativeFixture';
import { check, rejects } from './dataModelTests';

async function lab() {
  const f = nativeFixture({granted:false}), t = f.tables;
  t.UserProfile.length = t.UserPreferences.length = 0;
  const client = f.client('adminA');
  const actor = await requireAuthenticatedUser(client);
  const config = {policy:{appId:'native-fixture',label:'TEST'},owner:'ownerA',now:()=>f.now().getTime(),
    signer:createPreviewSigner('isolated-functional-test-key-not-a-production-secret',f.now)};
  const run = (body,options={},principal=actor)=>functionalHealth(client,principal,body,{...config,...options});
  const begin = {action:'functionalStart'};
  const start = async()=>{
    const first = await run(begin);
    t.UserProfile.push({id:'qa-profile',user_id:'ownerA',created_date:f.now().toISOString(),display_name:'QA-'+first.runId,
      birth_date:'1990-01-01',account_status:'ACTIVE'});
    return first;
  };
  const inspect = ticket=>run({action:'functionalInspect',ticket,actions:[]});
  const cleanup = ticket=>run({action:'functionalCleanup',ticket});
  return {run,begin,f,t,start,inspect,cleanup};
}

/** @type {import('./testTypes').FoundationTest[]} */
export const FUNCTIONAL_TESTS = [
  ['FH01','Only a verified admin, app and empty dedicated user can start scoped observation',async()=>{
    const {run,begin,t,f,start,inspect,cleanup}=await lab();
    await rejects(()=>run(begin,{}, {id:'adminA',role:'admin'}),'AUTH_REQUIRED');
    await rejects(async()=>run(begin,{},await requireAuthenticatedUser(f.client('ownerA'))));
    for(const options of [{owner:null},{owner:'adminA'},{owner:'adminB'},{signer:null},{policy:{appId:'other',label:'TEST'}}])
      await rejects(()=>run(begin,options));
    await rejects(()=>run({...begin,target_id:'ownerB'}),'INVALID_REQUEST');
    const {ticket}=await start();
    await rejects(()=>run(begin),'FUNCTIONAL_ACCOUNT_NOT_EMPTY');
    await rejects(()=>cleanup(ticket));
    await rejects(()=>inspect(ticket+'x'));
    await rejects(()=>run({action:'functionalInspect',ticket,actions:[],owner:'ownerA'}));
    t.UserProfile[0].display_name='unrelated';
    await rejects(()=>inspect(ticket));
    check(f.state.calls.every(c=>['filter','get'].includes(c.method)));
  }],
  ['FH02','Signed inventory refuses late rows, altered IDs, lifecycle and role changes and reports failed cleanup',async()=>{
    for(const mode of ['ok','late','replacement','admin','outage','replay','expired','busy','foreignAction']){
      const {f,t,start,inspect,cleanup}=await lab();
      const initial=await start(),stamp=f.now().toISOString();
      t.UserProfile.push({...t.UserProfile[0],user_id:'ownerB',id:'other'});
      t.UserPreferences.push({id:'pref',user_id:'ownerA',created_date:stamp});
      t.UserTermsAcceptance.push({id:'terms',user_id:'ownerA'});
      const {ticket}=await inspect(initial.ticket);
      if(mode==='replacement'){
        t.UserPreferences[0].id='other-pref';
        await rejects(()=>inspect(ticket));
      }
      if(mode==='late')t.UserPeriodRecord.push({id:'other-period',user_id:'ownerA',created_date:stamp});
      if(mode==='admin')t.User.find(u=>u.id==='ownerA').role='admin';
      if(mode==='expired')f.state.time=new Date(f.now().getTime()+360000).toISOString();
      if(mode==='outage')f.once('before',c=>c.method==='deleteMany');
      if(mode==='busy')t.OwnerRestriction.push({id:'invalid',target_id:'ownerA'});
      if(mode==='foreignAction')t.UserCalendarAction.push({user_id:'ownerA',id:'other-action',action_id:crypto.randomUUID(),created_date:stamp});
      if(['ok','replay'].includes(mode)){
        const done=await cleanup(ticket);
        check(done.empty&&done.removed===2&&t.UserProfile.length===1&&t.UserProfile[0].user_id==='ownerB'&&!t.UserPreferences.length);
        if(mode==='replay')await rejects(()=>cleanup(ticket));
      }else{
        await rejects(()=>cleanup(ticket),undefined);
        check(t.UserProfile.length===2&&t.UserPreferences.length===1,mode);
      }
      check(t.UserTermsAcceptance.length===1&&t.User.length===4);
      check(f.state.calls.filter(c=>c.method==='deleteMany').every(c=>['UserPreferences','UserProfile'].includes(c.name)&&c.args[0].user_id==='ownerA'&&c.args[0].id));
    }
  }],
  ['FH03','Synthetic runs cannot claim functional readiness or hide a pending receipt, missing native ID or cleanup',async()=>{
    const blocked=await runFunctional(()=>{});
    check(blocked.gate.status==='BLOCKED'&&!blocked.gate.ready&&blocked.cleanup==='NOT_RUN');
    check(functionalBoundary().status==='NOT_RUN'&&blocked.cases.length===FUNCTIONAL_PLAN.length);
    const fake=blocked.cases.map(c=>({...c,status:'PASS'}));
    check(!functionalGate(fake,false).ready&&!functionalGate(fake,true).ready&&!functionalGate(fake.slice(0,-1),true).ready);
    const ui={authenticated:true,reopened:true,day:'2026-12-25',period:'real',disabledBeforeConsent:true,doubleTap:true,mutations:1,confirmed:true,singleOnReopen:true};
    const db={profile:'p',preferences:'q',daily:'d',category:'c',consent:'consent',event:'event',
      receipts:[{id:'a',kind:'add',applied:true,initial:true,date:ui.day}],periods:[{id:'real',date:ui.day}]};
    check(verifyFunctionalStep('H08-901',ui,db,null).applied===1);
    for(const patch of [{confirmed:false},{period:'different'},{mutations:2},{authenticated:false},{singleOnReopen:false}])
      await rejects(async()=>verifyFunctionalStep('H08-901',{...ui,...patch},db,null));
    for(const patch of [{periods:[...db.periods,...db.periods]},{event:null},{receipts:[{...db.receipts[0],applied:false}]}])
      await rejects(async()=>verifyFunctionalStep('H08-901',ui,{...db,...patch},null));
  }],
];
