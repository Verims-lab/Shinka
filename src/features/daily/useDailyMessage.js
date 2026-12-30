import { useCallback, useEffect, useRef, useState } from 'react';
import { dailyMessageInvoke, isDailyPrivacyError } from '@/services/dailyMessageService';
import { productFailureEvidence, PRODUCT_READ_MS } from '@/services/productReadTransport';
import { useTabVisibility } from '@/hooks/useTabVisibility';
import { createDailyAssignmentRecovery } from './dailyAssignmentRecovery';
const MIN_ASSIGNMENT_BACKOFF_MS = 2000;
const localContext = () => {
  let zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* Backend resolves persisted fallback. */ }
  return `${new Date().toDateString()}/${zone}`;
};
export function useDailyMessage(request = dailyMessageInvoke, initial = null, readContext = localContext, active = true, now = Date.now, passive = true, observeOnly = false) {
  const [value, setValue] = useState(initial), [error, setError] = useState(null), [loading, setLoading] = useState(!initial);
  const [diagnostic, setDiagnostic] = useState(null), [settlement, setSettlement] = useState(null);
  const [assignmentNotAttempted, setAssignmentNotAttempted] = useState(false);
  const retryAt=useRef(-Infinity), passiveAt=useRef(-Infinity), offline=useRef(false);
  const profileReadStartedAt=useRef(-Infinity);
  // Observation only. It never schedules a write or releases the assignment fence.
  const observedUnbound = useRef(null);
  const renderContext = readContext();
  const generation = useRef(0), pending = useRef(null), context = useRef(renderContext);
  const [assignment] = useState(() => createDailyAssignmentRecovery(initial ? renderContext : null));
  const [recovery, setRecovery] = useState(null);
  const ended = useRef(false), needsRead = useRef(false), attempted = useRef(false);
  needsRead.current = !value || !!error;
  const reload = useCallback(async ({ background = false, resume = false } = {}) => {
    const dayChanged = context.current !== readContext();
    if (dayChanged) setValue(null);
    if (ended.current || offline.current || now() < retryAt.current) return;
    if (pending.current && now()-pending.current.started < PRODUCT_READ_MS) return;
    if (background && ((!passive && attempted.current) || (!dayChanged && now()-passiveAt.current < 1000))) return;
    if (background) passiveAt.current=now();
    attempted.current=true;
    pending.current?.abort.abort();
    const task={abort:new AbortController(),started:now()};pending.current=task;
    const ticket = ++generation.current;
    setLoading(true); setError(null); setDiagnostic(null); setSettlement(null); setAssignmentNotAttempted(false);
    if (passive) setRecovery(null);
    let attempt = null, requestedContext;
    try {
      // The browser context only invalidates a response; the backend still owns the day key.
      for (let pass = 0; pass < 2; pass++) {
        requestedContext = readContext();
        const requestedAt = performance.now();
        attempt = assignment.begin(requestedContext);
        const manual = resume && pass === 0 && !background && !dayChanged && attempt.readExisting;
        const newAttempt = manual && observedUnbound.current === requestedContext;
        observedUnbound.current = null;
        const readExisting = !manual && (observeOnly || attempt.readExisting);
        const result = await request({readExisting,...(manual && !newAttempt ? {resume:true} : {}),signal:task.abort.signal,timeoutMs:Math.max(1,PRODUCT_READ_MS-(now()-task.started))});
        if (ticket !== generation.current) return;
        if(now()-task.started>=PRODUCT_READ_MS)throw Object.assign(new Error(),{code:'TIMEOUT'});
        if (requestedContext !== readContext()) {
          if (!passive) break;
          continue;
        }
        if ((readExisting || manual) && result?.state === 'NO_CURRENT_DAILY' && result.persisted === false && !result.daily) {
          if (result.pendingDaily === false) observedUnbound.current = requestedContext;
          context.current = requestedContext; setValue(null);
          if (!passive) setError('DAILY_OPERATION_FAILED');
          return;
        }
        if (!result?.persisted || !result?.daily?.id || result.state !== 'ACTIVE_EXISTING_USER') throw Object.assign(new Error(), { code: 'DAILY_READBACK_CONFLICT' });
        context.current = requestedContext; profileReadStartedAt.current=requestedAt; setValue(result); return;
      }
      throw Object.assign(new Error(), { code: 'DAILY_CONTEXT_CHANGED' });
    } catch (e) { if (ticket === generation.current) {
      if (isDailyPrivacyError(e.code)) setValue(null);
      const provenNoAssignment = attempt && !attempt.readExisting && e.assignmentNotAttempted === true;
      setAssignmentNotAttempted(!!provenNoAssignment);
      retryAt.current = now() + Math.max(e.retryAfterMs ?? 0, provenNoAssignment ? MIN_ASSIGNMENT_BACKOFF_MS : 0);
      if (provenNoAssignment && assignment.release(attempt, e) && passive) setRecovery({ context: requestedContext, at: retryAt.current });
      setDiagnostic(productFailureEvidence(e));
      if (e.settlement) setSettlement(e.settlement);
      setError(e.code || 'DAILY_OPERATION_FAILED');
    } }
    finally { if (ticket === generation.current) { pending.current = null; if (passive) passiveAt.current=now(); setLoading(false); } }
  }, [request, readContext, now, passive, assignment, observeOnly]);
  const { visible } = useTabVisibility(active, () => {
    if (ended.current || !visible()) return;
    void reload({background:true});
  });
  useEffect(() => {
    if (!active || !recovery) return;
    const delay = recovery.at - now();
    // Long server hints remain enforced by reload on the next visible event.
    if (delay > 2147483647) return;
    const timer = setTimeout(() => {
      if (visible() && recovery.context === readContext()) void reload({background:true});
    }, Math.max(0, delay));
    return () => clearTimeout(timer);
  }, [active, recovery, now, readContext, reload, visible]);
  useEffect(() => {
    ended.current = false;
    offline.current = navigator.onLine === false;
    if (!initial && visible()) { if (offline.current) setLoading(false); else reload(); }
    const dayChanged = () => context.current !== readContext();
    const expired = () => pending.current && now()-pending.current.started>=PRODUCT_READ_MS;
    const checkDay = () => { if (visible() && (dayChanged() || expired() || (!initial && !attempted.current) || needsRead.current)) void reload({background:true}); };
    // Keep the existing day-boundary observation, not an error retry loop.
    const observeDay = () => {
      if (visible() && ((dayChanged() && !assignment.hasSeen(readContext())) || expired())) void reload({background:true});
    };
    const invalidate = () => { observedUnbound.current=null; generation.current++; pending.current?.abort.abort(); pending.current = null; passiveAt.current=-Infinity;setRecovery(null);setValue(null); setError(null); setDiagnostic(null);setSettlement(null);setAssignmentNotAttempted(false);setLoading(false); };
    const endSession = () => { ended.current = true; invalidate(); setError('AUTH_REQUIRED'); };
    const privacy = () => { invalidate(); if (passive && visible()) void reload(); };
    const online = () => {offline.current=false;checkDay();};
    const lost = () => {offline.current=true;};
    const timer = passive ? setInterval(observeDay, 30000) : undefined;
    window.addEventListener('online',online);window.addEventListener('offline',lost);
    window.addEventListener('focus', checkDay); document.addEventListener('visibilitychange', checkDay);
    window.addEventListener('shinka-health-access-changed', privacy); window.addEventListener('shinka-session-ended', endSession);
    return () => { generation.current++; pending.current?.abort.abort(); pending.current = null; window.removeEventListener('online',online);window.removeEventListener('offline',lost); ended.current = true; clearInterval(timer); window.removeEventListener('focus', checkDay); document.removeEventListener('visibilitychange', checkDay); window.removeEventListener('shinka-health-access-changed', privacy); window.removeEventListener('shinka-session-ended', endSession); };
  }, [reload, initial, readContext, visible, now, passive, assignment]);
  return { value: context.current === renderContext ? value : null, error, loading, reload, diagnostic, settlement, assignmentNotAttempted, profileReadStartedAt:profileReadStartedAt.current, retryAt:retryAt.current };
}