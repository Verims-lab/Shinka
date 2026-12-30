import { base44 } from '@/api/base44Client';
import { BUILD_MARKER } from '../buildMarker';
import { SOURCE_SET_VERSION } from '../sourceInventory';
import { HEALTH_CATALOG_VERSION, CLASS, APPLICABILITY } from './constants';
import { ev, verdict } from './evidence';
import { summarize } from './aggregate';
import { resolveEnvironment } from '../environment';
import { EXECUTION_CONTRACT, checkExecutionResults } from '../../../base44/shared/healthExecutionEvidence.js';
import { FUNCTIONAL_ORIGIN, FUNCTIONAL_PLAN } from '../../../base44/shared/functionalPlan.js';

export { FUNCTIONAL_PLAN };
const identity = { buildMarker: BUILD_MARKER, healthCatalogVersion: HEALTH_CATALOG_VERSION, sourceSetVersion: SOURCE_SET_VERSION };
const plannedCaseIds = FUNCTIONAL_PLAN.map(row => row.id);
const proof = (value, reason = 'PROOF_MISMATCH') => {
  if (!value) throw Object.assign(new Error(reason), { reason });
};
const timeout = (work, ms) => {
  let timer;
  return Promise.race([work, new Promise((_,reject) => {
    timer = setTimeout(() => reject({ reason: 'TIMEOUT' }), ms);
  })]).finally(() => clearTimeout(timer));
};
async function invoke(body) {
  const result = await timeout(base44.functions.invoke('internalHealth',body), 45000);
  return result.data;
}

export function functionalGate(cases, hosted) {
  const complete = checkExecutionResults(cases, plannedCaseIds, identity).ok;
  const ready = hosted === true && complete && cases.every((row,i) => row.id === plannedCaseIds[i] &&
    row.status === 'PASS' && row.evidence?.classification === CLASS.LIVE_ENFORCEMENT);
  return { ready, status: ready ? 'PASS' : cases.some(row => row.status === 'FAIL') ? 'FAIL' :
    cases.some(row => row.status === 'BLOCKED') ? 'BLOCKED' : 'NOT_RUN' };
}

// Native IDs are compared in memory only. Only bounded counts and predicates
// enter the export, never user data, identifiers, tickets or raw responses.
export function verifyFunctionalStep(id, ui, db, prior) {
  proof(!db.empty && db.profile && db.preferences && db.daily && db.category);
  proof(ui?.reopened === true && ui?.authenticated === true);
  if (prior) proof(['profile','preferences','daily','category'].every(key => db[key] === prior[key]));
  const rows = db.periods, actions = db.receipts;
  const exactly = (key, day) => !!key && rows.filter(r => r.id === key && r.date === day).length === 1;
  proof(actions.every(a => a.applied) && (prior?.receipts || []).every((a,i) => a.id === actions[i]?.id));
  if (id !== 'HF01') {
    proof(db.consent && db.event && actions[0]?.initial === true &&
      actions.slice(1).every(a => a.initial === false));
    if (prior?.consent) proof(db.consent === prior.consent && db.event === prior.event);
  }
  const chain = actions.map(a => a.kind).join(',');
  switch (id) {
    case 'HF01':
      proof(!chain && !rows.length && !db.consent && !db.event && !db.edited && ui.daily === db.daily && ui.profileVerified);
      break;
    case 'H08-901':
      proof(chain === 'add' && actions[0].date === ui.day && rows.length === 1 && exactly(ui.period,ui.day) &&
        ui.disabledBeforeConsent && ui.doubleTap && ui.mutations === 1 && ui.confirmed && ui.singleOnReopen);
      break;
    case 'HF02':
      proof(chain === 'add,add' && actions[1].date === ui.day && rows.length === 2 && exactly(ui.period,ui.day) &&
        exactly(prior.periods[0].id,prior.periods[0].date) && ui.lostReply && ui.offline && ui.confirmed &&
        ui.mutations === 1 && ui.singleOnReopen);
      break;
    case 'HF03':
      proof(chain === 'add,add,edit' && rows.length === 2 && actions[2].target === ui.period &&
        actions[2].date === ui.day && exactly(ui.period,ui.day) && !rows.some(r => r.date === ui.old) &&
        prior.periods.some(r => r.id === ui.period && r.date === ui.old) && ui.confirmed && ui.oldAbsent);
      break;
    case 'HF04':
      proof(chain === 'add,add,edit,delete,delete' && !rows.length && prior.periods.length === 2 &&
        prior.periods.every(p => actions.slice(3).some(a => a.target === p.id)) && ui.confirmed && ui.absent);
      break;
    case 'HF05':
      proof(ui.validation === 'CALENDAR_MONTH_INVALID' && ui.denied === 401 && ui.interrupted && ui.restored);
      break;
    case 'HF06':
      proof(db.edited && ui.language === db.language && db.language !== prior.language &&
        ui.theme === db.theme && db.theme !== (prior.theme ?? 'light') && ui.profileVerified);
      break;
    case 'HF07':
      proof(ui.category === db.category && ui.count === 1 && ui.daily === db.daily);
      break;
    default: proof(false);
  }
  return { screenVerified: true, independentNativeRead: true, periods: rows.length, applied: actions.length };
}

