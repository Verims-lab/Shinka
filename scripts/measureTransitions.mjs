// Production assets + real SDK, synthetic HTTP responses only. No hosted traffic.
// Same deterministic latency/CPU profile before/after; this is not field INP.
import { build, createServer as createViteServer } from 'vite';
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { staticEvidencePlugin } from './staticEvidence.mjs';

const root = path.resolve(process.env.MEASUREMENT_SOURCE || process.cwd()), directory = path.resolve(process.argv[2] || '/tmp/shinka-transitions');
if (directory === root || directory.startsWith(root + path.sep)) throw new Error('Output must be outside checkout');
// A fixture SSR server otherwise sets NODE_ENV=development before build().
// Set it first, so emitted React/JSX and application code are production too.
process.env.NODE_ENV = 'production';
process.env.VITE_BASE44_APP_ID = 'shinka-local-performance';
await mkdir(directory, { recursive: true });
const loader = await createViteServer({ configFile: false, root, plugins: [staticEvidencePlugin(root)], resolve: { alias: { '@': path.join(root, 'src') } }, server: { middlewareMode: true }, appType: 'custom' });
let fixtures;
try { fixtures = await (await loader.ssrLoadModule('/scripts/testHarness/transitionFixtures.js')).transitionFixtures(); }
finally { await loader.close(); }
const suppliedBuild = process.env.MEASUREMENT_PRODUCTION;
const production = suppliedBuild ? path.resolve(suppliedBuild) : path.join(directory, 'production');
if (!suppliedBuild) await build({ root, logLevel: 'warn', build: { outDir: production, emptyOutDir: true } });
const server = createServer(async (req, res) => {
  try {
    const pathname = new URL(req.url, 'http://localhost').pathname;
    const file = pathname.startsWith('/assets/') ? path.join(production, pathname) : path.join(production, 'index.html');
    const body = await readFile(file);
    res.setHeader('Content-Type', file.endsWith('.js') ? 'application/javascript' : file.endsWith('.css') ? 'text/css' : file.endsWith('.png') ? 'image/png' : 'text/html');
    res.end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const origin = `http://127.0.0.1:${server.address().port}`;
const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
const background = await readFile(path.join(root, 'src/assets/shinka-background.png'));
const profile = { apiLatencyMs: 200, assetLatencyMs: 40, cpuSlowdown: 4, viewport: { width: 390, height: 844 }, samples: 5, bandwidthLimit: null, externalFonts: 'BLOCKED_IN_BOTH_RUNS', background: { bytes: background.length, sha256: createHash('sha256').update(background).digest('hex'), source: 'BUNDLED_PNG' } };
const ready = { home: '[data-daily-id]', calendar: '[data-calendar-root] [role=grid]', pattern: '[data-lunar-timeline]', you: '[data-you-consent]' };
const routeOf = screen => screen === 'home' ? '/' : `/${screen}`;
const rows = [], openings = [], soak = [], foreground = [], imageDecode = [], errors = [];
const blocked = new Set();
const screens = { onboarding: '[data-onboarding-state=UNAUTHENTICATED_INTRO]', ...ready };
const browser = await chromium.launch({ headless: true });
try {
  for (let sample = 0; sample < profile.samples; sample++) {
    const context = await browser.newContext({ viewport: profile.viewport, locale:'tr-TR' });
    const page = await context.newPage(), calls = [];
    let anonymous = false;
    page.on('pageerror', e => errors.push(e.message));
    const cdp = await context.newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpuSlowdown });
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      const name = url.pathname.match(/\/functions\/([^/]+)$/)?.[1];
      if (name || url.pathname.includes('/public-settings/')) {
        const action = name ? request.postDataJSON()?.action : null;
        const key = action ? `${name}.${action}` : name || 'publicSettings';
        const unauthorized = anonymous && key === 'applicationSession';
        const value = unauthorized ? { error_code: 'AUTH_REQUIRED' } : key === 'publicSettings' ? {} : fixtures[key];
        if (!value) { blocked.add(key); await route.fulfill({ status: 400, json: { error_code: 'LAB_UNEXPECTED_ACTION' } }); return; }
        const start = await page.evaluate(() => performance.now());
        const call = { key, start, end: null, bytes: Buffer.byteLength(JSON.stringify(value)) };
        calls.push(call);
        await sleep(profile.apiLatencyMs);
        await route.fulfill({ status: unauthorized ? 401 : 200, json: value });
        call.end = await page.evaluate(() => performance.now());
      } else if (url.origin === origin) { if (url.pathname.startsWith('/assets/')) await sleep(profile.assetLatencyMs); await route.continue(); }
      else { blocked.add(url.origin); await route.abort(); }
    });
    await page.addInitScript(selectors => {
      window.__screen = {};
      // Timestamp the frame in the page, independently of Playwright polling.
      function watchScreen() {
        const entry = Object.entries(selectors).find(([, selector]) => document.querySelector(selector)?.getClientRects().length);
        if (entry) {
          const [screen] = entry;
          window.__screen[screen] ??= { contentReadyMs: performance.now() };
          const controls = document.querySelectorAll('nav a[href], main button:not([disabled]), button:not([disabled])');
          if ([...controls].some(control => control.getClientRects().length)) {
            window.__screen[screen].usableMs = performance.now();
            return;
          }
        }
        requestAnimationFrame(watchScreen);
      }
      requestAnimationFrame(watchScreen);
      window.__tasks = [];
      window.__vitals={lcp:null,cls:0,eventMax:null};window.__feedback=null;
      new PerformanceObserver(list=>{window.__vitals.lcp=list.getEntries().at(-1).startTime;}).observe({type:'largest-contentful-paint',buffered:true});
      new PerformanceObserver(list=>{for(const e of list.getEntries())if(!e.hadRecentInput)window.__vitals.cls+=e.value;}).observe({type:'layout-shift',buffered:true});
      new PerformanceObserver(list=>{for(const e of list.getEntries())if(e.interactionId)window.__vitals.eventMax=Math.max(window.__vitals.eventMax||0,e.duration);}).observe({type:'event',buffered:true,durationThreshold:16});
      const feedback=()=>{if(document.querySelector('[role="status"], [data-home-root]'))window.__feedback=performance.now();else requestAnimationFrame(feedback);};requestAnimationFrame(feedback);
      new PerformanceObserver(list => window.__tasks.push(...list.getEntries().map(e => ({ start: e.startTime, duration: e.duration })))).observe({ type: 'longtask', buffered: true });
    }, screens);
    // Interception disables HTTP cache. Reload keeps the session with a fresh document.
    for (const screen of ['onboarding', 'calendar', 'pattern', 'you', 'home']) {
      anonymous = screen === 'onboarding';
      const selector = screens[screen];
      const route = anonymous ? '/' : routeOf(screen);
      for (const visit of ['open', 'reload']) {
        const begin = calls.length;
        if (visit === 'open') await page.goto(origin + route + '?lang=tr', { waitUntil: 'commit' });
        else await page.reload({ waitUntil: 'commit' });
        await page.waitForFunction(screen => window.__screen[screen]?.usableMs > 0, screen);
        const observed = await page.evaluate(screen => {
          const assets = performance.getEntriesByType('resource').filter(e => e.name.includes('/assets/'));
          return {
            ...window.__screen[screen], feedbackMs: window.__feedback,
            lcpMs: window.__vitals.lcp, cls: window.__vitals.cls,
            assetTransfer: assets.reduce((n, e) => n + e.transferSize, 0),
            assetDecodedBytes: assets.reduce((n, e) => n + e.decodedBodySize, 0),
            longTaskMs: window.__tasks.reduce((n, e) => n + e.duration, 0),
          };
        }, screen);
        // The Calendar grid can paint before its first read even starts.
        // Freeze the original paint/usable measurements above. Attribute the
        // actual request to this document before reload destroys its clock.
        if (screen === 'calendar') {
          const deadline = Date.now() + 30000;
          while (!calls.slice(begin).some(call => call.key === 'calendar.read' && call.end !== null)) {
            if (Date.now() >= deadline) throw new Error('LAB_CALENDAR_OPEN_READ_UNCONFIRMED');
            await sleep(10);
          }
          await page.locator('[data-calendar-root]:not([data-calendar-loading]) [role=grid]').waitFor({state:'visible'});
        }
        openings.push({ sample: sample + 1, screen, visit, ...observed, calls: calls.slice(begin) });
      }
      // Measure a fresh, isolated bitmap decode after the UI timers, so the extra
      // fetch/decode does not inflate reported page bytes or readiness times.
      const decodeMs = await page.evaluate(async () => {
        const resource = performance.getEntriesByType('resource').find(e => e.name.includes('/shinka-background-'));
        if (!resource) throw new Error('LAB_BACKDROP_MISSING');
        const blob = await (await fetch(resource.name)).blob();
        const start = performance.now();
        const bitmap = await createImageBitmap(blob);
        const elapsed = performance.now() - start;
        bitmap.close();
        return elapsed;
      });
      imageDecode.push({ sample: sample + 1, screen, decodeMs });
      const begin = calls.length;
      await cdp.send('Page.setWebLifecycleState', { state: 'frozen' });
      const resumedAt = performance.now();
      await cdp.send('Page.setWebLifecycleState', { state: 'active' });
      await page.locator(selector).waitFor({ state: 'visible' });
      foreground.push({ sample: sample + 1, screen, resumedVisibleMs: performance.now() - resumedAt, callsAtFirstRead: calls.length - begin });
    }
    calls.length = 0;
    if (process.argv.includes('--open-only')) {
      await page.unrouteAll({ behavior: 'wait' });
      await context.close();
      continue;
    }
    const visited = new Set(['home']);
    let from = 'home', switches = 0;
    const routeSequence = ['calendar', 'pattern', 'you', 'home', 'pattern', 'calendar', 'home', 'you', 'calendar', 'you', 'pattern', 'home'];
    for (const to of [...routeSequence, ...routeSequence, ...routeSequence]) {
      await page.evaluate(({ to, ready }) => {
        const result = window.__transition = { to, start: null, feedback: null, visible: null, usable: null };
        document.addEventListener('click', () => {
          result.start = performance.now();
          const tick = () => {
            const elapsed = performance.now() - result.start;
            const candidate = document.querySelector(`[data-${to}-root]`);
            const target = candidate?.getClientRects().length ? candidate : null;
            if (result.feedback === null && (target || document.querySelector('[aria-busy="true"], [role="status"]'))) result.feedback = elapsed;
            if (result.visible === null && target) result.visible = elapsed;
            if (target && document.querySelector(ready)?.getClientRects().length) { requestAnimationFrame(() => { result.usable = performance.now() - result.start; }); return; }
            requestAnimationFrame(tick);
          };
          requestAnimationFrame(tick);
        }, { once: true, capture: true });
      }, { to, ready: ready[to] });
      const selector = to === 'you' ? 'a[data-profile-trigger]:visible' : `nav a:visible[href^="${routeOf(to)}?lang="]`;
      await page.locator(selector).first().click();
      await page.waitForFunction(() => window.__transition.usable !== null);
      // A retained card may paint before fresh IO completes. Record both and
      // never label the first visible old value a confirmed fresh response.
      const drainDeadline=Date.now()+30000;
      while(calls.some(call=>call.end===null)){if(Date.now()>drainDeadline)throw new Error('LAB_TRANSPORT_DID_NOT_SETTLE');await sleep(10);}
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const measured = await page.evaluate(() => {
        const t = window.__transition, end = t.start + t.usable;
        const resources = performance.getEntriesByType('resource').filter(r => r.startTime >= t.start && r.startTime <= end && r.name.includes('/assets/'));
        return { ...t, freshSettledMs:performance.now()-t.start, labVitals:{...window.__vitals,inpScope:"Observed EventTiming maximum in this small lab interaction set; not field INP"}, jsBytes: resources.filter(r => r.name.endsWith('.js')).reduce((sum, r) => sum + r.decodedBodySize, 0), longTasks: window.__tasks.filter(task => task.start >= t.start && task.start < end) };
      });
      rows.push({ sample: sample + 1, from, to, visit: visited.has(to) ? 'revisit' : 'first', ...measured, calls: calls.filter(c => c.start >= measured.start && c.start < measured.start + measured.freshSettledMs) });
      visited.add(to); from = to;
      switches++;
      if (switches % 12 === 0) {
        // A retained Home can be usable before its route animation finishes.
        // Sample the same idle phase with or without a dailyMessage.existing
        // request. Keep the original measured timings and zero-growth gate.
        // Observe one full 200ms RouteMotion interval. The lazy import
        // can start after the first frame with opacity 1.
        await page.evaluate(async () => {
          const route = document.querySelector('[data-home-root]')?.closest('[data-route-motion]');
          const deadline = performance.now() + 3000;
          let idleSince = performance.now();
          while (performance.now() - idleSince < 200) {
            await new Promise(requestAnimationFrame);
            if (performance.now() > deadline) throw new Error('LAB_ROUTE_DID_NOT_SETTLE');
            if (getComputedStyle(route).opacity !== '1' ||
                route.getAnimations().some(animation => animation.playState === 'running')) idleSince = performance.now();
          }
        });
        if (calls.some(call => call.end === null)) throw new Error('LAB_TRANSPORT_DID_NOT_SETTLE');
        await cdp.send('HeapProfiler.collectGarbage');
        const counters = await cdp.send('Memory.getDOMCounters');
        const heap = await cdp.send('Runtime.getHeapUsage');
        soak.push({ sample: sample + 1, switches, ...counters, usedHeapBytes: heap.usedSize });
      }
    }
    const warm = soak.find(s => s.sample === sample + 1 && s.switches === 12);
    const end = soak.at(-1);
    if (end.jsEventListeners > warm.jsEventListeners || end.documents > warm.documents) {
      errors.push('RETAINED_LISTENER_OR_DOCUMENT_GROWTH');
    }
    // Kept tabs may paint a retained value before their fresh read finishes.
    // Drain routed work before closing; do not discard callback failures.
    await page.unrouteAll({behavior:'wait'});
    await context.close();
  }
} finally { await browser.close(); await new Promise(resolve => server.close(resolve)); }
const result = { scope: 'LOCAL_PRODUCTION_BUILD_REAL_SDK_SYNTHETIC_HTTP_NO_HOSTED_NO_FIELD_INP', nodeEnv: process.env.NODE_ENV, commit: process.env.MEASUREMENT_REVISION || execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim(), browser: 'Chromium', profile, openings, rows, soak, foreground, imageDecode, errors, blocked: [...blocked] };
await writeFile(path.join(directory, 'transitions.json'), JSON.stringify(result, null, 2) + '\n');
console.log(JSON.stringify({ output: path.join(directory, 'transitions.json'), transitions: rows.length, errors, blocked: [...blocked] }));
if (errors.length || [...blocked].some(value => value !== 'https://fonts.googleapis.com')) process.exitCode = 1;
