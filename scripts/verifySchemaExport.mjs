// Offline comparison of a separately obtained, complete JSON entity export.
// This cannot prove storage deletion, export provenance, or runtime behavior.
import { readFile, readdir, realpath } from 'node:fs/promises';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { retired154 } from './storage154.mjs';

const expected = fileURLToPath(new URL('../base44/entities/',import.meta.url));
const target = process.argv[2];
if (!target || !path.isAbsolute(target) || await realpath(target)===await realpath(expected)) throw Error('REQUIRE_SEPARATE_EXPORT_DIRECTORY');
const files = await readdir(target);
const names = (await readdir(expected)).filter(name=>name.endsWith('.jsonc')).sort();
if (names.length!==25 || !isDeepStrictEqual(files.sort(),names)) throw Error('UNEXPECTED_ENTITY_INVENTORY');
for (const name of names) {
  const load = async dir => JSON.parse(await readFile(path.join(dir,name),'utf8'));
  const row = await load(target);
  if (retired154.includes(row.name) || !isDeepStrictEqual(row,await load(expected))) throw Error('SCHEMA_MISMATCH_'+name);
}
console.log(JSON.stringify({result:'EXPORTED_DEFINITIONS_MATCH',definitions:names.length,
  absentDefinitions:retired154,absentFields:['UserProfile.daily_claims','GeoNamesDailyQuota.quota_date','GeoNamesDailyQuota.count'],
  physicalDeletionVerified:false,hostedRuntimeVerified:false}));
