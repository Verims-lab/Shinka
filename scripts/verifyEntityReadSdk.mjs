import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createClient as installedClient } from '@base44/sdk';
import { handleCalendarRequest } from '../base44/shared/calendarOperation.js';
import { createCalendarReadContext, withCalendarReads } from '../base44/shared/calendarReadContext.js';
import { withUserLifecycle } from '../base44/shared/userLifecycle.js';

// Exercise the pinned SDK wire shapes using synthetic responses on loopback.
// The server does not implement query execution, FLS or hosted status semantics.
export async function verifyEntityReadSdk(createClient = installedClient, version = 'installed') {
  const calls = [];
  let status = 200, reply;
  const server = createServer(async (request, response) => {
    let body = '';
    for await (const chunk of request) body += chunk;
    const url = new URL(request.url, 'http://fixture.invalid');
    calls.push({ method: request.method, path: url.pathname.split('/').at(-1), query: Object.fromEntries(url.searchParams), body: body ? JSON.parse(body) : null });
    response.writeHead(status, { 'Content-Type': 'application/json', ...(status === 503 ? { 'Retry-After': '5' } : {}) });
    response.end(JSON.stringify(reply));
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  try {
    const sdk = createClient({ serverUrl: `http://127.0.0.1:${server.address().port}`, appId: 'synthetic' });
    const entity = sdk.entities.SyntheticFixture;
    const query = { group: 'sample' }, options = { limit: 1, sort: 'id', fields: ['id', 'group'] };
    reply = { items: [{ id: 'first', group: 'sample' }], next_cursor: 'synthetic-next', has_more: true };
    const first = await entity.filter(query, options);
    assert.deepEqual(first, reply);
    assert.deepEqual(calls.at(-1), { method: 'GET', path: 'list', query: { q: JSON.stringify(query), limit: '1', sort: 'id', fields: 'id,group' }, body: null });
    reply = { items: [{ id: 'second', group: 'sample' }], next_cursor: null, has_more: false };
    assert.deepEqual(await entity.filter(query, { ...options, cursor: first.next_cursor }), reply);
    assert.equal(calls.at(-1).query.cursor, 'synthetic-next');
    reply = { count: 2 };
    assert.equal(await entity.count(query), 2);
    assert.equal(calls.at(-1).path, 'count');
    assert.equal(calls.at(-1).query.q, JSON.stringify(query));
    const spec = { groupBy: 'group', limit: 1 };
    for (const truncated of [false, true]) {
      reply = { rows: [{ group: 'sample', count: 2 }], truncated };
      assert.deepEqual(await entity.aggregate(spec), reply);
      assert.deepEqual(calls.at(-1), { method: 'POST', path: 'aggregate', query: {}, body: spec });
    }
    status = 503;
    reply = { code: 'database_unavailable' };
    await assert.rejects(entity.count(query), error => error.status === 503 && error.code === reply.code && error.originalError?.response?.headers?.['retry-after'] === '5');
    assert.equal(calls.length, 6);
    let elapsed = 0;
    const reads = createCalendarReadContext({ now: () => elapsed, sleep: async ms => { elapsed += ms; }, emit: () => {} });
    const request = new Request('http://fixture.invalid/calendar', { method: 'POST', body: JSON.stringify({action:'read'}) });
    const response = await handleCalendarRequest(request, (_request, context) => withUserLifecycle(withCalendarReads({
      auth: {me:async()=>({id:'synthetic-owner'})}, asServiceRole: { entities: sdk.entities },
    }, context)), { native: true, reads });
    const body = await response.json();
    assert.equal(response.status, 503);
    assert.equal(response.headers.get('retry-after'), '5');
    assert.equal(body.retry_scope, 'CALENDAR_BACKEND');
    assert.equal(body.retry_after_ms, 5000);
    assert.equal(body.diagnostic.httpStatus, 503);
    assert.equal(calls.length, 8);
    assert.equal(elapsed, 5000);
    return { id: 'SDK04', status: 'PASS', version, requests: calls.length, scope: 'ACTUAL_SDK_LOOPBACK_TRANSPORT_ONLY' };
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
}
