// Headed, fresh QA context only. Observe production responses. Never fulfil a
// route with generated data, grant consent, submit Terms or inject app state.
import { CALENDAR_BACKEND_VERSION } from '../base44/shared/calendarReadContext.js';
import { FUNCTIONAL_ORIGIN as origin } from '../base44/shared/functionalPlan.js';
import { addCalendarDays } from '../base44/shared/calendarCalculation.js';

const functions = origin + '/api/apps/6ad5190f4845d4e3af03b420/functions/';
const ensure = (value, failure = 'UI_FAILED') => { if (!value) throw Object.assign(new Error(failure), {failure}); };
export const functionUrl = name => functions + name;
const text = (page, name) => page.getByRole('button',{name,exact:true});
const daySelector = date => '[data-calendar-date="' + date + '"]';
const visible = async (page, selector) => {
  const visibleNodes = page.locator(selector).filter({visible:true});
  const node = selector==='[data-calendar-date]' ? visibleNodes.first() : visibleNodes;
  await node.waitFor();
  return node;
};

export async function createFunctionalJourney(browser, { owner, runId }) {
  const context = await browser.newContext({ serviceWorkers:'block', locale:'tr-TR',
    timezoneId:'Europe/Istanbul', viewport:{width:390,height:844}, hasTouch:true });
  const page = await context.newPage();
  page.setDefaultTimeout(35000);
  const actions = [], label = 'QA-' + runId;
  let first, second, moved, initialId, secondId, lost = false, drop = false, offline = false;
  let delivered, lostProjection;
  let checkValidation = false, validation, admissionFailure = false, session = false, closed = false;
  const matches = data => data?.authority === 'BASE44_NATIVE_V1' && data.id === owner && data.role === 'user';
  const assertSession = () => ensure(!closed && session && !admissionFailure && new URL(page.url()).origin === origin, 'ACCOUNT_REQUIRED');
  const routeSession = async route => {
    // Use the exact originating request's credentials, never export them.
    const result = await route.fetch({url:functionUrl('applicationSession'),method:'POST',postData:{},maxRedirects:0,maxRetries:0});
    try { return result.ok() && matches(await result.json()); } finally { await result.dispose(); }
  };
  page.on('response', async response => {
    if(response.url() === functionUrl('calendar') && response.ok()) {
      const body = response.request().postDataJSON();
      if(body?.action_id && body.action_id === actions.at(-1)) {
        const data = await response.json().catch(()=>null);
        if(data?.mutationConfirmed === true || (data?.checkedAction?.status === 'APPLIED' &&
            data.checkedAction.action_id === body.action_id)) delivered = {id:body.action_id,data};
      }
    }
    if(response.url() === functionUrl('applicationSession') && response.ok()) {
      const data = await response.json().catch(()=>null);
      if(!matches(data)) admissionFailure = true;
      session = matches(data);
    }
  });
  await context.route(functions + '**', async route => {
    const req = route.request();
    if(req.method() !== 'POST') return route.continue();
    const name = req.url().slice(functions.length).split('?')[0];
    if(['applicationSession','termsAcceptance'].includes(name)) return route.continue();
    const payload = req.postDataJSON();
    const action = payload?.action;
    if(checkValidation && name==='calendar' && action==='read') {
      checkValidation = false;
      const invalid = await route.fetch({postData:{action:'read',month:'invalid'},maxRedirects:0,maxRetries:0});
      try {
        if(invalid.status()===400) validation=(await invalid.json()).error_code;
      } finally { await invalid.dispose(); }
    }
    const mutation = name==='calendar' && ['add','edit','delete'].includes(action);
    if(!['calendar','you','pattern','onboarding','dailyMessage'].includes(name)) return route.abort();
    if(!['hydrate','read','existing','themes','lunar'].includes(action)) {
      if(admissionFailure || closed || !await routeSession(route).catch(()=>false)) {
        admissionFailure = true;
        return route.abort();
      }
    }
    if(mutation) {
      actions.push(payload.action_id);
      if(drop && action==='add') {
        drop = false;
        // Let the actual mutation reach the hosted function exactly once,
        // then sever delivery. Never manufacture a success response.
        const response = await route.fetch({maxRetries:0,maxRedirects:0});
        try {
          lostProjection = await response.json();
          lost = response.ok() && lostProjection.mutationConfirmed === true;
        }
        finally { await response.dispose(); }
        await context.setOffline(true);
        await route.abort('connectionreset').catch(()=>{});
        offline = true;
        return;
      }
    }
    return route.continue();
  });
  async function go(path, selector) {
    assertSession();
    await page.goto(origin + path, {waitUntil:'domcontentloaded'});
    const node = await visible(page,selector);
    assertSession();
    return node;
  }
  const home = async () => (await go('/','[data-home-root] [data-daily-id]')).getAttribute('data-daily-id');
  async function calendarRead(month = null) {
    const response = await page.waitForResponse(r=>r.url()===functionUrl('calendar') &&
      r.request().postDataJSON()?.action==='read' && (!month || r.request().postDataJSON().month===month));
    ensure(response.ok() && (await response.headerValue('x-shinka-calendar-version'))===CALENDAR_BACKEND_VERSION);
    const data = await response.json();
    ensure(data.today && data.writable && !data.pendingReview);
    return data;
  }
  async function openCalendar() {
    const [data] = await Promise.all([calendarRead(),go('/calendar','[data-calendar-date]')]);
    return data;
  }
  async function choose(day) {
    const month = day.slice(0,7);
    for(let i=0;i<3;i++) {
      const current = await (await visible(page,'[data-calendar-month]')).getAttribute('data-calendar-month');
      if(current === month) break;
      const buttons = page.locator('[data-calendar-month-header]:visible button');
      await buttons.nth(current > month ? 0 : 1).click();
      await visible(page,'[data-calendar-date]');
    }
    await (await visible(page,daySelector(day))).click();
  }
  async function verified() {
    const result = await visible(page,'[data-calendar-feedback=success], [data-calendar-feedback=failed], [data-calendar-error]');
    ensure(await result.getAttribute('data-calendar-feedback') === 'success');
    assertSession();
  }
  async function readDay(day, present) {
    const current = await openCalendar(), month = day.slice(0,7);
    const [data] = await Promise.all([current.month===month ? current : calendarRead(month), choose(day)]);
    const hits = data.starts.filter(r=>r.date===day);
    ensure(current.state==='READY' && data.month===day.slice(0,7) && hits.length === Number(present) && !data.pendingReview);
    ensure(await (await visible(page,daySelector(day))).getAttribute('data-start')===String(present));
    return hits[0]?.id;
  }
  // Compare the committed projection, the fresh user response and the
  // independent admin inspection. A replacement at the same date fails.
  function sameNativeStart(day,id) {
    const matches = data => data?.starts?.length > 0 && data.starts.filter(row=>row.date===day).length===1 &&
      data.starts.some(row=>row.date===day&&row.id===id);
    ensure(id && delivered?.id===actions.at(-1) && matches(delivered.data));
    if(day===second) ensure(matches(lostProjection) && lostProjection.revision===delivered.data.revision);
  }
  async function profile(name) {
    const summary = await go('/you','[data-you-profile-summary]');
    ensure((await summary.innerText()).includes(name));
    ensure(await summary.locator('time').getAttribute('datetime')==='1990-01-01');
  }
  const steps = {
    async HF01() {
      console.log('Test penceresinde yalnız ayrılmış kullanıcıyla giriş yapın. Koşulları kendiniz değerlendirin. Ad ekranında bekleyin.');
      await page.goto(origin,{waitUntil:'domcontentloaded'});
      await page.locator('[data-onboarding-state="AUTHENTICATED_NAME_REQUIRED"] #display_name').waitFor({timeout:210000});
      assertSession();
      await page.locator('#display_name').fill(label);
      const next = text(page,/^(Devam et|Continue)$/);
      await next.click();
      await page.locator('#birth_date').fill('1990-01-01');
      await next.click();
      await text(page,/^(Şimdilik geç|Skip for now)$/).click();
      const id = await (await visible(page,'[data-home-root] [data-daily-id]')).getAttribute('data-daily-id');
      ensure(id && id===await home());
      await profile(label);
      return { daily:id, profileVerified:true };
    },
    async 'H08-901'() {
      const view = await openCalendar();
      ensure(view.state==='CONSENT_REQUIRED' && !view.hasPeriods);
      first = addCalendarDays(view.today,-2);
      second = addCalendarDays(view.today,-30);
      moved = addCalendarDays(view.today,-29);
      await choose(first);
      const save = await visible(page,'[data-calendar-add]');
      const box = page.locator('[data-calendar-selection] input[type=checkbox]');
      ensure(!await box.isChecked() && await save.isDisabled() && !actions.length);
      console.log('Test hesabında sağlık onamını kendiniz değerlendirin. Katılıyorsanız yalnız kutuyu işaretleyin. Kaydı test çalıştırır.');
      try { await page.locator('[data-calendar-selection] input[type=checkbox]:checked').waitFor({timeout:180000}); }
      catch { ensure(false,'CONSENT_REQUIRED'); }
      assertSession();
      ensure(!actions.length && await save.isEnabled());
      await save.dblclick();
      await verified();
      initialId = await readDay(first,true);
      sameNativeStart(first,initialId);
      return { day:first, period:initialId, disabledBeforeConsent:true, doubleTap:true, mutations:actions.length, confirmed:true, singleOnReopen:true };
    },
    async HF02() {
      await choose(second);
      const add = await visible(page,'[data-calendar-add]');
      ensure(!await page.locator('[data-calendar-selection] input[type=checkbox]').count());
      const count = actions.length;
      drop = true;
      await add.click();
      try {
        await page.waitForFunction(()=>!navigator.onLine);
        await visible(page,'[data-calendar-root][data-calendar-stale]');
        ensure(lost && !drop && !await page.locator('[data-calendar-add]:enabled,[data-calendar-feedback=success]').count());
      } finally { await context.setOffline(false); }
      await page.waitForFunction(()=>navigator.onLine);
      await visible(page,'[data-calendar-feedback=success]');
      ensure(offline);
      secondId = await readDay(second,true);
      sameNativeStart(second,secondId);
      return { day:second, period:secondId, mutations:actions.length-count, confirmed:true, singleOnReopen:true, lostReply:lost, offline };
    },
    async HF03() {
      await page.locator('[data-calendar-move]:visible').click();
      await choose(moved);
      await page.locator('[data-calendar-save]:visible').click();
      await verified();
      ensure(await readDay(moved,true)===secondId);
      sameNativeStart(moved,secondId);
      await readDay(second,false);
      return { period:secondId, old:second, day:moved, confirmed:true, oldAbsent:true };
    },
    async HF04() {
      for(const [day,id] of [[moved,secondId],[first,initialId]]) {
        ensure(await readDay(day,true)===id);
        await page.locator('[data-calendar-delete]:visible').click();
        await page.locator('dialog[open] button[aria-busy]').click();
        await verified();
        await readDay(day,false);
      }
      return { confirmed:true, absent:true };
    },
    async HF05() {
      const url = functionUrl('calendar');
      const anonymous = await browser.newContext({serviceWorkers:'block'});
      let denied;
      try { denied = (await anonymous.request.post(url,{data:{action:'read'},maxRedirects:0})).status(); }
      finally { await anonymous.close(); }
      ensure(denied===401);
      checkValidation = true;
      await openCalendar();
      ensure(validation==='CALENDAR_MONTH_INVALID');
      // Exercise a real interrupted request in an offline browser, not a
      // simulated HTTP status. Restore the connection and re-open normally.
      await context.setOffline(true);
      let interrupted;
      try {
        await page.waitForFunction(()=>!navigator.onLine);
        interrupted = await page.evaluate(async url=>{
          try { await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:'{"action":"read"}'}); return false; }
          catch { return true; }
        }, url);
      } finally { await context.setOffline(false); }
      ensure(interrupted && !(await openCalendar()).hasPeriods);
      return {validation,denied,interrupted,restored:true};
    },
    async HF06() {
      await profile(label);
      await page.locator('.you-edit-profile:visible').click();
      await page.locator('[data-you-profile-form] #display_name').fill(label+'-B');
      await page.locator('[data-you-profile-form] button[type=submit]').click();
      await visible(page,'[data-you-profile-summary]');
      async function pick(id,a,b) {
        const button = page.locator('#you-'+id);
        const value = await button.getAttribute('data-value')===a ? b : a;
        await button.click();
        await page.locator('[data-option="'+value+'"]:visible').click();
        return value;
      }
      const language = await pick('language','tr','en'), theme = await pick('theme','dark','light');
      await page.locator('[data-you-preferences-form] button[type=submit]').click();
      await visible(page,'[data-you-preferences-status]:not(:empty)');
      await profile(label+'-B');
      ensure(await page.locator('#you-language').getAttribute('data-value')===language && await page.locator('#you-theme').getAttribute('data-value')===theme);
      ensure(await page.locator('[data-you-root]').getAttribute('lang')===language);
      await page.waitForFunction(theme=>getComputedStyle(document.documentElement).colorScheme===theme,theme);
      return {profileVerified:true,language,theme};
    },
    async HF07() {
      const daily = await home();
      const result = page.waitForResponse(r=>r.url()===functionUrl('pattern') && r.request().postDataJSON()?.action==='themes');
      const theme = await go('/pattern','[data-theme-id]');
      const data = await (await result).json();
      const category = await theme.getAttribute('data-theme-id');
      ensure(data.summary.primary_category_id===category && data.themes.length===1 && data.themes[0].id===category);
      return {category,daily,count:data.summary.primary_count};
    },
  };
  return async id => {
    const base = {runId, actions};
    if(id === 'HF08') {
      closed = true;
      await context.close();
      return {...base,stopped:true};
    }
    try {
      const result = await steps[id]();
      assertSession();
      return {...base,...result,authenticated:true,reopened:true};
    } catch(error) {
      return {...base, failure:admissionFailure ? 'ACCOUNT_REQUIRED' : error.failure || 'UI_FAILED'};
    }
  };
}
