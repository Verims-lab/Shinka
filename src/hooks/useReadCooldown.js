import { useCallback, useEffect, useRef, useState } from 'react';

const wallClock = { now:Date.now, set:(fn,ms)=>window.setTimeout(fn,ms), clear:id=>window.clearTimeout(id) };

// Per-mounted owner. Expiry only unlocks a control; it never invokes a read or write.
export function useReadCooldown(owner, clock=wallClock) {
  const slot=useRef(null), [waitingOwner,setWaitingOwner]=useState(null);
  const clear=useCallback(()=>{
    clock.clear(slot.current?.timer);
    slot.current=null;setWaitingOwner(null);
  },[clock]);
  const blocked=useCallback(()=>!!slot.current && slot.current.owner===owner && slot.current.until>clock.now(),[owner,clock]);
  const hold=useCallback(delay=>{
    if(!Number.isSafeInteger(delay) || delay<=0)return;
    const until=clock.now()+delay;
    if(slot.current && slot.current.owner===owner && slot.current.until>=until)return;
    clock.clear(slot.current?.timer);
    const entry={owner,until,timer:null};slot.current=entry;
    const unlock=()=>{
      if(slot.current!==entry)return;
      const left=entry.until-clock.now();
      if(left>0){entry.timer=clock.set(unlock,Math.min(left,2147483647));return;}
      clear();
    };
    setWaitingOwner(owner);unlock();
  },[owner,clock,clear]);
  useEffect(()=>()=>{clock.clear(slot.current?.timer);slot.current=null;},[owner,clock]);
  return { hold, clear, blocked, waiting:waitingOwner!=null && waitingOwner===owner && blocked() };
}
