import { assertNormalCalendar } from './testHarness/calendarPresentation.mjs';
import assert from 'node:assert/strict';
import { checkCalendarMonthRecovery } from './checkCalendarMonthRecovery.mjs';
import { checkCalendarCache } from './checkCalendarCache.mjs';
import { FIRST_CONTENT_SOURCE } from '../base44/shared/firstContentSource.js';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

export async function checkCalendarFlow(page, origin, directory) {
  if (directory) await mkdir(directory, { recursive: true });
  const results = [];
  for (const width of [360, 1280]) for (const language of ['en','tr']) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto(`${origin}/calendar?appFixture=1&sdkSession=admin&onboardingState=ACTIVE_EXISTING_USER&language=${language}`);
    await page.waitForSelector('[data-calendar-date="2026-10-01"]');
    await page.locator('[data-calendar-date="2026-10-01"]').click();
    assert.equal(await page.evaluate(() => window.__authFixture.calls.filter(c=>c.name==='calendar'&&c.action!=='read').length),0);
    await page.locator('[data-calendar-date="2026-10-01"]').focus();
    await page.keyboard.press('ArrowRight');
    assert.equal(await page.evaluate(()=>document.activeElement?.getAttribute('data-calendar-date')),'2026-10-02');
    const geometry = await page.evaluate(() => ({ width: innerWidth, scrollWidth: document.documentElement.scrollWidth,
      days: [...document.querySelectorAll('[data-calendar-date]')].map(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height})),
      separateForm:!!document.querySelector('[data-calendar-root] form,input[type=date]'),
    }));
    assert(geometry.scrollWidth <= width + 1 && geometry.days.every(d=>d.width>=44&&d.height>=44));
    assert.equal(geometry.separateForm,false);
    if (directory) await page.screenshot({ path:path.join(directory,`calendar-${width}-${language}.png`),fullPage:true });
    const remove=page.locator('[data-calendar-delete]');
    await remove.click();
    await page.waitForSelector('dialog[open]');
    if (directory) await page.screenshot({path:path.join(directory,`calendar-delete-${width}-${language}.png`),fullPage:true});
    await page.locator('dialog').getByRole('button',{name:language==='tr'?'İptal':'Cancel',exact:true}).click();
    assert.equal(await page.evaluate(()=>window.__calendarLab.rows.user_period_record.length),1);
    const id = await page.evaluate(()=>window.__calendarLab.rows.user_period_record[0].id);
    await page.locator('[data-calendar-move]').click();
    await page.locator('[data-calendar-date="2026-10-02"]').click();
    await page.locator('[data-calendar-save]').click();
    await page.waitForFunction(id=>window.__calendarLab.rows.user_period_record[0].id===id&&window.__calendarLab.rows.user_period_record[0].period_start_date==='2026-10-02',id);
    await page.locator('[data-calendar-date="2026-10-02"][data-start="true"]').waitFor();
    assert.equal(await page.locator('[data-calendar-date="2026-10-01"]').getAttribute('data-start'), 'false');
    assert.equal(await page.locator('[data-calendar-start-marker]').count(), 1);
    assert.equal(await page.locator('[data-calendar-selection]').getAttribute('data-selected-date'), '2026-10-02');
    assert.equal(await page.locator('[data-calendar-day-status]').isVisible(), true);
    await remove.click();
    await page.locator('dialog').getByRole('button',{name:language==='tr'?'Regl başlangıcını sil':'Delete period start',exact:true}).click();
    await page.waitForFunction(()=>window.__calendarLab.rows.user_period_record.length===0);
    await page.waitForSelector('dialog',{state:'detached'});
    assert.equal(await page.evaluate(()=>window.__calendarLab.rows.user_cycle_phase_day.length),0);
    if (directory) await page.screenshot({path:path.join(directory,`calendar-empty-${width}-${language}.png`),fullPage:true});
    // Own this fixture; do not depend on checkDailyFlow having run first.
    await page.evaluate(pair=>{window.__dailyFixture={state:'ACTIVE_EXISTING_USER',persisted:true,profile:{display_name:'Synthetic Calendar'},daily:{id:'local-ui-daily',shinka_date:'2026-10-20',message_pair_id:'local-ui-pair',message_tr_snapshot:pair[2],suggestion_tr_snapshot:pair[3],message_en_snapshot:pair[4],suggestion_en_snapshot:pair[5]}};},FIRST_CONTENT_SOURCE.pairs[0]);
    await page.locator('nav a:visible').first().click();
    await page.waitForSelector('[data-home-root]');
    await page.waitForSelector('[data-daily-id="local-ui-daily"]');
    await page.locator('nav a:visible').nth(1).click();
    await page.waitForSelector('[data-calendar-date="2026-10-01"]');
    assert.equal(await page.evaluate(()=>window.__calendarLab.rows.user_period_record.length),0);
    results.push({scenario:`calendar-edit-cancel-last-delete-home-${width}-${language}`,passed:true,geometry,scope:'LOCAL_BROWSER_SYNTHETIC'});
  }
  for(const scenario of ['blocked','consent']) {
    await page.setViewportSize({width:360,height:740});
    await page.goto(`${origin}/calendar?appFixture=1&sdkSession=admin&onboardingState=ACTIVE_EXISTING_USER&language=tr&calendarScenario=${scenario}`);
    await page.waitForSelector('[data-calendar-date="2026-10-01"]');
    await page.locator('[data-calendar-date="2026-10-20"]').click();
    if(scenario==='blocked') assert(await page.locator('[data-calendar-add]').isDisabled());
    else { assert(!(await page.locator('input[type=checkbox]').isChecked()));assert(await page.locator('[data-calendar-add]').isDisabled()); }
    if(directory)await page.screenshot({path:path.join(directory,`calendar-${scenario}-360-tr.png`),fullPage:true});
    results.push({scenario:`calendar-${scenario}`,passed:true,scope:'LOCAL_BROWSER_SYNTHETIC'});
  }
  for (const language of ['tr', 'en']) {
    await page.goto(`${origin}/calendar?appFixture=1&sdkSession=admin&onboardingState=ACTIVE_EXISTING_USER&language=${language}&calendarScenario=unsupported`);
    await page.waitForSelector('[data-calendar-estimate-unavailable]');
    assert.equal(await page.locator('[data-calendar-estimate-unavailable]').getAttribute('role'), 'status');
    await page.locator('[data-calendar-date="2026-10-01"]').click();
    assert.equal(await page.locator('[data-calendar-add]').isDisabled(), false);
    assert.equal(await page.evaluate(() => window.__calendarLab.rows.user_cycle_phase_day.length), 0);
    assert.equal(await page.evaluate(() => window.__calendarLab.rows.user_cycle_prediction.length), 0);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
    if (directory) await page.screenshot({ path: path.join(directory, `calendar-unsupported-360-${language}.png`), fullPage: true });
    results.push({ scenario: `calendar-unsupported-${language}`, passed: true, scope: 'LOCAL_BROWSER_SYNTHETIC' });
  }
  return [...results, ...await checkMonthNavigation(page, origin), ...await checkCalendarMonthRecovery(page, origin), ...await checkCalendarCache(page, origin)];
}

