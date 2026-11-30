import { InternalError } from './internalAuthorization.js';
import { validateDomainRecord } from './domainValidation.js';
import { DOMAIN_SCHEMAS, SUN_SIGN_CODES } from './domainSchemas.js';
import { CATEGORY_COUNTS, SIGNS, MOONS, PHASES, UNKNOWN_PHASE } from './contentArtifactValidator.ts';
import { MOON_PHASE_ORDER } from './moonIntervals.js';
import { CONTENT_SOURCE_SHA256, EFFECTIVE_CONTENT_SHA256 } from './contentSourceReceipt.js';

export const CONTENT_TABLES = Object.freeze(['message_category_lookup', 'message_pair', 'message_category_mapping']);
const TEXT_FIELDS = ['message_tr', 'suggestion_tr', 'message_en', 'suggestion_en'];

// OD-008 is an amendment to one cell of one workbook edition. Preserve the
// extracted arrays for provenance and for independently hashing that edition.
export function effectiveContentPairs(source) {
  if (source.sourceSet !== 'SRC-2026-10-18') {
    if (source.sha256 === CONTENT_SOURCE_SHA256) throw new InternalError('CONTENT_SOURCE_MISMATCH', 409);
    return source.pairs;
  }
  if (!Array.isArray(source.pairs)) throw new InternalError('CONTENT_SOURCE_MISMATCH', 409);
  const matches = source.pairs.filter(row => row?.[0] === 'SHF-002');
  const original = matches[0]?.[2];
  if (source.sha256 !== CONTENT_SOURCE_SHA256 || matches.length !== 1 ||
      typeof original !== 'string' || original.split('dakikeleri').length !== 2) {
    throw new InternalError('CONTENT_SOURCE_MISMATCH', 409);
  }
  return source.pairs.map(row => row !== matches[0] ? row :
    [row[0], row[1], original.replace('dakikeleri', 'dakikaları'), ...row.slice(3)]);
}

export async function contentSourceReceipt(source) {
  const { sourceSet, sources, pairs, mappings } = source;
  const original = { sourceSet, sources, pairs, mappings };
  const effectiveSourceHash = await contentDigest({ ...original, pairs: effectiveContentPairs(source) });
  if (sourceSet === 'SRC-2026-10-18' &&
      (await contentDigest(original) !== CONTENT_SOURCE_SHA256 || effectiveSourceHash !== EFFECTIVE_CONTENT_SHA256)) {
    throw new InternalError('CONTENT_SOURCE_MISMATCH', 409);
  }
  return { sourceHash: source.sha256, effectiveSourceHash };
}

export function contentBlueprint(source, decision) {
  if (decision?.status !== 'APPROVED_PRODUCT_DECISION' || !Array.isArray(decision.rows) || decision.rows.length !== 6) throw new InternalError('CONTENT_CATEGORY_DECISION_REQUIRED', 503);
  const categories = decision.rows.map(({ source_label, ...record }) => ({ key: source_label, record: validateDomainRecord('message_category_lookup', record) }));
  if (new Set(categories.map(row => row.record.category_code)).size !== 6 || new Set(categories.map(row => row.key)).size !== 6 || categories.some(row => !Object.hasOwn(CATEGORY_COUNTS, row.key))) throw new InternalError('CONTENT_CATEGORY_CONFLICT', 409);
  const category = label => {
    const found = categories.filter(row => row.key === label);
    if (found.length !== 1) throw new InternalError('CONTENT_CATEGORY_CONFLICT', 409);
    return `@category:${found[0].record.category_code}`;
  };
  const pairs = effectiveContentPairs(source).map(([id, label, ...texts]) => ({ key: id, record: validateDomainRecord('message_pair', {
    category_id: category(label), ...Object.fromEntries(TEXT_FIELDS.map((field, index) => [field, texts[index]])), is_active: 'Active',
  }) }));
  const mappings = source.mappings.map(([sun, moon, cycle, label]) => {
    const record = validateDomainRecord('message_category_mapping', {
      sun_sign_code: SUN_SIGN_CODES[SIGNS.indexOf(sun)], moon_phase_code: MOON_PHASE_ORDER[MOONS.indexOf(moon)],
      cycle_phase_code: [...['MENSTRUAL', 'FOLLICULAR', 'OVULATION', 'LUTEAL'], 'UNKNOWN'][[...PHASES, UNKNOWN_PHASE].indexOf(cycle)], category_id: category(label),
    });
    return { key: `${record.sun_sign_code}/${record.moon_phase_code}/${record.cycle_phase_code}`, record };
  });
  return { message_category_lookup: categories, message_pair: pairs, message_category_mapping: mappings };
}
export const contentIdentity = (entity, record) => JSON.stringify(entity === 'message_category_lookup' ? [record.category_code] : entity === 'message_pair' ? TEXT_FIELDS.map(field => record[field]) : [record.sun_sign_code, record.moon_phase_code, record.cycle_phase_code]);

const identityFields = {
  message_category_lookup: ['category_code'],
  message_pair: TEXT_FIELDS,
  message_category_mapping: ['sun_sign_code', 'moon_phase_code', 'cycle_phase_code'],
};
const validNativeId = id => typeof id === 'string' && id.length > 0 && id === id.trim();

