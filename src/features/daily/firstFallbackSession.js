// A tab-local write fence, never evidence of authentication or onboarding completion.
// Persist only the write fence, timing and a stop bit. Safe diagnostics
// remain in memory and cannot be supplied by editing sessionStorage.
const failures = new Map();
const KEY = 'shinka-first-daily-fence-v1';
const memory = new Map();
const storage = () => { try { return window.sessionStorage; } catch { return null; } };
function read(owner) {
  const store=storage();
  try { const value=JSON.parse(store?.getItem(KEY) || '{}'); const item=value[owner];
    if(item?.pending===true && (item.shownAt===null || Number.isFinite(item.shownAt))) { memory.set(owner,item);return item; }
  } catch { /* Fail closed through the in-memory fence. */ }
  return memory.get(owner) || null;
}
function write(owner, item) {
  memory.set(owner,item);
  const store=storage();if(!store)return false;
  try { const all=JSON.parse(store.getItem(KEY)||'{}'); all[owner]=item; const encoded=JSON.stringify(all);store.setItem(KEY,encoded);return store.getItem(KEY)===encoded; } catch { return false; }
}
export function reserveFirstDaily(owner) {
  if(typeof owner!=='string'||!owner||read(owner)?.pending)return false;
  failures.delete(owner);
  return write(owner,{pending:true,shownAt:null});
}
export function stopFirstFallback(owner, code, stage) {
  const current=read(owner);
  if (!current) return;
  failures.set(owner,{code,stage});
  write(owner,{...current,stopped:true});
  window.dispatchEvent(new Event('shinka-first-fallback-updated'));
}
export function firstFallbackFailure(owner) {
  return owner && read(owner)?.stopped ? failures.get(owner) || {code:'DAILY_RESPONSE_INVALID',stage:'DAILY_REQUEST'} : null;
}
export function showFirstFallback(owner, now=Date.now(), retryAt=0) {
  const current=read(owner);if(current?.stopped)return current;
  const item={pending:true,shownAt:current?.shownAt ?? now,retryAt:Math.max(current?.retryAt || 0,Number.isFinite(retryAt)?retryAt:0)};write(owner,item);return item;
}
export function holdFirstFallback(owner, delay, now=Date.now()) {
  const current=read(owner);if(!current||!Number.isFinite(delay)||delay<0)return;
  write(owner,{...current,retryAt:Math.max(current.retryAt || 0,now+delay)});
  window.dispatchEvent(new Event('shinka-first-fallback-updated'));
}
export function getFirstFallback(owner) { const item=owner&&read(owner);return !item?.stopped && Number.isFinite(item?.shownAt)?item:null; }
export function clearFirstFallback(owner) {
  failures.delete(owner);
  memory.delete(owner);const store=storage();if(!store)return;
  try {const all=JSON.parse(store.getItem(KEY)||'{}');delete all[owner];store.setItem(KEY,JSON.stringify(all));} catch { /* A stale fence only blocks a future write. */ }
}

// Only a fresh, authenticated hydrate can identify a pending assignment.
// A missing row or elapsed cooldown alone never releases a tab fence.
export function admitFirstDailyResume(owner, snapshot, now = Date.now()) {
  if (snapshot.state === 'FIRST_SHINKA_DEPENDENCY' && snapshot.pendingDaily === true &&
      !firstFallbackFailure(owner) && !(getFirstFallback(owner)?.retryAt > now)) {
    clearFirstFallback(owner);
  }
}
