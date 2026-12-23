import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { artwork, loadAppBackdrop } from './checkAppBackdrop.mjs';
import { doubleText } from './mobileSurfaceMeasurements.mjs';

const closeTo = (value, expected, label) => assert(Math.abs(value - expected) < .5, `${label}: ${value} vs ${expected}`);

async function checkIntroLayout(page, scale) {
  await loadAppBackdrop(page);
  const result = await page.evaluate(() => {
    const intro = document.querySelector('[data-onboarding-intro]');
    const screen = intro.closest('main');
    const backdrop = document.querySelector('[data-app-backdrop]');
    const art = getComputedStyle(backdrop, '::before');
    const root = getComputedStyle(document.documentElement);
    const shell = getComputedStyle(screen.closest('.shinka-safe-content'));
    const title = screen.querySelector('h1').getBoundingClientRect();
    const cta = intro.querySelector('button');
    const button = cta.getBoundingClientRect();
    const viewport = window.visualViewport;
    const viewportBottom = (viewport?.offsetTop ?? 0) + (viewport?.height ?? innerHeight);
    const receivesInput = cta.contains(document.elementFromPoint(button.x + button.width / 2, button.y + button.height / 2));
    const rows = [...intro.querySelectorAll('[data-intro-row]')].map(row => {
      const text = row.querySelector('[data-intro-description]');
      const bounds = row.getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(text);
      const lines = new Set([...range.getClientRects()].map(rect => Math.round(rect.top))).size;
      const label = text.previousElementSibling.getBoundingClientRect();
      const description = text.getBoundingClientRect();
      return {
        id: row.dataset.introRow, lines, height: bounds.height, top: bounds.top, bottom: bounds.bottom,
        left: bounds.left, right: bounds.right,
        textGap: description.top - label.bottom,
        textFits: description.bottom <= bounds.bottom && description.right <= bounds.right && text.scrollWidth <= text.clientWidth + 1,
        titleFont: parseFloat(getComputedStyle(text.previousElementSibling).fontSize),
        descriptionFont: parseFloat(getComputedStyle(text).fontSize),
      };
    });
    const bottomPadding = parseFloat(shell.paddingBottom);
    const safeTop = parseFloat(root.getPropertyValue('--safe-top')) || 0;
    const usableHeight = viewportBottom - screen.getBoundingClientRect().top - bottomPadding;
    return {
      width: innerWidth, height: innerHeight, scrollY, scrollHeight: document.documentElement.scrollHeight,
      safeTop, bottomPadding, viewportBottom, usableHeight, receivesInput, scrollWidth: document.documentElement.scrollWidth,
      safeLeft: parseFloat(root.getPropertyValue('--safe-left')) || 0,
      safeRight: parseFloat(root.getPropertyValue('--safe-right')) || 0, clientWidth: document.documentElement.clientWidth,
      artTop: parseFloat(art.top), artLeft: parseFloat(art.left)+(parseFloat(art.marginLeft)||0), artWidth: parseFloat(art.width), artHeight: parseFloat(art.height),
      opacity: getComputedStyle(backdrop).opacity, filter: art.filter,
      wash: getComputedStyle(backdrop, '::after').content,
      duplicateWordmark: [...screen.querySelectorAll('span')].some(span => span.textContent.trim() === 'Shinka'),
      counterPresent: !!screen.querySelector('p[data-onboarding-step]'),
      titleTop: title.top, headingGap: rows[0].top - title.bottom,
      introParagraph: !!intro.querySelector('p'),
      ctaTop: button.top, ctaBottom: button.bottom,
      ctaHeight: button.height, ctaDisabled: cta.disabled, rows,
    };
  });
  assert.equal(result.duplicateWordmark, false);
  assert.equal(result.counterPresent, false);
  assert.equal(result.artTop, result.safeTop);
  assert(Math.abs(result.artLeft+result.artWidth/2-(result.clientWidth+result.safeLeft-result.safeRight)/2)<1,'art centers in the safe viewport');
  assert.equal(result.opacity, '1');
  assert.equal(result.filter, 'none');
  assert.equal(result.wash, '""');
  assert(result.titleTop + result.scrollY >= result.artTop + result.artHeight * artwork.logoBottom / artwork.height + 4, 'title clears the original logo');
  assert.equal(result.rows.length, 3);
  assert(!result.introParagraph && result.scrollWidth <= result.width + 1, 'no intro paragraph or horizontal overflow');
  assert(result.ctaHeight >= 52 && !result.ctaDisabled, 'Begin keeps its primary touch target');
  const [first, second, third] = result.rows;
  assert(result.headingGap >= 5.5 && result.rows.every(row => row.textFits && row.textGap >= 1.5));
  for (const row of [second, third]) {
    closeTo(row.height, first.height, 'equal height');
    closeTo(row.left, first.left, 'common left edge');
    closeTo(row.right, first.right, 'common right edge');
  }
  closeTo(second.top - first.bottom, third.top - second.bottom, 'equal card gaps');
  if (scale === 1 && result.width < result.height) {
    assert(result.scrollY === 0 && result.scrollHeight <= result.height + 1, 'intro fits at first paint');
    assert(result.ctaTop > third.bottom && result.ctaBottom <= result.viewportBottom - result.bottomPadding + 1 && result.receivesInput, 'Begin is unobstructed inside the initial safe viewport');
    const extraCtaGap = (result.ctaTop - third.bottom) - (third.top - second.bottom);
    assert(extraCtaGap >= -.5 && extraCtaGap <= 16.5, 'only the gap below the cards grows');
    if (result.usableHeight >= 425) closeTo(extraCtaGap, 16, 'extra space before Begin');
    assert(result.rows.every(row => row.titleFont === 20 && Math.abs(row.descriptionFont - 13.6) < .1), 'card type is unchanged');
    if (result.usableHeight >= 425 && result.rows.every(row => row.lines === 1)) closeTo(first.height, 68, 'roomy one-line card height');
  }
  if (scale === 2) {
    assert(result.rows.every(row => row.descriptionFont >= 27.1), 'descriptions scale with text enlargement');
    assert(result.ctaBottom + result.scrollY <= result.scrollHeight + 1, 'Begin remains reachable with enlarged text');
  }
  return result;
}

