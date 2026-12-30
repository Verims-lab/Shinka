import { base44 } from '@/api/base44Client';
import { invokeHealthRead, healthReadDiagnostic, healthReadError, sanitizeHealthDiagnostic } from './healthReadService';

const transport = (name, body) => base44.functions.invoke(name, body);
const object = value => value && typeof value === 'object' && !Array.isArray(value);

/** @param {string[]} sources @param {Record<string, any>} options */
export async function loadHealthEvidence(sources, options = {}) {
  const send = options.invoke ?? transport;
  const results = {}, attempts = {};
  const partial = { diagnostic: null };
  let pending = [...sources], outcome;
  try {
    await invokeHealthRead('internalHealth', { action:'readEvidence' }, async (name, body) => {
      const response = await send(name, { ...body, sources: pending });
      if (options.signal?.aborted) throw healthReadError('TEST_CANCELLED');
      const received = response?.data?.results;
      if (!object(received) || Object.keys(received).length !== pending.length || !pending.every(key=>Object.hasOwn(received,key))) throw healthReadError('INVALID_RESPONSE');
      const retry = [];
      for (const key of pending) {
        const row = received[key];
        if (object(row?.data) && !Object.hasOwn(row,'diagnostic')) results[key] = { data:row.data };
        else if (object(row?.diagnostic) && !Object.hasOwn(row,'data')) {
          const diagnostic = sanitizeHealthDiagnostic(row.diagnostic);
          results[key] = { diagnostic };
          if (diagnostic.code==='RATE_LIMITED' && diagnostic.httpStatus===429) retry.push({key, wait:row.retryAfterMs, diagnostic});
        } else results[key] = { diagnostic:healthReadDiagnostic(healthReadError('INVALID_RESPONSE')) };
        attempts[key] = (attempts[key] ?? 0)+1;
      }
      pending = retry.map(row=>row.key);
      if (pending.length) {
        partial.diagnostic = retry[0].diagnostic;
        throw { status:429, diagnostic:partial.diagnostic, data:{retry_after_ms:retry.every(row=>Number.isSafeInteger(row.wait)&&row.wait>=0) ? Math.max(...retry.map(row=>row.wait)) : null} };
      }
      return response;
    }, { ...options, transportIdentity:send, onComplete:value=>{ outcome=value; } });
  } catch (error) {
    if (options.signal?.aborted || [401,403].includes(error.diagnostic?.httpStatus)) throw error;
    outcome = error.readAttempt;
    const latest = healthReadDiagnostic(error);
    for (const key of pending) {
      const noSecondRead = ['RETRY_AFTER_UNKNOWN','BUDGET_EXHAUSTED'].includes(outcome?.state);
      const samePartialResponse = partial.diagnostic && latest.code==='RATE_LIMITED' && latest.requestId===partial.diagnostic.requestId && latest.stage===partial.diagnostic.stage;
      results[key] = { diagnostic: (noSecondRead || samePartialResponse) && results[key]?.diagnostic || latest };
    }
  }
  return Object.fromEntries(sources.map(key=>[key, { ...results[key], readAttempt:outcome && { ...outcome,
    ...(attempts[key] === 1 && !pending.includes(key) && results[key]?.data ? {state:'COMPLETED'} : {}),
  } }]));
}