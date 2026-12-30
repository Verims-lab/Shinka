// Local release-artifact verification only; no CLI deployment or data calls.
import { source154, dailyGateSource } from './dailyCutover155.mjs';
import { baseline154, retired154, storageGateSource } from './storage154.mjs';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, readdir, rm, mkdir, writeFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { tmpdir } from 'node:os';
import path from 'node:path';
const root=process.cwd(),temp=await mkdtemp(path.join(tmpdir(),'shinka-045-compat-check-'));
const verifyPatch=async(dir,ref)=>{
  const scratch=await mkdtemp(path.join(temp,'apply-'));
  const entities=path.join(scratch,'base44/entities');
  await mkdir(entities,{recursive:true});
  const prior=execFileSync('git',['ls-tree','--name-only',ref+':base44/entities'],{encoding:'utf8'}).trim().split('\n');
  for(const name of prior)await writeFile(path.join(entities,name),execFileSync('git',['show',ref+':base44/entities/'+name]));
  const diff=path.join(dir,'schema-stage.patch');
  if((await readFile(diff)).length)execFileSync('git',['apply',diff],{cwd:scratch});
  const expected=path.join(dir,'base44/entities');
  assert.deepEqual((await readdir(entities)).sort(),(await readdir(expected)).sort());
  for(const file of await readdir(expected))assert.deepEqual(await readFile(path.join(entities,file)),await readFile(path.join(expected,file)));
};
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
        assert.deepEqual(row.required,[]);
        assert.equal(row.properties.slot_key.pattern,'^[0-9a-f]{64}$');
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
  await verifyPatch(bridge,baseline154);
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
  const stage = async (ref,mode,label) => {
    const dest=path.join(temp,label);
    execFileSync(process.execPath,['scripts/prepareSchemaStage.mjs',dest,ref,mode],{cwd:root});
    const manifest=JSON.parse(await readFile(path.join(dest,'manifest.json'),'utf8'));
    assert.equal(manifest.files.length,25);
    assert.equal(manifest.preservesClaims,mode==='expand');
    const profile=JSON.parse(await readFile(path.join(dest,'base44/entities/UserProfile.jsonc'),'utf8'));
    assert.equal(profile.properties.daily_slots.maxLength,1536);
    assert.equal(Object.hasOwn(profile.properties,'daily_claims'),mode==='expand');
    const contents=await readdir(dest);
    assert.equal(contents.includes('cleanup-claims.ts'),mode==='expand');
    assert(!contents.includes('cleanup-quota.ts'));
    for(const [file,key] of [['check-daily.ts','dailyGateSha256'],['check-storage.ts','storageGateSha256'],['schema-stage.patch','patchSha256'],
      ...(mode==='expand'?[['cleanup-claims.ts','cleanupClaimsSha256']]:[])]){
      assert.equal(createHash('sha256').update(await readFile(path.join(dest,file))).digest('hex'),manifest[key]);
    }
    await verifyPatch(dest,ref);
    return dest;
  };
  const from154=await stage(source154,'expand','expand-154');
  const final154=await stage(source154,'final','final-154');
  await stage(baseline154,'final','final-153');
  const verifyExport=dir=>execFileSync(process.execPath,['scripts/verifySchemaExport.mjs',path.join(dir,'base44/entities')],{cwd:root,stdio:'pipe'});
  assert.equal(JSON.parse(verifyExport(final154)).physicalDeletionVerified,false);
  assert.throws(()=>verifyExport(bridge),/UNEXPECTED_ENTITY_INVENTORY/);
  assert.throws(()=>verifyExport(from154),/SCHEMA_MISMATCH_UserProfile/);
  const dry = await readFile(path.join(from154,'check-daily.ts'),'utf8');
  const clean = await readFile(path.join(from154,'cleanup-claims.ts'),'utf8');
  assert.equal(dry,dailyGateSource(true));
  assert.equal(clean,dailyGateSource(true,true));
  const trial=async fault=>{
    const profiles=['a','b'].map((user_id,i)=>({id:'profile-'+i,user_id,account_status:'ACTIVE'}));
    profiles[0].daily_claims='2026-10-19,2026-10-20';
    const days=['2026-10-19','2026-10-20','2026-10-21'].map((shinka_date,i)=>({id:'day-'+i,user_id:'a',
      shinka_date,generated_at:shinka_date+'T10:00:00Z',timezone:'UTC',category_id:'cat',message_pair_id:'pair-0'}));
    if(fault==='absent')profiles[0].daily_claims='2026-10-18';
    if(fault==='foreign')days[0].user_id='b';
    if(fault==='duplicate')days[1]={...days[0],id:'duplicate'};
    if(fault==='mixed')days[0].slot_key='a'.repeat(64);
    if(fault==='new')profiles[0].daily_slots='[]';
    if(fault==='malformed')profiles[0].daily_claims='2026-02-30';
    if(fault==='pair')days[0].message_pair_id='missing';
    if(fault==='zone')days[0].timezone='Pacific/Kiritimati';
    const originalDays=structuredClone(days);
    let writes=0,reads=0;
    const logs=[], counts={UserPreferences:2,MessageCategoryLookup:6,MessageCategoryMapping:240,MoonPhaseLookup:112,UserTermsAcceptance:2};
    const client={getConfig:()=>({appId:'6ad5190f4845d4e3af03b420'}),entities:new Proxy({},{get:(_,name)=>({
      filter:async(query,sort,limit,skip,fields)=>{
        if(name==='UserProfile')return structuredClone(profiles);
        if(name==='UserDailyMessage'){
          const rows=structuredClone(days);
          if(fault==='drift'&&++reads%2===0)rows[2].id='changed';
          return rows;
        }
        if(name==='MessagePair')return Array.from({length:260},(_,i)=>({id:'pair-'+i,category_id:'cat'}));
        if(name==='User')return [{id:'admin',role:'admin'}];
        if(name==='GeoNamesDailyQuota')return [{id:'counter',scope:'APP_CREDITS_V1',revision:2,window_hour:1,buckets:[]}];
        return Array.from({length:counts[name]||0},(_,i)=>({id:'record-'+i,user_id:profiles[i%2].user_id}));
      },
      updateMany:async(query,change)=>{
        assert.equal(name,'UserProfile');
        assert.deepEqual(query,{...profiles[0],daily_slots:null});
        assert.deepEqual(change,{$unset:{daily_claims:''}});
        writes++;
        if(fault==='cas')return {updated:0,success:true,has_more:false};
        if(fault!=='stale')delete profiles[0].daily_claims;
        if(fault==='lost'&&writes===1)throw Error('PRIVATE_PAYLOAD');
        return {updated:1,success:true,has_more:false};
      }
    })})};
    const AsyncFunction=Object.getPrototypeOf(async()=>{}).constructor;
    const invoke=async source=>{
      await new AsyncFunction('base44','console',source)(client,{log:line=>logs.push(line)});
      return JSON.parse(logs.at(-1));
    };
    if(fault && !['cas','lost','stale'].includes(fault)){
      await assert.rejects(()=>invoke(dry),/DAILY_CUTOVER_BLOCKED/);
      await assert.rejects(()=>invoke(clean),/DAILY_CUTOVER_BLOCKED/);
      assert.equal(writes,0);
    }else{
      assert.equal((await invoke(dry)).result,'REVIEW_MATCHED_CLAIMS');
      assert.equal(writes,0);
      if(fault)await assert.rejects(()=>invoke(clean),/DAILY_CUTOVER_BLOCKED/);
      else assert.equal((await invoke(clean)).writes,1);
      if(!fault||fault==='lost'){
        assert.equal((await invoke(dry)).result,'DAILY_CHECKED');
        assert.equal((await invoke(clean)).writes,0);
      }
      assert.equal(writes,1);
    }
    assert.deepEqual(days,originalDays);
    assert.doesNotMatch(logs.join(''),/profile-|day-|2026-|PRIVATE_PAYLOAD/);
  };
  for(const fault of [null,'cas','stale','lost','absent','foreign','duplicate','mixed','new','malformed','pair','zone','drift'])await trial(fault);
  results.push({mode:'154 to 155',status:'PASS',expand:25,final:25,patchReplay:true,claimTrials:13});
  assert.throws(()=>execFileSync(process.execPath,['scripts/prepareSchemaStage.mjs',path.join(temp,'retired'),'HEAD','daily-compat'],{cwd:root,stdio:'pipe'}),/retired daily-compat/);
  for(const name of names)assert.deepEqual(await readFile(path.join(root,'base44/entities',name)),original.get(name));
  console.log(JSON.stringify({scope:'LOCAL_ARTIFACTS_ONLY',passed:true,results,repositoryUnchanged:true,hostedCalls:0},null,2));
} finally {await rm(temp,{recursive:true,force:true});}
