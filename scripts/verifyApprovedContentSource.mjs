import assert from 'node:assert/strict';
import { FIRST_CONTENT_SOURCE as source } from '../base44/shared/firstContentSource.js';
import { CONTENT_CATEGORY_DECISION as decision } from '../base44/shared/contentCategoryDecision.js';
import { CONTENT_SOURCE_SHA256, EFFECTIVE_CONTENT_SHA256 } from '../base44/shared/contentSourceReceipt.js';
import { contentBlueprint, contentDigest, contentSourceReceipt, effectiveContentPairs } from '../base44/shared/contentImportPlan.js';
import { inspectContentLibrary, librarySummary, applyContentBatch } from '../base44/shared/base44ContentLibrary.js';
import { dailyResponseRecord } from '../base44/shared/dailyContent.js';
import { readDailySelectionLibrary } from '../base44/shared/dailySelectionLibrary.js';
import { physicalName } from '../base44/shared/domainSchemas.js';

// Keep the real workbook extraction in the Node runner. The read-only SDK
// fixture supplies synthetic native IDs and implements the requested projection.
export async function verifyApprovedContentSource() {
  const { sha256, ...original } = source;
  const effective = effectiveContentPairs(source);
  const index = source.pairs.findIndex(row => row[0] === 'SHF-002');
  assert.equal(await contentDigest(original), sha256);
  assert.equal(sha256, CONTENT_SOURCE_SHA256);
  assert.equal(await contentDigest({ ...original, pairs: effective }), EFFECTIVE_CONTENT_SHA256);
  assert.notEqual(sha256, EFFECTIVE_CONTENT_SHA256);
  const changed = [];
  for (const [i, row] of source.pairs.entries()) {
    for (const [j, value] of row.entries()) if (value !== effective[i][j]) changed.push([row[0], j]);
  }
  assert.deepEqual(changed, [['SHF-002', 2]]);
  assert.equal(effective[index][2], source.pairs[index][2].replace('dakikeleri', 'dakikaları'));
  const corrupt = structuredClone(source);
  corrupt.mappings[0][3] = 'unapproved';
  await assert.rejects(() => contentSourceReceipt(corrupt), { code: 'CONTENT_SOURCE_MISMATCH' });
  await assert.rejects(() => contentSourceReceipt({ ...source, sourceSet: 'different' }), { code: 'CONTENT_SOURCE_MISMATCH' });

  const blueprint = contentBlueprint(source, decision);
  const categories = new Map(blueprint.message_category_lookup.map(({ record, key }) =>
    [`@category:${record.category_code}`, `synthetic-${key}`]));
  const rows = Object.fromEntries(Object.entries(blueprint).map(([entity, entries]) => [entity,
    entries.map(({ record, key }) => ({
      ...record, id: `synthetic-${key}`, ...(record.category_id ? { category_id: categories.get(record.category_id) } : {}),
    })),
  ]));
  const entities = Object.fromEntries(Object.keys(rows).map(entity => [physicalName(entity), {
    filter(query, _sort, limit, skip, fields) {
      const filtered = query.id ? rows[entity].filter(row => query.id.$in.includes(row.id)) : rows[entity];
      return filtered.slice(skip, skip + limit).map(row => Object.fromEntries(fields.map(key => [key, row[key]])));
    },
  }]));
  const client = { asServiceRole: { entities } };
  const inspection = await inspectContentLibrary(client, source, decision);
  const result = librarySummary(inspection);
  assert.equal(result.phase, 'VERIFIED_IMPORTED');
  assert.equal(result.sourceHash, sha256);
  assert.equal(result.effectiveSourceHash, EFFECTIVE_CONTENT_SHA256);
  for (const [entity, same] of Object.entries({ message_category_lookup: 6, message_category_mapping: 240, message_pair: 260 })) {
    assert.deepEqual(result.counts[entity], { same, create: 0, conflicts: 0 });
  }
  assert.equal(result.pairIds.length, 260);
  const nativeId = result.pairIds.find(pair => pair.source_pair_id === 'SHF-002').platform_id;
  assert.equal(nativeId, 'synthetic-SHF-002');
  const runtime = await readDailySelectionLibrary(client, source, decision);
  assert.ok(runtime.actual.message_pair.some(row => row.id === nativeId));
  const assignedPair = rows.message_pair.find(row => row.id === nativeId);
  const historical = Object.freeze({ id: 'daily-original', user_id: 'synthetic-owner', shinka_date: '2026-10-18',
    timezone: 'Europe/Istanbul', generated_at: '2026-10-18T08:00:00Z', message_pair_id: nativeId, category_id: assignedPair.category_id });
  const resolved = await dailyResponseRecord(client, historical, historical.user_id, historical.shinka_date);
  assert.equal(resolved.id, historical.id);
  assert.equal(resolved.category_id, historical.category_id);
  assert.equal(resolved.message_pair_id, historical.message_pair_id);
  assert.deepEqual([resolved.message_tr_snapshot, resolved.suggestion_tr_snapshot, resolved.message_en_snapshot, resolved.suggestion_en_snapshot], effective[index].slice(2));

  // A previously reviewed batch and an actual row with the old spelling are
  // independently rejected. This fixture has no write methods.
  const oldDigest = await contentDigest({ sourceHash: sha256, decision, actual: inspection.actual });
  await assert.rejects(() => applyContentBatch(client, inspection, oldDigest), { code: 'CONTENT_REVIEW_EXPIRED' });
  assignedPair.message_tr = source.pairs[index][2];
  const stale = await inspectContentLibrary(client, source, decision);
  assert.equal(librarySummary(stale).phase, 'CONFLICT');
  assert.deepEqual(stale.plan.conflicts, [{
    entity: 'message_pair', key: 'SHF-002', reason: 'POSSIBLE_SOURCE_TEXT_CHANGE', fields: ['message_tr'],
  }]);
  await assert.rejects(() => applyContentBatch(client, stale, stale.digest), { code: 'CONTENT_IMPORT_CONFLICT' });
  return { id: 'CONTENT_OD008', status: 'PASS', categories: 6, mappings: 240, pairs: 260, changedCells: 1 };
}
