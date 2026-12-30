import assert from 'node:assert/strict';

const cases = [
  {width:360,language:'tr',failure:429,revisit:true},
  {width:430,language:'en',failure:503,revisit:true},
  {width:390,language:'tr',failure:'timeout',revisit:true},
  {width:1280,language:'en',failure:429,revisit:false},
];

// Real App, Calendar transport and native projection, with synthetic rows and
// a held or rejected local SDK call. Seed before measuring any user interaction.
export async function checkCalendarMonthRecovery(page, origin) {
  const results = [];
  for (const {width,language,failure,revisit} of cases) {
    await page.setViewportSize({width,height:844});
    await page.goto(origin+'/calendar?appFixture=1&sdkSession=user&onboardingState=ACTIVE_EXISTING_USER&nativeCalendar=1&calendarSingleMonth=1&language='+language);
    const root = page.locator('[data-calendar-root]');
    const previous = page.getByRole('button',{name:language==='tr'?'Önceki ay':'Previous month',exact:true});
    const next = page.getByRole('button',{name:language==='tr'?'Sonraki ay':'Next month',exact:true});
    const reload = root.getByRole('button',{name:language==='tr'?'Takvimi yenile':'Reload calendar',exact:true});
    const november = root.locator('[data-calendar-date="2026-11-10"][data-start=true]');
    const placeholder = root.locator('[data-calendar-placeholder-date="2026-11-10"]');
    const loading = root.locator('[data-calendar-view=loading]');
    const failed = root.locator('[data-calendar-view=failed]');
    const readTrace = () => page.evaluate(() => window.__authFixture.calls.filter(call=>call.name==='calendar').map(call=>call.action));
    const stored = () => page.evaluate(() => {
      const {tables} = window.__nativeCalendarLab;
      return JSON.stringify([tables.UserPeriodRecord,tables.UserHealthConsent,tables.UserHealthConsentEvent,tables.UserCalendarAction]);
    });
    await root.locator('[data-calendar-date="2026-10-01"]').waitFor();
    await page.evaluate(async () => {
      const lab = window.__nativeCalendarLab;
      lab.state.time = '2026-12-07T08:20:00Z';
      await lab.change('add',{date:'2026-11-10'});
    });
    await next.evaluate(button=>{button.click();button.click();});
    await root.locator('[data-calendar-month="2026-12"] [data-predicted=true]').first().waitFor();
    const prior = (await readTrace()).length;
    const records = await stored();
    const physicalStart = await page.evaluate(()=>window.__nativeCalendarLab.state.calls.length);
    const now = await page.evaluate(() => Date.now());
    await page.clock.install({time:new Date(now)});
    await page.clock.pauseAt(new Date(now+500));
    try {
      await page.evaluate(()=>window.__authFixture.holdOperation('calendar.read'));
      await previous.evaluate(button=>button.click());
      await placeholder.waitFor();
      await loading.waitFor();
      assert.equal((await readTrace()).length,prior,'the heading and grid must lead the first request');
      assert.equal(await root.locator('[data-start=true],[data-predicted=true],[data-calendar-empty-intro],[data-calendar-save]').count(),0);
      assert(await previous.isEnabled() && await next.isEnabled());
      await page.clock.fastForward(150);
      await page.waitForFunction(n=>window.__authFixture.calls.filter(call=>call.name==='calendar').length===n+1,prior);
      if (revisit) {
        await next.evaluate(button=>button.click());
        await root.locator('[data-calendar-month="2026-12"]').waitFor();
        assert.equal(await november.count(),0);
        await previous.evaluate(button=>button.click());
        await placeholder.waitFor();
        await page.clock.fastForward(10000);
        assert.equal((await readTrace()).length,prior+1,'a later tap started a parallel read');
      }

      if (failure === 'timeout') {
        await page.clock.fastForward(9999);
        assert.equal((await readTrace()).length,prior+1);
        await page.clock.fastForward(1);
        await page.waitForFunction(n=>window.__authFixture.calls.filter(call=>call.name==='calendar').length===n+2,prior);
        await page.evaluate(()=>window.__authFixture.releaseOperation('calendar.read'));
      } else {
        await page.evaluate(status=>{
          const code = status === 429 ? 'RATE_LIMITED' : 'SERVICE_UNAVAILABLE';
          window.__authFixture.failOperation('calendar.read',{response:{status,headers:{'retry-after':'3'},
            data:{error_code:code,retry_scope:'CALENDAR_BACKEND',diagnostic:{code,httpStatus:status,stage:'CALENDAR_SNAPSHOT'}}}});
          window.__authFixture.releaseOperation('calendar.read');
        },failure);
        await page.locator('[data-calendar-root][data-calendar-cooldown]').waitFor();
        if (revisit) {
          await loading.waitFor();
          assert.equal(await failed.count(),0,'an obsolete failure hid the newer queued choice');
          assert.equal(await reload.count(),0);
        } else {
          await failed.waitFor();
          assert.equal((await failed.textContent()).trim(),'Calendar reload is temporarily paused. Please wait before trying again.');
          assert(await reload.isDisabled());
          assert.equal(await root.locator('[data-calendar-empty-intro]').count(),0);
        }
        await page.clock.fastForward(2999);
        assert.equal((await readTrace()).length,prior+1,'read started before Retry-After');
        await page.clock.fastForward(1);
        if (!revisit) {
          await root.locator('[data-calendar-reload]:enabled').waitFor();
          assert.equal((await failed.textContent()).trim(),'Calendar data for this month couldn’t be loaded.');
          assert.equal((await readTrace()).length,prior+1,'terminal failure repeated without a new choice');
          await reload.evaluate(button=>{button.click();button.click();});
        }
      }

      await november.waitFor();
      assert.equal(await failed.count(),0);
      assert.equal(await reload.count(),0);
      assert.equal(await root.locator('[data-calendar-month]').getAttribute('data-calendar-month'),'2026-11');
      assert.equal(await root.locator('[data-calendar-empty-intro]').count(),0);
      const trace = (await readTrace()).slice(prior);
      assert.deepEqual(trace,['read','read']);
      assert.equal(await stored(),records);
      const sdk = await page.evaluate(n => {
        const calls = window.__nativeCalendarLab.state.calls.slice(n);
        const filters = calls.filter(row => row.method === 'filter').length;
        const ownerGets = calls.filter(row => row.method === 'get' && row.name === 'User' &&
          row.args.length === 1 && row.args[0] === 'ownerA').length;
        return {reads: filters + ownerGets, filters, ownerGets, writes: calls.length - filters - ownerGets};
      },physicalStart);
      assert(sdk.filters > 0 && sdk.ownerGets > 0 && sdk.writes === 0, JSON.stringify(sdk));
      assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
      results.push({scenario:'calendar-month-recovery-'+failure+'-'+language,width,revisit,readInvocations:trace.length,sdk,
        passed:true,scope:'LOCAL_REAL_APP_NATIVE_SYNTHETIC'});
    } finally {
      await page.evaluate(()=>window.__authFixture.releaseOperation('calendar.read'));
      await page.clock.resume();
    }
  }
  return results;
}
