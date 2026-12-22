import { useEffect, useState } from 'react';
import { anonymousKey as key, readAnonymousIdentity, normalizeIdentity, type AnonymousIdentity } from '../data/anonymousIdentity';
const eventName='town-anonymous-identity-changed';
const week=7*24*60*60*1000;
export function nextRename() {
  try {
    const until=Number(JSON.parse(localStorage.getItem(key) || '{}').renamedAt)+week;
    return until>Date.now()?until:0;
  } catch { return 0; }
}
export function useAnonymousIdentity(enabled=true) {
  const [identity,setIdentity]=useState(()=>enabled ? readAnonymousIdentity() : normalizeIdentity(null));
  const [error,setError]=useState(false);
  useEffect(()=>{
    if (!enabled) return;
    setIdentity(readAnonymousIdentity());
    const local=(event:Event)=>setIdentity(normalizeIdentity((event as CustomEvent).detail));
    const external=(event:StorageEvent)=>{if(event.key===key)setIdentity(readAnonymousIdentity());};
    window.addEventListener(eventName,local);window.addEventListener('storage',external);
    return ()=>{window.removeEventListener(eventName,local);window.removeEventListener('storage',external);};
  },[enabled]);
  function save(name:string) {
    if (!enabled) return false;
    const current=readAnonymousIdentity();
    if (!name.trim()) return false;
    const next=normalizeIdentity({...current,name});
    const changed=next.name!==current.name;
    const until=nextRename();
    if (changed && until) return false;
    const renamedAt=changed?Date.now():until?until-week:undefined;
    try {
      localStorage.setItem(key,JSON.stringify({...next,renamedAt}));
      setError(false);
    } catch { setError(true);return false; }
    window.dispatchEvent(new CustomEvent(eventName,{detail:next}));
    return true;
  }
  return {identity,save,error};
}
