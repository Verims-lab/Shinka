import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { setTimeout as delay } from 'node:timers/promises';

export async function listen(handler) {
  const server = createServer((req, res) => {
    Promise.resolve(handler(req, res)).catch(error => {
      res.writeHead(500, { 'Content-Type': 'application/json' }).end(JSON.stringify({ error_code: 'FIXTURE_ERROR' }));
      console.error(error);
    });
  });
  await new Promise((resolve, reject) => {server.once('error', reject); server.listen(0, '127.0.0.1', resolve);});
  return { url: 'http://127.0.0.1:' + server.address().port,
    close: () => new Promise(resolve => server.close(resolve)) };
}

export async function body(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  return JSON.parse(Buffer.concat(chunks).toString());
}

// Every incoming HTTP attempt must correspond to a separately observed SDK method.
// Filter queries distinguish concurrent requests to the same entity.
export async function backendTransport(fixture, sdk, observe, responseDelayMs) {
  const outstanding = [], wire = [], raw = fixture.raw();
  function insertRow(name, data) {
    const row = {id:'native-'+(++fixture.state.sequence),created_date:'2026-10-20T12:00:00',...structuredClone(data)};
    fixture.tables[name].push(row);
    return row;
  }
  const server = await listen(async (req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const [, api, apps, app, entities, name, suffix] = url.pathname.split('/');
    assert.deepEqual([api, apps, app, entities], ['api','apps','synthetic','entities']);
    const method = req.method === 'GET' ? (name === 'User' && suffix === 'me' ? 'me' : suffix ? 'get' : 'filter')
      : req.method === 'POST' && suffix === 'upsert' ? 'upsert' : req.method === 'POST' && !suffix ? 'create' : null;
    const entity = method === 'me' ? 'AUTH' : name, q = url.searchParams;
    const at = outstanding.findIndex(r => r.entity === entity && r.method === method &&
      (method !== 'filter' || JSON.stringify(r.args[0]) === (q.get('q') || '{}')) &&
      (method !== 'get' || r.args[0] === suffix));
    const http = { verb:req.method, entity, method, status:null };
    wire.push(http);
    assert.notEqual(at, -1, 'unmatched SDK HTTP attempt');
    const [{event}] = outstanding.splice(at, 1);
    http.seq = event.seq;
    if (responseDelayMs) await delay(responseDelayMs);
    if (event.inject429) {
      http.status = 429;
      res.writeHead(429, {'Content-Type':'application/json','Retry-After':'2'}).end('{"code":"RATE_LIMITED"}');
      return;
    }
    let data;
    const gateway = raw.asServiceRole.entities[name];
    if (method === 'me') data = await raw.auth.me();
    else if (method === 'get') {
      try { data = await gateway.get(suffix); }
      catch (error) {
        if (error?.status !== 404) throw error;
        http.status = 404;
        res.writeHead(404, {'Content-Type':'application/json'}).end('{"code":"NOT_FOUND"}');
        return;
      }
    } else if (method === 'filter') {
      data = await gateway.filter(JSON.parse(q.get('q') || '{}'), q.get('sort') || 'id',
        Number(q.get('limit') || 100), Number(q.get('skip') || 0), q.get('fields')?.split(','));
    } else if (method === 'create') data = insertRow(name, await body(req));
    else {
      assert.equal(method, 'upsert');
      const input = await body(req), keys = [input.key].flat(), records = [];
      assert(keys.includes('user_id'));
      let created = 0;
      for (const doc of input.records) {
        const existing = fixture.tables[name].find(r => keys.every(k => r[k] === doc[k]));
        if (existing) records.push(Object.assign(existing, doc));
        else {records.push(insertRow(name, doc)); created++;}
      }
      data = { records, created, updated:records.length-created };
    }
    const json = JSON.stringify(data);
    http.status = 200;
    event.responseBytes = Buffer.byteLength(json);
    res.writeHead(200, {'Content-Type':'application/json'}).end(json);
  });
  function client(invocation) {
    const rawSdk = sdk({ appId:'synthetic', serverUrl:server.url, token:'fixture', serviceToken:'fixture', analytics:{enabled:false} });
    const wrap = (entity, method, run) => (...args) => {
      const event = observe(invocation, entity, method);
      outstanding.push({entity,method,args,event});
      return run(...args);
    };
    const entities = new Proxy(rawSdk.asServiceRole.entities, {get(target, entity) {
      return new Proxy(target[entity], {get(api, method) {
        return typeof api[method] === 'function' ? wrap(entity, method, api[method].bind(api)) : api[method];
      }});
    }});
    return { auth:{me:wrap('AUTH','me',rawSdk.auth.me.bind(rawSdk.auth))}, asServiceRole:{entities}, getConfig:rawSdk.getConfig };
  }
  return {client,wire,close:server.close};
}