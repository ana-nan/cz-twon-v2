import { useCallback, useEffect, useRef, useState } from 'react';
import { seedTalks, type TalkBoard } from '../data/expertTalks';

import { isLocalTalk, readLocalTalks, updateLocalTalks } from '../data/localTalks';

const endpoint = import.meta.env.BASE_URL + 'api/expert-talks';
const storageKey = 'town-expert-session';
type Result = TalkBoard & { invitation?:string };
async function request(token:string, action?:Record<string,unknown>):Promise<Result> {
  const headers:Record<string,string> = {};
  if (token) headers.Authorization = 'Bearer '+token;
  if (action) headers['Content-Type'] = 'application/json';
  const res = await fetch(endpoint,{method:action?'POST':'GET',headers,cache:'no-store',body:action?JSON.stringify(action):undefined});
  if (res.status===404 || res.headers.get('content-type')?.includes('text/html')) throw Object.assign(new Error('静态预览仅展示示例问答。'),{static:true});
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error || '暂时无法连接问答专区。'),{status:res.status});
  return data;
}

export function useExpertTalks(localAdmin=false) {
  const [localTalks,setLocalTalks]=useState(readLocalTalks);
  const token = useRef('');
  const version = useRef(0);
  const pending = useRef(false);
  const [board,setBoard] = useState<TalkBoard|null>(null);
  const [busy,setBusy] = useState(false);
  const [staticView,setStaticView] = useState(false);
  const [error,setError] = useState('');
  const [now,setNow] = useState(Date.now);
  const skew = useRef(0);
  const remember = (value:string) => {
    token.current=value;
    try { if(value) sessionStorage.setItem(storageKey,value); else sessionStorage.removeItem(storageKey); } catch { /* Session still works in memory. */ }
  };
  const accept = (data:Result) => {
    skew.current=data.now-Date.now();
    setNow(data.now); setBoard(data); setStaticView(false);
  };
  const refresh=useCallback(async () => {
    if (pending.current) return;
    const current=++version.current;
    try {
      const data=await request(token.current);
      if(current===version.current) {
        accept(data);
        setError(old=>old==='暂时无法连接问答专区，正在重试。'?'':old);
      }
    } catch(e) {
      if(current!==version.current) return;
      if(e instanceof Error && 'static' in e) {
        const now=Date.now();
        setStaticView(true);
        setBoard(old=>({host:false,guestTalk:null,now,talks:seedTalks(now,old?.talks)}));
      } else if(e instanceof Error && 'status' in e && e.status===401) {
        remember('');setBoard(null);setError(e.message); void refresh();
      } else setError('暂时无法连接问答专区，正在重试。');
    }
  },[]);
  useEffect(()=>{
    try { token.current=sessionStorage.getItem(storageKey)??''; } catch { /* No stored identity. */ }
    void refresh();
    const poll=window.setInterval(refresh,6000);
    const clock=window.setInterval(()=>setNow(Date.now()+skew.current),1000);
    return ()=>{ version.current++; window.clearInterval(poll);window.clearInterval(clock); };
  },[refresh]);
  async function execute(action?:Record<string,unknown>, credential?:string) {
    if(pending.current) return;
    if(action && (action.type==='createLocal'||action.type==='removeLocal'||isLocalTalk(String(action.talk)))) {
      if(!board)return;
      try {
        const rows=updateLocalTalks(action,localAdmin,now);
        setLocalTalks(rows);
        setError('');
        return {...board,talks:[...rows,...board.talks]} as Result;
      } catch(e) {setError(e instanceof Error?e.message:'本机场次保存失败。');return;}
    }
    pending.current=true;setBusy(true);setError('');
    const current=++version.current;
    try {
      const data=await request(credential??token.current,action);
      if(current!==version.current) return;
      if(credential!==undefined) remember(credential);
      accept(data);
      return data;
    } catch(e) {
      if(current===version.current) setError(e instanceof Error?e.message:'操作未完成，请重试。');
    } finally {pending.current=false;setBusy(false);}
  }
  return {board:board && {...board,talks:[...localTalks,...board.talks]},localAdmin,now,busy,error,execute,staticView};
}