export async function checkSignInLayout(page, scale = 1) {
  const result = await page.evaluate(() => {
    const panel = document.querySelector('[data-auth-shell]');
    const age = panel?.querySelector('#age-declaration'), terms = panel?.querySelector('#terms-declaration');
    if (!(age instanceof HTMLInputElement) || !(terms instanceof HTMLInputElement) || !age.labels.length || !terms.labels.length) return null;
    const main = panel.closest('main');
    const viewport = window.visualViewport;
    const providers = [...panel.querySelectorAll('[data-provider]')];
    const shell = getComputedStyle(panel.closest('.shinka-safe-content'));
    const privacy = panel.querySelector('.shinka-privacy-information');
    const heading = main.querySelector('h1');
    const title = heading.getBoundingClientRect();
    const privacyBox = privacy.getBoundingClientRect();
    const controls = [age.labels[0], terms.labels[0], ...providers, privacy.querySelector('a')].map(element => {
      const rect = element.getBoundingClientRect();
      const css = getComputedStyle(element);
      const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
      return {
        top: rect.top, bottom: rect.bottom, left: rect.left, right: rect.right, height: rect.height,
        visible: css.display !== 'none' && css.visibility === 'visible' &&
          (element.checkVisibility?.({ checkOpacity: true, checkVisibilityCSS: true }) ?? true),
        receivesInput: element.contains(hit),
      };
    });
    return {
      state: main?.dataset.onboardingState,
      step: panel.closest('.shinka-onboarding')?.querySelector('p[data-onboarding-step]')?.dataset.onboardingStep,
      buildMarker: main?.dataset.shinkaBuild ?? null,
      providers: providers.map(element => element.dataset.provider),
      unchecked: !age.checked && !terms.checked,
      actionableDeclarations: !age.disabled && !terms.disabled,
      providersDisabled: providers.every(element => element instanceof HTMLButtonElement && element.disabled),
      policyFailed: !!panel.querySelector('[data-policy-error]'),
      controls, scrollY, privacyBottom: privacyBox.bottom, privacyLeft: privacyBox.left,
      privacyAlign: getComputedStyle(privacy).textAlign,
      titleTop: title.top + scrollY, titleAlign: getComputedStyle(heading).textAlign,
      headingGap: controls[0].top - title.bottom,
      width: viewport?.width ?? innerWidth, height: viewport?.height ?? innerHeight,
      viewportLeft: viewport?.offsetLeft ?? 0, viewportTop: viewport?.offsetTop ?? 0,
      scrollHeight: document.documentElement.scrollHeight,
      paddingTop: parseFloat(shell.paddingTop), paddingBottom: parseFloat(shell.paddingBottom),
      artworkSpacer: !!main?.querySelector('.shinka-onboarding-art-space'),
    };
  });
  assert(result, 'sign-in renders a labelled 18+ checkbox');
  assert.equal(result.state, 'UNAUTHENTICATED_SIGN_IN');
  assert.equal(result.step, '2');
  assert.deepEqual(result.providers, ['apple', 'google']);
  assert(result.unchecked && result.actionableDeclarations && result.providersDisabled, 'both declarations start unchecked and providers remain disabled');
  assert(result.controls.every(control => control.visible && control.height >= 44), 'visible controls and Privacy link retain their touch targets');
  assert(!result.artworkSpacer, 'the shared logo clearance replaces the empty ON-02 artwork slot');
  const [age, terms, apple, google] = result.controls;
  assert.equal(result.titleAlign, 'center', 'Welcome heading is centered');
  assert.equal(result.privacyAlign, 'left', 'Privacy text is left-aligned');
  closeTo(result.privacyLeft, apple.left, 'Privacy starts on the provider column');
  const declarationGap = terms.top - age.bottom;
  assert(declarationGap >= 3.5 && declarationGap <= 8.5, 'declarations retain balanced spacing');
  if (!result.policyFailed) {
    const providerGap = google.top - apple.bottom;
    assert(apple.top - terms.bottom >= providerGap + 5.5, 'the provider group is separated from the declarations');
  }
  assert(result.privacyBottom + result.scrollY + result.paddingBottom <= result.scrollHeight + 1, 'Privacy remains reachable above the bottom safe padding');
  if (scale === 1 && result.width < result.height) {
    const { viewportTop, viewportLeft, width, height } = result;
    assert.equal(result.scrollY, 0, 'Welcome opens at the top of the document');
    if (!result.policyFailed && height >= 500 && width >= 320 && (result.paddingBottom <= 24 || height >= 568)) {
      assert(result.privacyBottom <= viewportTop + height - result.paddingBottom + 1, 'Privacy and the controls above it fit before the bottom safe area');
    }
    for (const control of result.controls) {
      assert(control.top >= viewportTop + result.paddingTop - 1 &&
        control.bottom + result.scrollY <= result.scrollHeight - result.paddingBottom + 1 &&
        control.left >= viewportLeft - 1 && control.right <= viewportLeft + width + 1,
      'confirmation and provider actions remain inside the scrollable safe document');
      if(control.bottom<=viewportTop+height)assert(control.receivesInput, 'no overlapping or clipped layer covers visible sign-in controls');
    }
  }
  return result;
}

