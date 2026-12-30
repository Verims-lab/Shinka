// Explicit operator entry point. No listening port, remote commands, shared
// cookies, persistent browser profiles, network fixtures or arbitrary targets.
import { chromium } from 'playwright';
import { BUILD_MARKER } from '../src/foundation/buildMarker.js';
import { HEALTH_CATALOG_VERSION } from '../base44/shared/healthConstants.js';
import { FUNCTIONAL_ORIGIN as origin, FUNCTIONAL_PLAN } from '../base44/shared/functionalPlan.js';
import { createFunctionalJourney, functionUrl } from './functionalJourney.mjs';

const browser = await chromium.launch({headless:false});
try {
  const admin = await browser.newPage({serviceWorkers:'block'});
  const health = origin + '/internal/health';
  let start, run, journey, next = 0, running = false;
  // Accept the server's actual start response only, never an owner supplied
  // via an exposed binding, URL, local storage, or a client role flag.
  admin.on('response', response => {
    if(admin.url() !== health || response.url() !== functionUrl('internalHealth') || !response.ok() ||
       response.request().method() !== 'POST' || response.request().postDataJSON()?.action !== 'functionalStart' || run) return;
    start = response.json().catch(()=>null);
  });
  await admin.exposeBinding('__shinkaFunctionalStep',async({frame,page},input)=>{
    if(page !== admin || frame !== admin.mainFrame() || page.url() !== health || input?.build !== BUILD_MARKER) throw new Error('HEALTH_REQUIRED');
    const permit = await start;
    if(!permit?.ticket || !permit.owner || permit.catalog !== HEALTH_CATALOG_VERSION || input.runId !== permit.runId) throw new Error('START_REQUIRED');
    if(input.id === 'HF08' && journey) return journey('HF08');
    if(running || FUNCTIONAL_PLAN[next]?.id !== input.id) throw new Error('OUT_OF_SEQUENCE');
    running = true;
    try {
      if(!run) {
        run = permit.runId;
        journey = await createFunctionalJourney(browser,permit);
      }
      console.log('Health · '+input.id);
      next++;
      return await journey(input.id);
    } finally { running = false; }
  });
  console.log('Yönetici oturumunu açın ve Health Center içindeki işlevsel testi başlatın. Oturumlar bu tarayıcıya özeldir.');
  await admin.goto(health,{waitUntil:'domcontentloaded'});
  if(!await admin.locator('[data-functional-start]').isVisible()) console.log('Girişten sonra gerekirse '+health+' adresini bu sekmede açın.');
  await admin.locator('[data-functional-result]').waitFor({timeout:45*60*1000});
  const result = await admin.locator('[data-functional-result]').getAttribute('data-functional-result');
  console.log('Hosted functional Health · '+result+'. Raporu indirdikten sonra test penceresini kapatın.');
  if(result !== 'PASS') process.exitCode = 1;
  await admin.waitForEvent('close',{timeout:0});
} catch {
  process.exitCode = 1;
  console.error('BLOCKED · Test penceresi kapandı veya koşu tamamlanamadı. Temizlik doğrulanmamış olabilir.');
} finally { await browser.close(); }
