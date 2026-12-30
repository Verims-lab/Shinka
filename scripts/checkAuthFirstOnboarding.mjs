import assert from 'node:assert/strict';
import { doubleText } from './mobileSurfaceMeasurements.mjs';
import { checkSignInLayout } from './checkOnboardingLayers.mjs';
import { BUILD_MARKER } from '../src/foundation/buildMarker.js';

// Actual App/AuthProvider/controller and real onboarding + daily handlers. Only
// transport/provider is isolated; no credential, hosted user or real OAuth.
export async function checkAuthFirstOnboarding(browser, origin) {
 const results=[];
 for(const language of ['tr','en'])for(const width of [360,390]) {
  const context=await browser.newContext({locale:language==='tr'?'tr-TR':'en-US',viewport:{width,height:844}}),page=await context.newPage();
  // Install before mounting. Replacing Date.now mid-request changes the hook dependency.
  if(width===390)await page.clock.install();
  await page.route('**/*',r=>new URL(r.request().url()).origin===origin?r.continue():r.abort());
  await page.addInitScript(() => {
   const attr = 'data-onboarding-state', selector = `[${attr}]`;
   const seen = [];
   window.__seenOnboarding = seen;
   const record = state => { if (state && !seen.includes(state)) seen.push(state); };
   new MutationObserver(changes => {
    for (const change of changes) {
     if (change.type === 'attributes') {
      record(change.oldValue);
      record(change.target.getAttribute(attr));
     } else {
      for (const node of change.addedNodes) {
       if (!(node instanceof Element)) continue;
       record(node.getAttribute(attr));
       for (const screen of node.querySelectorAll(selector)) record(screen.getAttribute(attr));
      }
     }
    }
   }).observe(document, { childList: true, subtree: true, attributes: true, attributeFilter: [attr], attributeOldValue: true });
  });
  const next=()=>page.getByRole('button',{name:language==='tr'?'Devam et':'Continue',exact:true});
  const back=page.locator('[data-onboarding-back]');
  const nameStep='AUTHENTICATED_NAME_REQUIRED', profileStep='AUTHENTICATED_PROFILE_REQUIRED';
  const cycleStep='AUTHENTICATED_CYCLE_STEP', preparation='FIRST_SHINKA_DEPENDENCY';
  const state=s=>page.locator(`[data-onboarding-state="${s}"]`).waitFor();
  const home=page.locator('[data-home-root] [data-daily-id]');
  const observed=()=>page.evaluate(()=>window.__seenOnboarding);
  const pending=async()=>{
   await page.waitForFunction(()=>window.__sdkLabCalls.some(c=>c.name==='onboarding'&&c.action==='hydrate'));
   assert.equal(await page.locator('[data-onboarding-state],[data-home-root]').count(),0,'progress must be verified before opening a screen');
  };
  const assertReadOnly=async()=>{
   assert.equal(await page.evaluate(()=>window.__sdkLabCalls.filter(c=>c.name==='onboarding'&&c.action!=='hydrate').length),0);
   assert.deepEqual(await page.evaluate(()=>window.__authFixture.providerCalls),[]);
  };
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  try {
   await page.goto(`${origin}/?appFixture=1&sdkSession=anonymous&termsFixture=1&authFirst=new&language=${language}`);
   await state('UNAUTHENTICATED_INTRO');await page.getByRole('button',{name:language==='tr'?'Başla':'Begin',exact:true}).click();await state('UNAUTHENTICATED_SIGN_IN');
   const welcome = await checkSignInLayout(page);
   assert.equal(welcome.buildMarker, BUILD_MARKER);
   const age=page.locator('#age-declaration');
   assert.equal(await page.locator('#display_name,#birth_date').count(),0);
   assert.equal(await page.evaluate(()=>window.__sdkLabCalls.filter(c=>c.name==='onboarding').length),0);
   const providerCalls = async () => {
    const calls = await page.evaluate(() => window.__authFixture.providerCalls);
    return calls.map(({provider,returnTo})=>{
     const url = new URL(returnTo,origin), receipt = url.searchParams.get('terms_intent');
     assert.equal(url.origin,origin);
     assert.match(receipt,/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/);
     assert.equal(url.pathname,'/auth-return/'+receipt);
     assert.deepEqual([...url.searchParams.keys()],['terms_intent']);
     return {provider,returnTo:'/auth-return/:receipt'};
    });
   };
   const providerButton = provider => page.locator(`[data-provider="${provider}"]`);
   for (const provider of welcome.providers) assert(await providerButton(provider).isDisabled());
   await age.check();
   for (const provider of welcome.providers) assert(await providerButton(provider).isDisabled());
   assert.deepEqual(await providerCalls(), [], 'age alone must not start OAuth');
   const expectedCalls = [];
   await page.locator('#terms-declaration').check();
   for (const provider of welcome.providers) {
    await providerButton(provider).click();
    await page.locator('[data-error-code="AUTH_PROVIDER_FAILED"]').waitFor();
    expectedCalls.push({ provider, returnTo: '/auth-return/:receipt' });
    assert.deepEqual(await providerCalls(), expectedCalls);
   }
   await page.evaluate(()=>window.__authFixture.providerMode('redirect'));
   await providerButton('google').click();expectedCalls.push({provider:'google',returnTo:'/auth-return/:receipt'});
   assert.deepEqual(await providerCalls(),expectedCalls);
   await page.evaluate(async()=>{
    const callback=new URL(window.__authFixture.providerCalls.at(-1).returnTo,location.origin);
    callback.searchParams.set('appFixture','1');
    history.pushState(history.state,'',callback);
    window.dispatchEvent(new PopStateEvent('popstate'));
    window.__authFixture.setSession('user');
    await window.__appAuth.checkAppState();
   });
   await state(nameStep);
   assert.equal(new URL(page.url()).pathname,'/login');
   assert(!new URL(page.url()).searchParams.has('terms_intent'));
   assert.equal(await page.evaluate(()=>window.__authFixture.termsEvents.length),1,'new account legal acceptance precedes name');
   await page.evaluate(()=>{window.__seenOnboarding.length=0;});
   await page.goBack();
   await page.waitForURL(url=>url.pathname==='/');
   await state(nameStep);
   assert(await back.isDisabled(),'no earlier authenticated step before name');
   assert.equal(await page.getByRole('button',{name:language==='tr'?'Çıkış yap':'Sign Out',exact:true}).count(),0);
   await doubleText(page);
   const name=page.getByRole('textbox',{name:language==='tr'?'Adın':'Name',exact:true});
   await name.fill('Shinka Ada');await next().click();await state(profileStep);
   await back.click();await state(nameStep);assert.equal(await name.inputValue(),'Shinka Ada');
   await name.fill('');
   await page.getByRole('button',{name:language==='tr'?'Belirtmek istemiyorum':'Prefer not to say',exact:true}).click();
   await state(profileStep);
   await page.locator('#birth_date').fill('1990-01-01');await next().click();await state(cycleStep);
   await back.click();await state(profileStep);
   assert(await back.isDisabled(),'saved NULL name must not reopen the name step');
   assert.equal(await page.locator('#birth_date').inputValue(),'1990-01-01');
   await next().click();await state(cycleStep);
   await page.evaluate(()=>window.__authFixture.holdOperation('dailyMessage'));
   const grant=width===390;
   if(grant){
    await page.locator('#period_start_date').fill('2026-10-18');await page.locator('#health_consent').check();
    await page.evaluate(()=>window.__authFixture.loseDailyReply());
    await page.locator('[data-onboarding-state] form button[type=submit]').click();
   }else await page.getByRole('button',{name:language==='tr'?'Şimdilik geç':'Skip for now',exact:true}).click();
   await state(preparation);
   assert.equal(await back.count(),0,'preparation must not send a signed-in user back to Welcome or cycle');
   if(grant){
    const start = await page.evaluate(()=>Date.now());

    await page.clock.pauseAt(new Date(start+1000));
   }
   await page.evaluate(()=>window.__authFixture.releaseOperation('dailyMessage'));
   if(grant){
    const temporary = page.locator('[data-home-root][data-daily-state=fallback]');
    await temporary.waitFor();
    const actions = () => page.evaluate(()=>window.__sdkLabCalls.filter(c=>c.name==='dailyMessage').map(c=>c.action));
    assert.equal(await home.count(),0);
    const savedId=await page.evaluate(()=>window.__authFirstLab.rows.user_daily_message[0].id);
    await page.clock.fastForward(299999);
    assert(await temporary.isVisible());
    assert.deepEqual(await actions(),['today']);
    await page.clock.fastForward(1);
    await page.clock.resume();
    await home.waitFor();
    assert.equal(await home.getAttribute('data-daily-id'),savedId);
    assert.deepEqual(await actions(),['today','existing']);
   }
   await home.waitFor();
   assert.deepEqual(await page.evaluate(()=>{
    const rows=window.__authFirstLab.rows;
    return [rows.user_profile[0].display_name,rows.user_period_record.length,rows.user_health_consent.length,rows.user_daily_message.length];
   }),[null,grant?1:0,grant?1:0,1]);
   await page.evaluate(async()=>{await window.__appAuth.checkAppState();});await home.waitFor();
   assert.deepEqual(await observed(),[nameStep,profileStep,cycleStep,preparation]);
   assert.deepEqual(await providerCalls(),expectedCalls);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),true);
   results.push({language,width,textScale:2,scenario:grant?'intro-oauth-accept-name-profile-health-grant-lost-reply-fallback-readback':'intro-oauth-accept-history-back-optional-name-cycle-skip-home-reopen',
    providerDispatch:expectedCalls,passed:true});

   const openVerified=(route,scenario)=>page.goto(`${origin}${route}?appFixture=1&sdkSession=user&authFirst=${scenario}&language=${language}&holdHydration=1${scenario==='preparation'?'&holdDaily=1':''}`);
   for(const [scenario,route,target] of [
    ['new','/onboarding',nameStep],
    ['partial','/login',profileStep],
    ['cycle','/',cycleStep],
    ['preparation','/login',preparation],
    ['complete','/onboarding',null],
    ['null-name','/login',null],
   ]) {
    await openVerified(route,scenario);
    for (const reopen of [false,true]) {
     if(reopen) await page.reload();
     await pending();
     await page.evaluate(()=>window.__authFixture.releaseHydration());
     if(target) await state(target); else await home.waitFor();
     assert.deepEqual(await observed(),target?[target]:[],'fresh admission must open only the verified step');
     if(target && target!==preparation) assert.equal(await back.isEnabled(),target===cycleStep);
     else assert.equal(await back.count(),0);
     await assertReadOnly();
    }
    results.push({language,width,scenario:`${scenario}-held-hydrate-and-reload`,passed:true});
   }

   for(const retryScenario of ['cycle','complete']){
    await openVerified('/login',retryScenario);
    await pending();
    await page.evaluate(()=>{
     window.__authFixture.overrideNextHydration({state:'ACTIVE_EXISTING_USER',completionReady:true,
      profile:null,preferences:{timezone:'UTC',language_code:'en'},today:'2026-10-20'});
     window.__authFixture.releaseHydration();
    });
    await page.locator('[data-onboarding-error=ONBOARDING_READBACK_CONFLICT]').waitFor();
    assert.equal(await page.getByText('ONBOARDING_READBACK_CONFLICT',{exact:true}).count(),0);
    assert.deepEqual(await observed(),[]);
    assert.equal(await page.locator('[data-home-root]').count(),0);
    const retry=page.getByRole('button',{name:/Retry|Tekrar dene/i});
    await page.evaluate(()=>window.__authFixture.failOperation('onboarding.hydrate'));
    await retry.click();
    await page.locator('[data-onboarding-error=ONBOARDING_OPERATION_FAILED]').waitFor();
    assert.equal(await page.getByText('ONBOARDING_OPERATION_FAILED',{exact:true}).count(),0);
    assert.deepEqual(await observed(),[]);
    assert.equal(await page.locator('[data-home-root]').count(),0);
    await retry.click();
    if(retryScenario==='complete')await home.waitFor();else await state(cycleStep);
    assert.deepEqual(await observed(),retryScenario==='complete'?[]:[cycleStep]);
    await assertReadOnly();
    results.push({language,width,scenario:retryScenario==='complete'?'completed-user-unavailable-retry-home':'invalid-then-unavailable-progress-retry',passed:true});
   }
   assert.deepEqual(errors,[]);
  }catch(error){
   console.error(JSON.stringify({authFirstFailure:{language,width,state:await page.evaluate(()=>document.querySelector('[data-onboarding-state]')?.getAttribute('data-onboarding-state')),alerts:await page.locator('[role=alert]').allTextContents(),calls:await page.evaluate(()=>window.__sdkLabCalls)}}));throw error;
  }finally{await context.close();}
 }
 return results;
}