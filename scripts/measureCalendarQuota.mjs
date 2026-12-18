import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { continuousJourneys, continuousModel } from './calendarQuota/continuous.mjs';
import { bundle } from './calendarQuota/build.mjs';
import { exercise, MODEL } from './calendarQuota/scenarios.mjs';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const sdkRoot = process.env.CALENDAR_SDK_ROOT || path.join(root,'node_modules/@base44/sdk');
const sdkVersion = JSON.parse(await readFile(path.join(sdkRoot,'package.json'),'utf8')).version;
const require = createRequire(import.meta.url);
const { createClient } = await import(pathToFileURL(require.resolve(sdkRoot)).href);
const temp = await mkdtemp(path.join(tmpdir(),'shinka-calendar-quota-'));
await symlink(path.join(root,'node_modules'),path.join(temp,'node_modules'),process.platform==='win32'?'junction':'dir');
process.setSourceMapsEnabled(true);
Error.stackTraceLimit = 30;
const withApp = process.argv.includes('--app-rolling-compare');
const rollingCompare = withApp || process.argv.includes('--rolling-compare');
const unit = 'One physical HTTP call through the actual SDK. Auth is recorded separately from the modeled service-role quota.';
const results = rollingCompare ? {
  regression:'RC33',scope:'LOCAL_SYNTHETIC_SDK_LOOPBACK',sdkVersion,model:continuousModel(withApp),baselineCommit:'740c324',unit,
} : {
  regression:'RC29', scope:'LOCAL_SYNTHETIC_SDK_LOOPBACK', sdkVersion, model:MODEL,
  baselineCommit:'f6a68d7', unit,
  matrixKey:'backend stage / source caller / entity / SDK method',
  sharedScenario:'Two completed prior receipts, one unrelated period and a restarted controller. After reopening, a fresh modeled window contains explicit Check + Continue, repeated taps, a background refresh at each button and 20 concurrent sibling-screen reads.',
  exhaustedScenario:'119 actual service-role requests prefill the same window; at 59999ms no dispatch; expiry alone launches nothing. An explicit Check + Continue after 60000ms is verified against the original owner/receipt/period.',
  crudScenario:'Each explicit mutation is issued with 20 sibling reads in its own window. Reopening verifies the native ID or its absence. An unrelated earlier period remains intact.',
};
try {
  const versions = rollingCompare ? ['099','current'] : process.argv.includes('--baseline-only') ? ['098'] :
    process.argv.includes('--compare') ? ['098','current'] : ['current'];
  for (const name of versions) {
    let source = root;
    if (name !== 'current') {
      source = path.join(temp,'baseline');
      await mkdir(source); const archive = path.join(temp,name+'.tar');
      execFileSync('git',['archive','--format=tar','--output',archive,name === '099' ? '740c324' : 'f6a68d7','src','base44'],{cwd:root});
      execFileSync('tar',['-xf',archive,'-C',source]); await symlink(path.join(root,'node_modules'),path.join(source,'node_modules'),process.platform==='win32'?'junction':'dir');
    }
    const runtime = await bundle(root,source,path.join(temp,'build-'+name));
    if (name !== '098') {
      const continuous = await continuousJourneys(runtime,createClient,name === 'current',withApp);
      console.log('RC33',name, Object.fromEntries(['pendingMove','newPeriod'].map(k=>[k, { totals:continuous[k].totals,cooldowns:continuous[k].cooldowns.length }])));
      if (rollingCompare) { results[name]=continuous; continue; }
      const app = await continuousJourneys(runtime,createClient,true,true);
      console.log('RC33 session/hydrate',name,app.pendingMove.totalWireAttempts,app.newPeriod.totalWireAttempts);
    }
    results[name] = await exercise(runtime,createClient,name === '098');
    if (name === 'current') for (const operation of ['add', 'edit']) {
      const { auth, entityReads, writes } = results[name].phases[operation];
      assert.ok(auth + entityReads <= 103, operation + ' physical SDK read budget exceeded');
      assert.equal(writes, 3, operation + ' must write one receipt, one period and one completion');
    }
    console.log(name, Object.fromEntries(Object.entries(results[name].phases).map(([op,v])=>[op,[v.auth,v.entityReads,v.writes]])),
      results[name].shared.statuses);
  }
  // The complete physical stage/caller matrix is saved once per operation.
  // Stress/fault repetitions retain the same counters and HTTP outcomes.
  for (const rev of ['098','current']) {
    const result = results[rev];
    if (!result || rollingCompare) continue;
    for (const [scenario, value] of Object.entries(result)) {
      if (scenario === 'phases') continue;
      for (const measurement of Object.values(value.phases || value)) delete measurement.byStageCallerEntityMethod;
    }
  }
  if (process.argv.includes('--output')) {
    const file = process.argv[process.argv.indexOf('--output')+1];
    await writeFile(file,JSON.stringify(results,null,2)+'\n');
  }
} finally { await rm(temp, {recursive:true,force:true}); }
