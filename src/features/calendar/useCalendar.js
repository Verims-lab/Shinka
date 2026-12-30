import { useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { createCalendarController } from './calendarController';
import { calendarInvoke } from '@/services/calendarService';
import { useTabVisibility } from '@/hooks/useTabVisibility';
export function useCalendar(request = calendarInvoke, active = true, owner = null) {
  // Tab return shares the same bounded background read and preserves drafts.
  const { visible } = useTabVisibility(active, () => { if (visible() && controller.getSnapshot().outcome !== 'unknown') controller.refresh({ background: true, tabReturn: true }); });
  const controller = useMemo(() => createCalendarController(request, undefined, undefined, visible, owner), [request, visible, owner]);
  const state = useSyncExternalStore(controller.subscribe, controller.getSnapshot);
  useEffect(() => {
    if (navigator.onLine === false) controller.connectionLost();
    if (visible()) controller.load();
    const refresh = () => { if (visible() && controller.getSnapshot().outcome !== 'unknown') controller.refresh({ background: true, reuseFresh: true }); };
    const online = () => { controller.connectionRestored(); refresh(); };
    const privacy = () => { controller.invalidate(); if (visible()) controller.load(); };
    const offline = () => { controller.connectionLost(); };
    const ended = () => controller.endSession();
    const timer = setInterval(refresh, 60000);
    window.addEventListener('focus', refresh);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    window.addEventListener('shinka-session-ended', ended);
    window.addEventListener('shinka-health-access-changed', privacy);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(timer); controller.dispose();
      window.removeEventListener('focus', refresh); window.removeEventListener('online', online);
      window.removeEventListener('offline', offline); window.removeEventListener('shinka-session-ended', ended); window.removeEventListener('shinka-health-access-changed', privacy);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [controller, visible]);
  // A positive result observation authorizes a separate receipt-only request.
  // Never invoke resume or repeat the original period/consent mutation.
  const uncertain = state.outcome === 'unknown' ? state.pendingOperation : null;
  const budget = useRef({ id: null, attempts: 0, finishes: 0 });
  const observed = uncertain?.status === 'PENDING' && !!uncertain.observedRevision;
  if (uncertain?.action_id && (uncertain.status === 'UNCONFIRMED' || observed) && budget.current.id !== uncertain.action_id) {
    budget.current = { id: uncertain.action_id, attempts: 0, finishes: 0 };
  }
  const canCheck = !!uncertain && budget.current.id === uncertain.action_id && uncertain.status !== 'CONFLICT' && (observed ? budget.current.finishes < 2 : budget.current.attempts < 2) && !state.offline;
  useEffect(() => {
    if (!canCheck || !active || state.waitingToCheck || state.busy || state.loading) return;
    const actionId = uncertain.action_id;
    let timer;
    const verify = () => {
      const current = controller.getSnapshot();
      if (!visible() || current.waitingToCheck || current.busy || current.loading || current.offline ||
          current.outcome !== 'unknown' || current.pendingOperation?.action_id !== actionId || budget.current.id !== actionId) return;
      if (observed) {
        if (!current.pendingOperation.observedRevision || budget.current.finishes >= 2) return;
        budget.current.finishes++;
        void controller.finalizeObserved();
        return;
      }
      if (budget.current.attempts >= 2) return;
      budget.current.attempts++;
      void controller.retry();
    };
    // The page can be backgrounded after scheduling. Resume the same budget
    // on visibility return, including after a timer fired while hidden.
    const schedule = () => {
      clearTimeout(timer);
      if (visible()) timer = setTimeout(verify, observed ? 0 : 2000);
    };
    schedule();
    document.addEventListener('visibilitychange', schedule);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', schedule); };
  }, [active, observed, canCheck, uncertain?.action_id, uncertain?.status, controller, state.waitingToCheck, state.busy, state.loading, state.offline, visible]);

  return { ...state, controller, autoVerifying: canCheck && active };
}