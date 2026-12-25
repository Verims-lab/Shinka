// A tab-local write fence, never evidence of authentication or onboarding completion.
// Store only opaque owner keys and timing; no health or message content.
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
  return write(owner,{pending:true,shownAt:null});
}
export function showFirstFallback(owner, now=Date.now(), retryAt=0) {
  const current=read(owner);const item={pending:true,shownAt:current?.shownAt ?? now,retryAt:Math.max(current?.retryAt || 0,Number.isFinite(retryAt)?retryAt:0)};write(owner,item);return item;
}
export function holdFirstFallback(owner, delay, now=Date.now()) {
  const current=read(owner);if(!current||!Number.isFinite(delay)||delay<0)return;
  write(owner,{...current,retryAt:Math.max(current.retryAt || 0,now+delay)});
  window.dispatchEvent(new Event('shinka-first-fallback-updated'));
}
export function getFirstFallback(owner) { const item=owner&&read(owner);return Number.isFinite(item?.shownAt)?item:null; }
export function clearFirstFallback(owner) {
  memory.delete(owner);const store=storage();if(!store)return;
  try {const all=JSON.parse(store.getItem(KEY)||'{}');delete all[owner];store.setItem(KEY,JSON.stringify(all));} catch { /* A stale fence only blocks a future write. */ }
}
