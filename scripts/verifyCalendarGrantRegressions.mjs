// Synthetic, browser-free regression runner. The app SDK and network are never used.
import assert from 'node:assert/strict';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';
import { staticEvidencePlugin } from './staticEvidence.mjs';

const root = process.cwd();
const scratch = await mkdtemp(path.join(tmpdir(), 'shinka-calendar-grant-tests-'));
const suites = {
  calendar: ['calendarTests', 'CALENDAR_TESTS'],
  calendarReadback: ['calendarReadbackTests', 'CALENDAR_READBACK_TESTS'],
  daily: ['dailyTests', 'DAILY_TESTS'],
  onboarding: ['onboardingTests', 'ONBOARDING_TESTS'],
  native: ['nativeTests', 'NATIVE_TESTS'],
  privacy: ['privacyTests', 'PRIVACY_TESTS'],
  admin: ['adminTestToolsTests', 'ADMIN_TEST_TOOLS_TESTS'],
  pattern: ['patternTests', 'PATTERN_TESTS'],
  notifications: ['notificationTests', 'NOTIFICATION_TESTS'],
  dataModel: ['dataModelTests', 'DATA_MODEL_TESTS'],
};
const noSdk = {
  name: 'calendar-regression-no-sdk',
  resolveId(id) { if (id === '@/api/base44Client') return '\0calendar-regression-no-sdk'; },
  load(id) { if (id === '\0calendar-regression-no-sdk') return 'export const base44={};'; },
};
const fetchBefore = globalThis.fetch;
const infoBefore = console.info, errorBefore = console.error;
const syntheticLog = sink => (event, ...args) => { if (!String(event).startsWith('SHINKA_')) sink(event, ...args); };
try {
  const entry = path.join(scratch, 'input.mjs');
  const imports = Object.entries(suites).map(([alias, [file, name]]) => `export { ${name} as ${alias} } from ${JSON.stringify(path.join(root, 'src/foundation/tests', file + '.js'))};`);
  await writeFile(entry, imports.join('\n'));
  await build({ root, configFile: false, plugins: [noSdk, staticEvidencePlugin(root)], logLevel: 'silent',
    resolve: { alias: { '@': path.join(root, 'src') } }, ssr: { noExternal: true },
    build: { ssr: entry, outDir: path.join(scratch, 'out'), rollupOptions: { output: { entryFileNames: 'tests.mjs' } } } });
  globalThis.fetch = async () => { throw new Error('NETWORK_FORBIDDEN_IN_SYNTHETIC_REGRESSION'); };
  console.info = syntheticLog(infoBefore);
  console.error = syntheticLog(errorBefore);
  const runtime = await import(pathToFileURL(path.join(scratch, 'out', 'tests.mjs')).href);
  const summary = {};
  for (const name of Object.keys(suites)) {
    const eligible = name === 'onboarding' ? runtime[name].filter(([id]) => /^O\d+$/.test(id)) : runtime[name];
    assert.ok(eligible.length > 0);
    const failures = [];
    for (const [id, , test] of eligible) {
      try { await test(); } catch (error) { failures.push({ id, message: error.message }); }
    }
    summary[name] = { passed: eligible.length - failures.length, failed: failures.length, failures };
  }
  console.log(JSON.stringify({ scope: 'SYNTHETIC_RUNTIME_NON_BROWSER', summary }, null, 2));
  assert.ok(Object.values(summary).every(row => row.failed === 0), 'synthetic regression failed');
} finally {
  globalThis.fetch = fetchBefore;
  console.info = infoBefore;
  console.error = errorBefore;
  await rm(scratch, { recursive: true, force: true });
}