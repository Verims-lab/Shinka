import test from 'node:test';
import assert from 'node:assert/strict';
import { onboardingMetricsCode } from '../../api/onboardingMetricsOptIn.js';
import { spawnSync } from 'node:child_process';
const code='0123456789abcdef0123456789abcdef';
function env(hash=''){
 const values=new Map(),changes=[];
 return {values,changes,location:{hash,pathname:'/onboarding',search:'?x=1'},history:{state:{route:'ok'},replaceState:(...x)=>changes.push(x)},sessionStorage:{setItem:(k,v)=>values.set(k,v),getItem:k=>values.get(k)||null}};
}
test('fragment activates one tab, removes fragment and preserves route/query',()=>{
 const a=env(`#shinka-olcum=${code}`),b=env();assert.equal(onboardingMetricsCode(a),code);assert.deepEqual(a.changes,[[{route:'ok'},'','/onboarding?x=1']]);assert.equal(a.values.get('shinka-onboarding-metrics'),code);assert.equal(onboardingMetricsCode(b),null);
 a.location.hash='';assert.equal(onboardingMetricsCode(a),code);
});
test('ordinary or malformed fragments and inaccessible storage fail closed',()=>{
 for(const hash of ['#other','#shinka-olcum=1','#shinka-olcum='+code.toUpperCase()]){const a=env(hash);assert.equal(onboardingMetricsCode(a),null);assert.equal(a.changes.length,0);}
 const a=env(`#shinka-olcum=${code}`);a.history.replaceState=()=>{throw Error('blocked');};assert.equal(onboardingMetricsCode(a),null);assert.equal(a.values.size,0);
 const b=env();b.values.set('shinka-onboarding-metrics','1');assert.equal(onboardingMetricsCode(b),null);
});
test('local preparation creates matched random code and short expiry without network',()=>{
 const input='https://fixture.invalid/';const r=spawnSync(process.execPath,['scripts/prepareOnboardingMetrics.mjs',input],{encoding:'utf8'});assert.equal(r.status,0);const data=JSON.parse(r.stdout),parts=data.settingValue.split('|');assert.equal(parts.length,3);assert.equal(parts[0],data.logStartUtc);assert.equal(parts[1],data.expiresUtc);assert.match(parts[2],/^[a-f0-9]{32}$/);assert.equal(new URL(data.testLink).hash,`#shinka-olcum=${parts[2]}`);assert.equal(Date.parse(data.expiresUtc)-Date.parse(data.logStartUtc),25*60*1000);
 for(const value of ['http://fixture.invalid','https://fixture.invalid/?private=value','https://fixture.invalid/#secret','https://fixture.invalid/account/private']){const bad=spawnSync(process.execPath,['scripts/prepareOnboardingMetrics.mjs',value],{encoding:'utf8'});assert.equal(bad.status,1);assert(!bad.stderr.includes('private=value'));}
});

test('reusing the same link in two tabs is intentionally not a single-use guarantee',()=>{
 const a=env(`#shinka-olcum=${code}`),b=env(`#shinka-olcum=${code}`);assert.equal(onboardingMetricsCode(a),code);assert.equal(onboardingMetricsCode(b),code);
});
