import { ONBOARDING_CLOSURE_UI_TESTS } from '@/foundation/tests/onboardingClosureUiTests';
import { auditScreen } from '@/foundation/tests/onboardingAuditUiTests';
import { closureFixture } from '@/foundation/tests/onboardingClosureFixture';
import { auditProfile } from '@/foundation/tests/onboardingAuditTests';
const selected = new Set(['OV07','OV08','OV10','OV11']);
async function normal(language) {
 const backend = await closureFixture();
 await backend.request('saveProfile',auditProfile);
 const calls = [], transitions = [];
 const invoke = backend.client.functions.invoke;
 backend.client.functions.invoke = async (name, body) => {
   calls.push({function:name, action:body.action, phase:'sent'});
   const response = await invoke(name,body);
   calls.push({function:name, action:body.action, phase:'returned', state:response.data?.state || null, persisted:response.data?.persisted ?? null});
   return response;
 };
 await auditScreen('AUTHENTICATED_CYCLE_STEP',async (fixture,host,wait,turn) => {
   fixture.locale(language);
   await wait(()=>host.querySelector(`main[lang=${language}]`));
   const date=host.querySelector('#period_start_date'), win=date.ownerDocument.defaultView;
   Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype,'value').set.call(date,'2026-10-01');
   date.dispatchEvent(new win.Event('input',{bubbles:true}));
   host.querySelector('#health_consent').click();await turn();
   const submit=[...host.querySelectorAll('button')].find(el=>el.textContent.trim()===(language==='tr'?'Bitir':'Finish'));if(!submit || submit.disabled)throw new Error('MISSING_FINISH');
   submit.click();
   await wait(()=>fixture.transitions.some(row=>row.next==='ACTIVE_EXISTING_USER'));
   transitions.push(...fixture.transitions.map(row=>row.next));
 },{},{request:backend.request,props:{dailyRequest:backend.daily}});
 const order=calls.map(row=>[row.function,row.action,row.phase].join('/')).join('|');
 const expected='onboarding/saveCycle/sent|onboarding/saveCycle/returned|dailyMessage/today/sent|dailyMessage/today/returned';
 return {language,passed:order===expected && calls[1].persisted===true && backend.rows.user_period_record.length===1 && backend.rows.user_daily_message.length===1,finishClicks:1,calls,transitions};
}
window.runCycleProbe=async () => {
 const tests=[], sample=[];
 for(const [id, , run] of ONBOARDING_CLOSURE_UI_TESTS.filter(row=>selected.has(row[0]))) {
   try {await run({});tests.push({id,passed:true});}catch(error){tests.push({id,passed:false,error:String(error.message||error).slice(0,180)});}
 }
 for(const language of ['tr','en']) {
  try {sample.push(await normal(language));}catch(error){sample.push({language,passed:false,error:String(error.message||error).slice(0,180)});}
 }
 return {tests,normal:sample};
};
