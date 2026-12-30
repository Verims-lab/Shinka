import { loadStaticEvidence } from "@/foundation/inspection/sourceScanner";
import { probeDomainEntities } from "@/services/internal/entityProbeService";
import { loadHealthEvidence } from "@/services/internal/healthEvidenceService";
import { healthReadError } from '@/services/internal/healthReadService';

const plan = Object.freeze({ H04:['nativeReadiness'], H05:['artifacts','contentCounts','contentLibrary'], H08:['nativeReadiness'], H09:['nativeReadiness','contentLibrary','moonReadiness'], H12:['nativeReadiness'] });
const sourcesFor = suite => suite ? plan[suite] ?? [] : [...new Set(Object.values(plan).flat())];

const memo = fn => { let p; return function () {
  // The first consumer owns the shared deadline/cancellation. Rejections stay
  // shared too: another case cannot restart an exhausted read in this run.
  return p ??= Promise.resolve().then(() => fn.call(this, { remainingMs: this?.remainingMs, signal: this?.signal }));
}; };

// Per-run shared, memoized evidence sources. Each loader is invoked at most once per run.
/** @param {Object} loaders @param {{suiteId?: string|null, invoke?: Function}} options */
export function createHealthContext(loaders = {}, { suiteId = null, invoke } = {}) {
  const bundle = memo(options=>loadHealthEvidence(sourcesFor(suiteId),{...options,invoke}));
  const evidence = key => memo(loaders[key] ?? async function () {
    const result = (await bundle.call(this))[key];
    if (!result || result.diagnostic) throw Object.assign(healthReadError(result?.diagnostic?.code ?? 'INVALID_RESPONSE'), {
      diagnostic:result?.diagnostic, readAttempt:result?.readAttempt,
    });
    return result.data;
  });
  return {
    moonReadiness: evidence('moonReadiness'),
    nativeReadiness: evidence('nativeReadiness'),
    inspection: memo(loaders.inspection ?? loadStaticEvidence),
    artifacts: evidence('artifacts'),
    entityProbe: memo(loaders.entityProbe ?? probeDomainEntities),
    contentCounts: evidence('contentCounts'),
    contentLibrary: evidence('contentLibrary'),
    results: [], expectedCaseIds: [], executionIdentity: {}, testResults: new Map(),
  };
}