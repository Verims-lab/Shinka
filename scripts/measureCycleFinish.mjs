import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { build } from 'vite';
import { BUSINESS_TIME, exercise, scenarios } from './cycleFinish/scenarios.mjs';
import { backendPackage, backendPin } from './cycleFinish/sdk.mjs';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const source=path.resolve(process.env.CYCLE_SOURCE||root);
const uiRoot=process.env.CYCLE_FRONTEND_SDK_ROOT||path.join(root,'node_modules/@base44/sdk');
const require=createRequire(import.meta.url);
async function sdk(dir, version) {
  const manifest=JSON.parse(await readFile(path.join(dir,'package.json'),'utf8'));
  assert.equal(manifest.name,'@base44/sdk','Expected Base44 SDK package');
  assert.equal(manifest.version,version,'Unexpected SDK version in '+dir);
  const {createClient}=await import(pathToFileURL(require.resolve(dir)));
  return {createClient,version:manifest.version};
}
const modules=path.join(root,'node_modules');
const locked=JSON.parse(await readFile(path.join(source,'package-lock.json'),'utf8')).packages['node_modules/@base44/sdk'].version;
const pinned=await backendPin(source);
const delayMs=Number(process.env.CYCLE_DELAY_MS||0);
assert(Number.isInteger(delayMs) && delayMs>=0 && delayMs<=50);
let hooks=0;
const resolvedFiles=new Set(), phaseObserver={
  name:'local-cycle-stage',enforce:'pre',
  resolveId(id){
    if(id.startsWith('source:'))return path.join(source,id.slice(7));
    if(id==='npm:@base44/sdk@'+pinned||id==='base44:runtime'||id==='cycle:platform')return '\0cycle:platform';
    if(id==='@/api/base44Client'||id==='virtual:shinka-static-evidence')return '\0cycle:unused';
    if(id.startsWith('@/'))return this.resolve(path.join(source,'src',id.slice(2)));
    if(['acorn','acorn-walk'].includes(id))return {id:pathToFileURL(require.resolve(id)).href,external:true};
  },
  load(id){
    if(id==='\0cycle:platform')return 'const clients=new WeakMap();export const bind=(r,c)=>clients.set(r,c);export const createClientFromRequest=r=>clients.get(r);export const secrets={get:k=>k==="SHINKA_TERMS_VERSION"?"fixture":undefined};';
    if(id==='\0cycle:unused')return 'export const base44={}; export default {};';
  },
  transform(code,id){
    if(id.startsWith(path.join(source,'base44')+path.sep)||id.startsWith(path.join(source,'src')+path.sep))resolvedFiles.add(id);
    if(!id.endsWith('/base44/shared/onboardingOperations.js'))return;
    const rx=/trace:\s*name\s*=>\s*\{\s*phase\s*=\s*name\s*;?\s*\}/g;
    assert.equal([...code.matchAll(rx)].length,1,'expected production diagnostic callback');
    hooks++;
    return {code:code.replace(rx,'trace:name=>{phase=name;globalThis.__cycleFinishStage(name);}'),map:null};
  }
};
const scratch=await mkdtemp(path.join(tmpdir(),'shinka-cycle-budget-'));
try {
  await symlink(modules,path.join(scratch,'node_modules'),'junction');
  const sdkRoot=await backendPackage(pinned,path.join(modules,'@base44/sdk'),scratch,process.env.CYCLE_SDK_ROOT||process.env.CALENDAR_SDK_ROOT);
  const backend=await sdk(sdkRoot,pinned),frontend=await sdk(uiRoot,locked);
  await build({root,configFile:false,logLevel:'silent',plugins:[phaseObserver],build:{ssr:path.join(root,'scripts/cycleFinish/runtime.mjs'),
    outDir:path.join(scratch,'bundle'),minify:false,rollupOptions:{output:{entryFileNames:'runtime.mjs'}}}});
  assert.equal(hooks,1);
  const rt=await import(pathToFileURL(path.join(scratch,'bundle/runtime.mjs')));
  const sourceHash=createHash('sha256');
  for(const file of [...resolvedFiles].sort()){
    sourceHash.update(path.relative(source,file)).update('\0').update(await readFile(file)).update('\0');
  }
  const RealDate=Date,time={offset:0};
  globalThis.Date=class extends RealDate {
    constructor(...args){super(...(args.length?args:[RealDate.parse(BUSINESS_TIME)+time.offset]));}
    static now(){return RealDate.parse(BUSINESS_TIME)+time.offset;}
  };
  const samples=[],trace={};
  let seed;
  for(const scenario of scenarios) {
    time.offset=0;
    const result=await exercise(rt,backend.createClient,frontend.createClient,scenario,seed,delayMs,time);
    if(!seed)seed=result.seed;
    samples.push(result.samples);trace[scenario]=result.trace;
  }
  const report={build:rt.BUILD_MARKER,health:rt.HEALTH_CATALOG_VERSION,sourceHash:sourceHash.digest('hex'),hashedFiles:resolvedFiles.size,
    backendSDK:backend.version,frontendSDK:frontend.version,businessTime:BUSINESS_TIME,delayPerBackendHTTPms:delayMs,
    traceColumns:['functionOrdinal','phase','diagnosticStage','entity','method','responseBytes','backendHTTPStatus'],samples,trace};
  const first=samples[0];
  if(process.env.CYCLE_BASELINE==='1')assert.deepEqual([first.entity,first.auth],[122,17]);
  else {
    // Independent of row counts. Lower read costs are permitted only alongside
    // the scenario's unchanged outcomes, disjoint HTTP accounting and write/dispatch contracts.
    const budgets = {
      'first-with-settings':[66,4,1], 'no-optional-settings':[53,3,1], 'partial-grant-event':[47,2,1],
      'complete-replay':[25,0,1], '429-before-write':[20,0,2], '429-final-readback':[82,4,2],
      'all-fields-empty':[7,0,1], 'complete-with-daily':[6,0,1], '429-before-write-explicit-retry':[98,4,4],
      'lost-success-response':[88,4,2], 'timeout-then-late-save':[100,4,3],
    };
    assert(first.quotaReads<=50 && first.get<=8 && first.auth<=8);
    for (const sample of samples) {
      const [maxReads, writes, submits] = budgets[sample.scenario];
      assert(sample.entity+sample.auth <= maxReads, sample.scenario+' exceeded its SDK read budget');
      assert.equal(sample.writes,writes,sample.scenario+' physical write count');
      assert.equal(sample.frontendHTTP,submits,sample.scenario+' function POST count');
    }
  }
  if(process.env.CYCLE_OUTPUT)await writeFile(path.resolve(process.env.CYCLE_OUTPUT),JSON.stringify(report)+'\n');
  console.log(JSON.stringify({cycleFinish:'PASS',build:report.build,backendSDK:backend.version,frontendSDK:frontend.version,
    scenarios:samples.length,firstReadCount:first.entity+first.auth,firstWrites:first.writes}));
}finally{
  await rm(scratch,{recursive:true,force:true});
}
