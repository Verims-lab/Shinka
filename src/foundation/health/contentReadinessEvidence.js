import { CONTENT_CATEGORY_DECISION } from '../../../base44/shared/contentCategoryDecision.js';
import { CONTENT_SOURCE_SHA256, EFFECTIVE_CONTENT_SHA256 } from '../../../base44/shared/contentSourceReceipt.js';
import { CONTENT_ENTITY_NAMES } from '../../../base44/shared/contentStateContract.js';
import { CYCLE_PHASE_CODES, DOMAIN_SCHEMAS, MOON_PHASE_CODES, SUN_SIGN_CODES } from '../../../base44/shared/domainSchemas.js';
import { sanitizeHealthDiagnostic } from '../../../base44/shared/healthReadDiagnostics.js';

const entities = ['message_category_lookup', 'message_category_mapping', 'message_pair'];
const reasons = new Set(['DUPLICATE', 'DUPLICATE_NATIVE_ID', 'INVALID_NATIVE_ID', 'MISSING_FIELD', 'VALUE_MISMATCH', 'CATEGORY_RELATION_MISMATCH', 'CATEGORY_RELATION_UNRESOLVED', 'ACTIVE_STATUS_MISMATCH', 'UNRECOGNIZED_ROW', 'INVALID_ROW', 'POSSIBLE_SOURCE_TEXT_CHANGE']);
const phases = ['SOURCE_DECISION_REQUIRED', 'PRE_IMPORT', 'PARTIAL_IMPORT', 'CONFLICT', 'VERIFIED_IMPORTED'];
const sampleLimit = 12;
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : null;

function sourceKey(entity, key) {
  if (typeof key !== 'string') return null;
  if (entity === 'message_category_lookup') return CONTENT_CATEGORY_DECISION.rows.some(row => row.source_label === key) ? key : null;
  if (entity === 'message_pair') return /^SHF-\d{3}$/.test(key) && Number(key.slice(4)) >= 1 && Number(key.slice(4)) <= 260 ? key : null;
  if (entity !== 'message_category_mapping') return null;
  const parts = key.split('/');
  return parts.length === 3 && SUN_SIGN_CODES.includes(parts[0]) && MOON_PHASE_CODES.includes(parts[1]) && (CYCLE_PHASE_CODES.includes(parts[2]) || parts[2] === 'UNKNOWN') ? key : null;
}

function sourceRef(issue) {
  const entity = entities.includes(issue?.entity) ? issue.entity : null;
  return { entity, key: sourceKey(entity, issue?.key) };
}

// A Health report may outlive this run. Project identifiers and field names at
// the report boundary, including when an older or malformed verifier responds.
export function contentReadinessEvidence(value) {
  if (!value) return null;
  const conflicts = Array.isArray(value.conflicts) ? value.conflicts : null;
  const missing = Array.isArray(value.missingKeys) ? value.missingKeys : null;
  const reasonOf = issue => reasons.has(issue?.reason) ? issue.reason : 'UNKNOWN';
  const reasonCounts = {};
  for (const issue of conflicts ?? []) {
    const reason = reasonOf(issue);
    const entity = entities.includes(issue?.entity) ? issue.entity : 'UNKNOWN';
    const bucket = reasonCounts[entity] ??= {};
    bucket[reason] = (bucket[reason] ?? 0) + 1;
  }
  return {
    phase: phases.includes(value.phase) ? value.phase : null,
    ready: typeof value.ready === 'boolean' ? value.ready : null,
    sourceHash: value.sourceHash === CONTENT_SOURCE_SHA256 ? value.sourceHash : null,
    sourceMatches: typeof value.sourceHash === 'string' ? value.sourceHash === CONTENT_SOURCE_SHA256 : null,
    effectiveSourceHash: value.effectiveSourceHash === EFFECTIVE_CONTENT_SHA256 ? value.effectiveSourceHash : null,
    effectiveSourceMatches: typeof value.effectiveSourceHash === 'string' ? value.effectiveSourceHash === EFFECTIVE_CONTENT_SHA256 : null,
    counts: Object.fromEntries(entities.map(entity => {
      const bucket = value.counts?.[entity];
      return [entity, {create: count(bucket?.create), same: count(bucket?.same), conflicts: count(bucket?.conflicts)}];
    })),
    totalConflicts: conflicts?.length ?? null,
    reasonCounts,
    conflicts: conflicts?.slice(0, sampleLimit).map(issue => {
      const ref = sourceRef(issue);
      const allowed = ref.entity ? ['id', ...Object.keys(DOMAIN_SCHEMAS[ref.entity].properties)] : [];
      return {...ref, reason: reasonOf(issue), fields: allowed.filter(field => Array.isArray(issue?.fields) && issue.fields.includes(field))};
    }) ?? [],
    omittedConflicts: conflicts && Math.max(0, conflicts.length - sampleLimit),
    missingKeys: missing?.slice(0, sampleLimit).map(sourceRef) ?? null,
    omittedMissingKeys: missing && Math.max(0, missing.length - sampleLimit),
  };
}

export function contentCountEvidence(value) {
  if (!value) return null;
  const timestamp = typeof value.measuredAt === 'string' ? Date.parse(value.measuredAt) : NaN;
  return {
    source: value.source === 'LIVE_BASE44_COUNT' ? value.source : null,
    measuredAt: Number.isFinite(timestamp) ? new Date(timestamp).toISOString() : null,
    results: (Array.isArray(value.results) ? value.results : []).filter(row => CONTENT_ENTITY_NAMES.includes(row?.entity)).slice(0, 3).map(row => ({
      entity: row.entity, state: ['MEASURED','INCONCLUSIVE'].includes(row.state) ? row.state : null, count: count(row.count),
      ...(row.diagnostic ? {diagnostic: sanitizeHealthDiagnostic(row.diagnostic)} : {}),
    })),
  };
}
