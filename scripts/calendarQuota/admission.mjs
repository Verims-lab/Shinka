import assert from 'node:assert/strict';

// Change durable facts *between* successful Check and explicit Continue. The
// new owner is an admitted native user so a foreign receipt cannot be resumed.
export async function changedAdmission(env, reason, preparePending, model) {
  const { controller, receipt } = await preparePending(env,'receipt');
  await controller.retry();
  assert.equal(controller.getSnapshot().canContinue,true);
  const tables = env.f.tables;
  if (reason === 'account') {
    for (const name of ['UserProfile','UserPreferences','UserHealthConsent','UserHealthConsentEvent','UserTermsAcceptance']) {
      const row = tables[name].find(r=>r.user_id === 'ownerA');
      tables[name].push({...row,id:'other-'+row.id,user_id:'ownerB'});
    }
    env.changeOwner('ownerB');
  }
  if (reason === 'withdrawal') Object.assign(tables.UserHealthConsent[0], { consent_status:'WITHDRAWN', withdrawn_at:env.f.now().toISOString() });
  if (reason === 'deletion') tables.UserPrivacyRequest.push({ id:'request',user_id:'ownerA',request_key:'fixture-deletion',
    kind:'DELETE_ACCOUNT',status:'IN_PROGRESS',requested_at:env.f.now().toISOString() });
  if (reason === 'rival') tables.UserCalendarAction.push({...receipt,id:'rival',action_id:crypto.randomUUID()});
  const start = env.requests.length;
  env.provider.window(model.serviceRoleCalls,model.maxConcurrent);
  const change = await env.measure(()=>controller.continueIntent());
  assert.equal(env.requests.length,start+1);
  assert.equal(env.requests.at(-1).id,receipt.action_id);
  assert.ok([401,403,409].includes(env.http.at(-1).status),JSON.stringify(env.http.at(-1)));
  assert.equal(receipt.status,'PENDING'); assert.equal(change.writes,0);
  assert.equal(tables.UserPeriodRecord.find(r=>r.id === receipt.period_id).period_start_date,'2026-10-01');
  assert.equal(controller.getSnapshot().success,null);
  controller.dispose();
  return { change, outcome:env.http.at(-1) };
}
