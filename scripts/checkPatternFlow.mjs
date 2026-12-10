import assert from 'node:assert/strict';
import { mkdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { backdropSelector, loadAppBackdrop } from './checkAppBackdrop.mjs';
export async function checkPatternFlow(page, origin, directory) {
  if (directory) await mkdir(directory, { recursive: true });
  const visualAssets = Boolean(directory && process.env.FOUNDATION_PATTERN_ASSETS === '1');
  const fontCss = (await readFile('index.html','utf8')).match(/href="(https:\/\/fonts.googleapis.com\/css2[^"]+)"/)[1];
  const publicAssets = route => {
    const url = new URL(route.request().url());
    const allowed = route.request().method() === 'GET' && (url.href===fontCss || url.origin === 'https://fonts.gstatic.com' && url.pathname.startsWith('/s/'));
    return allowed ? route.continue() : route.fallback();
  };
  if (visualAssets) await page.route('**/*', publicAssets);
  const results = [];
  for (const width of [320,360,390,430,844]) for (const language of ['tr','en']) for (const theme of ['light','dark']) {
    await page.setViewportSize({width,height:width===844?390:900});
    await page.goto(`${origin}/pattern?appFixture=1&themeFixture=1&sdkSession=admin&onboardingState=ACTIVE_EXISTING_USER&language=${language}&theme=${theme}`);
    await page.waitForSelector('[data-theme-id]');
    assert.equal(await page.evaluate(()=>document.documentElement.classList.contains('dark')),theme==='dark');await page.waitForSelector('[data-lunar-node]');
    assert.equal(await page.locator('nav a[aria-current="page"]').getAttribute('href'),`/pattern?lang=${language}`);
    if (visualAssets) {
      await page.evaluate(href=>{const link=document.createElement('link');link.rel='stylesheet';link.href=href;link.dataset.patternFont='true';document.head.append(link);},fontCss);
      await page.waitForFunction(()=>document.querySelector('link[data-pattern-font]')?.sheet);
      await page.evaluate(()=>document.fonts.ready);
      await loadAppBackdrop(page);
    }
    for (const scale of [1,2]) {
      if(scale===2)await page.evaluate(()=>{const sizes=[...document.querySelectorAll('[data-lunar-layout],[data-pattern-root] h1,[data-pattern-root] h2,[data-pattern-root] h3,[data-pattern-root] p,[data-pattern-root] li,[data-pattern-root] time,[data-pattern-root] button,[data-pattern-root] a,[data-pattern-root] span,[data-pattern-root] dt,[data-pattern-root] dd')].map(el=>({el,size:parseFloat(getComputedStyle(el).fontSize)}));for(const {el,size} of sizes)el.style.fontSize=`${size*2}px`;});
      const geometry=await page.evaluate(()=>{
        const rect=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width};};
        const layout=document.querySelector('[data-lunar-layout]'), windowBox=layout.parentElement;
        const slots=[...layout.querySelectorAll('[data-lunar-node]')];
        const dates=slots.map(el=>rect(el.querySelector('time'))), icons=slots.map(el=>rect(el.querySelector('svg')));
        const labelLines=slots.map(slot=>{
          const range=document.createRange();range.selectNodeContents(slot.querySelector('.lunar-phase'));
          return [...range.getClientRects()];
        });
        return {width:innerWidth,scroll:document.documentElement.scrollWidth,layout:rect(layout),windowBox:rect(windowBox),
          scrollWidth:windowBox.scrollWidth,slots:slots.map(rect),dates,icons,
          lines:labelLines.map(lines=>new Set(lines.map(row=>Math.round(row.top))).size),
          labelsInSlots:labelLines.every((lines,i)=>{const slot=rect(slots[i]);return lines.every(line=>line.left>=slot.left-1 && line.right<=slot.right+1);}),
          textFits:[...layout.querySelectorAll('time,.lunar-phase')].every(el=>el.scrollWidth<=el.clientWidth+1)};
      });
      if(directory)await page.screenshot({path:path.join(directory,`pattern-${width}-${language}-${theme}-${scale}x.png`),fullPage:true});
      const center=r=>(r.left+r.right)/2;
      assert(geometry.scroll<=width+1 && geometry.windowBox.left>=0 && geometry.windowBox.right<=width && geometry.textFits && geometry.slots.length===4 && geometry.scrollWidth<=geometry.windowBox.width+1,JSON.stringify({width,language,theme,scale,geometry}));
      assert(geometry.labelsInSlots && geometry.slots.every((r,i)=>r.left>=geometry.layout.left-1 && r.right<=geometry.layout.right+1 && (!i || r.left>=geometry.slots[i-1].right)), 'phase slots or label text overlap');
      assert(geometry.icons.every((r,i)=>Math.abs(r.top-geometry.icons[0].top)<=1 && Math.abs(center(r)-center(geometry.dates[i]))<=1),'icons uneven or misaligned dates');
      if (scale===1) assert(geometry.lines.every(n=>n<=2) && geometry.dates.every(r=>Math.abs(r.top-geometry.dates[0].top)<=1),JSON.stringify({width,language,geometry}));
      assert.equal(await page.locator('[data-lunar-halo]').count(),1);
      assert.equal(await page.locator('[data-theme-id]').count(),1);
      assert.equal(await page.locator(backdropSelector).count(),1);
      // At 200% the dock can grow in this frame. Measure the last reachable
      // content after its ResizeObserver has reserved the new height.
      await page.waitForFunction(()=>{
        const space=document.querySelector('[data-pattern-root] .shinka-nav-safe-area');
        const nav=space.querySelector('.shinka-product-nav').getBoundingClientRect();
        return Math.abs(space.getBoundingClientRect().height-(document.documentElement.clientHeight-nav.top))<=1;
      });
      const clearance=await page.locator('[data-lunar-layout]').evaluate(layout=>{
        window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'});
        const bottom=layout.getBoundingClientRect().bottom;
        const nav=layout.closest('[data-pattern-root]').querySelector('.shinka-product-nav').getBoundingClientRect();
        return {bottom,navTop:nav.top,scrollY,scrollHeight:document.documentElement.scrollHeight};
      });
      assert(clearance.bottom<=clearance.navTop+1, JSON.stringify({width,language,theme,scale,clearance}));
      results.push({scenario:`pattern-${width}-${language}-${theme}-${scale}x`,passed:true,geometry,clearance,publicAssets:visualAssets?'LOADED':'BLOCKED_BY_FIXTURE',scope:'LOCAL_BROWSER_SYNTHETIC'});
    }
    assert.equal(await page.evaluate(()=>window.__sdkLabCalls.filter(c=>c.name==='dailyMessage').length),0);
    assert(await page.evaluate(()=>window.__patternLab.state.calls.every(c=>c.method==='filter')));
    await page.locator('nav a:visible').nth(1).click();await page.waitForSelector('[data-calendar-root]');
    await page.locator('nav a:visible').nth(2).click();await page.waitForSelector('[data-pattern-root]');
  }
  for(const session of ['anonymous','user']) {
    await page.goto(`${origin}/pattern?appFixture=1&sdkSession=${session}`);
    await page.waitForSelector('[data-onboarding-state]');
    assert.equal(await page.locator('[data-pattern-root]').count(),0);
    assert.equal(await page.evaluate(()=>window.__sdkLabCalls.filter(c=>c.name==='pattern').length),0);
    results.push({scenario:`pattern-route-${session}-incomplete-denied`,passed:true,scope:'LOCAL_BROWSER_SYNTHETIC'});
  }
  results.push(...await checkPatternFailureGeometry(page, origin));
  if (visualAssets) await page.unroute('**/*', publicAssets);
  return results;
}

