import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { PRIVACY_URL, TERMS_URL } from '../src/foundation/termsPolicy.js';
import { privacyCopy } from '../src/foundation/i18n/privacyCopy.js';
import { pickPreference } from './preferencePicker.mjs';
export async function checkYouFlow(page, origin, directory) {
  if(directory)await mkdir(directory,{recursive:true});
  const results=[];
  // WebKit's macOS default skips non-text controls with Tab; Option+Tab visits all controls.
  const controlTab=page.context().browser().browserType().name()==='webkit'?'Alt+Tab':'Tab';
  for(const width of [320,360,390,430,844]) for(const language of ['tr','en']) for(const theme of width===844?['light']:['light','dark']) {
    await page.setViewportSize({width,height:width===844?390:900});
    const session=theme==='dark'?'admin':'user';
    await page.goto(`${origin}/you?appFixture=1&themeFixture=1&theme=${theme}&sdkSession=${session}&onboardingState=ACTIVE_EXISTING_USER&language=${language}`);
    await page.waitForSelector('[data-you-consent]');
    await page.waitForFunction(expected=>getComputedStyle(document.documentElement).colorScheme===expected,theme);
    assert.equal(await page.locator('[data-you-root]').getAttribute('lang'),language);
    assert.equal(await page.locator('a[href="/internal"]').count(),theme==='dark'?1:0);
    assert.equal(await page.locator('nav a:visible').count(),3);
    await page.locator('[data-you-heading]').focus();
    assert.equal(await page.locator('[data-you-heading]').evaluate(el=>getComputedStyle(el).outlineStyle),'none');
    const summary=await page.locator('[data-you-profile-summary]').evaluate(el=>[...el.children].map(field=>{const box=field.getBoundingClientRect();return [box.x,box.y];}));
    assert.equal(summary.length,5);assert.equal(summary[0][1],summary[1][1]);assert.equal(summary[2][1],summary[3][1]);
    assert.equal(summary[0][0],summary[4][0]);assert(summary[0][0]<summary[1][0]&&summary[4][1]>summary[2][1]);
    const consent=page.locator('[data-you-consent]');
    const withdrawal=page.locator(`a[href="/account-privacy?intent=withdraw&lang=${language}"]`);
    assert.equal(await page.locator('[data-you-consent-toggle],[role=switch]').count(),0);
    const granted=(await consent.textContent())===(language==='tr'?'Onam verildi':'Consent granted');
    assert.equal(await withdrawal.count(),granted?1:0);
    if(granted)assert.equal(await withdrawal.textContent(),language==='tr'?'Onamı geri çek':'Withdraw consent');
    else assert.equal(await consent.textContent(),language==='tr'?'Onam verilmedi':'Consent not granted');
    if(width!==844)await page.evaluate(()=>document.documentElement.style.setProperty('--safe-bottom','34px'));
    for(const [label,href] of [[language==='tr'?'Gizlilik Politikası':'Privacy Policy',PRIVACY_URL],[language==='tr'?'Kullanım Koşulları':'Terms of Service',TERMS_URL]]) {
      const link=page.getByRole('link',{name:label,exact:true});
      assert.equal(await link.getAttribute('href'),`${href}?lang=${language}`);
      assert.equal(await link.getAttribute('target'),'_blank');
      assert(await link.isVisible());
    }
    await page.getByRole('button',{name:language==='tr'?'Profili düzenle':'Edit profile',exact:true}).click();
    await page.waitForSelector('[data-you-profile-form]');
    await page.waitForFunction(()=>document.activeElement?.id==='display_name');
    await page.keyboard.press('Tab');assert.equal(await page.evaluate(()=>document.activeElement?.id),'birth_date');
    await page.locator('#birthplace').focus();
    assert(await page.locator('#birthplace').evaluate(el=>getComputedStyle(el).outlineStyle==='none'&&getComputedStyle(el).boxShadow==='none'&&parseFloat(getComputedStyle(el).borderTopWidth)===0&&getComputedStyle(el.closest('.shinka-framed-field')).outlineStyle==='solid'));
    const root=page.locator('[data-you-root]');
    assert.equal(await root.locator('#you-notifications,[data-notification-status],input[type="checkbox"]').count(),0);
    assert(!/Günlük Bildirimler|Daily Notifications|Telefon izni|Phone permission|06:00 local target time|Hedef yerel saat/.test(await root.innerText()));
    await page.locator('#you-theme').focus();
    await page.keyboard.press(controlTab);
    assert.equal(await page.evaluate(()=>document.activeElement?.matches('[data-you-preferences-form] button[type="submit"]')),true);
    await page.locator('[data-you-profile-form] button[type="submit"]').click();
    await page.locator('[data-you-profile-form]').waitFor({state:'detached'});
    assert.equal(await page.evaluate(()=>window.__sdkLabCalls.filter(c=>c.name==='you'&&c.action==='saveProfile').length),0);
    await page.locator('[data-you-preferences-form] button[type="submit"]').click();
    assert.equal(await page.evaluate(()=>window.__sdkLabCalls.filter(c=>c.name==='you'&&c.action==='savePreferences').length),0);
    assert.equal(await page.locator('[data-you-preferences-status]').textContent(),'');
    await page.getByRole('button',{name:language==='tr'?'Profili düzenle':'Edit profile',exact:true}).click();
    await page.waitForSelector('[data-you-profile-form]');

    // Reopening the editor focuses its first field in an effect. Complete
    // that transition before testing the keyboard user's final account action.
    await page.waitForFunction(()=>document.activeElement?.id==='display_name');
    const finalAction=page.locator('[data-you-root] a[href^="/account-privacy?intent=delete"]');
    await finalAction.focus();
    assert(await finalAction.evaluate(link=>link===document.activeElement));
    for(const scale of [1,2]) {
      if(scale===2)await page.evaluate(()=>{const sizes=[...document.querySelectorAll('[data-you-root] h1,[data-you-root] h2,[data-you-root] p,[data-you-root] dt,[data-you-root] dd,[data-you-root] button,[data-you-root] a,[data-you-root] span,[data-you-root] label,[data-you-root] input,[data-you-root] select,[data-you-root] legend')].map(el=>({el,size:parseFloat(getComputedStyle(el).fontSize)}));for(const {el,size} of sizes)el.style.fontSize=`${size*2}px`;});
      const geometry=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,controls:[...document.querySelectorAll('[data-you-root] button,[data-you-root] a,[data-you-root] select,[data-you-root] input:not([type="checkbox"])')].map(el=>{const r=el.getBoundingClientRect();return {width:r.width,height:r.height};})}));
      assert(geometry.scroll<=width+1&&geometry.controls.every(r=>r.width>=44&&r.height>=44));
      // Text resize changes the fixed dock before ResizeObserver updates its
      // document reservation. Scroll to the actual bottom only after both agree.
      await page.waitForFunction(()=>{
        const space=document.querySelector('[data-you-root] .shinka-nav-safe-area');
        const dock=space?.querySelector('.shinka-nav-dock')?.getBoundingClientRect();
        if(!dock)return false;
        const needed=dock.height+Math.max(0,document.documentElement.clientHeight-dock.bottom);
        return Math.abs(space.getBoundingClientRect().height-needed)<=1;
      });
      await page.evaluate(()=>window.scrollTo({top:document.documentElement.scrollHeight,behavior:'instant'}));
      const sample=await page.waitForFunction(()=>{
        const maximum=document.documentElement.scrollHeight-document.documentElement.clientHeight;
        if(Math.abs(scrollY-maximum)>1)return null;
        const nav=document.querySelector('[data-you-root] .shinka-product-nav'), dock=nav.parentElement;
        const lastLink=document.querySelector('[data-you-root] a[href^="/account-privacy?intent=delete"]');
        return {scrollY,maximum,lastAction:lastLink.getBoundingClientRect().bottom,bar:nav.getBoundingClientRect().top,
          inset:document.documentElement.clientHeight-dock.getBoundingClientRect().bottom,
          paint:getComputedStyle(nav).backgroundColor,safePaint:getComputedStyle(dock,'::before').backgroundColor};
      });
      const bounds=await sample.jsonValue();await sample.dispose();
      assert(bounds.lastAction+32<=bounds.bar+1,`final You action overlaps the dock (${width}px ${language} ${theme} ${scale}x): ${JSON.stringify(bounds)}`);
      assert.equal(bounds.paint,theme==='dark'?'rgb(43, 29, 38)':'rgb(255, 255, 255)');
      assert.equal(bounds.safePaint,bounds.paint);
      if(width!==844)assert(bounds.inset>=33);
      if(directory)await page.screenshot({path:path.join(directory,`you-${width}-${language}-${theme}-${scale}x.png`),fullPage:true});
      results.push({scenario:`you-${width}-${language}-${theme}-${scale}x`,passed:true,geometry,controlTab,scope:'LOCAL_BROWSER_SYNTHETIC'});
    }
    assert.equal(await page.evaluate(()=>window.__sdkLabCalls.filter(c=>c.name==='dailyMessage').length),0);
    assert(await page.evaluate(()=>window.__youLab.state.calls.every(c=>c.method==='filter')));
    if(granted && width===390 && theme==='light'){
      await withdrawal.click();
      const dialog=page.getByRole('dialog',{name:privacyCopy('withdrawTitle',language)});
      await dialog.waitFor();
      assert.equal(await page.getByRole('button',{name:privacyCopy('delete',language),exact:true}).count(),0);
      const writes=()=>page.evaluate(()=>window.__sdkLabCalls.filter(call=>call.name==='accountPrivacy'&&['begin','resume'].includes(call.action)).length);
      assert.equal(await writes(),0);
      await dialog.getByRole('button',{name:privacyCopy('cancel',language),exact:true}).click();
      await dialog.waitFor({state:'detached'});
      assert.equal(await writes(),0);
    }
  }
  await page.goto(`${origin}/you?appFixture=1&sdkSession=user&onboardingState=ACTIVE_EXISTING_USER&language=en`);
  await page.waitForSelector('[data-you-consent]');
  await page.evaluate(()=>{window.__youLab.tables.UserPreferences[0].notifications_enabled=true;});
  await page.locator('nav a:visible').first().click();
  await page.waitForSelector('[data-home-root]:visible');
  const reads=()=>page.evaluate(()=>window.__sdkLabCalls.filter(call=>call.name==='you'&&call.action==='read').length);
  const initial=await reads();
  await page.evaluate(()=>window.__authFixture.holdOperation('you.read'));
  try {
    await page.locator('[data-profile-trigger]:visible').click();
    await page.waitForFunction(before=>window.__sdkLabCalls.filter(call=>call.name==='you'&&call.action==='read').length===before+1,initial);
    await page.getByRole('link',{name:'Back to Shinka'}).click();
    await page.waitForSelector('[data-home-root]:visible');
    await page.locator('[data-profile-trigger]:visible').click();
    await page.waitForSelector('[data-you-root] [role="status"]', {state:'visible'});
    assert.equal(await reads(),initial+1);
    assert.equal(await page.locator('[data-you-consent]').count(),0);
  } finally { await page.evaluate(()=>window.__authFixture.releaseOperation('you.read')); }
  await page.waitForSelector('[data-you-consent]');
  assert.equal(await reads(),initial+1);
  assert.equal(await page.locator('[data-you-error]').count(),0);
  results.push({scenario:'you-rapid-reopen-shares-only-pending-admitted-read',passed:true,scope:'LOCAL_BROWSER_SYNTHETIC'});

  const dailyBefore=await page.evaluate(()=>JSON.stringify(window.__youLab.tables.UserDailyMessage));
  await page.getByRole('button',{name:'Edit profile',exact:true}).click();
  await page.locator('#display_name').fill('Synthetic updated name');
  await page.locator('[data-you-profile-form] button[type="submit"]').click();
  await page.getByText('Profile saved.',{exact:true}).waitFor();
  assert.equal(await page.locator('[data-you-profile-status]').innerText(),'Profile saved.');
  assert.equal(await page.locator('[data-you-preferences-status]').textContent(),'');
  await pickPreference(page,'you-language','tr');
  await page.locator('[data-you-preferences-form] button[type="submit"]').click();
  await page.getByText('Tercihler kaydedildi.',{exact:true}).waitFor();
  assert.equal(await page.locator('[data-you-preferences-status]').innerText(),'Tercihler kaydedildi.');
  assert.equal(await page.locator('[data-you-profile-status]').textContent(),'');
  assert(await page.evaluate(()=>{
    const row=window.__youLab.tables.UserPreferences[0];
    const writes=window.__youLab.state.calls.filter(call=>call.name==='UserPreferences'&&call.method==='updateMany');
    return row.notifications_enabled===true&&row.notification_time==='06:00'&&writes.length===1&&
      writes.every(call=>!('notifications_enabled' in call.args[1].$set)&&!('notification_time' in call.args[1].$set));
  }));
  const dailyCalls=()=>page.evaluate(()=>window.__sdkLabCalls.filter(call=>call.name==='dailyMessage'&&['today','existing'].includes(call.action)).length);
  const beforeHome=await dailyCalls();
  // This scenario specifically holds a fresh tab-return request, not a return
  // inside the normal one-second passive-read deduplication window.
  await page.clock.setSystemTime(await page.evaluate(()=>Date.now()+2000));
  await page.evaluate(()=>window.__authFixture.holdOperation('dailyMessage'));
  const greeting=page.locator('[data-home-root] h1');
  try {
    await page.locator('nav a:visible').nth(0).click();await page.waitForSelector('[data-home-root] [data-daily-id]');
    await page.waitForFunction(count=>window.__sdkLabCalls.filter(call=>call.name==='dailyMessage'&&['today','existing'].includes(call.action)).length===count+1,beforeHome);
    assert.equal(await greeting.innerText(),'Merhaba, Synthetic updated name','a retained daily response must not show the previous name while refresh is pending');
  } finally {await page.evaluate(()=>window.__authFixture.releaseOperation('dailyMessage'));}
  await page.locator('[data-home-root] [data-refresh-control][aria-busy=false]').waitFor({state:'attached'});
  assert.equal(await greeting.innerText(),'Merhaba, Synthetic updated name');
  assert.equal(await page.locator('[data-home-root]').getAttribute('lang'),'tr');
  assert.equal(await page.evaluate(()=>JSON.stringify(window.__youLab.tables.UserDailyMessage)),dailyBefore);
  await page.locator('nav a:visible').nth(1).click();await page.waitForSelector('[data-calendar-root]');
  assert.equal(await page.locator('[data-calendar-root]').getAttribute('lang'),'tr');
  await page.locator('nav a:visible').nth(2).click();await page.waitForSelector('[data-pattern-root]');
  assert.equal(await page.locator('[data-pattern-root]').getAttribute('lang'),'tr');
  await page.locator('[data-profile-trigger]:visible').click();await page.waitForSelector('[data-you-consent]');
  assert.equal(await page.locator('[data-you-root]').getAttribute('lang'),'tr');
  assert((await page.locator('main:visible').innerText()).includes('Synthetic updated name'));
  await page.getByRole('button',{name:'Çıkış yap',exact:true}).click();await page.waitForSelector('[data-onboarding-state]');
  assert.equal(await page.locator('[data-you-root],[data-home-root]').count(),0);
  results.push({scenario:'you-save-reopen-all-product-locales-name-snapshot-and-logout',passed:true,scope:'LOCAL_BROWSER_SYNTHETIC'});
  await page.goto(`${origin}/you?appFixture=1&sdkSession=admin&onboardingState=ACTIVE_EXISTING_USER&language=en`);
  await page.waitForSelector('[data-you-consent]');await page.waitForSelector('a[href="/internal"]');
  await page.clock.setSystemTime(await page.evaluate(()=>Date.now()+16000));
  try {
    await page.evaluate(()=>window.__authFixture.setSession('user'));
    await page.evaluate(()=>window.dispatchEvent(new Event('focus')));
    await page.waitForFunction(()=>!document.querySelector('a[href="/internal"]'));
  } finally { await page.clock.setSystemTime(Date.now()); }
  results.push({scenario:'you-current-admin-revoke',passed:true,scope:'LOCAL_BROWSER_SYNTHETIC'});
  for(const session of ['anonymous','user']) {
    await page.goto(`${origin}/you?appFixture=1&sdkSession=${session}`);await page.waitForSelector('[data-onboarding-state]');
    assert.equal(await page.locator('[data-you-root]').count(),0);
    assert.equal(await page.evaluate(()=>window.__sdkLabCalls.filter(c=>c.name==='you').length),0);
    results.push({scenario:`you-route-${session}-incomplete`,passed:true,scope:'LOCAL_BROWSER_SYNTHETIC'});
  }
  await page.goto(`${origin}/you?appFixture=1&sdkSession=user&onboardingState=ACTIVE_EXISTING_USER&language=en`);
  await page.waitForSelector('[data-you-consent]');
  await pickPreference(page,'you-theme','dark');
  await page.evaluate(()=>window.__authFixture.failOperation('you.savePreferences',{
    response:{status:429,headers:{'Retry-After':'3'},data:{error_code:'YOU_WRITE_UNCONFIRMED',write_outcome:'UNCONFIRMED',retry_after_ms:3000}},
  }));
  await page.locator('[data-you-preferences-form] button[type="submit"]').click();
  const resultCheck=page.getByRole('button',{name:'Check saved result',exact:true});
  const sameSave=page.getByRole('button',{name:'Retry the same save',exact:true});
  await resultCheck.waitFor();
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('[data-you-error] button')).every(button=>button.disabled));
  assert(await resultCheck.isDisabled()&&await sameSave.isDisabled());
  await page.waitForFunction(()=>Array.from(document.querySelectorAll('[data-you-error] button')).every(button=>!button.disabled));
  assert(await resultCheck.isEnabled()&&await sameSave.isEnabled());
  assert.deepEqual(await page.evaluate(()=>window.__sdkLabCalls.filter(c=>c.name==='you').map(c=>c.action)),['read','savePreferences']);
  results.push({scenario:'you-retry-after-unlocks-without-a-request',passed:true,scope:'LOCAL_BROWSER_SYNTHETIC'});

  await page.setViewportSize({width:373,height:900});
  await page.goto(`${origin}/you?appFixture=1&sdkSession=user&onboardingState=ACTIVE_EXISTING_USER&language=en`);
  await page.getByRole('button',{name:'Edit profile',exact:true}).click();
  await page.locator('#birthplace').focus();
  const you=page.locator('[data-you-root]'), nav=you.locator('.shinka-product-nav');
  await nav.waitFor({state:'visible'});
  await page.setViewportSize({width:373,height:540});
  await page.locator('[data-you-keyboard]').waitFor();
  await nav.waitFor({state:'hidden'});
  await page.waitForFunction(()=>document.querySelector('#birthplace').getBoundingClientRect().bottom<=(visualViewport?.height??innerHeight)+(visualViewport?.offsetTop??0));
  await page.setViewportSize({width:373,height:900});
  await page.locator('[data-you-keyboard]').waitFor({state:'detached'});
  await nav.waitFor({state:'visible'});
  assert.equal(await page.evaluate(()=>document.activeElement?.id),'birthplace');
  results.push({scenario:'you-373px-simulated-keyboard-dock-hidden-and-restored',passed:true,scope:'LOCAL_BROWSER_SYNTHETIC'});
  return results;
}