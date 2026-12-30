import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { pathToFileURL } from 'node:url';
import { createClient as installedClient } from '@base44/sdk';
import { nativeDailyPersistence } from '../base44/shared/nativeDailyPersistence.js';

const owner = 'synthetic-owner', day = '2026-12-06';
const row = i => ({ id: `record-${String(i).padStart(4, '0')}`, user_id: owner, shinka_date: day,
  timezone: 'UTC', category_id: 'synthetic-category', message_pair_id: `pair-${i}`, generated_at: `${day}T02:00:00.000Z` });

// Tests the actual SDK encoding and repository on loopback, not hosted DB behavior.
export async function verifyDailyHistoryReadSdk(createClient = installedClient, persistence = nativeDailyPersistence) {
  let rows = [], calls = [], move = null;
  const server = createServer((req, res) => {
    const params = new URL(req.url, 'http://fixture.invalid').searchParams;
    const query = JSON.parse(params.get('q') || '{}');
    const offset = Number(params.get('skip') || 0), limit = Number(params.get('limit'));
    const page = rows.filter(r => r.user_id === query.user_id && (!query.id || r.id > query.id.$gt)).slice(offset, offset + limit);
    if (move && calls.length === move.page) move.apply(page);
    const data = JSON.stringify(page);
    calls.push({ method: req.method, query, offset, limit, fields: params.get('fields'), sort: params.get('sort'), bytes: Buffer.byteLength(data) });
    res.writeHead(200, { 'Content-Type': 'application/json' }).end(data);
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  try {
    const client = createClient({ serverUrl: `http://127.0.0.1:${server.address().port}`, appId: 'synthetic', serviceToken: 'synthetic-service' });
    const store = persistence(client, owner);
    const start = (size, change = null) => { rows = Array.from({ length: size }, (_, i) => row(i + 1)); calls = []; move = change; };
    const history = () => store.history('2026-11-01', day);
    start(205, { page: 0, apply: () => rows.shift() });
    const observed = await history();
    assert.equal(observed.length, 205, 'DH01: losing a previously returned row shifted the next page');
    assert.equal(observed[100].id, row(101).id);
    assert.deepEqual(calls.map(c => c.query.id?.$gt || null), [null, row(100).id, row(200).id]);
    assert(calls.every(c => c.method === 'GET' && c.offset === 0 && c.sort === 'id' && c.query.user_id === owner && c.query.shinka_date.$lte === day));
    assert(calls.every(c => c.fields === 'id,slot_key,user_id,shinka_date,timezone,category_id,message_pair_id,generated_at'));
    const movingPageBytes = calls.reduce((sum, call) => sum + call.bytes, 0);
    for (const malformed of [{ ...row(101), user_id: 'other-owner' }, row(100), { ...row(101), slot_key:'a'.repeat(64) }, null]) {
      start(205, { page: 1, apply: page => { page[0] = malformed; } });
      await assert.rejects(store.existing(day), { code: 'DAILY_READBACK_CONFLICT' });
      assert.equal(calls.length, 2);
      assert(calls.every(c => c.query.shinka_date === day && c.query.user_id === owner));
    }
    start(4000);
    assert.equal((await history()).length, 4000);
    assert.equal(calls.length, 41); assert.equal(calls.at(-1).limit, 1);
    start(4050);
    await assert.rejects(history(), { code: 'DAILY_HISTORY_LIMIT' });
    assert.equal(calls.length, 41); assert.equal(calls.at(-1).limit, 1);
    return { scope: 'ACTUAL_SDK_LOOPBACK_TRANSPORT_ONLY', ids: ['DH01', 'DH02', 'DH03'], movingPageBytes, movingPageReads: 3, limitReads: 41, overflowProbeRows: calls.at(-1).limit, writes: 0 };
  } finally { await new Promise(resolve => server.close(resolve)); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(await verifyDailyHistoryReadSdk()));
}