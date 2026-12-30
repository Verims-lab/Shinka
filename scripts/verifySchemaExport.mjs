// Validate the final source contract, optionally against a separately obtained full entity export.
// Neither mode establishes physical deletion or deployed writer behavior.
import { readFile, readdir, realpath } from 'node:fs/promises';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
const retired = ['AdminTestOperation', 'UserPrivacyRequest', 'UserCyclePhaseDay', 'UserCyclePrediction', 'UserPatternSummary', 'CyclePhaseLookup'];
const expected = fileURLToPath(new URL('../base44/entities/', import.meta.url));
const target = process.argv[2];
const local = target === '--local';
if (!local && (!target || !path.isAbsolute(target) || await realpath(target) === await realpath(expected))) throw Error('REQUIRE_SEPARATE_EXPORT_DIRECTORY');
const load = async (dir, name) => JSON.parse(await readFile(path.join(dir, name), 'utf8'));
const names = (await readdir(expected)).filter(name => name.endsWith('.jsonc')).sort();
if (names.length !== 25 || retired.some(name => names.includes(`${name}.jsonc`)) || !names.includes('OwnerRestriction.jsonc') || !names.includes('User.jsonc')) throw Error('UNEXPECTED_ENTITY_INVENTORY');
if (!local && !isDeepStrictEqual((await readdir(target)).sort(), names)) throw Error('UNEXPECTED_EXPORT_INVENTORY');
const schemas = {};
for (const name of names) {
  const schema = await load(expected, name);
  if (schema.name !== name.slice(0, -6) || (!local && !isDeepStrictEqual(await load(target, name), schema))) throw Error('SCHEMA_MISMATCH_' + name);
  if (schema.name !== 'User' && !['create', 'read', 'update', 'delete'].every(op => schema.rls?.[op] === false)) throw Error('DIRECT_ACCESS_POLICY_' + name);
  schemas[schema.name] = schema;
}
const dailyKeys = ['user_id', 'shinka_date', 'timezone', 'category_id', 'message_pair_id', 'generated_at', 'slot_key'];
if (!isDeepStrictEqual(Object.keys(schemas.UserDailyMessage.properties).sort(), dailyKeys.sort()) || schemas.UserDailyMessage.required?.length !== 0 || !schemas.UserProfile.properties.daily_slots || Object.hasOwn(schemas.UserProfile.properties, 'daily_claims')) throw Error('DAILY_STORAGE_CONTRACT');
if (schemas.UserCalendarAction.properties.recovery_started?.type !== 'boolean' || schemas.UserCalendarAction.required.includes('recovery_started')) throw Error('CALENDAR_RECOVERY_CONTRACT');
if (!isDeepStrictEqual(Object.keys(schemas.GeoNamesDailyQuota.properties).sort(), ['buckets', 'revision', 'scope', 'window_hour'])) throw Error('GEONAMES_STORAGE_CONTRACT');
console.log(JSON.stringify({ result: local ? 'LOCAL_DEFINITIONS_VALID' : 'EXPORTED_DEFINITIONS_MATCH', definitions: names.length,
  absentDefinitions: retired, absentFields: ['UserProfile.daily_claims', 'GeoNamesDailyQuota.quota_date', 'GeoNamesDailyQuota.count'],
  physicalDeletionVerified: false, hostedRuntimeVerified: false }));