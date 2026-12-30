import assert from 'node:assert/strict';
import { HEALTH_SCOPE_TRANSFERS } from '../base44/shared/healthExecutionScope.js';
import { HEALTH_SERVER_PLAN } from '../base44/shared/healthPlan.js';
import { HEALTH_CATALOG_VERSION } from '../base44/shared/healthConstants.js';
import { BUILD_MARKER } from '../src/foundation/buildMarker.js';
import { summarize, computeGate } from '../base44/shared/healthAggregate.js';

export async function checkInAppHealth(page, origin) {
  await page.goto(`${origin}/internal/health`);
  await page.evaluate(()=>sessionStorage.removeItem('shinka.browser-evidence.v1'));
  assert.equal(await page.locator('input[type=file]').count(),0);
  const started=Date.now();
  const callOffset = await page.evaluate(()=>{
    window.__authFixture.failOperation('internalHealth.save');
    return window.__authFixture.calls.length;
  });
  await page.getByRole('button',{name:'Run Health',exact:true}).click();
  await page.locator('[data-save-state=UNKNOWN]').waitFor({timeout:30000});
  const beforeRetry=await page.evaluate(()=>window.__authFixture.calls.filter(c=>c.name==='internalHealth'&&c.action==='save').length);
  await page.locator('[data-save-state] button').first().click();
  await page.locator('[data-save-state=SAVED]').waitFor({timeout:30000});
  assert.equal(await page.evaluate(()=>window.__authFixture.calls.filter(c=>c.name==='internalHealth'&&c.action==='save').length),beforeRetry+1);
  await page.getByRole('button',{name:'Open private report',exact:true}).waitFor();
  assert.equal(await page.getByRole('button',{name:'Open private report',exact:true}).count(),1);
  await page.context().route('https://health-report.example.invalid/**',route=>route.fulfill({contentType:'application/json',body:'{"synthetic":true}'}));
  const popupEvent=page.waitForEvent('popup');
  await page.getByRole('button',{name:'Open private report',exact:true}).click();
  const popup=await popupEvent;
  await popup.waitForURL('https://health-report.example.invalid/synthetic-report.json');
  assert.equal(await popup.evaluate(()=>window.opener),null);
  await popup.close();
  // Validate the submitted report, independently of the post-save UI.
  const report = await page.evaluate(() => window.__savedHealthReport);
  const expected = Object.values(HEALTH_SERVER_PLAN).flat().sort();
  assert.equal(report.buildMarker, BUILD_MARKER);
  assert.equal(report.healthCatalogVersion, HEALTH_CATALOG_VERSION);
  assert.deepEqual(report.plannedCaseIds.slice().sort(), expected);
  assert.deepEqual(report.cases.map(c => c.id).sort(), expected);
  assert.deepEqual(report.localRegressionRequirements, HEALTH_SCOPE_TRANSFERS);
  assert.deepEqual(report.summary, summarize(report.cases));
  assert.deepEqual(report.gate, computeGate(report.cases));
  assert.deepEqual(report.suites.map(s => s.id).sort(), Object.keys(HEALTH_SERVER_PLAN).sort());
  for (const suite of report.suites) {
    const rows = report.cases.filter(c => c.suiteId === suite.id);
    assert.deepEqual(rows.map(c => c.id).sort(), [...HEALTH_SERVER_PLAN[suite.id]].sort());
    assert.deepEqual(suite.counts, summarize(rows));
  }
  const result=await page.evaluate(()=>{
    const r=window.__savedHealthReport;
    return {scope:r.assessmentScope,runIdPresent:!!r.runId,transfers:r.localRegressionRequirements.map(x=>x.id),cases:r.cases.map(c=>({id:c.id,status:c.status,reason:c.evidence?.reason,actual:c.id==='H13-004'||c.status==='FAIL'?c.evidence.actual:undefined})),frames:document.querySelectorAll('[data-onboarding-fixture]').length};
  });
  const actions = await page.evaluate(start=>window.__authFixture.calls.slice(start).map(({name,action})=>[name,action||''].join('/')),callOffset);
  const allowed = new Set([
    'applicationSession/',
    ...['list','probe','readEvidence','save','saveStatus','report'].map(action=>'internalHealth/'+action),
  ]);
  assert.deepEqual(actions.filter(action=>!allowed.has(action)), [], 'Health dispatched a product or maintenance action');
  assert.equal(actions.filter(action=>action==='internalHealth/save').length,2,'expected one save plus its explicit retry');
  assert.equal(actions.filter(action=>action==='internalHealth/readEvidence').length,1,'all 13 unavailable cases share one evidence request');
  const unavailable=new Set(['H04-019','H08-005','H09-004','H12-031',...Array.from({length:9},(_,i)=>`H05-${String(i+1).padStart(3,'0')}`)]);
  for(const row of result.cases)assert.equal(row.status,unavailable.has(row.id)?'BLOCKED':'PASS',`${row.id}: ${row.reason}; ${JSON.stringify(row.actual)}`);
  assert.equal(result.scope,'IN_APP_HEALTH');assert.equal(result.frames,0);
  for(const id of ['H03-007','H12-049','H12-046','H12-047','H12-048','H13-012']){assert(!result.cases.some(c=>c.id===id),`${id} must not run in-app`);assert(result.transfers.includes(id),`${id} must remain in the local regression requirements`);}
  assert.equal(result.cases.find(c=>c.id==='H16-005')?.status,'PASS','server and in-app Health plans must match');
  for(const id of ['H06-006','H07-012','H13-021'])assert.equal(result.cases.find(c=>c.id===id)?.status,'PASS',`${id} is required in the in-app Health plan`);
  assert.equal(result.cases.find(c=>c.id==='H10-003').status,'PASS');
  assert.equal(result.cases.find(c=>c.id==='H13-004').actual.width,page.viewportSize().width);
  assert(!result.cases.some(c=>/TIMEOUT/.test(c.reason||'')));
  return {scope:'LOCAL_REAL_UI_SYNTHETIC_TRANSPORT',passed:true,durationMs:Date.now()-started,requiresJson:false,saveState:'SAVED',productOrMaintenanceWrites:0,retrySave:true,historyListed:true,privateReportOpened:true,frames:result.frames,cases:result.cases,physicalDevice:false};
}