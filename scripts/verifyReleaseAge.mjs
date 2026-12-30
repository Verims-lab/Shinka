// Exercise the project's real npm resolver without installing or executing a package.
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { copyFile, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);
const here = new URL('../', import.meta.url);
const scratch = await mkdtemp(path.join(tmpdir(), 'shinka-age-'));
const manifests = { '@base44/fixture': { child: '*' }, child: {}, unrelated: {} };
const ago = days => new Date(Date.now() - days * 86400000).toISOString();
const registry = createServer((req, res) => {
  const name = decodeURIComponent(req.url.slice(1));
  if (!Object.hasOwn(manifests, name)) return res.writeHead(404).end();
  const time = { '1.0.0': ago(8), '1.1.0': ago(6) };
  const versions = Object.fromEntries(Object.keys(time).map(version => [version, {
    name, version, dependencies: manifests[name], dist: { tarball: origin + '/unused.tgz' },
  }]));
  res.setHeader('content-type', 'application/json');
  res.end(JSON.stringify({ name, time, versions, 'dist-tags': { latest: '1.1.0' } }));
});
let origin;
try {
  await new Promise((resolve, reject) => registry.once('error', reject).listen(0, '127.0.0.1', resolve));
  origin = 'http://127.0.0.1:' + registry.address().port;
  await copyFile(new URL('.npmrc', here), path.join(scratch, '.npmrc'));
  await writeFile(path.join(scratch, 'package.json'), JSON.stringify({
    name: 'age-fixture', private: true, dependencies: { '@base44/fixture': '*', unrelated: '*' },
  }));
  const options = { cwd: scratch, env: { ...process.env, npm_config_userconfig: path.join(scratch, 'empty.npmrc') } };
  const { stdout } = await run('npm', ['--version'], options);
  const { stderr } = await run('npm', ['install', '--package-lock-only', '--ignore-scripts', '--no-audit',
    '--no-fund', '--fetch-retries=0', '--registry=' + origin, '--cache=' + path.join(scratch, 'cache')], options);
  assert.doesNotMatch(stderr, /unknown .*min-release-age/i);
  const { packages } = JSON.parse(await readFile(path.join(scratch, 'package-lock.json'), 'utf8'));
  for (const [name, version] of Object.entries({ '@base44/fixture': '1.1.0', child: '1.0.0', unrelated: '1.0.0' })) {
    assert.equal(packages['node_modules/' + name].version, version, name);
  }
  console.log('PASS npm', stdout.trim(), '6-day scope exemption, 8-day external and transitive versions');
} finally {
  registry.close();
  await rm(scratch, { recursive: true, force: true });
}
