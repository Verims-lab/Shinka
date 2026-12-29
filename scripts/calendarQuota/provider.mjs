import assert from 'node:assert/strict';
import { createServer } from 'node:http';

// The loopback provider executes the real SDK's HTTP requests over synthetic
// persisted rows. Nothing here knows a Shinka hostname, identity or credential.
export async function quotaProvider(raw, now, completeAt = () => {}) {
  let active = 0, accepted = [], cap = Infinity, concurrentCap = Infinity;
  let injection, unavailableUntil = 0, overlapWindow, continuous = false;
  const arrivals = [], denials = [];
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, 'http://fixture.invalid');
    const [, , , app, , name, suffix] = url.pathname.split('/');
    const auth = name === 'User' && suffix === 'me';
    const query = url.searchParams;
    let body = '';
    for await (const chunk of req) body += chunk;
    const input = body ? JSON.parse(body) : null;
    const method = { GET: auth ? 'me' : suffix ? 'get' : 'filter', POST: 'create', PUT: 'update', PATCH: 'updateMany',
      DELETE: suffix ? 'delete' : 'deleteMany' }[req.method];
    const arrival = { auth, method, name: auth ? 'AUTH' : name, concurrent: auth ? active : active + 1, at: now(), status: null };
    arrivals.push(arrival);
    const headers = { 'Content-Type': 'application/json' };
    const send = (status, data) => {
      arrival.status = status; completeAt(arrival.at);
      res.writeHead(status, headers); res.end(JSON.stringify(data));
    };
    if (!auth) {
      let deniedUntil = unavailableUntil;
      if (injection?.entity === name && ['filter','get'].includes(method)) {
        deniedUntil = now() + injection.waitMs;
        if (!injection.onlyMatchingEntity) unavailableUntil = deniedUntil;
        injection = null;
      }
      if (deniedUntil > now()) {
        const retryAfterSeconds = Math.ceil((deniedUntil - now()) / 1000);
        headers['Retry-After'] = String(retryAfterSeconds);
        denials.push({ method, name, retryAfterSeconds });
        return send(429, { code: 'RATE_LIMITED' });
      }
      accepted = accepted.filter(t => now() - t < 60000);
      if (accepted.length >= cap || active >= concurrentCap) {
        const wait = accepted.length >= cap ? Math.ceil((accepted[0] + 60000 - now()) / 1000) : 1;
        headers['Retry-After'] = String(wait);
        denials.push({ method, name, retryAfterSeconds: wait });
        return send(429, { code: 'RATE_LIMITED' });
      }
      active++; accepted.push(now());
    }
    try {
      assert.equal(app, 'synthetic');
      if (!auth && overlapWindow) {
        const pair = overlapWindow;
        const role = name === 'UserPreferences' && JSON.parse(query.get('q') || '{}').user_id === 'ownerB' ? 'sibling' : 'calendar';
        pair.roles.add(role);
        if (pair.roles.size === 2) { overlapWindow = null; pair.release(); }
        await pair.arrival;
      }
      await new Promise(resolve => setImmediate(resolve)); // allow overlapping physical requests
      const api = raw.asServiceRole.entities[name];
      const args = {
        filter: [JSON.parse(query.get('q') || '{}'), query.get('sort') || 'id', +(query.get('limit') || 100),
          +(query.get('skip') || 0), query.get('fields')?.split(',')],
        get: [suffix], create: [input], update: [suffix, input], delete: [suffix], updateMany: [input?.query, input?.data], deleteMany: [input],
      };
      send(200, auth ? await raw.auth.me() : await api[method](...args[method]));
    } catch (error) {
      if (error.status === 404) return send(404, { code: 'NOT_FOUND' });
      if (error.message !== 'SYNTHETIC_LOST_RESPONSE') throw error;
      send(500, { code: 'SYNTHETIC_LOST_RESPONSE' });
    } finally { if (!auth) active--; }
  });
  await new Promise((resolve, reject) => { server.once('error', reject); server.listen(0, '127.0.0.1', resolve); });
  return { origin: 'http://127.0.0.1:' + server.address().port, arrivals, denials,
    overlapNextPair() {
      let release;
      const arrival = new Promise(resolve=>{ release = resolve; });
      const roles = new Set();
      overlapWindow = { roles, arrival, release };
      // Both workflows must actually dispatch. A broken caller cannot hang the gate.
      const expiry = setTimeout(()=>{ if (overlapWindow?.arrival === arrival) { overlapWindow = null; release(); } },3000);
      arrival.then(()=>clearTimeout(expiry));
      return () => roles.size === 2;
    },
    denyNextRead(entity, waitMs, { onlyMatchingEntity = false } = {}) { injection = { entity, waitMs, onlyMatchingEntity }; },
    startContinuous(limit, concurrent) {
      assert.equal(arrivals.length, 0, 'start before opening the application');
      assert.equal(continuous, false);
      continuous = true; cap = limit; concurrentCap = concurrent;
    },
    window(limit, concurrent) { assert.equal(continuous, false, 'cannot reset a continuous rolling quota'); assert.equal(active, 0); accepted = []; cap = limit; concurrentCap = concurrent; },
    close: () => new Promise(resolve => server.close(resolve)) };
}