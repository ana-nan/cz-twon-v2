import { useEffect, useState } from 'react';
import { readGrants } from '../data/communityRoles';
import { staticDemo } from '../data/demoAccounts';

export function useGrants() {
  const [grants,setGrants]=useState(()=>readGrants());
  useEffect(()=>{
    if (staticDemo) return;
    let request:AbortController|undefined;
    async function refresh() {
      request?.abort();
      const controller=request=new AbortController();
      const timeout=setTimeout(()=>controller.abort(),5000);
      let next=readGrants();
      try {
        const response=await fetch('/api/me/permissions',{cache:'no-store',signal:controller.signal});
        if(response.ok) {
          const data=await response.json();
          next=readGrants(data?.grants);
        }
      } catch { /* Offline or static demo has no administrative access. */ }
      finally { clearTimeout(timeout); }
      if(request===controller)setGrants(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
    }
    void refresh();
    window.addEventListener('focus',refresh);
    const timer=window.setInterval(refresh,15000);
    return ()=>{request?.abort();request=undefined;window.removeEventListener('focus',refresh);clearInterval(timer);};
  },[]);
  return grants;
}
