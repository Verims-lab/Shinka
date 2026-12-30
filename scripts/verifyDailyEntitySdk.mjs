import { dailySlotWriter, dailySlot } from '../base44/shared/dailyClaim.js';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createClient } from '@base44/sdk';
export async function verifyDailyEntitySdk(factory = createClient) {
  const calls=[];
  const server=createServer(async(req,res)=>{
    let raw='';for await(const chunk of req) raw+=chunk;
    calls.push({url:new URL(req.url,'http://loopback.invalid'),method:req.method,body:raw?JSON.parse(raw):null});
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(req.method==='GET'?[]:req.method==='POST'&&calls.at(-1).body?.slot_key
      ? {id:calls.length===3?'physical':'second',slot_key:calls.at(-1).body.slot_key}:{success:true,updated:1,has_more:false}));
  });
  await new Promise((ok,fail)=>{server.once('error',fail);server.listen(0,'127.0.0.1',ok);});
  try {
    const client=factory({serverUrl:`http://127.0.0.1:${server.address().port}`,appId:'synthetic',serviceToken:'synthetic-service'});
    const fields=['id','message_tr','suggestion_tr','message_en','suggestion_en'];
    await client.asServiceRole.entities.MessagePair.filter({id:{$in:['a','b']}},'id',3,0,fields);
    await client.asServiceRole.entities.UserDailyMessage.updateMany({id:'daily',user_id:'synthetic-owner'},{$unset:{message_tr_snapshot:''}});
    assert.equal(calls.length,2);assert.equal(calls[0].method,'GET');
    assert.deepEqual(JSON.parse(calls[0].url.searchParams.get('q')),{id:{$in:['a','b']}});
    assert.equal(calls[0].url.searchParams.get('fields'),fields.join(','));
    assert.deepEqual(calls[1].body,{query:{id:'daily',user_id:'synthetic-owner'},data:{$unset:{message_tr_snapshot:''}}});
    const profile={id:'profile',user_id:'synthetic-owner',account_status:'ACTIVE'};
    const owner=profile.user_id, day='2026-10-20';
    const entry={user_id:owner,shinka_date:day,timezone:'UTC',generated_at:day+'T12:00:00.000Z',category_id:'category',message_pair_id:'pair'};
    const write=dailySlotWriter(client.asServiceRole.entities,async()=>{});
    const run=async current=>write(current, entry, 0.2, async()=>{}, ()=>{});
    const first=await run(profile);
    assert.deepEqual(first,{id:'physical',created:true});
    const [blank,bind,fill]=calls.slice(2);
    assert.equal(calls.length,5);
    assert.deepEqual(Object.keys(blank.body),['slot_key']);
    assert.match(blank.body.slot_key,/^[a-f0-9]{64}$/);
    assert.match(bind.url.pathname,/UserProfile/);
    assert.deepEqual(bind.body.query,{...profile,daily_slots:null});
    const bound={...profile,...bind.body.data.$set};
    const slot=dailySlot(bound,day);
    assert.equal(slot.day,day);assert.equal(slot.id,first.id);
    assert.deepEqual(fill.body,{query:{id:'physical',slot_key:blank.body.slot_key,user_id:null,shinka_date:null,timezone:null,generated_at:null,category_id:null,message_pair_id:null},data:{$set:entry,$unset:{slot_key:''}}});
    await run(bound);
    assert.equal(calls.length,6);
    assert.deepEqual(calls.at(-1).body,fill.body);
    const second={...entry,shinka_date:'2026-10-21',generated_at:'2026-10-21T12:00:00.000Z'};
    await write(bound,second,0.1,async()=>{},()=>{});
    assert.deepEqual(calls.at(-2).body.query,{...profile,daily_slots:bound.daily_slots});
    return {slotEnvelope:true,claimEnvelope:true,resumeWithoutInsert:true,hostedAtomicityVerified:false,id:'SDK02',status:'PASS',scope:'INSTALLED_SDK_LOOPBACK_ONLY',projection:true,idBatch:true,unsetEnvelope:true,hostedCleanupVerified:false};
  } finally {await new Promise(ok=>server.close(ok));}
}
