import assert from 'node:assert/strict';
const id=(name='A',role='admin')=>({id:`synthetic-${name}`,role,authority:'BASE44_NATIVE_V1',terms:{state:'CURRENT',version:'test-terms-v1',acceptance:{id:'synthetic-acceptance',status:'ACCEPTED',acceptedAt:'2026-11-01T12:00:00Z'}}});
// Real App, real provider/routes/controllers; only SDK IO and deferred gates substituted.
export async function checkStartupRoutes(page,origin) {
  const results=[];
  const start=async(path='/')=>{
    await page.goto(`${origin}${path}?appFixture=1&startupFixture=1&sdkSession=user&onboardingState=ACTIVE_EXISTING_USER`);
    await page.waitForFunction(()=>window.__authFixture?.startupStarted.settings===1&&window.__authFixture.startupStarted.session===1);
  };
  const settle=(name,index,value,refused=false)=>page.evaluate(({name,index,value,refused})=>window.__authFixture.settleStartup(name,index,value,refused),{name,index,value,refused});
  const noProduct=async()=>{
    assert.equal(await page.locator('[data-home-root],[data-you-root],[data-calendar-root],[data-pattern-root],[data-test-tools-root]').count(),0);
    assert.deepEqual(await page.evaluate(()=>window.__authFixture.calls.filter(c=>c.name!=='applicationSession')),[],'product/backend work before admission');
  };
  for(const path of ['/','/calendar','/pattern','/you','/internal/test-tools']) for(const sessionFirst of [false,true]){
    await start(path);await noProduct();
    if(sessionFirst){await settle('session',0,id());await page.waitForFunction(()=>window.__appAuth?.user?.id==='synthetic-A');await noProduct();}
    await settle('settings',0,null,true);
    await page.getByRole('heading',{name:'Access Restricted'}).waitFor();
    if(!sessionFirst)await settle('session',0,id());
    await page.evaluate(()=>window.__appAuth.checkUserAuth());
    await noProduct();assert.equal(await page.evaluate(()=>window.__appAuth.isAuthenticated),false);
    results.push({path,order:sessionFirst?'session-first':'settings-first',passed:true});
  }
  // Start a new account check while both old reads pend. Old refusal/success
  // must not override the new role or open the admin route.
  await start('/internal/test-tools');
  await page.evaluate(()=>{window.__authFixture.holdStartup('settings');window.__authFixture.holdStartup('session');void window.__appAuth.checkAppState();});
  await page.waitForFunction(()=>window.__authFixture.startupStarted.session===2);
  await settle('session',1,id('user','user'));await settle('settings',1,{});
  await page.waitForFunction(()=>window.__appAuth?.user?.id==='synthetic-user'&&!window.__appAuth.isLoadingPublicSettings);
  await settle('settings',0,null,true);await settle('session',0,id('A','admin'));
  await page.locator('[data-error-code="FORBIDDEN"]').waitFor();
  assert.equal(await page.evaluate(()=>window.__appAuth.user.id),'synthetic-user');await noProduct();
  results.push({scenario:'old-refusal-and-admin-result-after-new-normal-account',passed:true});
  await start();await page.evaluate(()=>window.__appAuth.logout(false));
  await settle('settings',0,{});await settle('session',0,id());
  await page.locator('[data-onboarding-state^="UNAUTHENTICATED_"]').waitFor();
  assert.ok(['UNAUTHENTICATED_INTRO','UNAUTHENTICATED_SIGN_IN'].includes(await page.locator('[data-onboarding-state]').getAttribute('data-onboarding-state')));
  assert.equal(await page.evaluate(()=>window.__appAuth.isAuthenticated),false);
  await noProduct();assert.equal(await page.evaluate(()=>window.__appAuth.user),null);
  results.push({scenario:'logout-during-both-startup-reads',passed:true});
  // A fresh document has no visual toast runtime until the first notification.
  // The fixture exposes just the normal toast producer; the real App renders it.
  const visualRequests = () => page.evaluate(() => performance.getEntriesByType('resource')
    .filter(entry => /\/assets\/toast-[^/]+\.js$/.test(new URL(entry.name).pathname)).length);
  assert.equal(await visualRequests(), 0);
  await page.evaluate(() => { window.__testToast = window.__showTestToast(); });
  const openToast = page.locator('li[data-state=open]');
  await openToast.getByText('Synthetic status', { exact: true }).waitFor();
  assert.equal(await visualRequests(), 1);
  await page.evaluate(() => window.__testToast.update({ title: 'Updated status' }));
  await openToast.getByText('Updated status', { exact: true }).waitFor();
  await page.evaluate(() => window.__testToast.dismiss());
  await openToast.waitFor({ state: 'detached' });
  assert.equal(await visualRequests(), 1);
  results.push({ scenario: 'deferred-toast-first-use-update-dismiss', passed: true });
  // Observe real timeout handles during synchronous public store operations.
  // Other app timers use the original browser functions throughout.
  const lifetime = await page.evaluate(() => {
    const set = window.setTimeout.bind(window), clear = window.clearTimeout.bind(window);
    const pending = new Map();
    let observe = false;
    window.setTimeout = (callback, delay, ...args) => {
      if (!observe) return set(callback, delay, ...args);
      const timer = set(() => {
        pending.delete(timer);
        window.__toastExitFinished = true;
        callback(...args);
      }, delay);
      pending.set(timer, delay);
      return timer;
    };
    window.clearTimeout = timer => { pending.delete(timer); clear(timer); };
    try {
      const handles = Array.from({length:21}, () => window.__showTestToast());
      const dismiss = handle => { observe=true; try {handle.dismiss();} finally {observe=false;} };
      dismiss(handles[0]); const evicted = pending.size;
      const last = handles.at(-1);
      dismiss(last); dismiss(last); const delays = [...pending.values()];
      last.update({open:true}); const reopened = pending.size;
      dismiss(last);
      for (let i=0;i<20;i++) window.__showTestToast();
      const evictedTimer = pending.size;
      const leaving = window.__showTestToast(); dismiss(leaving);
      window.dispatchEvent(new Event('shinka-session-ended')); const ended = pending.size;
      window.__testToast = window.__showTestToast(); dismiss(window.__testToast);
      return {evicted, delays, reopened, evictedTimer, ended};
    } finally {
      window.setTimeout = set;
      window.clearTimeout = clear;
    }
  });
  assert.deepEqual(lifetime,{evicted:0,delays:[300],reopened:0,evictedTimer:0,ended:0});
  await page.waitForFunction(()=>window.__toastExitFinished===true);
  await page.evaluate(()=>window.__testToast.update({open:true,title:'Expired notification'}));
  await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
  assert.equal(await openToast.count(),0);
  await page.evaluate(()=>{window.__testToast=window.__showTestToast();});
  await openToast.waitFor();
  await page.evaluate(()=>window.dispatchEvent(new Event('shinka-health-access-changed')));
  await openToast.waitFor({state:'detached'});
  await page.evaluate(()=>{window.__testToast=window.__showTestToast();});
  await openToast.focus(); await page.keyboard.press('Escape');
  await openToast.waitFor({state:'detached'});
  results.push({scenario:'bounded-toast-exit-reopen-eviction-session-health-escape',passed:true});
  return {scope:'LOCAL_REAL_APP_SYNTHETIC_SDK_NO_EXTERNAL_IO',results};
}
