import { createTestProgress } from './testProgress';
import { STATUS, CLASS, APPLICABILITY, RUNNER, CASE_TIMEOUT_MS } from "./constants";
import { ev, enforceEvidence } from "./evidence";
import { summarize, computeGate } from "./aggregate";
import { checkCatalog } from "./integrity";
import { buildReport, toCaseRecord } from "./report";
import { createHealthContext } from "./context";
import { SUITES } from "./suites";
import { HEALTH_CASES, IN_APP_HEALTH_CASES } from "./catalog";
import { classifyError, withTimeout, ERROR_CODES, ShinkaError } from "@/foundation/errors";
import { BUILD_MARKER } from '../buildMarker';
import { SOURCE_SET_VERSION } from '../sourceInventory';
import { HEALTH_CATALOG_VERSION } from './constants';
import { EXECUTION_CONTRACT, checkExecutionResults } from '../../../base44/shared/healthExecutionEvidence.js';
const identity = { buildMarker: BUILD_MARKER, healthCatalogVersion: HEALTH_CATALOG_VERSION, sourceSetVersion: SOURCE_SET_VERSION };

const INTEGRITY_CASES = ["H16-001", "H16-002", "H16-003", "H16-004"];

export async function executeCase(def, ctx, parentSignal = undefined) {
  const meta = toCaseRecord(def);
  if (def.applicability !== APPLICABILITY.CURRENT) {
    const reason = def.applicability === APPLICABILITY.FUTURE ? "FUTURE_PACKAGE — not active for current BuildMarker" : "EXTERNAL_RELEASE — tracked separately, not a fake PASS";
    return { ...meta, status: STATUS.NOT_APPLICABLE, attempted: false, executed: false, durationMs: 0,
      evidence: ev(CLASS.RECORDED_DECISION, "Health catalog applicability", def.applicability, APPLICABILITY.CURRENT, reason) };
  }
  const t0 = performance.now(), budget = def.timeoutMs || CASE_TIMEOUT_MS;
  const progress = createTestProgress(ctx.onTestProgress);
  const controller=new AbortController();
  let rejectAbort;
  const cancelled=new Promise((_,reject)=>{rejectAbort=()=>reject(Object.assign(new Error('TEST_CANCELLED'),{code:'TEST_CANCELLED'}));});
  controller.signal.addEventListener('abort',rejectAbort,{once:true});
  const abort=()=>controller.abort(); parentSignal?.addEventListener('abort',abort,{once:true});
  if(parentSignal?.aborted)controller.abort();
  try {
    const work = Promise.resolve().then(() => {
      if(controller.signal.aborted) throw Object.assign(new Error('TEST_CANCELLED'),{code:'TEST_CANCELLED'});
      if (typeof def.run !== 'function') throw new Error('HEALTH_RUNNER_MISSING');
      return def.run({...ctx,signal:controller.signal,onTestProgress:progress.update,remainingMs:()=>Math.max(0,budget-(performance.now()-t0))});
    });
    const r = await withTimeout(Promise.race([work,cancelled]), budget);
    if (controller.signal.aborted) throw Object.assign(new Error('TEST_CANCELLED'),{code:'TEST_CANCELLED'});
    if (performance.now()-t0 >= budget) throw new ShinkaError(ERROR_CODES.TIMEOUT);
    const helpers = progress.snapshot();
    if (helpers.completed.length || helpers.active) r.evidence = {...r.evidence, actual:{...r.evidence.actual,helpers}};
    const result = enforceEvidence({ ...meta, ...r, attempted: true, executed: true, durationMs: Math.round(performance.now() - t0),
      execution: { contract: EXECUTION_CONTRACT, caseId: def.id, ...identity } });
    if (!Object.values(STATUS).includes(result.status) || !checkExecutionResults([result], [def.id], identity).ok) {
      return { ...result, status: STATUS.FAIL, evidence: ev(CLASS.SYNTHETIC_RUNTIME,def.id,null,'executed predicate and bound nonempty evidence','INVALID_EXECUTION_EVIDENCE') };
    }
    return result;
  } catch (e) {
    const code = ['TEST_TIMEOUT','TEST_CANCELLED'].includes(e?.code) ? e.code : classifyError(e);
    const timedOut = [ERROR_CODES.TIMEOUT,'TEST_TIMEOUT','TEST_CANCELLED'].includes(code);
    return { ...meta, status: timedOut ? STATUS.BLOCKED : STATUS.FAIL, attempted: true, executed: !timedOut,
      durationMs: Math.round(performance.now() - t0),
      evidence: ev(def.classification, def.id, {code,helpers:progress.snapshot()}, "runner completes within bound", timedOut ? `${code === ERROR_CODES.TIMEOUT ? 'TIMEOUT' : code} within ${budget}ms case budget` : `RUNNER_ERROR:${code}`) };
  } finally {progress.close();controller.signal.removeEventListener('abort',rejectAbort);controller.abort();parentSignal?.removeEventListener('abort',abort);}
}

/** @param {{suiteId?: string|null, onProgress?: (done: number, total: number) => void, signal?: AbortSignal}} [options] */
export async function runHealth({ suiteId = null, onProgress, signal } = {}) {
  const scope = suiteId ? `SUITE:${suiteId}` : "FULL";
  const started = new Date();
  const ctx = createHealthContext({}, {suiteId});
  const selected = IN_APP_HEALTH_CASES.filter((c) => !suiteId || c.suiteId === suiteId);
  if (!selected.length) throw new Error('HEALTH_RUN_EMPTY_PLAN');
  const ordered = [...selected.filter((c) => c.runnerType !== RUNNER.META), ...selected.filter((c) => c.runnerType === RUNNER.META)];
  const results = [];
  for (const def of ordered) {
    if(signal?.aborted)throw new Error('HEALTH_RUN_CANCELLED');
    ctx.results = results.slice();
    ctx.expectedCaseIds = ordered.slice(0,results.length).map(row=>row.id);
    ctx.executionIdentity = identity;
    results.push(await executeCase(def, ctx, signal));
    onProgress?.(results.length, ordered.length);
  }
  if (signal?.aborted) throw new Error('HEALTH_RUN_CANCELLED');
  const completed = new Date();
  const summary = summarize(results);
  const catalogIntegrity = suiteId
    ? checkCatalog(SUITES, HEALTH_CASES).ok
    : INTEGRITY_CASES.every((id) => results.find((r) => r.id === id)?.status === STATUS.PASS);
  const integrityOk = catalogIntegrity && checkExecutionResults(results, selected.map(row=>row.id), identity).ok;
  const gate = computeGate(results, { fullScope: !suiteId, integrityOk });
  return buildReport({ scope, suiteId, started, completed, results, summary, gate, plannedCaseIds: selected.map(row=>row.id) });
}