import { checkCalendarFeedback } from './checkCalendarFeedback.mjs';
import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadAppBackdrop, readBackdrop } from './checkAppBackdrop.mjs';
import { inspectMobileSurface } from './mobileSurfaceMeasurements.mjs';
import { assertNormalCalendar, completeSyntheticReceipt, refreshCalendar } from './testHarness/calendarPresentation.mjs';

async function pullWithForegroundRefresh(page, action) {
  const count = await page.evaluate(() => window.__authFixture.calls.filter(c => c.name === 'calendar').length);
  await page.evaluate(name => window.__authFixture.holdOperation('calendar.' + name), action);
  try {
    await refreshCalendar(page);
    await page.waitForFunction(n => window.__authFixture.calls.filter(c => c.name === 'calendar').length > n, count);
    await page.clock.setFixedTime(new Date(await page.evaluate(() => Date.now()) + 1100));
    const calls = await page.evaluate(async n => {
      window.dispatchEvent(new Event('focus'));
      document.dispatchEvent(new Event('visibilitychange'));
      await new Promise(requestAnimationFrame);
      return window.__authFixture.calls.filter(c => c.name === 'calendar').slice(n).map(c => c.action);
    }, count);
    assert.deepEqual(calls, [action]);
  } finally {
    await page.evaluate(name => window.__authFixture.releaseOperation('calendar.' + name), action);
  }
}

async function checkDeleteRefresh(page, language) {
  const dialog = page.locator('dialog[open]');
  const confirm = dialog.getByRole('button', { name: language === 'tr' ? 'Regl başlangıcını sil' : 'Delete period start', exact: true });
  const deletes = () => page.evaluate(() => window.__authFixture.calls.filter(c => c.name === 'calendar' && c.action === 'delete').length);
  const periods = () => page.evaluate(() => window.__nativeCalendarLab.tables.UserPeriodRecord.map(r => ({ id: r.id, date: r.period_start_date })));
  async function holdForegroundRead() {
    // Foreground refresh reuses an admitted snapshot for five seconds.
    await page.clock.setFixedTime(new Date(await page.evaluate(() => Date.now()) + 5001));
    await page.evaluate(() => {
      window.__authFixture.holdOperation('calendar.read');
      window.dispatchEvent(new Event('focus'));
    });
    const waiting = dialog.getByRole('button', { name: language === 'tr' ? 'Takvimin yükleniyor' : 'Loading your calendar', exact: true });
    await waiting.waitFor();
    assert(await waiting.isDisabled());
    assert(await dialog.getByRole('button', { name: language === 'tr' ? 'İptal' : 'Cancel', exact: true }).isEnabled());
    await waiting.evaluate(button => button.click());
    assert.equal(await deletes(), 0);
  }
  const release = () => page.evaluate(() => window.__authFixture.releaseOperation('calendar.read'));
  const original = await periods();
  const target = original.find(r => r.date === '2026-11-27');
  assert(target);
  await page.locator('[data-calendar-delete]').click();
  await confirm.waitFor();
  await holdForegroundRead();
  // The second synthetic client moves the same native ID while the first
  // client still sees the old date in its unsubmitted confirmation.
  await page.evaluate(id => window.__nativeCalendarLab.change('edit', { period_id: id, date: '2026-11-26' }), target.id);
  await release();
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await deletes(), 0);
  assert((await periods()).some(r => r.id === target.id && r.date === '2026-11-26'));

  await page.locator('[data-calendar-date="2026-11-26"]').click();
  await page.locator('[data-calendar-delete]').click();
  await confirm.waitFor();
  await holdForegroundRead();
  await release();
  await confirm.click();
  await dialog.waitFor({ state: 'detached' });
  assert.equal(await deletes(), 1);
  assert.deepEqual(await periods(), original.filter(r => r.id !== target.id));
  assert(await page.evaluate(id => window.__nativeCalendarLab.tables.UserCalendarAction.some(r =>
    r.operation === 'delete' && r.period_id === id && r.status === 'APPLIED'), target.id));
}