// Real retained tabs and Calendar controller; the fixture is transport-only.
// Native same-action persistence is separately exercised by CU08/RC/NA fixtures.
export async function checkCalendarContinuity(page, origin) {
  const rows=[];
  await page.setViewportSize({width:390,height:700});
  for(const language of ['tr','en']) {
    await page.goto(`${origin}/calendar?appFixture=1&sdkSession=admin&onboardingState=ACTIVE_EXISTING_USER&language=${language}`);
    await page.locator('[data-calendar-date="2026-10-01"]').waitFor();
    await page.locator('[data-calendar-date="2026-10-01"]').click();await page.locator('[data-calendar-move]').click();
    await page.getByRole('button',{name:language==='tr'?'Önceki ay':'Previous month',exact:true}).click();
    await page.locator('[data-calendar-date="2026-09-01"]').waitFor();
    await page.locator('[data-calendar-date="2026-09-01"]').click();await page.locator('[data-calendar-selection][data-selected-date="2026-09-01"]').waitFor();
    const target=await page.evaluate(()=>{const y=Math.min(300,document.documentElement.scrollHeight-innerHeight);window.scrollTo({top:y,behavior:'instant'});return y;});
    assert(target>0,'Calendar fixture is not scrollable');await page.waitForFunction(y=>Math.abs(scrollY-y)<=1,target);
    const scroll=await page.evaluate(()=>scrollY);
    await page.locator('nav a:visible').nth(2).click();await page.locator('[data-lunar-timeline]').waitFor();
    await page.locator('nav a:visible').nth(1).click();await page.locator('[data-calendar-selection][data-selected-date="2026-09-01"]:visible').waitFor();
    await page.waitForFunction(y=>Math.abs(scrollY-y)<=1,scroll);
    assert.equal(await page.locator('[data-calendar-date][data-draft]').getAttribute('data-calendar-date'),'2026-09-01');
    assert.equal(await page.locator('[data-calendar-date="2026-09-01"]:visible').count(),1);
    const writes=()=>page.evaluate(()=>window.__authFixture.calls.filter(c=>c.name==='calendar'&&c.action!=='read').length);
    assert.equal(await writes(),0);
    await page.evaluate(()=>{window.__authFixture.holdOperation('calendar.edit');window.__calendarLab.fault('lostResponse');});
    await page.locator('[data-calendar-save]').click();await page.locator('[data-calendar-feedback="pending"]').waitFor();
    await assertNormalCalendar(page);assert.equal(await page.locator('[data-calendar-save],[data-calendar-move],[data-calendar-delete]').count(),0);
    assert.equal(await page.evaluate(()=>window.__calendarLab.rows.user_period_record.length),1);
    await page.locator('nav a:visible').nth(2).click();await page.locator('[data-pattern-root]:visible').waitFor();
    await page.locator('nav a:visible').nth(1).click();await page.locator('[data-calendar-feedback="pending"]:visible').waitFor();assert.equal(await writes(),1);
    // Read-only tab return coalesces during an in-flight edit.
    await page.locator('[data-calendar-root] [data-refresh-control][aria-busy=false]').waitFor({state:'attached'});
    // A lost edit reply with a readable APPLIED receipt is confirmed automatically.
    // Hold that read to assert the pending UI before allowing a success message.
    const offset=await page.evaluate(()=>{
      window.__authFixture.holdOperation('calendar.read');
      window.__authFixture.releaseOperation('calendar.edit');
      return window.__authFixture.calls.length;
    });
    await page.waitForFunction(n=>window.__authFixture.calls.slice(n).some(c=>c.name==='calendar'&&c.action==='read'),offset);
    assert.equal(await page.locator('[data-calendar-feedback=pending]').count(),1);
    assert.equal(await page.locator('[data-calendar-feedback=failed],[data-calendar-retry-entry],[data-calendar-save]').count(),0);
    await assertNormalCalendar(page);assert.equal(await page.locator('[data-calendar-feedback]').count(),1);assert.equal(await page.locator('[data-calendar-date][data-draft]').count(),0);
    assert.equal(await page.locator('[data-calendar-selection]').getAttribute('data-selected-date'),'2026-09-01');
    assert.equal(await page.evaluate(()=>window.__calendarLab.rows.user_period_record.length),1);
    assert.equal(await page.getByText(language==='tr'?'Kaydedildi':'Saved',{exact:true}).count(),0);
    await page.evaluate(()=>window.__authFixture.releaseOperation('calendar.read'));
    await page.getByText(language==='tr'?'Kaydedildi':'Saved',{exact:true}).waitFor();
    assert.deepEqual(await page.evaluate(n=>window.__authFixture.calls.slice(n).filter(c=>c.name==='calendar').map(c=>c.action),offset),['read']);
    assert.equal(await page.locator('[data-calendar-date="2026-09-01"]').getAttribute('data-start'),'true');
    await page.evaluate(()=>window.__calendarLab.fault(null));
    assert.equal(await page.evaluate(()=>window.__calendarLab.rows.user_period_record.length),1);assert.equal(await writes(),1);
    await page.locator('[data-calendar-delete]').click();await page.locator('dialog[open]').waitFor();
    const before=page.url();await page.goBack();await page.locator('dialog').waitFor({state:'detached'});
    assert.equal(page.url(),before);assert.equal(await writes(),1);assert.equal(await page.locator('[data-calendar-selection]').getAttribute('data-selected-date'),'2026-09-01');
    rows.push({scenario:`calendar-scroll-month-draft-auto-readback-layer-back-${language}`,passed:true,scroll,scope:'LOCAL_REAL_APP_SYNTHETIC_PROTOCOL_TRANSPORT'});
  }
  return rows;
}
async function checkMonthNavigation(page, origin) {
  const results = [];
  for (const [width, language] of [[320,'tr'], [430,'en']]) {
    await page.setViewportSize({ width, height: 844 });
    await page.goto(origin+'/calendar?appFixture=1&sdkSession=user&onboardingState=ACTIVE_EXISTING_USER&nativeCalendar=1&calendarSingleMonth=1&language='+language);
    const root = page.locator('[data-calendar-root]');
    const nextLabel = language === 'tr' ? 'Sonraki ay' : 'Next month';
    const prevLabel = language === 'tr' ? 'Önceki ay' : 'Previous month';
    const next = page.getByRole('button', { name: nextLabel, exact: true });
    const prev = page.getByRole('button', { name: prevLabel, exact: true });
    const october = root.locator('[data-calendar-date="2026-10-01"][data-start=true]');
    await october.waitFor();
    const count = () => page.evaluate(() => window.__authFixture.calls.filter(c=>c.name==='calendar').length);
    const before = await count();
    const stored = await page.evaluate(()=>JSON.stringify(window.__nativeCalendarLab.tables.UserPeriodRecord));
    await page.evaluate(()=>window.__authFixture.holdOperation('calendar.read'));
    try {
      await next.click();
      await root.locator('[data-calendar-month="2026-11"]').waitFor();
      await page.waitForFunction(n=>window.__authFixture.calls.filter(c=>c.name==='calendar').length === n+1, before);
      assert.equal(await root.locator('[data-calendar-placeholder-date="2026-11-01"]').count(),1);
      assert.equal(await root.locator('[data-calendar-date],[data-calendar-start-marker],[data-predicted=true]').count(),0);
      assert(await prev.isEnabled() && await next.isEnabled());
      await next.evaluate(button=>{for(let i=0;i<5;i++)button.click();});
      await root.locator('[data-calendar-month="2027-04"]').waitFor();
      assert.equal(await count(),before+1);
      assert.equal(await root.locator('[data-calendar-placeholder-date="2027-04-01"]').count(),1);
      assert.equal(await root.locator('[data-calendar-view="loading"]').count(),1);
    } finally { await page.evaluate(()=>window.__authFixture.releaseOperation('calendar.read')); }
    await root.locator('[data-calendar-date="2027-04-01"]').waitFor();
    assert.equal(await count(),before+2);
    assert.equal(await root.locator('[data-calendar-month]').getAttribute('data-calendar-month'),'2027-04');
    await prev.evaluate(button=>{for(let i=0;i<6;i++)button.click();});
    await october.waitFor();
    assert.equal(await count(),before+3);
    assert.equal(await root.locator('[data-calendar-date="2026-10-29"][data-predicted=true]').count(),1);
    assert.equal(await page.evaluate(()=>JSON.stringify(window.__nativeCalendarLab.tables.UserPeriodRecord)),stored);
    assert.equal(await page.evaluate(()=>window.__authFixture.calls.filter(c=>c.name==='calendar'&&c.action!=='read').length),0);
    results.push({scenario:'calendar-immediate-month-browse-'+language,width,passed:true,scope:'LOCAL_REAL_APP_SYNTHETIC'});
  }
  return results;
}