export async function runFunctional(onProgress) {
  const started = new Date(), rows = FUNCTIONAL_PLAN.map(row => ({ ...row, suiteId:'HF', status:'NOT_RUN', blocker:true,
    applicability:APPLICABILITY.CURRENT, attempted:false, executed:false, durationMs:0 }));
  const driver = Reflect.get(window, '__shinkaFunctionalStep');
  const hosted = import.meta.env.PROD && resolveEnvironment().id === 'PUBLISHED' && location.origin === FUNCTIONAL_ORIGIN &&
    window.top === window && typeof driver === 'function';
  let run, prior, actions = [], index = 0, at = performance.now(), cleanup = 'NOT_RUN';
  const record = (status, reason, actual = {}) => {
    const row = rows[index];
    const evidence = ev(CLASS.LIVE_ENFORCEMENT, 'Hosted UI + native inspection', actual, row.title, reason);
    Object.assign(row, verdict(status === 'PASS', evidence, status), {
      attempted:true, executed:status !== 'BLOCKED', durationMs:Math.round(performance.now()-at),
      execution:{ ...identity, contract:EXECUTION_CONTRACT, caseId:row.id },
    });
    onProgress([...rows]);
  };
  const inspect = async () => {
    const snapshot = await invoke({action:'functionalInspect',ticket:run.ticket,actions});
    proof(snapshot.runId === run.runId && snapshot.ticket && snapshot.evidence);
    run.ticket = snapshot.ticket;
    return snapshot.evidence;
  };
  const step = async id => {
    const ui = await timeout(driver({id,runId:run.runId,build:BUILD_MARKER}), 360000);
    proof(ui?.runId === run.runId && Array.isArray(ui.actions) && ui.actions.length <= 5);
    actions = ui.actions;
    return ui;
  };
  try {
    proof(hosted, 'HOSTED_DRIVER_REQUIRED');
    run = await invoke({action:'functionalStart'});
    proof(run?.catalog === HEALTH_CATALOG_VERSION && run.ticket && run.runId,'CONFIG_REQUIRED');
    for (index=0;index<rows.length-1;index++) {
      at = performance.now();
      const id = rows[index].id;
      onProgress([...rows],id);
      const ui = await step(id);
      if (ui.failure) throw {reason:ui.failure};
      const db = await inspect();
      record('PASS','UI_AND_NATIVE_MATCH',verifyFunctionalStep(id,ui,db,prior));
      prior = db;
    }
  } catch (error) {
    const status = error?.response?.status ?? error?.status;
    const reason = error?.reason ?? error?.response?.data?.error_code ?? error?.data?.error_code;
    const safe = /^(FUNCTIONAL_[A-Z_]+|HOSTED_DRIVER_REQUIRED|CONFIG_REQUIRED|TIMEOUT|ACCOUNT_REQUIRED|CONSENT_REQUIRED|UI_FAILED|PROOF_MISMATCH|ACCESS_DENIED|RATE_LIMITED|SERVICE_UNAVAILABLE)$/.test(reason) ? reason : 'RUN_INTERRUPTED';
    record(!run || ['ACCOUNT_REQUIRED','CONSENT_REQUIRED'].includes(safe) || [429,503].includes(status) ? 'BLOCKED' : 'FAIL', safe);
  } finally {
    if (run?.ticket) {
      index = rows.length-1;
      at = performance.now();
      try {
        onProgress([...rows],'HF08');
        const stopped = await step('HF08');
        proof(stopped.stopped === true);
        const before = await inspect();
        const result = await invoke({ action:'functionalCleanup', ticket:run.ticket });
        proof(result.runId === run.runId && result.empty === true && Number.isInteger(result.removed) &&
          (before.empty ? result.removed === 0 : result.removed > 0));
        cleanup = 'PASS';
        record('PASS','NATIVE_ABSENCE_VERIFIED',{removed:result.removed,empty:true});
      } catch {
        cleanup = 'FAIL';
        record('FAIL','CLEANUP_UNCONFIRMED');
      }
    }
  }
  return { ...identity, scope:'HOSTED_FUNCTIONAL', runId:run?.runId ?? null,
    environment:resolveEnvironment().id, startedAt:started.toISOString(), completedAt:new Date().toISOString(),
    plannedCaseIds, cases:rows, summary:summarize(rows), cleanup, gate:functionalGate(rows,hosted) };
}