async function checkRecoveryCooldown(page, url, language) {
  await page.goto(url);
  const cooling = page.locator('[data-calendar-cooldown]');
  const entryNotice = page.locator('[data-calendar-feedback=failed]');
  const notice = page.locator('[data-calendar-feedback=limited]');
  await entryNotice.waitFor();
  const start = await page.evaluate(() => Date.now());
  await page.clock.install({ time: new Date(start) });
  await page.clock.pauseAt(new Date(start + 1000));
  const calls = () => page.evaluate(() => window.__authFixture.calls.filter(call => call.name === 'calendar').map(call => call.action));
  const limit = action => page.evaluate(name => {
    window.__authFixture.failOperation('calendar.' + name, { response: { status: 429, data: {
      error_code: 'CALENDAR_OPERATION_FAILED', retry_after_ms: 11000, retry_scope: 'CALENDAR_BACKEND',
      diagnostic: { code: 'RATE_LIMITED', httpStatus: 429, stage: 'CALENDAR_PREFLIGHT' }
    } } });
  }, action);
  async function cooldown(count, action) {
    await cooling.waitFor();
    await page.clock.fastForward(10999);
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    assert.equal(await cooling.count(),1);
    assert.deepEqual((await calls()).slice(count), [action]);
    await page.clock.fastForward(1);
    await cooling.waitFor({state:'detached'});
    assert.deepEqual((await calls()).slice(count), [action], 'cooldown expiry dispatched an immediate request');
    await assertNormalCalendar(page);
  }
  await limit('read');
  const initial = (await calls()).length;
  await refreshCalendar(page);
  await cooldown(initial, 'read');
  assert.equal(await entryNotice.count(), 1);
  await completeSyntheticReceipt(page);
  await refreshCalendar(page);
  await page.getByText(language === 'tr' ? 'Kaydedildi' : 'Saved', { exact: true }).waitFor();
  assert((await calls()).every(action => action === 'read'));

  await page.locator('[data-calendar-date="2026-11-11"]').click();
  await page.locator('[data-calendar-delete]').click();
  const dialog = page.locator('dialog[open]');
  const confirm = dialog.getByRole('button',{name:language === 'tr' ? 'Regl başlangıcını sil' : 'Delete period start',exact:true});
  // A passive read can be throttled while a delete confirmation is still a draft.
  await page.clock.fastForward(5001);
  const beforeRefresh = (await calls()).length;
  await limit('read');
  await page.evaluate(() => window.dispatchEvent(new Event('focus')));
  await cooldown(beforeRefresh, 'read');
  assert(await confirm.isDisabled(),'stale dialog can write');
  await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
  await dialog.getByRole('button',{name:language==='tr'?'Regl başlangıcını sil':'Delete period start',exact:true}).locator('xpath=self::button[not(@disabled)]').waitFor();

  const beforeDelete = (await calls()).length;
  await limit('delete');
  await confirm.click();await dialog.waitFor({state:'detached'});await notice.waitFor();
  await cooldown(beforeDelete, 'delete');
  // UNCONFIRMED also covers a throttled delete. Neither ABSENT read
  // authorizes a write or proves that the original operation finished.
  await page.clock.fastForward(2000);
  await page.waitForFunction(n => window.__authFixture.calls.filter(call => call.name === 'calendar').length === n + 2, beforeDelete);
  await page.locator('[data-calendar-loading]').waitFor({state:'detached'});
  assert.deepEqual((await calls()).slice(beforeDelete), ['delete','read']);
  assert.equal(await notice.count(), 1);assert.equal(await page.locator('[data-calendar-delete],[data-calendar-feedback=success]').count(), 0);
  await page.clock.fastForward(1999);
  assert.deepEqual((await calls()).slice(beforeDelete), ['delete','read'], 'second check was too early');
  await page.clock.fastForward(1);
  await page.waitForFunction(n => window.__authFixture.calls.filter(call => call.name === 'calendar').length === n + 3, beforeDelete);
  await page.locator('[data-calendar-loading]').waitFor({state:'detached'});
  await page.clock.fastForward(5000);
  assert.deepEqual((await calls()).slice(beforeDelete), ['delete','read','read'], 'Calendar replayed or kept polling this write');
  assert.deepEqual(await page.evaluate(() => window.__authFixture.deleteChecks), [true, true]);
  assert.equal(await page.locator('[data-calendar-delete],[data-calendar-feedback=success]').count(), 0);
  assert.equal(await page.evaluate(() => window.__nativeCalendarLab.tables.UserPeriodRecord.filter(r => r.period_start_date === '2026-11-11').length),1);
  await assertNormalCalendar(page);
}

