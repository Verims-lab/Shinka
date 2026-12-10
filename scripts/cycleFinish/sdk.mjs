import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

export async function backendPin(source) {
  const entries = ['base44/functions/onboarding/entry.ts', 'base44/shared/nativeClient.ts'];
  const versions = await Promise.all(entries.map(async file => {
    const code = await readFile(path.join(source, file), 'utf8');
    const match = code.match(/from ['"]npm:@base44\/sdk@(\d+\.\d+\.\d+)['"]/);
    assert(match, 'Expected an exact backend SDK version in ' + file);
    return match[1];
  }));
  assert.equal(versions[0], versions[1], 'Onboarding and native client SDK versions differ');
  return versions[0];
}

export async function backendPackage(version, installed, scratch, override) {
  if (override) return path.resolve(override);
  const local = JSON.parse(await readFile(path.join(installed, 'package.json'), 'utf8'));
  if (local.name === '@base44/sdk' && local.version === version) return installed;

  const tarName = 'base44-sdk-' + version + '.tgz';
  const url = 'https://registry.npmjs.org/@base44/sdk/-/sdk-' + version + '.tgz';
  const cli = process.env.npm_execpath || (process.platform === 'win32'
    ? path.join(path.dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js') : null);
  const args = ['pack','--offline','--logs-max=0','--ignore-scripts','--silent','--pack-destination',scratch,url];
  try {
    execFileSync(cli ? process.execPath : 'npm', cli ? [cli,...args] : args, {stdio:'pipe'});
  } catch (cause) {
    throw new Error('Pinned backend SDK ' + version + ' unavailable offline. Set CYCLE_SDK_ROOT to its extracted package or prime npm cache with: npm cache add ' + url, {cause});
  }
  const archive = path.join(scratch, tarName);
  if (version === '0.8.54') {
    const digest = createHash('sha256').update(await readFile(archive)).digest('hex');
    assert.equal(digest, '9d278380e2077a1a7708bb74853aa0ee9f4d75551a375b017553d87ada262d72', 'Unexpected backend SDK archive');
  }
  execFileSync('tar', ['-xzf', archive, '-C', scratch], {stdio:'pipe'});
  return path.join(scratch, 'package');
}