async function checkPatternFailureGeometry(page, origin) {
  const results = [];
  const scenarios = [
    { width: 320, height: 568, inset: 0, language: 'en', both: false },
    { width: 360, height: 640, inset: 34, language: 'tr', both: true },
    { width: 390, height: 640, inset: 0, language: 'en', both: true },
    { width: 430, height: 932, inset: 34, language: 'tr', both: false },
    { width: 740, height: 320, inset: 34, language: 'en', both: false, largeText: true },
  ];
  for (const { width, height, inset, language, both, largeText } of scenarios) {
    await page.setViewportSize({ width, height });
    await page.goto(origin + '/?appFixture=1&sdkSession=user&onboardingState=ACTIVE_EXISTING_USER&language=' + language);
    const tab = page.locator('nav:visible a[href^="/pattern?"]');
    await tab.waitFor();
    await page.evaluate(({ inset, both }) => {
      document.documentElement.style.setProperty('--safe-bottom', inset + 'px');
      window.dispatchEvent(new Event('resize'));
      const fail = section => window.__authFixture.failOperation('pattern.' + section, {
        response: { status: 503, data: { error_code: 'PATTERN_READ_FAILED', retry_scope: 'PATTERN_BACKEND' } },
      });
      fail('lunar');
      if (both) fail('themes');
    }, { inset, both });
    await tab.click();
    const pattern = page.locator('[data-pattern-root]');
    const lunar = pattern.locator('[data-pattern-section=lunar]');
    const retry = lunar.getByRole('button', { name: language === 'tr' ? 'Tekrar dene' : 'Try again', exact: true });
    await retry.waitFor();
    if (both) await pattern.locator('[data-pattern-section=themes] [role=alert]').waitFor();
    else await pattern.locator('[data-theme-id]').waitFor();
    if (largeText) {
      await pattern.locator('[role=alert] :is(p,button)').evaluateAll(nodes => {
        for (const node of nodes) node.style.fontSize = parseFloat(getComputedStyle(node).fontSize) * 2 + 'px';
      });
    }
    const measure = () => retry.evaluate(button => {
      const r = button.getBoundingClientRect();
      const bar = button.closest('[data-pattern-root]').querySelector('.shinka-product-nav').getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      return { bottom: r.bottom, navTop: bar.top, height: r.height, hit: button.contains(hit),
        fits: document.documentElement.scrollWidth <= innerWidth + 1 };
    });
    const initial = await measure();
    if (both) assert(initial.bottom <= initial.navTop + 1 && initial.hit, JSON.stringify({ width, initial }));
    await retry.evaluate(button => button.scrollIntoView({ block: 'end', behavior: 'instant' }));
    const reachable = await measure();
    assert(reachable.bottom <= reachable.navTop + 1 && reachable.hit && reachable.fits && reachable.height >= 44,
      JSON.stringify({ width, initial, reachable }));
    await retry.click();
    await lunar.locator('[data-lunar-node]').first().waitFor();
    assert.equal(await lunar.getByRole('alert').count(), 0);
    assert.equal(await pattern.locator('[data-pattern-section=themes] [role=alert]').count(), both ? 1 : 0);
    assert.deepEqual(await page.evaluate(() => {
      const calls = window.__sdkLabCalls.filter(call => call.name === 'pattern');
      return calls.map(call => call.action).sort();
    }), ['lunar', 'lunar', 'themes']);
    assert(await page.evaluate(() => window.__patternLab.state.calls.every(call => call.method === 'filter')));
    results.push({ scenario: 'pattern-retry-placement-' + width, passed: true, initial, reachable, scope: 'LOCAL_BROWSER_SYNTHETIC' });
  }
  return results;
}
