// One five-minute freshness read while visible, plus coalesced return/online
// events. Ordinary refresh retains data; privacy/session boundaries clear it.
export const PATTERN_REFRESH_MS = 300000;
export const PATTERN_RUNTIME = Object.freeze({
  now: () => Date.now(), set: (fn, ms) => setTimeout(fn, ms), clear: id => clearTimeout(id),
});
/** @param {any} controller @param {typeof PATTERN_RUNTIME} runtime @param {EventTarget} target @param {Pick<EventTarget,'addEventListener'|'removeEventListener'> & {visibilityState:string}} doc */
export function bindPatternLifecycle(controller, runtime = PATTERN_RUNTIME, target = window, doc = document) {
  let sessionEnded = false, timer = null;
  const visible = () => !sessionEnded && doc.visibilityState === 'visible';
  const refresh = () => { if (visible()) return controller.refresh({ background: true }); };
  const stopTimer = () => { if (timer !== null) runtime.clear(timer); timer = null; };
  const schedule = () => { if (timer === null && visible()) timer = runtime.set(tick, PATTERN_REFRESH_MS); };
  const tick = () => { timer = null; void refresh(); schedule(); };
  const visibility = () => {
    if (!visible()) { stopTimer(); return; }
    schedule(); void refresh();
  };
  const privacy = () => { controller.invalidate(); void refresh(); };
  const ended = () => { sessionEnded = true; stopTimer(); controller.endSession(); };
  const online = () => { controller.connectionRestored(); return refresh(); };
  const offline = () => controller.connectionLost();
  if (visible()) void controller.refresh();
  schedule();
  target.addEventListener('focus', refresh); target.addEventListener('online', online); target.addEventListener('offline', offline);
  target.addEventListener('shinka-health-access-changed', privacy); target.addEventListener('shinka-session-ended', ended);
  doc.addEventListener('visibilitychange', visibility);
  return () => {
    sessionEnded = true; stopTimer(); controller.dispose();
    target.removeEventListener('focus', refresh); target.removeEventListener('online', online); target.removeEventListener('offline', offline);
    target.removeEventListener('shinka-health-access-changed', privacy); target.removeEventListener('shinka-session-ended', ended);
    doc.removeEventListener('visibilitychange', visibility);
  };
}