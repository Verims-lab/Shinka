import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { FIRST_CONTENT_SOURCE } from '../base44/shared/firstContentSource.js';
// Called with a held first dispatch and a clock installed before mounting.
export async function checkFirstFallback(page, language, capture) {
  await page.waitForFunction(() => window.__sdkLabCalls.some(c => c.name === 'dailyMessage'));
  const actions = () => page.evaluate(() => window.__sdkLabCalls.filter(c => c.name === 'dailyMessage').map(c => c.action));
  assert.deepEqual(await actions(), ['today']);
  assert.equal(await page.locator('[data-home-root]').count(), 0);
  const start = await page.evaluate(() => Date.now());
  await page.clock.pauseAt(new Date(start + 1000));
  await page.evaluate(() => window.__authFixture.releaseOperation('dailyMessage'));
  const temporary = page.locator('[data-home-root][data-daily-state=fallback]');
  await temporary.waitFor();
  assert.equal(await temporary.locator('[data-daily-id]').count(), 0);
  assert.equal(await temporary.locator('[data-daily-message]').textContent(), language === 'tr'
    ? 'Bugün kendine biraz alan açmak iyi gelebilir' : 'Today, giving yourself a little space may feel good');
  await capture();
  await page.clock.fastForward(299999);
  assert.deepEqual(await actions(), ['today']);
  await page.clock.fastForward(1);
  await page.clock.resume();
  await page.waitForSelector('[data-daily-id="local-ui-daily"]');
  assert.deepEqual(await actions(), ['today', 'existing']);
}

// Actual source copy in isolated UI transport only; this is not a live daily record.
export async function checkDailyFlow(sharedPage, origin, directory) {
  if (directory) await mkdir(directory, { recursive: true });
  const pair = FIRST_CONTENT_SOURCE.pairs[0];
  const fixture = { state: 'ACTIVE_EXISTING_USER', persisted: true, profile: { display_name: 'Ada' }, timezone: 'Europe/Istanbul', daily: { id: 'local-ui-daily', shinka_date: '2026-10-20', message_pair_id: 'local-ui-pair', message_tr_snapshot: pair[2], suggestion_tr_snapshot: pair[3], message_en_snapshot: pair[4], suggestion_en_snapshot: pair[5] } };
  const pageErrors = [];
  const results = [];
  for (const width of [360, 1280]) for (const language of ['tr', 'en']) {
    const page = await sharedPage.context().browser().newPage({ locale: language, colorScheme: 'dark' });
    page.on('pageerror', error => pageErrors.push(error.message));
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await page.addInitScript(value => { window.__dailyFixture = value; }, fixture);
    await page.clock.install();
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/?appFixture=1&sdkSession=admin&onboardingState=FIRST_SHINKA_DEPENDENCY&holdDaily=1&dailyScenario=uncertain&language=${language}`);
    await checkFirstFallback(page, language, async () => {
      if (directory) await page.screenshot({ path: path.join(directory, `on06-fallback-${width}-${language}.png`), fullPage: true });
    });
    assert.equal(await page.locator('[data-daily-message]').textContent(), language === 'tr' ? pair[2] : pair[4]);
    assert.equal(await page.locator('[data-daily-suggestion]').textContent(), language === 'tr' ? pair[3] : pair[5]);
    const before = await page.evaluate(() => window.__authFixture.calls.filter(c => c.name === 'dailyMessage').length);
    assert.equal(await page.locator('[data-home-root] header').getByRole('button', { name: /^(TR|EN)$/ }).count(), 0);
    assert.equal(await page.evaluate(() => window.__authFixture.calls.filter(c => c.name === 'dailyMessage').length), before);
    const geometry = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth, controls: [...document.querySelectorAll('button')].map(e => ({ width: e.getBoundingClientRect().width, height: e.getBoundingClientRect().height })) }));
    assert(geometry.scrollWidth <= width + 1 && geometry.controls.every(c => c.width >= 44 && c.height >= 44));
    if (directory) await page.screenshot({ path: path.join(directory, `home-${width}-${language}.png`), fullPage: true });
    results.push({ scenario: `on06-fallback-home-locale-${width}-${language}`, passed: true, geometry, sourcePairId: pair[0], scope: 'LOCAL_BROWSER_FIXTURE' });
    await page.close();
    assert.deepEqual(pageErrors, []);
  }
  const failed = await sharedPage.context().browser().newPage({locale:'en'});
  try {
    failed.on('pageerror', error => pageErrors.push(error.message));
    await failed.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    await failed.addInitScript(value => { window.__dailyFixture = value; }, fixture);
    const actions = () => failed.evaluate(() => window.__sdkLabCalls.filter(c=>c.name==='dailyMessage').map(c=>c.action));
    const entry = `${origin}/?appFixture=1&sdkSession=user&language=en&onboardingState=`;
    await failed.goto(entry+'FIRST_SHINKA_DEPENDENCY&dailyScenario=mapping');
    await failed.locator('[role=alert][data-error-code=CONTENT_MAPPING_CONFLICT][data-error-stage=DAILY_SELECTION]').waitFor();
    assert.equal(await failed.locator('[data-daily-message],[data-daily-id],[data-home-root]').count(),0);
    assert.doesNotMatch(await failed.locator('body').innerText(),/PRIVATE_DETAIL|CONTENT_MAPPING_CONFLICT|Retry|Check|Continue/);
    assert.deepEqual(await actions(),['today']);
    await failed.reload();
    await failed.locator('[role=alert]').waitFor();
    assert.deepEqual(await actions(),[]);
    await failed.goto(entry+'ACTIVE_EXISTING_USER');
    await failed.locator('[data-daily-id="local-ui-daily"]').waitFor();
    assert.deepEqual(await actions(),['existing']);
    assert.deepEqual(pageErrors,[]);
    results.push({scenario:'permanent-mapping-reload-and-verified-owner-read-only-recovery',passed:true});
  } finally { await failed.close(); }
  const page = sharedPage;
  await page.goto(`${origin}/?appFixture=1&sdkSession=user&onboardingState=ACTIVE_EXISTING_USER&dailyScenario=notReady`);
  await page.waitForSelector('[data-home-root][data-daily-state="empty"]');
  assert.equal(await page.locator('[data-onboarding-state]').count(), 0);
  results.push({ scenario: 'completed-user-failure-remains-home', passed: true });
  await page.setViewportSize({ width: 1280, height: 900 });
  return results;
}