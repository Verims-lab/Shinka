import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { loadAppBackdrop, readBackdrop } from './checkAppBackdrop.mjs';
import { assertNormalCalendar, completeSyntheticReceipt, refreshCalendar } from './testHarness/calendarPresentation.mjs';

// Actual App and native handler behind the CLI-only SDK fixture. All traffic
// stays on loopback; these observations are not hosted/device acceptance.
export async function checkCalendarFeedback(browser, origin, directory) {
  const rows=[];
  if(directory)await mkdir(directory,{recursive:true});
  for(const [width,height] of [[320,568],[360,740],[390,844],[430,932],[768,1024],[1280,900]])
    for(const language of ['tr','en'])for(const safe of width<500?['android','ios']:['desktop']){
      const context=await browser.newContext({viewport:{width,height},locale:language,hasTouch:true,reducedMotion:'reduce'});
      const page=await context.newPage(),errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
      try{
        const root=page.locator('[data-calendar-root]'),day=date=>page.locator('[data-calendar-date="'+date+'"]');
        await page.goto(origin+'/calendar?appFixture=1&sdkSession=admin&onboardingState=ACTIVE_EXISTING_USER&nativeCalendar=1&calendarRecovery090=1&language='+language);
        await day('2026-11-11').waitFor();await loadAppBackdrop(page);
        if(safe==='ios')await page.evaluate(()=>{document.documentElement.style.setProperty('--safe-top','24px');document.documentElement.style.setProperty('--safe-bottom','34px');dispatchEvent(new Event('resize'));});
        const paint=await readBackdrop(page);
        const chrome=()=>page.evaluate(()=>{
          const root=document.querySelector('[data-calendar-root]');
          const rect=(selector,documentTop)=>{const e=root.querySelector(selector),r=e.getBoundingClientRect();return{top:r.top+(documentTop?scrollY:0),right:r.right,bottom:r.bottom+(documentTop?scrollY:0),width:r.width,height:r.height};};
          return{profile:rect('[data-profile-trigger]',true),bar:rect('.shinka-product-nav',false),dock:rect('.shinka-nav-dock',false)};
        });
        const protectedChrome=await chrome();
        const start=await page.evaluate(()=>Date.now());await page.clock.install({time:new Date(start)});await page.clock.pauseAt(new Date(start+1000));
        await page.getByRole('button',{name:language==='tr'?'Önceki ay':'Previous month',exact:true}).click();
        await root.locator('[data-calendar-placeholder-date="2026-10-19"]').waitFor();
        assert.equal(await root.locator('[data-calendar-date],[data-calendar-start-marker],[data-predicted=true]').count(),0);
        await page.clock.fastForward(150);
        await day('2026-10-19').waitFor();await day('2026-10-19').click();
        await assertNormalCalendar(page);
        await completeSyntheticReceipt(page);
        await refreshCalendar(page);
        await root.locator('[data-calendar-feedback=success]').waitFor();
        await page.clock.fastForward(5001);
        const limited=width===360||width===390;
        await page.evaluate(limited=>{
          window.__authFixture.failOperation('calendar.read',{response:{status:limited?429:500,data:{
            error_code:limited?'RATE_LIMITED':'CALENDAR_READ_FAILED',
            ...(limited?{retry_after_ms:11000,retry_scope:'CALENDAR_BACKEND'}:{}),
            diagnostic:{code:limited?'RATE_LIMITED':'CALENDAR_READ_FAILED',httpStatus:limited?429:500,stage:'CALENDAR_SNAPSHOT'}
          }}});
        },limited);
        await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
        await page.locator('[data-calendar-stale]:not([data-calendar-loading])').waitFor();
        await assertNormalCalendar(page, true);
        assert.equal(await root.getAttribute('data-http-status'),limited?'429':'500');
        assert(await day('2026-10-19').isEnabled());
        assert.equal(await root.locator('[data-calendar-feedback=success],[data-calendar-blocked],[data-calendar-error],[data-calendar-feedback=limited]').count(),0);
        assert.equal((await root.locator('[data-refresh-control]').textContent()).trim(),'');
        assert(await page.locator('[data-calendar-add]').isDisabled());
        const receipts=await page.evaluate(()=>window.__nativeCalendarLab.tables.UserCalendarAction.map(r=>({id:r.action_id,status:r.status})));
        assert.deepEqual(receipts.map(r=>r.status),['APPLIED','APPLIED']);
        const calls=()=>page.evaluate(()=>window.__authFixture.calls.filter(c=>c.name==='calendar').map(c=>c.action));
        let trace=await calls();assert.equal(trace.filter(action=>action!=='read').length,0);
        if(limited){
          const cooldown=page.locator('[data-calendar-cooldown]');await cooldown.waitFor();const count=trace.length;
          await page.clock.fastForward(10999);await refreshCalendar(page);assert.equal((await calls()).length,count);
          await page.clock.fastForward(1);await cooldown.waitFor({state:'detached'});assert.equal((await calls()).length,count,'cooldown expiry dispatched IO');
        }
        await refreshCalendar(page);await page.locator('[data-calendar-add]:enabled').waitFor();
        assert.equal(await root.getAttribute('data-calendar-stale'),null);
        assert.equal(await root.locator('[data-calendar-feedback=success]').count(),0,'a refreshed view reannounced an old save');
        assert.equal(await page.locator('[data-calendar-selection]').getAttribute('data-selected-date'),'2026-10-19');
        await page.locator('[data-calendar-add]').click();
        const success=page.locator('[data-calendar-feedback=success]');await success.waitFor();
        assert.equal(await success.textContent(),language==='tr'?'Regl başlangıcı kaydedildi':'Period start saved');
        assert.equal(await success.getAttribute('role'),'status');
        const count=(await calls()).length;
        await page.clock.fastForward(3999);assert(await success.isVisible());
        await page.clock.fastForward(1);assert.equal(await success.count(),0);assert.equal((await calls()).length,count,'feedback expiry dispatched IO');
        assert(await page.evaluate(()=>window.__nativeCalendarLab.tables.UserPeriodRecord.length===3&&window.__nativeCalendarLab.tables.UserCalendarAction.every(r=>r.status==='APPLIED')));
        assert.deepEqual(await chrome(),protectedChrome,'profile/navigation geometry changed');
        const after=await readBackdrop(page);for(const field of ['logo','artWidth','artHeight','artLeft','artTop','inset','position','opacity','filter'])assert.deepEqual(after[field],paint[field],'protected artwork '+field);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1));
        if(directory&&width===360&&language==='tr')await page.screenshot({path:path.join(directory,safe+'.png'),fullPage:true});
        await assertNormalCalendar(page);
        assert.deepEqual(errors,[]);
        rows.push({width,height,language,safe,readFailure:limited?429:500,passed:true,scope:'LOCAL_SYNTHETIC_NOT_PHYSICAL'});
      }finally{await context.close();}
    }
  if(directory)await writeFile(path.join(directory,'execution.json'),JSON.stringify(rows,null,2));
  return rows;
}