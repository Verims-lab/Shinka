import { claimDaily } from '../base44/shared/dailyClaim.js';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createClient } from '@base44/sdk';
export async function verifyDailyEntitySdk(factory = createClient) {
  const calls=[];
  const server=createServer(async(req,res)=>{
    let raw='';for await(const chunk of req) raw+=chunk;
    calls.push({url:new URL(req.url,'http://loopback.invalid'),method:req.method,body:raw?JSON.parse(raw):null});
    res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify(req.method==='GET'?[]:{success:true,updated:1,has_more:false}));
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
    let dispatched=0;
    for(const previous of [null,'2026-10-19']){
      const day='2026-10-20';
      const won=await claimDaily(client.asServiceRole.entities.UserProfile,profile.user_id,
        {...profile,daily_claims:previous},day,()=>dispatched++);
      const call=calls.at(-1);
      assert.equal(won,true);
      assert.match(call.url.pathname,/UserProfile/);
      assert.deepEqual(call.body,{query:{...profile,daily_claims:previous},
        data:{$set:{daily_claims:previous?previous+','+day:day}}});
    }
    assert.equal(dispatched,2);
    assert.equal(calls.length,4);
    return {claimEnvelope:true,hostedAtomicityVerified:false,id:'SDK02',status:'PASS',scope:'INSTALLED_SDK_LOOPBACK_ONLY',projection:true,idBatch:true,unsetEnvelope:true,hostedCleanupVerified:false};
  } finally {await new Promise(ok=>server.close(ok));}
}
