import { createContext, useCallback, useEffect, useMemo, useState } from 'react';

export type PlazaBroadcastInput = {
  author: string;
  kind: 'message' | 'emote';
  text: string;
};

export type PlazaMessage = PlazaBroadcastInput & {
  id: string;
  createdAt: number;
  local?: boolean;
};

export const PlazaHistory = createContext<PlazaMessage[]>([]);
const limit = 100;
const key = 'town-plaza-local-v1';
const endpoint = '/api/plaza';
function stored():PlazaMessage[] {
  try {
    const rows = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(rows) ? rows.filter(row => typeof row?.author === 'string' &&
      typeof row.text === 'string' && Number.isFinite(row.createdAt) && Math.abs(row.createdAt)<8640000000000000 && typeof row.id === 'string') : [];
  } catch { return []; }
}

export function usePlazaBroadcast() {
  const [alias] = useState(() => {
    const name = '居民' + Math.floor(1000 + Math.random()*9000);
    try {
      const saved = localStorage.getItem('town-plaza-name');
      if (saved) return saved;
      localStorage.setItem('town-plaza-name',name);
    } catch { /* Use the session name. */ }
    return name;
  });
  const [local,setLocal] = useState(stored);
  const [shared,setShared] = useState<PlazaMessage[]>([]);
  useEffect(() => {
    try { localStorage.setItem(key,JSON.stringify(local)); } catch { /* Keep in memory. */ }
  }, [local]);
  useEffect(() => {
    let active = true;
    let loading = false;
    const refresh = async () => {
      if (document.hidden || loading) return;
      loading = true;
      try {
        const response = await fetch(endpoint,{signal:AbortSignal.timeout(8000)});
        if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
        const rows:PlazaMessage[] = await response.json();
        if (active && Array.isArray(rows)) setShared(old => {
          if (old[0]?.id === rows[0]?.id && old.length === rows.length) return old;
          if (old.length && rows.length && old[0].createdAt > rows[0].createdAt) return old;
          return rows;
        });
      } catch { /* Keep the last snapshot until the next successful request. */ }
      finally { loading = false; }
    };
    refresh();
    const timer = window.setInterval(refresh,3000);
    document.addEventListener('visibilitychange',refresh);
    return () => { active=false; clearInterval(timer); document.removeEventListener('visibilitychange',refresh); };
  }, []);

  const publish = useCallback(async (event:PlazaBroadcastInput, simulated=false) => {
    if (!event.text.trim() || !event.author.trim()) return;
    if (!simulated) {
      try {
        const response = await fetch(endpoint,{method:'POST',headers:{'Content-Type':'application/json'},
          body:JSON.stringify(event.author === '我' ? {...event,author:alias} : event),signal:AbortSignal.timeout(8000)});
        if (!response.ok) throw new Error();
        const row:PlazaMessage = await response.json();
        setShared(old => [row,...old.filter(m=>m.id!==row.id)].slice(0,limit));
        return;
      } catch { /* Mark unsynced messages explicitly. */ }
    }
    const row = {...event,id:crypto.randomUUID(),createdAt:Date.now(),local:!simulated};
    setLocal(old=>[row,...old].slice(0,limit));
  },[alias]);
  const messages = useMemo(()=>[...shared,...local]
    .sort((a,b)=>b.createdAt-a.createdAt).slice(0,limit)
    .map(row=>row.author===alias ? {...row,author:'我'} : row),[shared,local,alias]);
  return { messages, publish };
}
