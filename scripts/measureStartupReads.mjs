// Run the production session and hydrate readers against synthetic SDK HTTP.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { mkdtemp, mkdir, readFile, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { bundle } from './calendarQuota/build.mjs';
import { setup } from './calendarQuota/scenarios.mjs';

const root = fileURLToPath(new URL('../',import.meta.url));
const baseline = '359152c';
const sdkPath = process.env.CALENDAR_SDK_ROOT || path.join(root,'node_modules/@base44/sdk');
const { createClient } = await import(pathToFileURL(createRequire(import.meta.url).resolve(sdkPath)));
const sdkVersion = JSON.parse(await readFile(path.join(sdkPath,'package.json'),'utf8')).version;
process.setSourceMapsEnabled(true);
Error.stackTraceLimit = 35;

// Compare the public response and the nested native failure separately.
const faults = isPublished100 => ({
  UserProfile:['ONBOARDING_OPERATION_FAILED',500,'ONBOARDING_HYDRATE',429,'ONBOARDING_PROFILE_READ'],
  UserPreferences:['ONBOARDING_OPERATION_FAILED',500,'ONBOARDING_HYDRATE',429,'ONBOARDING_PREFERENCES_READ'],
  UserDailyMessage:['ONBOARDING_OPERATION_FAILED',500,'ONBOARDING_HYDRATE',429,'ONBOARDING_DAILY_READ'],
  UserTermsAcceptance:['TERMS_RATE_LIMITED',429,'ONBOARDING_HYDRATE',429,'TERMS_READ'],
  ...(isPublished100 ? {
    AdminTestOperation:['TEST_LIFECYCLE_UNAVAILABLE',503,'LIFECYCLE_OPERATION_READ'],
    UserPrivacyRequest:['TEST_LIFECYCLE_UNAVAILABLE',503,'LIFECYCLE_PRIVACY_READ'],
  } : {
  OwnerRestriction:['TEST_LIFECYCLE_UNAVAILABLE',503,'LIFECYCLE_PRIVACY_READ',503,'LIFECYCLE_PRIVACY_READ'],
  }),
});
async function measure(runtime, isPublished100) {
  const observations = [], expected = faults(isPublished100);
  for (const fault of [null,...Object.keys(expected)]) {
    const env = await setup(runtime,createClient);
    try {
      await env.f.today(); // Complete the fixture locally, before the measured SDK requests.
      const app = env.appReads();
      const session = await env.measure(async () => assert.equal(await app.session.check(),true));
      if (fault) env.provider.denyNextRead(fault,12000,{onlyMatchingEntity:true});
      const hydrate = await env.measure(async () => {
        if (fault) await assert.rejects(() => app.hydrate());
        else await app.hydrate();
      });
      assert.equal(session.writes + hydrate.writes,0);
      assert.equal(app.outcomes[0].status,200);
      if (fault) {
        assert.equal(env.provider.denials.at(-1).name,fault);
        const [code,oldStatus,oldStage,status,stage] = expected[fault];
        const actual = app.outcomes[1];
        assert.equal(actual.status,isPublished100 ? oldStatus : status);
        assert.equal(actual.code,code);
        assert.equal(actual.stage,isPublished100 ? oldStage : stage);
        assert.equal(actual.upstreamHttpStatus,429);
        assert.equal(actual.classification,'RATE_LIMITED');
        assert.ok(actual.hasRequestId && actual.hasDuration);
      } else {
        assert.equal(app.outcomes[1].status,200);
        assert.equal(session.auth + session.entityReads,isPublished100 ? 6 : 4);
        assert.equal(hydrate.auth + hydrate.entityReads,isPublished100 ? 10 : 7);
      }
      observations.push({ injected429At:fault, session, hydrate, outcomes:app.outcomes });
    } finally { await env.provider.close(); }
  }
  return observations;
}

const work = await mkdtemp(path.join(tmpdir(),'shinka-startup-reads-'));
try {
  const previous = path.join(work,'100');
  await mkdir(previous);
  const archive = path.join(work,'100.tar');
  execFileSync('git',['archive','--format=tar','--output',archive,baseline,'src','base44'],{cwd:root});
  execFileSync('tar',['-xf',archive,'-C',previous]);
  await symlink(path.join(root,'node_modules'),path.join(work,'node_modules'),'dir');
  const report = { scope:'LOCAL_SYNTHETIC_SDK_LOOPBACK', sdkVersion, baselineCommit:baseline };
  for (const [version,source] of [['100',previous],['candidate',root]]) {
    const runtime = await bundle(root,source,path.join(work,'bundle-'+version));
    report[version] = await measure(runtime,version === '100');
  }
  const json = JSON.stringify(report,null,2)+'\n';
  if (process.argv[2]) await writeFile(process.argv[2],json);
  else process.stdout.write(json);
} finally { await rm(work,{recursive:true,force:true}); }
