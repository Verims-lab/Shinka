import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { chromium, webkit } from 'playwright';

// Local browser-only test: fake SDK records its configuration, no provider or user data.
const helper=await readFile('src/api/onboardingMetricsOptIn.js','utf8');
const client=(await readFile('src/api/base44Client.js','utf8'))
 .replace("from '@base44/sdk'","from '/sdk.js'")
 .replace("from '@/lib/app-params'","from '/params.js'")
 .replace("from './onboardingMetricsOptIn'","from '/helper.js'");
const code='0123456789abcdef0123456789abcdef',seen=[];
const server=createServer((req,res)=>{
 seen.push(req.url);const path=new URL(req.url,'http://fixture.invalid').pathname;
 const bodies={'/helper.js':helper,'/client.js':client,'/sdk.js':"export const createClient=config=>(globalThis.__sdkConfig=config,{});",'/params.js':"export const appParams={appId:'fixture',token:null,functionsVersion:null,appBaseUrl:''};"};
 if(path in bodies){res.writeHead(200,{'content-type':'text/javascript'});res.end(bodies[path]);return;}
 res.writeHead(200,{'content-type':'text/html'});res.end('<!doctype html><title>fixture</title><script type="module">import "/client.js";window.ready=true;</script>');
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));const origin=`http://127.0.0.1:${server.address().port}`;
try {
 for(const [name,engine] of [['chromium',chromium],['webkit',webkit]]){
  const browser=await engine.launch({headless:true});const context=await browser.newContext({viewport:{width:390,height:844}});
  try {
   const tab=await context.newPage();await tab.goto(`${origin}/?state=fixture#shinka-olcum=${code}`);await tab.waitForFunction(()=>window.ready===true);
   assert.equal(await tab.evaluate(()=>window.__sdkConfig.headers?.['X-Shinka-Onboarding-Metrics']),code);
   assert.equal(await tab.evaluate(()=>location.hash),'');assert.equal(await tab.evaluate(()=>location.search),'?state=fixture');
   await tab.goto(`${origin}/?state=callback`);await tab.waitForFunction(()=>window.ready===true);
   assert.equal(await tab.evaluate(()=>window.__sdkConfig.headers?.['X-Shinka-Onboarding-Metrics']),code);
   const other=await context.newPage();await other.goto(`${origin}/#ordinary`);await other.waitForFunction(()=>window.ready===true);
   assert.equal(await other.evaluate(()=>window.__sdkConfig.headers?.['X-Shinka-Onboarding-Metrics'] ?? null),null);assert.equal(await other.evaluate(()=>location.hash),'#ordinary');
   assert(seen.every(value=>!value.includes(code)),'fragment was sent to the local server');
   console.log(`${name}: PASS — opt-in, callback, fragment removal and separate tab`);
  }finally{await context.close();await browser.close();}
 }
}finally{await new Promise(resolve=>server.close(resolve));}
