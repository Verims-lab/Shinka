import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
const script='scripts/summarizeOnboardingMetrics.mjs';
test('summary counts allowlisted records only and never outputs private fields',()=>{
 const good={version:2,function:'onboarding',action:'hydrate',requests:1,entityReads:2,authCalls:1,byEntity:{User:1,UserPrivacyRequest:1,CANARY_PRIVATE:999},first429:{entity:'User',method:'filter'},failureStage:'LIFECYCLE_PRIVACY_READ',userId:'CANARY_PRIVATE'};
 const bad={...good,action:'CANARY_PRIVATE'};
 const rows=[{time:'2026-01-01T00:00:00Z',source:'CANARY_PRIVATE',message:`SHINKA_ONBOARDING_METRICS ${JSON.stringify(good)}`},{message:`SHINKA_ONBOARDING_METRICS ${JSON.stringify(bad)}`},{message:'CANARY_PRIVATE'}];
 const result=spawnSync(process.execPath,[script],{input:JSON.stringify(rows),encoding:'utf8'});assert.equal(result.status,0);assert(!result.stdout.includes('CANARY_PRIVATE'));
 const output=JSON.parse(result.stdout);assert.equal(output.records,1);assert.equal(output.groups[0].entityReads,2);assert.equal(output.first429.stage,'LIFECYCLE_PRIVACY_READ');assert.deepEqual(output.entityReads,{User:1,UserPrivacyRequest:1});
});
test('invalid input fails without echoing it',()=>{const result=spawnSync(process.execPath,[script],{input:'CANARY_PRIVATE',encoding:'utf8'});assert.equal(result.status,1);assert(!(result.stdout+result.stderr).includes('CANARY_PRIVATE'));});

test('legacy summaries require an explicit option',()=>{
 const value={version:1,function:'dailyMessage',action:'today',requests:1,entityReads:1,authCalls:0,byEntity:{User:1}};const input=JSON.stringify([{message:'SHINKA_ONBOARDING_METRICS '+JSON.stringify(value)}]);
 const current=spawnSync(process.execPath,[script],{input,encoding:'utf8'}),legacy=spawnSync(process.execPath,[script,'--legacy'],{input,encoding:'utf8'});assert.equal(current.status,0);assert.equal(JSON.parse(current.stdout).records,0);assert.equal(legacy.status,0);assert.equal(JSON.parse(legacy.stdout).records,1);
});
