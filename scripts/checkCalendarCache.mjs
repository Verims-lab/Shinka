import assert from 'node:assert/strict';
import { assertNormalCalendar } from './testHarness/calendarPresentation.mjs';

export async function checkCalendarCache(page, origin) {
  const results = [];
  for (const [width, language] of [[360,'tr'],[430,'en']]) {
    await page.setViewportSize({width,height:844});
    await page.goto(origin+'/calendar?appFixture=1&sdkSession=user&onboardingState=ACTIVE_EXISTING_USER&nativeCalendar=1&calendarBrowsing115=1&language='+language);
    const root = page.locator('[data-calendar-root]');
    const previous = page.getByRole('button',{name:language==='tr'?'Önceki ay':'Previous month',exact:true});
    const next = page.getByRole('button',{name:language==='tr'?'Sonraki ay':'Next month',exact:true});
    const nov = root.locator('[data-calendar-date="2026-11-10"][data-start=true]');
    const dec = root.locator('[data-calendar-month="2026-12"] [data-predicted=true]').first();
    const calls = () => page.evaluate(()=>window.__authFixture.calls.filter(call=>call.name==='calendar').map(call=>call.action));
    const rows = () => page.evaluate(()=>JSON.stringify(window.__nativeCalendarLab.tables));
    const readCacheTiming = async button => button.evaluate((element, target) => new Promise((resolve,reject) => {
      const root = element.closest('[data-calendar-root]');
      const started = performance.now();
      const observer = new MutationObserver(() => {
        if (root.querySelector(target)) { observer.disconnect(); clearTimeout(limit); resolve(performance.now()-started); }
      });
      const limit = setTimeout(() => {observer.disconnect();reject(new Error('Calendar projection did not render'));},3000);
      observer.observe(root,{subtree:true,childList:true,attributes:true});
      element.click();
    }), '[data-calendar-date="2026-11-10"][data-start=true]');
    await dec.waitFor();
    const startingRows = await rows();
    const initial = (await calls()).length;
    assert.equal(initial,1);
    const adjacentMs = await readCacheTiming(previous);
    assert.equal((await calls()).length,initial);
    await page.locator('[data-calendar-root][data-calendar-stale]').waitFor();
    await assertNormalCalendar(page);
    assert.equal(await root.locator('[data-calendar-view]').count(),0);
    await next.evaluate(button=>button.click());
    await dec.waitFor();
    const revisitMs = await readCacheTiming(previous);
    assert.equal((await calls()).length,initial);

    try {
      await page.evaluate(()=>window.__authFixture.holdOperation('calendar.read'));
      await nov.click();
      await page.waitForFunction(value=>window.__authFixture.calls.filter(c=>c.name==='calendar').length===value+1,initial);
      const remove = root.locator('[data-calendar-delete]');
      assert(await remove.isDisabled());
      await assertNormalCalendar(page);
      assert.equal(await root.locator('[data-calendar-view]').count(),0);
      await page.evaluate(()=>{
        window.__authFixture.failOperation('calendar.read',{ response:{status:503} });
        window.__authFixture.releaseOperation('calendar.read');
      });
      const failed = root.locator('[data-calendar-view=failed]');
      await failed.waitFor();
      assert.equal(await failed.textContent(),language==='tr'?'Takvim yenilenemedi.':'The calendar couldn’t be refreshed.');
      await assertNormalCalendar(page, true);
      assert(await remove.isDisabled());
      const reload = root.locator('[data-calendar-reload]');
      await reload.click();
      await root.locator('[data-calendar-delete]:enabled').waitFor();
      await assertNormalCalendar(page);

      await page.evaluate(()=>window.__authFixture.holdOperation('calendar.read'));
      await next.evaluate(button=>{for(let i=0;i<10;i++)button.click();});
      await root.locator('[data-calendar-placeholder-date="2027-09-01"]').waitFor();
      await page.waitForFunction(value=>window.__authFixture.calls.filter(c=>c.name==='calendar').length===value+3,initial);
      assert.equal(await nov.count(),0);
      assert(await previous.isEnabled() && await next.isEnabled());
      await page.evaluate(()=>window.__authFixture.releaseOperation('calendar.read'));
      await root.locator('[data-calendar-date="2027-09-01"]').waitFor();
      assert.deepEqual(await calls(),['read','read','read','read']);

      // The April read projects March and May from the same verified snapshot.
      await previous.evaluate(button=>{for(let i=0;i<5;i++)button.click();});
      await root.locator('[data-calendar-date="2027-04-27"][data-predicted=true]').waitFor();
      assert.equal(await root.locator('[data-calendar-date="2027-04-01"][data-predicted=true]').count(),1);
      assert.equal(await root.locator('[data-calendar-date][data-start=true]').count(),0);
      const forecastReads = (await calls()).length;
      assert.equal(forecastReads,initial+4);
      await next.evaluate(button=>button.click());
      await root.locator('[data-calendar-date="2027-05-01"][data-predicted=true]').waitFor();
      assert.equal((await calls()).length,forecastReads);
      await assertNormalCalendar(page);
      assert.equal(await rows(),startingRows);
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      results.push({scenario:'calendar-projection-cache-'+language,width,adjacentMs,revisitMs,warmReads:0,writes:0,passed:true,
        scope:'LOCAL_REAL_APP_NATIVE_SYNTHETIC'});
    } finally { await page.evaluate(()=>window.__authFixture.releaseOperation('calendar.read')); }
    results.push(await checkRetainedCalendar(page.context().browser(), origin, language, width));
  }
  return results;
}

