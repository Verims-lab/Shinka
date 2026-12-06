import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { healthUploadSigner } from '../base44/shared/healthPersistence.js';
import { internalHealthOperation } from '../base44/shared/internalHealthOperations.js';

// Native Health handler over a server-side, isolated SDK fixture. Page reload
// destroys the client, but not the fixture's persisted report or audit row.
export async function checkHealthReportRecovery(browser, origin) {
  const context=await browser.newContext({locale:'en-US',viewport:{width:390,height:844}});
  const page=await context.newPage(), rows=[], actions=[], errors=[];
  const privateUrl='https://health-recovery.example.invalid/report.json';
  let uploads=0, signedReads=0, statuses=0, failCreate=false, truncatedAck=true;
  const signer=healthUploadSigner('local-synthetic-health-recovery-fixture');
  const client={asServiceRole:{entities:{InternalHealthRun:{
    filter:async query=>structuredClone(rows.filter(row=>Object.entries(query).every(([k,v])=>row[k]===v))),
    create:async row=>{if(failCreate){failCreate=false;throw new Error('SYNTHETIC_CREATE_FAILURE');}rows.push({id:randomUUID(),...row});return structuredClone(rows.at(-1));},
    get:async id=>structuredClone(rows.find(row=>row.id===id)),
  }},integrations:{Core:{
    UploadPrivateFile:async()=>{uploads++;return {file_uri:'private://health-recovery'};},
    CreateFileSignedUrl:async({file_uri})=>{assert.equal(file_uri,'private://health-recovery');signedReads++;return {signed_url:privateUrl};},
  }}}};
  page.on('pageerror',error=>errors.push(error.message));
  await context.route('**/*',async route=>{
    const request=route.request(), url=new URL(request.url());
    if(url.href===privateUrl)return route.fulfill({json:{synthetic:true}});
    if(url.origin!==origin)return route.abort();
    if(url.pathname!=='/__shinka_health_report_fixture')return route.continue();
    const body=request.postDataJSON();actions.push(body.action);
    try {
      const result=await internalHealthOperation(client,body,{uploadSigner:signer});
      if(body.action==='save'&&truncatedAck){truncatedAck=false;return route.fulfill({json:{id:result.id}});} // The row exists, but its acknowledgement lacks the run ID.
      if(body.action==='saveStatus' && ++statuses===1)return route.fulfill({json:{...result,run_id:randomUUID()}});
      return route.fulfill({json:result});
    } catch (error) {return route.fulfill({status:error.status??500,json:{error_code:error.code??'SYNTHETIC_HEALTH_FAILURE',...(error.uploadReceipt?{uploadReceipt:error.uploadReceipt}:{})}});}
  });
  const saveState=state=>page.locator(`[data-save-state=${state}]`);
  const terminalState=page.locator('[data-save-state]:not([data-save-state=SAVING])');
  const assertWrites=()=>{assert.equal(uploads,1);assert.equal(rows.length,1);assert.equal(actions.filter(a=>a==='save').length,1);};
  try {
    await page.goto(`${origin}/internal/health?appFixture=1&sdkSession=admin&healthReportRecovery=1`);
    await page.getByRole('button',{name:'Run suite',exact:true}).click();
    await terminalState.waitFor({timeout:30000});
    assert.equal(await terminalState.getAttribute('data-save-state'),'UNKNOWN','a missing run ID must not be announced as saved');
    assertWrites();const originalRun=rows[0].run_id;
    const check=page.getByRole('button',{name:'Check this report’s saved status',exact:true});
    await check.click();
    await page.getByText('HEALTH_HISTORY_READBACK_FAILED',{exact:true}).waitFor({state:'attached'});
    assert(await saveState('UNKNOWN').isVisible());assertWrites();
    await check.click();await saveState('SAVED').waitFor({timeout:30000});
    assert.deepEqual(actions.filter(a=>a==='saveStatus'),['saveStatus','saveStatus']);assertWrites();

    const offset=actions.length;
    await page.reload();const open=page.getByRole('button',{name:'Open private report',exact:true});await open.waitFor();
    assert.equal(await page.locator('[data-save-state]').count(),0);
    assert(actions.slice(offset).length>0&&actions.slice(offset).every(a=>a==='list'),'reopen should only read the stored history');
    assert.equal(signedReads,0);assert.equal(await open.count(),1);assertWrites();
    const popupReady=page.waitForEvent('popup');await open.click();const popup=await popupReady;
    await popup.waitForURL(privateUrl);assert.equal(await popup.evaluate(()=>window.opener),null);
    await popup.close();
    assert.equal(signedReads,1);assert.equal(rows[0].run_id,originalRun);assertWrites();
    // A real SDK error exposes response data directly. Retry must keep the
    // signed, report-bound upload receipt and not upload the same file twice.
    failCreate=true;
    await page.getByRole('button',{name:'Run suite',exact:true}).click();await saveState('UNKNOWN').waitFor({timeout:30000});
    await page.getByText('HEALTH_HISTORY_CREATE_FAILED',{exact:true}).waitFor({state:'attached'});
    assert.equal(uploads,2);assert.equal(rows.length,1);
    await page.getByRole('button',{name:'Save this report again',exact:true}).click();await saveState('SAVED').waitFor({timeout:30000});
    assert.equal(uploads,2,'same-run retry uploaded the artifact again');assert.equal(rows.length,2);
    assert.equal(actions.filter(a=>a==='save').length,3);assert.equal(new Set(rows.map(row=>row.run_id)).size,2);
    assert.deepEqual(errors,[]);
    return {scope:'LOCAL_REAL_APP_NATIVE_HANDLER_SYNTHETIC_SDK',passed:true,uploads,historyRows:rows.length,readOnlyStatusChecks:statuses,fullReloadReadOnly:true,signedReads,sameRunUploadReused:true,physicalDevice:false};
  } finally {await context.close();}
}
