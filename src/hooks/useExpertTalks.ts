import { useCallback, useEffect, useRef, useState } from 'react';
import { seedTalks, type TalkBoard } from '../data/expertTalks';

import { isLocalTalk, readLocalTalks, updateLocalTalks } from '../data/localTalks';

import { readTextRuns } from '../data/postText';
const endpoint = import.meta.env.BASE_URL + 'api/expert-talks';
import type { Person } from '../data/communityRoles';
const previewKey='town-guest-rehearsal';
function rehearsal():TalkBoard {
  const now=Date.now();
  const talks=seedTalks(now);
  const talk=talks.find(item=>item.id==='first-prototype')!;
  try {
    const saved=JSON.parse(sessionStorage.getItem(previewKey)??'null');
    if(saved?.end>now&&Array.isArray(saved.questions))Object.assign(talk,{questions:saved.questions,start:saved.start,end:saved.end});
  } catch { /* Use the original sample questions. */ }
  return {talks,guestTalk:talk.id,now,host:false};
}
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

export function useExpertTalks(localAdmin=false,person:Person='student') {
  const preview=person==='guest';
  const storageKey=person==='student'?'town-expert-session':'town-expert-session-'+person;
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
    if(preview){
      setBoard(rehearsal());
      const timer=window.setInterval(()=>setNow(Date.now()),1000);
      return ()=>clearInterval(timer);
    }
    try { token.current=sessionStorage.getItem(storageKey)??''; } catch { /* No stored identity. */ }
    void refresh();
    const poll=window.setInterval(refresh,6000);
    const clock=window.setInterval(()=>setNow(Date.now()+skew.current),1000);
    return ()=>{ version.current++; window.clearInterval(poll);window.clearInterval(clock); };
  },[refresh,preview,storageKey]);
  async function execute(action?:Record<string,unknown>, credential?:string) {
    if(pending.current) return;
    if(preview){
      if(!action||!board)return;
      const next=structuredClone(board);
      const talk=next.talks.find(t=>t.id===action.talk&&t.id===board.guestTalk);
      const question=talk?.questions.find(q=>q.id===action.question);
      if(!talk||!question||now<talk.start||now>=talk.end)return;
      if(action.type==='answer'&&!question.answer&&typeof action.text==='string'&&action.text.trim()&&action.text.length<=1200){
        question.answer=action.text.trim();
        question.answerRuns=readTextRuns(action.textRuns,question.answer);
      } else if(action.type==='feature'&&question.answer)question.featured=!!action.on;
      else if(action.type==='like'){
        question.likes+=Number(!!action.on)-Number(!!question.liked);
        question.liked=!!action.on;
      } else return;
      setBoard(next);
      try {sessionStorage.setItem(previewKey,JSON.stringify(talk));}catch {setError('本次回答仅在当前页面保留。');}
      return next as Result;
    }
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
  return {board:preview?board:board && {...board,talks:[...localTalks,...board.talks]},localAdmin,now,busy,error,execute,staticView};
}