function verifyEntrySpacing(intro, signIn) {
  closeTo(signIn.titleTop, intro.titleTop, 'logo-to-heading clearance matches ON-01');
  closeTo(signIn.headingGap, intro.headingGap, 'first declaration matches the first card gap');
}

// Real App + Onboarding + bundled backdrop together. SDK transport is synthetic.
// Public fonts load only for an explicit visual capture.
export async function checkOnboardingLayers(browser, origin, directory) {
  const fontCss = (await readFile('index.html','utf8')).match(/href="(https:\/\/fonts.googleapis.com\/css2[^\"]+)"/)[1];
  const assets = new Map(), results = [];
  if (directory) await mkdir(directory,{recursive:true});
  const shortHeight = 500;
  const sizes = [...[320,360,390,430].map(width=>[width,shortHeight]),[320,568],[320,640],[360,640],[390,844],[430,932],[768,1024],[844,390],[1280,900]];
  for (const language of ['tr','en']) for (const [width,height] of sizes) for (const scale of [1,2]) {
    const context = await browser.newContext({locale:language==='tr'?'tr-TR':'en-US',viewport:{width,height},colorScheme:'dark'});
    const page = await context.newPage(), errors = [];
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',async route=>{
      const url = new URL(route.request().url());
      if (url.origin === origin) return route.continue();
      if (!directory || route.request().method()!=='GET' || !(url.href===fontCss || url.origin==='https://fonts.gstatic.com' && url.pathname.startsWith('/s/'))) return route.abort();
      if (!assets.has(url.href)) {
        const response = await route.fetch(); assert(response.ok(),`PUBLIC_ASSET_${response.status()}`);
        const body = await response.body();
        assets.set(url.href,{body,contentType:response.headers()['content-type'],sha256:createHash('sha256').update(body).digest('hex')});
      }
      const asset=assets.get(url.href); return route.fulfill({status:200,contentType:asset.contentType,body:asset.body});
    });
    const resetText = () => page.evaluate(() => {
      for (const element of document.querySelectorAll('[data-layer-font-size]')) {
        element.style.fontSize = element.dataset.layerFontSize;
        delete element.dataset.layerFontSize;
      }
    });
    const prepare = async () => {
      if (directory) {
        await page.evaluate(href=>{if(!document.querySelector('[data-layer-font]')){const link=document.createElement('link');link.rel='stylesheet';link.href=href;link.dataset.layerFont='true';document.head.append(link);}},fontCss);
        await page.waitForFunction(()=>document.querySelector('[data-layer-font]')?.sheet);
        await page.evaluate(()=>document.fonts.ready);
        await loadAppBackdrop(page);
      }
      if (scale === 2) {
        // Restore authored inline sizes when leaving a zoomed step.
        await page.evaluate(() => {
          for (const element of document.querySelectorAll('body *')) {
            if (element instanceof HTMLElement) element.dataset.layerFontSize = element.style.fontSize;
          }
        });
        await doubleText(page);
      }
    };
    const inspect = async () => page.evaluate(()=>{
      const box = el=>{if(!el)return null;const r=el.getBoundingClientRect();return {x:r.x,y:r.y+scrollY,width:r.width,height:r.height};};
      const bitmaps=[];
      // Check every element and both pseudo-elements: distinct URLs can contain
      // the same composition. SVG row/field icons are intentionally not bitmaps.
      for (const el of document.querySelectorAll('body *')) {
        if(el.tagName==='IMG')bitmaps.push({kind:'img',source:el.getAttribute('src')});
        for(const pseudo of [null,'::before','::after']){
          const css=getComputedStyle(el,pseudo);
          if(css.backgroundImage.includes('url('))bitmaps.push({kind:pseudo||'background',source:css.backgroundImage});
        }
      }
      const main=document.querySelector('main[data-onboarding-state]');
      const layer=document.querySelector('[data-app-backdrop]'),css=getComputedStyle(layer),art=getComputedStyle(layer,'::before');
      const progress=main.closest('.shinka-onboarding').querySelector('[data-onboarding-progress]'),card=main.querySelector('section');
      const safe=getComputedStyle(main.closest('.shinka-safe-content'));
      const root=getComputedStyle(document.documentElement);
      return {bitmaps,images:document.querySelectorAll('.shinka-onboarding img').length,layers:document.querySelectorAll('[data-app-backdrop]').length,
        background:{position:css.position,y:layer.getBoundingClientRect().y+scrollY,image:art.backgroundImage,repeat:art.backgroundRepeat,size:art.backgroundSize,mask:art.maskImage,
          top:parseFloat(art.top),left:parseFloat(art.left)+(parseFloat(art.marginLeft)||0),artWidth:parseFloat(art.width),artHeight:parseFloat(art.height),wash:getComputedStyle(layer,'::after').content,opacity:art.opacity,filter:art.filter},
        safeTop:parseFloat(root.getPropertyValue('--safe-top'))||0,safeLeft:parseFloat(root.getPropertyValue('--safe-left'))||0,
        safeRight:parseFloat(root.getPropertyValue('--safe-right'))||0,clientWidth:document.documentElement.clientWidth,
        contentLeft:parseFloat(safe.paddingLeft),contentRight:parseFloat(safe.paddingRight),
        light:!document.documentElement.classList.contains('dark'),width:innerWidth,height:innerHeight,scrollWidth:document.documentElement.scrollWidth,scrollY,maxScroll:document.documentElement.scrollHeight-innerHeight,
        title:box(main.querySelector('h1')),subtitle:box(main.querySelector('h1 + p')),card:box(card),
        progress:progress?{language:progress.closest('[lang]')?.lang,box:box(progress),arrow:box(progress.querySelector('[data-onboarding-back]')),counter:box(progress.querySelector('[data-onboarding-step]'))}:null,
        artworkSpacer:!!main.querySelector('.shinka-onboarding-art-space'),
        duplicateWordmark:[...main.querySelectorAll('span')].some(span=>span.textContent.trim()==='Shinka'),
        rowIcons:document.querySelectorAll('[data-intro-row] svg').length,
        controls:[...main.querySelectorAll('input,button,label')].map(el=>({key:el.id||el.getAttribute('aria-label')||el.textContent.trim(),inCard:card.contains(el),...box(el)}))};
    });
    const verify = value => {
      assert.equal(value.layers,1);assert.equal(value.images,0);assert.equal(value.bitmaps.length,2,'original artwork plus one masked correction');
      assert(value.bitmaps[0].source.includes(`${origin}/assets/shinka-background-`));
      assert(value.bitmaps[1].source.includes(`${origin}/assets/shinka-background-star-correction-`));assert(value.light,'onboarding remains light under dark OS');
      assert.equal(value.background.position,'absolute');assert.equal(value.background.y,0);
      assert.equal(value.background.size,'contain');assert.equal(value.background.repeat,'no-repeat');
      assert.equal(value.background.top,value.safeTop);
      assert(Math.abs(value.background.left+value.background.artWidth/2-(value.clientWidth+value.safeLeft-value.safeRight)/2)<1,'art centers in the safe viewport');
      assert.equal(value.background.opacity,'1');
      assert.equal(value.background.filter,'none');
      assert.equal(value.background.wash,'""');
      assert.equal(value.background.mask,'none');
      assert(Math.abs(value.background.artWidth*artwork.height/artwork.width-value.background.artHeight)<1,'contained art keeps its aspect ratio');
      assert(value.scrollWidth<=value.width+1,'no horizontal overflow');
      assert(!value.artworkSpacer&&!value.duplicateWordmark,'one original logo with no legacy spacer');
      const logoBottom=value.background.top+value.background.artHeight*artwork.logoBottom/artwork.height;
      assert(value.title.y>=logoBottom+4,'content clears the embedded logo');
      if(value.progress){
        const {box,arrow,counter}=value.progress;
        assert.equal(value.progress.language,language,'the progress row uses the onboarding language');
        const logoLeft=value.background.left+value.background.artWidth*artwork.logoLeft/artwork.width;
        assert(Math.abs(box.y-value.safeTop-8)<1&&Math.abs(arrow.x-Math.max(12,value.safeLeft))<1,'counter is in the upper-left safe area');
        assert(box.x+box.width<=logoLeft-4,'the progress row clears the centered logo');
        assert(arrow.width>=44&&arrow.height>=44&&counter.x>=arrow.x+arrow.width,'arrow has a touch target and sits beside the counter');
        assert(Math.abs(counter.y+counter.height/2-arrow.y-arrow.height/2)<1,'counter and Back share one row');
        assert(value.title.y>=box.y+box.height-.5,`title follows the counter row at ${value.width}×${value.height} (title ${value.title.y}, row ends ${box.y+box.height})`);
      }
      const lastText=value.subtitle??value.title;
      assert(value.card.y>=lastText.y+lastText.height-.5,'form follows heading and copy');
      for(const control of value.controls.filter(control=>control.inCard)){
        assert(control.y>=value.card.y-.5&&control.x>=value.contentLeft-1&&control.x+control.width<=value.width-value.contentRight+1,'form controls stay inside the safe content area');
      }
    };
    const visit = async step => {
      if(step===1)await page.goto(`${origin}/?appFixture=1&sdkSession=anonymous`);
      if(step===2)await page.getByRole('button',{name:language==='tr'?'Başla':'Begin',exact:true}).click();
      if(step===3)await page.goto(`${origin}/?appFixture=1&sdkSession=user&language=${language}&onboardingState=AUTHENTICATED_NAME_REQUIRED`);
      if(step===4)await page.goto(`${origin}/?appFixture=1&sdkSession=user&language=${language}&onboardingVisual=1`);
      if(step===5)await page.getByRole('button',{name:language==='tr'?'Devam et':'Continue',exact:true}).click();
      if(step==='preparation')await page.goto(`${origin}/onboarding?appFixture=1&sdkSession=user&language=${language}&onboardingState=FIRST_SHINKA_DEPENDENCY&holdDaily=1`);
      const ready=step==='preparation'?'[data-onboarding-state="FIRST_SHINKA_DEPENDENCY"]':`[data-onboarding-step="${step}"]`;
      await page.locator(ready).waitFor();await prepare();
    };
    try {
      let introPaint, introLayout, safeIntroLayout;
      for(const step of height===shortHeight?[1,2]:[1,2,3,4,5,'preparation']) {
        await resetText();await visit(step);
        const checkLayout = step === 1 ? checkIntroLayout : step === 2 ? checkSignInLayout : null;
        const layout = checkLayout ? await checkLayout(page, scale) : null;
        let safeArea;
        const iosInset = language === 'tr' && width === 390;
        const androidInset = width === 360 && height === 640 && (step === 1 || step === 2);
        if (scale === 1 && (iosInset || androidInset)) {
          await page.evaluate(ios => {
            document.documentElement.style.setProperty('--safe-top', ios ? '47px' : '24px');
            document.documentElement.style.setProperty('--safe-bottom', ios ? '34px' : '24px');
            if (ios) document.documentElement.style.setProperty('--safe-left', '16px');
          }, iosInset);
          try {
            verify(await inspect());
            if(checkLayout) safeArea = await checkLayout(page, scale);
          } finally {
            await page.evaluate(() => {
              document.documentElement.style.removeProperty('--safe-top');
              document.documentElement.style.removeProperty('--safe-bottom');
              document.documentElement.style.removeProperty('--safe-left');
            });
          }
        }
        if (step === 1) {
          introLayout = layout;
          safeIntroLayout = safeArea;
        } else if (step === 2 && scale === 1) {
          verifyEntrySpacing(introLayout, layout);
          if (safeArea) verifyEntrySpacing(safeIntroLayout, safeArea);
        }
        const views=[];
        for(const [label,fraction] of [['top',0],['middle',0.5],['bottom',1]]) {
          await page.evaluate(f=>scrollTo({top:(document.documentElement.scrollHeight-innerHeight)*f,behavior:'instant'}),fraction);
          const value=await inspect();verify(value);if(step===1)assert.equal(value.rowIcons,3);
          views.push({label,...value});
          // Representative matched viewport captures; every matrix cell is measured.
          if(directory && (scale===1 && language==='tr'&&width===360 || language==='en'&&width===390 || scale===2 && language==='tr'&&width===320))await page.screenshot({path:path.join(directory,`on-${step}-${language}-${width}-${height}${scale===2?'-200':''}-${label}.png`)});
        }
        if(step===1)introPaint=views[0].background;
        else assert.deepEqual(views[0].background,introPaint,'the backdrop matches ON-01 at the same viewport');
        const first=views[0];
        assert.equal(Boolean(first.progress),step!==1&&step!=='preparation');
        const fieldId={3:'display_name',4:'birth_date',5:'period_start_date'}[step];
        if(fieldId&&scale===1&&width<height){
          const field=first.controls.find(control=>control.key===fieldId&&control.height>0);
          assert(field&&field.y+field.height<=height,'heading and first field fit on entry');
        }
        for(const value of views) {
          assert.deepEqual(value.background,views[0].background,'scroll keeps the art stable');
          assert(Math.abs(value.title.y-views[0].title.y)<1,'scroll does not move document layout');
        }
        if(step===3 || step===4) {
          const field=page.locator(step===3?'#display_name':'#birth_date');await field.focus();
          if(step===3)await field.fill('Ada');else {
            const initial = await field.evaluate(el => ({type:el.getAttribute('type'), before:el.value}));
            assert.equal(initial.type, 'date');
            await field.fill('1990-01-01');
            const focus = await field.evaluate(el => {
              const input = getComputedStyle(el), frame = getComputedStyle(el.closest('.shinka-framed-field'));
              return { inputOutline:input.outlineStyle, inputShadow:input.boxShadow,
                frameOutline:frame.outlineStyle, frameWidth:parseFloat(frame.outlineWidth),
                border:frame.borderStyle, nativePicker:el.getAttribute('type')==='date', value:el.value };
            });
            assert.equal(focus.inputOutline,'none');
            assert.equal(focus.inputShadow,'none');
            assert.equal(focus.frameOutline,'solid');
            assert(focus.frameWidth >= 2 && focus.border==='solid' && focus.nativePicker && focus.value==='1990-01-01');
          }
          await page.setViewportSize({width,height:Math.min(height,400)});verify(await inspect());
          await field.blur();await page.setViewportSize({width,height});verify(await inspect());
          if(step===4){
            const time=page.locator('#birth_time');await time.click();
            await page.locator('[name=hour]').selectOption('10');await page.locator('[name=minute]').selectOption('30');
            await page.locator('[data-time-set]').click();await page.locator('[data-time-dialog]').waitFor({state:'detached'});
            verify(await inspect());await time.blur();
          }
        }
        const back = page.locator('[data-onboarding-back]');
        if(step===2 || step===5) {
          await resetText();await back.click();await page.locator(`[data-onboarding-step="${step-1}"]`).waitFor();await prepare();verify(await inspect());
          if(step===2) {await page.getByRole('button',{name:language==='tr'?'Başla':'Begin',exact:true}).click();await page.locator('#age-declaration').waitFor();assert.equal(await page.locator('#display_name').count(),0);}
          if(step===5) {assert(await back.isDisabled());assert.equal(await page.locator('#birth_date').inputValue(),'1990-01-01');assert.equal(await page.locator('#birth_time').evaluate(el=>el.value),'10:30');}
        } else if(step===3||step===4) {
          assert(await back.isDisabled());
        } else {
          assert.equal(await back.count(),0);
        }
        results.push({language,width,height,textScale:scale,step,passed:true,views,
          ...(step===1?{intro:layout,safeAreaIntro:safeArea}:step===2?{signIn:layout,safeAreaSignIn:safeArea}:{}),
          keyboard:'FOCUS_AND_REDUCED_VIEWPORT_ONLY'});
      }
      await page.setViewportSize({width:height,height:width});verify(await inspect());
      await page.setViewportSize({width,height});verify(await inspect());
      assert.equal(errors.length,0);
    } finally { await context.close(); }
  }
  const receipt={scope:'LOCAL_REAL_APP_SYNTHETIC_SDK',publicAssets:directory?'LOADED':'BLOCKED_OFFLINE',physicalDevice:false,results,
    assets:[...assets].map(([url,a])=>({url,bytes:a.body.length,sha256:a.sha256}))};
  if(directory)await writeFile(path.join(directory,'layers.json'),JSON.stringify(receipt,null,2));
  return receipt;
}