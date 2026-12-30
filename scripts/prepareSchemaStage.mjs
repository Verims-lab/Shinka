import { tmpdir } from 'node:os';
import { source154, dailyGateSource } from './dailyCutover155.mjs';
import { baseline154, retired154, storageGateSource, quotaCleanupSource } from './storage154.mjs';
import { LEGACY_DAILY_TEXT_FIELDS, DAILY_SCHEMA_PHASE } from '../base44/shared/domainSchemas.js';
// Generates a reviewable, complete schema snapshot. Never invokes the CLI or Git writes.
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const hash = value => createHash('sha256').update(value).digest('hex');
const [destination, baseline = 'origin/main', mode = 'current'] = process.argv.slice(2);
if (!['current','final','expand'].includes(mode)) throw new Error('Unknown schema stage mode; the retired daily-compat overlay must not restore removed fields');
if (!destination || !path.isAbsolute(destination)) throw new Error('Provide a new absolute output directory and optional reviewed baseline Git ref');
const output = path.resolve(destination);
if (output === root || output.startsWith(`${root}${path.sep}`)) throw new Error('Output must be outside the checkout');
const baselineCommit = execFileSync('git', ['rev-parse', '--verify', `${baseline}^{commit}`], { cwd: root, encoding: 'utf8' }).trim();
const names = (await fs.readdir(path.join(root, 'base44/entities'))).filter(name => /\.jsonc?$/.test(name)).sort();
if (names.length !== 25 || !names.includes('WelcomeTermsIntent.jsonc') || !names.includes('UserTermsAcceptance.jsonc') || !names.includes('GeoNamesDailyQuota.jsonc') || !names.includes('OwnerRestriction.jsonc') || !names.includes('UserCalendarAction.jsonc') || !names.includes('PrivacyRecoveryReceipt.jsonc')) throw new Error('Unexpected schema inventory; review before release');
const tracked = new Set(execFileSync('git', ['ls-files', '--', 'base44/entities'], { cwd: root, encoding: 'utf8' }).trim().split('\n'));
if (names.some(name => !tracked.has(`base44/entities/${name}`))) throw new Error('Stage reviewed new schemas in Git before generating a complete patch');
const files = await Promise.all(names.map(async name => {
  const bytes = await fs.readFile(path.join(root, 'base44/entities', name));
  if (name === 'UserDailyMessage.jsonc') {
    const schema = JSON.parse(bytes.toString());
    if (!LEGACY_DAILY_TEXT_FIELDS.every(key=>!Object.hasOwn(schema.properties,key) && !schema.required.includes(key))) throw new Error('Expected reviewed ID-only schema');
  }
  return { name, bytes, sha256: hash(bytes) };
}));
const lifecycle = JSON.parse(files.find(file => file.name === 'OwnerRestriction.jsonc').bytes.toString());
if (['read', 'create', 'update', 'delete'].some(key => lifecycle.rls[key] !== false)) throw new Error('Lifecycle direct access must stay denied');
const quota = JSON.parse(files.find(file => file.name === 'GeoNamesDailyQuota.jsonc').bytes.toString());
if (['read', 'create', 'update', 'delete'].some(key => quota.rls[key] !== false) || quota.properties.buckets.maxItems !== 25 || quota.properties.scope.enum[0] !== 'APP_CREDITS_V1') throw new Error('Quota policy must stay closed and bounded');
const expand = mode === 'expand';
const oldInventory = baselineCommit === baseline154;
const sourceTree = ref => execFileSync('git',['rev-parse', ref+':base44/entities'],{cwd:root,encoding:'utf8'}).trim();
const from154 = sourceTree(baselineCommit) === sourceTree(source154);
const revisionFile = name => execFileSync('git',['show',baselineCommit+':base44/entities/'+name],{cwd:root});
const retired = expand && oldInventory ? retired154 : [];
const preserveClaims = expand && from154;
if (expand && !oldInventory && !from154) throw Error('Unreviewed expansion source');
for (const name of ['UserProfile.jsonc','UserDailyMessage.jsonc']) {
  const schema = JSON.parse(files.find(f=>f.name===name).bytes);
  if (['read','create','update','delete'].some(k=>schema.rls[k]!==false) ||
      (name==='UserProfile.jsonc' ? schema.properties.daily_slots?.maxLength!==1536 || 'daily_claims' in schema.properties :
        schema.required.length!==0 || schema.properties.slot_key?.pattern!=='^[0-9a-f]{64}$')) throw Error('Unexpected daily contract');
}
if (expand) {
  for (const file of files) {
    if (oldInventory && file.name==='OwnerRestriction.jsonc') continue;
    const previous = revisionFile(file.name);
    if (oldInventory && ['GeoNamesDailyQuota.jsonc','InternalHealthRun.jsonc'].includes(file.name)) file.bytes = previous;
    if (['UserProfile.jsonc','UserDailyMessage.jsonc'].includes(file.name)) {
      const prior = JSON.parse(previous), next = JSON.parse(file.bytes);
      if (preserveClaims && file.name==='UserProfile.jsonc') {
        next.properties.daily_claims = prior.properties.daily_claims;
        file.bytes = Buffer.from(JSON.stringify(next,null,2)+'\n');
      }
      for (const [key,value] of Object.entries(prior.properties))
        if (JSON.stringify(value)!==JSON.stringify(next.properties[key])) throw Error('Existing property changed');
      if (JSON.stringify(prior.rls)!==JSON.stringify(next.rls)) throw Error('Access policy changed');
    } else if (!file.bytes.equals(previous)) throw Error('Unreviewed expansion delta');
    file.sha256 = hash(file.bytes);
  }
  for (const entity of retired) {
    const name = entity + '.jsonc', bytes = revisionFile(name);
    if (names.includes(name) || JSON.parse(bytes).name !== entity) throw Error('Invalid frozen schema');
    files.push({ name, bytes, sha256:hash(bytes) });
  }
}
// Diff the actual snapshot, including bridge-only fields, against the declared
// baseline. Never take an expansion patch from the contracted working tree.
async function schemaPatch() {
  const area = await fs.mkdtemp(path.join(tmpdir(),'shinka-schema-diff-'));
  try {
    for (const dir of ['a','b']) await fs.mkdir(path.join(area,dir,'base44/entities'),{recursive:true});
    const prior = execFileSync('git',['ls-tree','--name-only',baselineCommit+':base44/entities'],{cwd:root,encoding:'utf8'}).trim().split('\n');
    for (const name of prior) await fs.writeFile(path.join(area,'a/base44/entities',name),revisionFile(name));
    for (const file of files) await fs.writeFile(path.join(area,'b/base44/entities',file.name),file.bytes);
    try {
      return execFileSync('git',['diff','--no-index','--no-renames','--no-prefix','--binary','a','b'],{cwd:area,stdio:'pipe'});
    } catch (error) {
      if (error.status!==1 || !error.stdout?.length) throw error;
      return error.stdout;
    }
  } finally { await fs.rm(area,{recursive:true,force:true}); }
}
const patch = await schemaPatch();
await fs.mkdir(output); // Refuse overwrite; never replace a reviewed artifact.
await fs.mkdir(path.join(output, 'base44/entities'), { recursive: true });
for (const file of files) await fs.writeFile(path.join(output, 'base44/entities', file.name), file.bytes);
await fs.writeFile(path.join(output, 'base44/config.jsonc'), JSON.stringify({ name: JSON.parse(await fs.readFile(path.join(root, 'base44/config.jsonc'), 'utf8')).name }, null, 2) + '\n');
await fs.writeFile(path.join(output, 'schema-stage.patch'), patch);
await fs.copyFile(path.join(root, 'scripts/base44ReleaseReadiness.ts'), path.join(output, 'readiness.ts'));
if (expand && oldInventory) {
  const cleanup = quotaCleanupSource(retired);
  await fs.writeFile(path.join(output, 'cleanup-quota.ts'), cleanup);
  if (await fs.readFile(path.join(output, 'cleanup-quota.ts'), 'utf8') !== cleanup) throw Error('Invalid quota cleanup');
}
const dailyGate = dailyGateSource(preserveClaims);
await fs.writeFile(path.join(output,'check-daily.ts'),dailyGate);
const cleanupClaims = preserveClaims ? dailyGateSource(true,true) : null;
if (cleanupClaims) await fs.writeFile(path.join(output,'cleanup-claims.ts'),cleanupClaims);
const gate = storageGateSource(retired);
await fs.writeFile(path.join(output, 'check-storage.ts'), gate);
if ((await fs.readFile(path.join(output, 'check-storage.ts'), 'utf8')) !== gate) throw Error('Invalid storage gate');
await fs.writeFile(path.join(output, 'manifest.json'), JSON.stringify({
  schema: 'shinka.schema-stage/1', baselineCommit, mode,
  dailySchemaPhase: DAILY_SCHEMA_PHASE,
  hostedCleanupVerified: false,
  dailyGateSha256: hash(dailyGate), preservesClaims: preserveClaims, cleanupClaimsSha256: cleanupClaims ? hash(cleanupClaims) : null,
  patchScope: expand ? 'full bridge, preserves source fields and permits neutral allocation' : 'complete repository schema delta',
  retiredSchemas: oldInventory ? retired154 : [], preservesOldSchemas: expand, quotaCleanupSha256: expand && oldInventory ? hash(quotaCleanupSource(retired)) : null, storageGateSha256: hash(gate),
  schemaDelta: patch.length > 0, patchSha256: hash(patch),
  files: files.map(({ name, sha256 }) => ({ name, sha256 })),
  includesFunctions: false, includesCredentials: false, executesDeployment: false,
  warning: 'entities push fully synchronizes ALL schemas. Check full remote inventory and confirm env. Expand before publish. Contract only after published cutover and empty-source verification. Do not use deploy from this schema-only directory.',
}, null, 2) + '\n');
// Verify bytes independently after writing; no partial bundle is declared ready.
for (const file of files) if (hash(await fs.readFile(path.join(output, 'base44/entities', file.name))) !== file.sha256) throw new Error('SCHEMA_READBACK_MISMATCH');
console.log(JSON.stringify({ output, schemas: files.length, baselineCommit, schemaDelta: patch.length > 0, status: 'PREPARED_NOT_DEPLOYED' }));