// Real App/native handler with CLI-only isolated SDK. No hosted IO.
export async function checkCalendarRecovery(browser, origin, directory) {
  const baseline=process.env.FOUNDATION_CALENDAR_SPACING_BASELINE==='1';
  if(baseline&&process.env.FOUNDATION_CALENDAR_RECOVERY_ONLY!=='1')throw new Error('Spacing baseline is measurement-only; use the dedicated recovery command');
  const comparison=process.env.FOUNDATION_CALENDAR_SPACING_COMPARISON;
  const before=comparison?JSON.parse(await readFile(comparison,'utf8')):null,rows=[];
  if(directory)await mkdir(directory,{recursive:true});
  for(const [width,height] of [[320,568],[360,740],[390,844],[430,932],[768,1024],[1280,900]])for(const language of ['tr','en'])for(const safe of width<500?['android','ios']:['desktop']){
    const context=await browser.newContext({viewport:{width,height},hasTouch:true,locale:language,reducedMotion:'reduce'}),page=await context.newPage(),errors=[];
    page.on('pageerror',e=>errors.push(e.message));
    await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
    const day=date=>page.locator('[data-calendar-date="'+date+'"]');
    const writes=()=>page.evaluate(()=>window.__authFixture.calls.filter(c=>c.name==='calendar'&&c.action!=='read').length);
    const insets=async()=>{if(safe==='ios')await page.evaluate(()=>{document.documentElement.style.setProperty('--safe-top','24px');document.documentElement.style.setProperty('--safe-bottom','34px');window.dispatchEvent(new Event('resize'));});};
    const fixtureUrl=origin+'/calendar?appFixture=1&sdkSession=admin&onboardingState=ACTIVE_EXISTING_USER&nativeCalendar=1&calendarRecovery090=1&language='+language;
    try{
      await page.goto(fixtureUrl);
      await day('2026-11-11').waitFor();await loadAppBackdrop(page);
      await insets();
      const paint=await readBackdrop(page);
      const geometry=await page.evaluate(()=>{
        const root=document.querySelector('[data-calendar-root]'),rect=e=>{const r=e.getBoundingClientRect();return{top:r.top+scrollY,left:r.left,right:r.right,bottom:r.bottom+scrollY,width:r.width,height:r.height};};
        return{title:rect(root.querySelector('h1')),profile:rect(root.querySelector('[data-profile-trigger]')),bar:rect(root.querySelector('.shinka-product-nav')),dock:rect(root.querySelector('.shinka-nav-dock'))};
      });
      const gap=geometry.title.top-paint.logo.bottom,key=[width,height,language,safe].join('-');
      if(!baseline){
        assert(gap>=24&&gap<=54,'Calendar title must retain clearance and the approved approximately half-size gap');
        assert(geometry.profile.bottom<=geometry.title.top,'profile overlaps Calendar heading');
        if(before){const old=before.find(r=>r.key===key);assert(old,'missing spacing baseline');assert(Math.abs(gap/old.gap-.5)<=.08,'Calendar gap not reduced by approximately half');assert.deepEqual(geometry.profile,old.geometry.profile);for(const field of ['logo','artWidth','artHeight','artLeft','artTop','inset','position','opacity','filter'])assert.deepEqual(paint[field],old.paint[field],'protected artwork '+field);assert.deepEqual(geometry.bar,old.geometry.bar);assert.deepEqual(geometry.dock,old.geometry.dock);}
        assert.equal(await day('2026-11-11').getAttribute('data-start'),'false');
        assert(await day('2026-11-15').isEnabled());await day('2026-11-15').click();
        assert.equal(await page.locator('[data-calendar-selection]').getAttribute('data-selected-date'),'2026-11-15');
        assert.equal(await page.locator('[data-calendar-day-status]').isVisible(),false);assert.equal(await page.locator('[data-calendar-day-status]').textContent(),'');
        assert.equal(await page.locator('[data-calendar-add],[data-calendar-move],[data-calendar-delete]').count(),0);
        const receipt=await page.evaluate(()=>structuredClone(window.__nativeCalendarLab.tables.UserCalendarAction.find(r=>r.status==='PENDING')));
        const notice=page.locator('[data-calendar-feedback=failed]');
        await assertNormalCalendar(page);
        await refreshCalendar(page);await page.locator('[data-calendar-loading]').waitFor({state:'detached'});
        await refreshCalendar(page);await page.locator('[data-calendar-loading]').waitFor({state:'detached'});
        assert.equal(await writes(),0);assert.equal(await notice.count(),1);
        await page.getByRole('button',{name:language==='tr'?'Sonraki ay':'Next month',exact:true}).click();await day('2026-12-01').waitFor();await day('2026-12-01').click();
        await refreshCalendar(page);await page.locator('[data-calendar-loading]').waitFor({state:'detached'});assert.equal(await page.locator('[data-calendar-selection]').getAttribute('data-selected-date'),'2026-12-01');
        await page.locator('nav a:visible').first().click();await page.locator('[data-home-root]').waitFor();await page.locator('nav a:visible').nth(1).click();await day('2026-12-01').waitFor();assert.equal(await page.locator('[data-calendar-selection]').getAttribute('data-selected-date'),'2026-12-01');
        // Restore the CLI-only bootstrap URL to exercise an actual reload.
        await page.evaluate(url=>history.replaceState(history.state,'',url),fixtureUrl);
        await page.reload();await day('2026-11-11').waitFor();await insets();await day('2026-11-15').click();assert.equal(await writes(),0);
        assert.deepEqual(await page.evaluate(()=>window.__nativeCalendarLab.tables.UserCalendarAction.find(r=>r.status==='PENDING')),receipt);
        await assertNormalCalendar(page);
        if(width===360&&safe==='android'){
          await pullWithForegroundRefresh(page,'read');
          await page.locator('[data-calendar-loading]').waitFor({state:'detached'});
        }
        const callsBeforeRefresh=await page.evaluate(()=>window.__authFixture.calls.filter(c=>c.name==='calendar').length);
        await completeSyntheticReceipt(page);
        await refreshCalendar(page);
        await page.getByText(language==='tr'?'Kaydedildi':'Saved',{exact:true}).waitFor();
        assert.deepEqual(await page.evaluate(n=>window.__authFixture.calls.filter(c=>c.name==='calendar').slice(n).map(c=>c.action),callsBeforeRefresh),['read']);
        assert.equal(await writes(),0);assert.equal(await page.locator('[data-calendar-selection]').getAttribute('data-selected-date'),'2026-11-15');assert.equal(await day('2026-11-11').getAttribute('data-start'),'true');
        assert.equal(await notice.count(),0);await day('2026-11-27').click();await page.locator('[data-calendar-add]').click();await page.locator('[data-calendar-move]').waitFor();assert.equal(await writes(),1);
        await assertNormalCalendar(page);
        const measured=await inspectMobileSurface(page,true);assert(measured.scrollWidth<=width+1);assert.deepEqual(measured.small,[]);assert.deepEqual(measured.textOverflow,[]);assert.deepEqual(measured.contrastFailures,[]);
      }
      if(directory&&width===360&&language==='tr')await page.screenshot({path:path.join(directory,key+'.png'),fullPage:true});
      if(!baseline&&width===360&&safe==='android')await checkDeleteRefresh(page,language);
      if(!baseline&&width===390&&safe==='android')await checkRecoveryCooldown(page,fixtureUrl,language);
      assert.deepEqual(errors,[]);rows.push({key,width,height,language,safe,paint,geometry,gap,baseline,passed:baseline?undefined:true,scope:'LOCAL_SYNTHETIC_NOT_PHYSICAL'});
    }finally{await context.close();}
  }
  if(directory)await writeFile(path.join(directory,'execution.json'),JSON.stringify(rows,null,2));
  if(!baseline)console.log(JSON.stringify({calendarFeedback:await checkCalendarFeedback(browser,origin,directory?path.join(directory,'feedback-103'):undefined)}));
  return rows;
}