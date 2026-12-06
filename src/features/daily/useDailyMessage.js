import { useCallback, useEffect, useRef, useState } from 'react';
import { dailyMessageInvoke, isDailyPrivacyError } from '@/services/dailyMessageService';
import { productFailureEvidence, PRODUCT_READ_MS } from '@/services/productReadTransport';
import { useTabVisibility } from '@/hooks/useTabVisibility';
const localContext = () => {
  let zone = ''; try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone; } catch { /* Backend resolves persisted fallback. */ }
  return `${new Date().toDateString()}/${zone}`;
};
export function useDailyMessage(request = dailyMessageInvoke, initial = null, readContext = localContext, active = true, now = Date.now, passive = true) {
  const [value, setValue] = useState(initial), [error, setError] = useState(null), [loading, setLoading] = useState(!initial);
  const [diagnostic, setDiagnostic] = useState(null), [settlement, setSettlement] = useState(null);
  const retryAt=useRef(-Infinity), passiveAt=useRef(-Infinity), offline=useRef(false);
  const profileReadStartedAt=useRef(-Infinity);
  const renderContext = readContext();
  const generation = useRef(0), pending = useRef(null), context = useRef(renderContext);
  const initializedDay = useRef(initial ? context.current : null);
  const ended = useRef(false), needsRead = useRef(false), attempted = useRef(false);
  needsRead.current = !value || !!error;
  const reload = useCallback(async ({ background = false } = {}) => {
    const dayChanged = context.current !== readContext();
    if (dayChanged) setValue(null);
    if (ended.current || offline.current || now() < retryAt.current) return;
    if (pending.current && now()-pending.current.started < PRODUCT_READ_MS) return;
    if (background && ((!passive && attempted.current) || now()-passiveAt.current < 1000)) return;
    if (background) passiveAt.current=now();
    attempted.current=true;
    pending.current?.abort.abort();
    const task={abort:new AbortController(),started:now()};pending.current=task;
    const ticket = ++generation.current;
    setLoading(true); setError(null); setDiagnostic(null); setSettlement(null);
    try {
      // The browser context only invalidates a response; the backend still owns the day key.
      for (let attempt = 0; attempt < 2; attempt++) {
        const requestedContext = readContext();
        const requestedAt = performance.now();
        const readExisting = passive && initializedDay.current === requestedContext;
        if (passive) initializedDay.current = requestedContext;
        const result = await request({readExisting,signal:task.abort.signal,timeoutMs:Math.max(1,PRODUCT_READ_MS-(now()-task.started))});
        if (ticket !== generation.current) return;
        if(now()-task.started>=PRODUCT_READ_MS)throw Object.assign(new Error(),{code:'TIMEOUT'});
        if (requestedContext !== readContext()) {
          if (!passive) break;
          continue;
        }
        if (readExisting && result?.state === 'NO_CURRENT_DAILY' && result.persisted === false && !result.daily) {
          context.current = requestedContext; setValue(null); return;
        }
        if (!result?.persisted || !result?.daily?.id || result.state !== 'ACTIVE_EXISTING_USER') throw Object.assign(new Error(), { code: 'DAILY_READBACK_CONFLICT' });
        context.current = requestedContext; profileReadStartedAt.current=requestedAt; setValue(result); return;
      }
      throw Object.assign(new Error(), { code: 'DAILY_CONTEXT_CHANGED' });
    } catch (e) { if (ticket === generation.current) {
      if (isDailyPrivacyError(e.code)) setValue(null);
      retryAt.current=now()+(e.retryAfterMs||0);setDiagnostic(productFailureEvidence(e));
      if (!passive && e.settlement) setSettlement(e.settlement);
      setError(e.code || 'DAILY_OPERATION_FAILED');
    } }
    finally { if (ticket === generation.current) { pending.current = null; if (passive) passiveAt.current=now(); setLoading(false); } }
  }, [request, readContext, now, passive]);
  const { visible } = useTabVisibility(active, () => { if (!ended.current) void reload({background:true}); });
  useEffect(() => {
    ended.current = false;
    offline.current = navigator.onLine === false;
    if (!initial && visible()) { if (offline.current) setLoading(false); else reload(); }
    const dayChanged = () => context.current !== readContext();
    const expired = () => pending.current && now()-pending.current.started>=PRODUCT_READ_MS;
    const checkDay = () => { if (visible() && (dayChanged() || expired() || (!initial && !attempted.current) || needsRead.current)) void reload({background:true}); };
    // Keep the existing day-boundary observation, not an error retry loop.
    const observeDay = () => {
      if (visible() && ((dayChanged() && initializedDay.current !== readContext()) || expired())) void reload({background:true});
    };
    const invalidate = () => { generation.current++; pending.current?.abort.abort(); pending.current = null; retryAt.current=passiveAt.current=-Infinity;setValue(null); setError(null); setDiagnostic(null);setSettlement(null);setLoading(false); };
    const endSession = () => { ended.current = true; invalidate(); setError('AUTH_REQUIRED'); };
    const privacy = () => { invalidate(); if (passive && visible()) void reload(); };
    const online = () => {offline.current=false;checkDay();};
    const lost = () => {offline.current=true;};
    const timer = passive ? setInterval(observeDay, 30000) : undefined;
    window.addEventListener('online',online);window.addEventListener('offline',lost);
    window.addEventListener('focus', checkDay); document.addEventListener('visibilitychange', checkDay);
    window.addEventListener('shinka-health-access-changed', privacy); window.addEventListener('shinka-session-ended', endSession);
    return () => { generation.current++; pending.current?.abort.abort(); pending.current = null; window.removeEventListener('online',online);window.removeEventListener('offline',lost); ended.current = true; clearInterval(timer); window.removeEventListener('focus', checkDay); document.removeEventListener('visibilitychange', checkDay); window.removeEventListener('shinka-health-access-changed', privacy); window.removeEventListener('shinka-session-ended', endSession); };
  }, [reload, initial, readContext, visible, now, passive]);
  return { value: context.current === renderContext ? value : null, error, loading, reload, diagnostic, settlement, profileReadStartedAt:profileReadStartedAt.current, retryAt:retryAt.current };
}