async function checkRetainedCalendar(browser, origin, language, width) {
  const page = await browser.newPage({viewport:{width,height:844}});
  const errors = [];
  page.on('pageerror', error => errors.push(error));
  try {
    await page.route('**/*', route => new URL(route.request().url()).origin === origin ? route.continue() : route.abort());
    const time = new Date('2026-12-07T16:29:00Z');
    await page.clock.install({time});
    await page.clock.pauseAt(new Date(time.getTime() + 5000));
    await page.goto(origin+'/calendar?appFixture=1&sdkSession=user&onboardingState=ACTIVE_EXISTING_USER&nativeCalendar=1&calendarBrowsing115=1&language='+language);
    const root = page.locator('[data-calendar-root]');
    const actions = () => page.evaluate(() => window.__authFixture.calls.filter(call => call.name === 'calendar').map(call => call.action));
    const navigate = async (href, tab) => {
      await page.locator('nav:visible a[href^="'+href+'?"]').evaluate(link => link.click());
      await page.locator('[data-product-tab="'+tab+'"]:not([hidden])').waitFor();
    };
    const show = () => page.evaluate(() => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await root.locator('[data-calendar-date="2026-12-01"]').waitFor();
    const before = await page.evaluate(() => JSON.stringify(window.__nativeCalendarLab.tables));
    for (let revisit = 0; revisit < 5; revisit++) {
      await navigate('/', 'home');
      await page.clock.fastForward(5100);
      await show(); // Hidden Calendar must issue no read on foreground events.
      await navigate('/calendar', 'calendar');
      await show();
      await page.locator('[data-calendar-root][data-calendar-stale]').waitFor();
      assert.deepEqual(await actions(), ['read']);
    }
    await assertNormalCalendar(page);
    assert.equal(await root.locator('[data-calendar-view]').count(), 0);
    assert.equal(await root.locator('[data-calendar-date="2026-12-08"][data-predicted=true]').count(), 1);
    await root.getByRole('button',{name:language==='tr'?'Önceki ay':'Previous month',exact:true}).evaluate(button => button.click());
    const start = root.locator('[data-calendar-date="2026-11-10"][data-start=true]');
    await start.waitFor();
    assert.deepEqual(await actions(), ['read']);
    await page.evaluate(() => window.__authFixture.holdOperation('calendar.read'));
    await start.evaluate(button => button.click());
    const remove = root.locator('[data-calendar-delete]');
    assert(await remove.isDisabled());
    await show();
    assert.deepEqual(await actions(), ['read','read']);
    await page.evaluate(() => window.__authFixture.releaseOperation('calendar.read'));
    await root.locator('[data-calendar-delete]:enabled').waitFor();
    assert.deepEqual(await actions(), ['read','read']);
    assert.equal(await page.evaluate(() => JSON.stringify(window.__nativeCalendarLab.tables)), before);
    assert.deepEqual(errors, []);
    return {scenario:'retained-calendar-passive-returns-'+language,width,warmReads:0,writes:0,passed:true,
      scope:'LOCAL_REAL_APP_NATIVE_SYNTHETIC'};
  } finally {
    await page.close();
  }
}