// A pair has no stored source key. Three identical text cells can identify a
// candidate for review, never authorize a match, overwrite or native-ID swap.
function pairCandidates(missing, unexpected) {
  const candidates = new Map(), uses = new Map();
  for (const row of unexpected) {
    const matches = missing.filter(entry => TEXT_FIELDS.filter(field => row[field] === entry.record[field]).length === 3);
    for (const candidate of matches) uses.set(candidate, (uses.get(candidate) || 0) + 1);
    if (matches.length === 1) candidates.set(row, matches[0]);
  }
  for (const [row, candidate] of candidates) if (uses.get(candidate) !== 1) candidates.delete(row);
  return candidates;
}

// Exact copy matching produces the source Pair ID → native ID crosswalk without
// adding an unapproved product field or replacing platform-generated IDs.
export function planContentImport(blueprint, actual) {
  const categories = new Map(), conflicts = [], missing = [], same = [], pairIds = [];
  for (const entity of CONTENT_TABLES) {
    const rows = actual[entity] || [];
    const fields = ['id', ...Object.keys(DOMAIN_SCHEMAS[entity].properties)];
    const index = new Map(), nativeIds = new Map();
    const issue = (key, reason, fields) => conflicts.push({ entity, key, reason, fields });
    for (const row of rows) {
      if (!row || typeof row !== 'object' || Array.isArray(row)) {
        issue(null, 'INVALID_ROW', []);
        continue;
      }
      const key = contentIdentity(entity, row);
      if (!index.has(key)) index.set(key, []);
      index.get(key).push(row);
      if (validNativeId(row.id)) nativeIds.set(row.id, (nativeIds.get(row.id) || 0) + 1);
    }
    const expectedKeys = new Set(), missingHere = [];
    for (const entry of blueprint[entity]) {
      const record = { ...entry.record };
      const unresolved = record.category_id && !categories.has(record.category_id);
      if (record.category_id && !unresolved) record.category_id = categories.get(record.category_id);
      const identity = contentIdentity(entity, record);
      expectedKeys.add(identity);
      const matches = index.get(identity) || [];
      if (!matches.length) {
        const item = { entity, key: entry.key, record };
        missingHere.push(item);
        missing.push(item);
        continue;
      }
      const row = matches[0];
      const absent = fields.filter(field => !Object.hasOwn(row, field));
      const different = Object.keys(record).filter(field => row[field] !== record[field]);
      // Resolve by the unique code and native ID even if a label is missing
      // or different; the label still fails its own source comparison below.
      if (entity === 'message_category_lookup' && matches.length === 1 && nativeIds.get(row.id) === 1) {
        categories.set(`@category:${record.category_code}`, row.id);
      }
      if (matches.length > 1) issue(entry.key, 'DUPLICATE', identityFields[entity]);
      else if (absent.length) issue(entry.key, 'MISSING_FIELD', absent);
      else if (!validNativeId(row.id)) issue(entry.key, 'INVALID_NATIVE_ID', ['id']);
      else if (nativeIds.get(row.id) > 1) issue(entry.key, 'DUPLICATE_NATIVE_ID', ['id']);
      else if (unresolved) issue(entry.key, 'CATEGORY_RELATION_UNRESOLVED', ['category_id']);
      else {
        if (different.length) {
          const reason = different.includes('category_id') ? 'CATEGORY_RELATION_MISMATCH'
            : different.includes('is_active') ? 'ACTIVE_STATUS_MISMATCH' : 'VALUE_MISMATCH';
          issue(entry.key, reason, different);
        } else {
          same.push({ entity, key: entry.key, id: row.id });
          if (entity === 'message_pair') pairIds.push({ source_pair_id: entry.key, platform_id: row.id });
        }
      }
    }
    const unexpected = [];
    for (const [identity, group] of index) if (!expectedKeys.has(identity)) unexpected.push(...group);
    const candidates = entity === 'message_pair' ? pairCandidates(missingHere, unexpected) : new Map();
    for (const row of unexpected) {
      const candidate = candidates.get(row);
      const key = candidate?.key ?? null;
      const absent = fields.filter(field => !Object.hasOwn(row, field));
      if (absent.length) issue(key, 'MISSING_FIELD', absent);
      else if (!validNativeId(row.id)) issue(key, 'INVALID_NATIVE_ID', ['id']);
      else if (nativeIds.get(row.id) > 1) issue(key, 'DUPLICATE_NATIVE_ID', ['id']);
      else if (candidate) issue(key, 'POSSIBLE_SOURCE_TEXT_CHANGE', TEXT_FIELDS.filter(field => row[field] !== candidate.record[field]));
      else issue(null, 'UNRECOGNIZED_ROW', identityFields[entity]);
    }
  }
  return { missing, same, conflicts, pairIds, ready: missing.length === 0 && conflicts.length === 0 };
}
export async function contentDigest(value) {
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(value)))), byte => byte.toString(16).padStart(2, '0')).join('');
}
