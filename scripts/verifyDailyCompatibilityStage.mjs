// Local release-artifact verification only; no CLI deployment or data calls.
import { baseline154, retired154, storageGateSource } from './storage154.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root=process.cwd(),temp=await mkdtemp(path.join(tmpdir(),'shinka-045-compat-check-'));
const fields=['message_tr_snapshot','suggestion_tr_snapshot','message_en_snapshot','suggestion_en_snapshot'];
try {
  const names=(await readdir('base44/entities')).filter(name=>name.endsWith('.jsonc')).sort();
  assert.equal(names.length,25);
  const original=new Map(await Promise.all(names.map(async name=>[name,await readFile(path.join(root,'base44/entities',name))])));
  const results=[];
  for(const mode of ['current','final']){
    const dest=path.join(temp,mode),args=['scripts/prepareSchemaStage.mjs',dest,'HEAD'];
    if(mode!=='current')args.push(mode); // Exercise the safe no-mode default.
    execFileSync(process.execPath,args,{cwd:root});
    const manifest=JSON.parse(await readFile(path.join(dest,'manifest.json'),'utf8'));
    assert.equal(manifest.mode,mode);assert.equal(manifest.hostedCleanupVerified,false);assert.equal(manifest.files.length,25);
    assert.equal(manifest.dailySchemaPhase,'ID_ONLY_SCHEMA');
    for(const name of names){
      const bytes=await readFile(path.join(dest,'base44/entities',name));
      assert.equal(manifest.files.find(row=>row.name===name).sha256,createHash('sha256').update(bytes).digest('hex'));
      assert.deepEqual(bytes,original.get(name));
      if(name==='GeoNamesDailyQuota.jsonc'){const row=JSON.parse(bytes);assert.equal(row.properties.scope.enum[0],'APP_CREDITS_V1');assert.equal(row.properties.buckets.maxItems,25);assert.ok(['create','read','update','delete'].every(key=>row.rls[key]===false));}
      if(name==='UserDailyMessage.jsonc'){
        const row=JSON.parse(bytes);
        assert.ok(fields.every(key=>!Object.hasOwn(row.properties,key)&&!row.required.includes(key)));
        assert.ok(['create','read','update','delete'].every(key=>row.rls[key]===false));
      }
    }
    results.push({mode,status:'PASS',schemas:25,hostedCleanupVerified:false});
  }
  const bridge=path.join(temp,'expand');
  execFileSync(process.execPath,['scripts/prepareSchemaStage.mjs',bridge,baseline154,'expand'],{cwd:root});
  const expansion=JSON.parse(await readFile(path.join(bridge,'manifest.json'),'utf8'));
  assert.equal(expansion.files.length,31);
  assert.equal(expansion.preservesOldSchemas,true);
  assert.doesNotMatch(await readFile(path.join(bridge,'schema-stage.patch'),'utf8'),/deleted file mode/);
  for(const name of retired154) {
    assert(!names.includes(name+'.jsonc'));
    const relative='base44/entities/'+name+'.jsonc';
    assert.deepEqual(await readFile(path.join(bridge,relative)),execFileSync('git',['show',baseline154+':'+relative]));
  }
  const script=await readFile(path.join(bridge,'check-storage.ts'),'utf8');
  assert.equal(script,storageGateSource());
  const quotaScript=await readFile(path.join(bridge,'cleanup-quota.ts'),'utf8');
  assert.ok(JSON.parse(await readFile(path.join(bridge,'base44/entities/GeoNamesDailyQuota.jsonc'))).properties.quota_date);
  assert.deepEqual(Object.keys(JSON.parse(original.get('GeoNamesDailyQuota.jsonc')).properties),['scope','revision','window_hour','buckets']);
  const run=async(fault=null,apply=false,legacy=false)=>{
    const counter={id:'credit-one',scope:'APP_CREDITS_V1',window_hour:1,revision:7,buckets:[{hour:1,credits:13}]};
    if(legacy)Object.assign(counter,{quota_date:'2026-10-20',count:4});
    let writes=0;
    const messages=[], seen={};
    const counts={User:1,UserProfile:2,UserPreferences:2,MessageCategoryLookup:6,MessageCategoryMapping:240,MessagePair:260,
      MoonPhaseLookup:112,UserDailyMessage:3,UserTermsAcceptance:2};
    const client={getConfig:()=>({appId:fault==='target'?'wrong':'6ad5190f4845d4e3af03b420'}),
      entities:new Proxy({},{get:(_,name)=>({filter:async(query,sort,limit,skip,projection)=>{
        seen[name]=(seen[name]||0)+1;
        assert.equal(sort,'id');assert.equal(skip,0);assert.ok(limit<=261&&projection.includes('id'));
        if(fault==='error')throw Error('PRIVATE_SECRET');
        if(name==='GeoNamesDailyQuota')return [structuredClone(counter)];
        const rows=Array.from({length:counts[name]||0},(_,i)=>({id:'private-'+i,user_id:'owner-'+i,role:'admin'}));
        if(fault===name && seen[name]===2)rows.push({id:'new'});
        if(fault==='duplicate'&&name==='UserProfile')rows[1].user_id=rows[0].user_id;
        if(fault==='drift'&&name==='UserDailyMessage'&&seen[name]===2)rows[0].id='other';
        if(fault==='admin'&&name==='User')return [];
        return rows;
      },updateMany:async(query,change)=>{
        assert.equal(name,'GeoNamesDailyQuota');
        assert.deepEqual(query,{id:counter.id,scope:counter.scope,window_hour:1,revision:7,quota_date:'2026-10-20',count:4});
        assert.deepEqual(change,{$unset:{quota_date:'',count:''}});
        writes++;
        if(fault==='conflict')return {success:true,updated:0,has_more:false};
        if(fault!=='stale'){delete counter.count;delete counter.quota_date;}
        if(fault==='lost')throw Error('PRIVATE_SECRET');
        return {success:true,updated:1,has_more:false};
      }})})};
    const AsyncFunction=Object.getPrototypeOf(async()=>{}).constructor;
    const check=()=>new AsyncFunction('base44','console',apply?quotaScript:script)(client,{log:line=>messages.push(line)});
    if(fault)await assert.rejects(check,/STORAGE_154_BLOCKED/);
    else await check();
    assert.equal(messages.length,1);assert.doesNotMatch(messages[0],/private-|owner-|PRIVATE_SECRET/);
    assert.equal(JSON.parse(messages[0]).result,fault?'BLOCKED':legacy&&!apply?'REVIEW_QUOTA_METADATA':'EMPTY_SOURCES_RECONFIRMED');
    assert.equal(writes,legacy&&apply?1:0);
    assert.deepEqual(counter.buckets,[{hour:1,credits:13}]);
    if(apply&&!fault) {
      await check();assert.equal(writes,legacy?1:0);
      assert.equal(JSON.parse(messages[1]).writes,0);
    }
  };
  for(const fault of [null,null,'target','admin','error','duplicate','drift','OwnerRestriction',...retired154])await run(fault);
  await run(null,false,true);
  for(const fault of [null,'conflict','stale','lost'])await run(fault,true,true);
  await run(null,true,false);
  results.push({mode:'expand',status:'PASS',schemas:31,gate:'synthetic, repeated, blocked on drift'});
  assert.throws(()=>execFileSync(process.execPath,['scripts/prepareSchemaStage.mjs',path.join(temp,'retired'),'HEAD','daily-compat'],{cwd:root,stdio:'pipe'}),/retired daily-compat/);
  for(const name of names)assert.deepEqual(await readFile(path.join(root,'base44/entities',name)),original.get(name));
  console.log(JSON.stringify({scope:'LOCAL_ARTIFACTS_ONLY',passed:true,results,repositoryUnchanged:true,hostedCalls:0},null,2));
} finally {await rm(temp,{recursive:true,force:true});}
