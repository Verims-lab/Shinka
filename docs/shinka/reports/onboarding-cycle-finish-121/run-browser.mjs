import assert from 'node:assert/strict';
import { mkdtemp, readFile, symlink, writeFile } from 'node:fs/promises';
import { dirname, join, resolve, extname } from 'node:path';
import { tmpdir } from 'node:os';
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';

const [source, dependencies, output] = process.argv.slice(2).map(arg => resolve(arg));
assert(source && dependencies && output, 'run-browser.mjs SOURCE INSTALLED_PROJECT OUTPUT_JSON');
const load = createRequire(join(dependencies, 'package.json'));
const vite = await import(pathToFileURL(load.resolve('vite')).href);
const react = (await import(pathToFileURL(load.resolve('@vitejs/plugin-react')).href)).default;
const playwright = load('playwright');
const temp = await mkdtemp(join(tmpdir(),'shinka-finish-render-'));
for (const folder of ['src','base44']) await symlink(join(source,folder),join(temp,folder),'dir');
await symlink(join(dependencies,'node_modules'),join(temp,'node_modules'),'dir');
// The four UI regressions do not run repository Health or inspect its virtual build manifest.
await writeFile(join(temp, 'unused-evidence.js'), 'export default null;');
const localDir = dirname(fileURLToPath(import.meta.url));
await writeFile(join(temp, 'probe.js'), await readFile(join(localDir,'browser-probe.js')));
await writeFile(join(temp, 'isolated-base44.js'), 'export const base44 = new Proxy({}, {get(){throw new Error("UNINJECTED_CLIENT");}});');
await writeFile(join(temp, 'index.html'), '<!doctype html><html><head><meta charset="utf-8"></head><body><script type="module" src="/probe.js"></script></body></html>');
await vite.build({root:temp,configFile:false,envFile:false,plugins:[react()],logLevel:'error',
 resolve:{preserveSymlinks:true,alias:[{find:'virtual:shinka-static-evidence',replacement:join(temp,'unused-evidence.js')},{find:'@/api/base44Client',replacement:join(temp,'isolated-base44.js')},{find:'@',replacement:join(temp,'src')}]},build:{outDir:join(temp,'dist'),minify:false,assetsInlineLimit:0}});
const result = {source: '60d01715379c7ca531293c3e1a00252d14dcce4a', scope:'OnboardingScreen, real services and handlers, isolated SDK entities, browser fixture only', engines:[]};
for (const engine of ['chromium','webkit']) {
 const browser = await playwright[engine].launch({headless:true});
 try {
  const context = await browser.newContext({locale:'en-US',timezoneId:'Europe/Istanbul',viewport:{width:390,height:800},serviceWorkers:'block'});
  const attemptedExternal = [],pageErrors=[];
  const origin='http://127.0.0.1:45871';
  await context.route('**/*',async route=>{
   const url=new URL(route.request().url());
   if(url.origin!==origin){attemptedExternal.push(url.origin);await route.abort();return;}
   const name=url.pathname==='/'?'index.html':decodeURIComponent(url.pathname.slice(1));
   if (!/^(index\.html|assets\/[a-zA-Z0-9_.-]+)$/.test(name)) throw new Error('UNEXPECTED_ROUTE');
   const contentType={'.html':'text/html','.js':'application/javascript','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp'}[extname(name)] || 'application/octet-stream';
   await route.fulfill({contentType,body:await readFile(join(temp,'dist',name))});
  });
  const page=await context.newPage();page.on('pageerror', error=>pageErrors.push(error.message.slice(0,130)));
  await page.goto(origin);await page.waitForFunction(()=>typeof window.runCycleProbe==='function',null,{timeout:6000}).catch(error=>{throw new Error(`${error.message} scriptErrors=${pageErrors.join(',')}`)});
  const observations=await page.evaluate(()=>window.runCycleProbe());
  result.engines.push({engine, version:browser.version(), ...observations,externalRequestAttempts:attemptedExternal.length,pageErrors});
 } finally {await browser.close();}
}
await writeFile(output,JSON.stringify(result,null,2)+'\n');
for(const row of result.engines){assert.equal(row.externalRequestAttempts,0);assert.deepEqual(row.pageErrors,[]);assert(row.tests.every(item=>item.passed));assert(row.normal.every(language=>language.passed));}
console.log(JSON.stringify(result));
