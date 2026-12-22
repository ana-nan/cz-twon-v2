import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { seedTalks, type TalkBoard } from '../data/expertTalks';
import { isLocalTalk, readLocalTalks, updateLocalTalks } from '../data/localTalks';
import { demoMode, staticDemo } from '../data/demoAccounts';
import { demoEntryCode, demoGuestBoard, demoInviteFor, inviteDemoGuest, isDemoCode, withDemoAnswers } from '../data/talkInvites';

const endpoint = import.meta.env.BASE_URL + 'api/expert-talks';
type Result = TalkBoard & { invitation?:string };
async function request(host:boolean, code:string, action?:Record<string,unknown>):Promise<Result> {
  if (code && isDemoCode(code)) return demoGuestBoard(code,action);
  const headers:Record<string,string> = {};
  if (code) {
    headers.Authorization = 'Bearer '+code;
    headers['X-Town-Guest']='1';
  }
  if (action) headers['Content-Type'] = 'application/json';
  const res = await fetch(host?'/api/me/expert-talks':endpoint,{method:action?'POST':'GET',headers,cache:'no-store',body:action?JSON.stringify(action):undefined});
  if (res.status===404 || res.headers.get('content-type')?.includes('text/html')) throw Object.assign(new Error(code?'邀请码无效，或此演示码不属于当前浏览器。':'静态预览仅展示示例问答。'),{static:true});
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.error || '暂时无法连接问答专区。'),{status:res.status});
  if (code && (data.host || !data.guestTalk)) throw new Error('请使用本场嘉宾邀请码。');
  return data;
}

export function useExpertTalks(localAdmin=false,host=false,guestEntry=false) {
  const [localTalks,setLocalTalks]=useState(()=>guestEntry?[]:readLocalTalks());
  const code=useRef('');
  const version=useRef(0);
  const pending=useRef(false);
  const [board,setBoard]=useState<TalkBoard|null>(null);
  const [busy,setBusy]=useState(false);
  const [staticView,setStaticView]=useState(false);
  const [error,setError]=useState('');
  const [now,setNow]=useState(Date.now);
  const skew=useRef(0);
  const accept=(data:Result)=>{
    skew.current=data.now-Date.now();
    setNow(data.now);setBoard({now:data.now,talks:data.talks,host:data.host,guestTalk:data.guestTalk,guestVolume:data.guestVolume});setStaticView(false);
  };
  function leave() {
    version.current++;
    code.current='';
    setBoard(null);setError('');setBusy(false);pending.current=false;
  }
  const refresh=useCallback(async()=>{
    if (pending.current || (guestEntry && !code.current)) return;
    const current=++version.current;
    try {
      const data=await request(host,code.current);
      if(current!==version.current)return;
      accept(data);
      setError(old=>old==='暂时无法连接问答专区，正在重试。'?'':old);
    } catch(e) {
      if(current!==version.current)return;
      if (!guestEntry && !host && e instanceof Error && 'static' in e) {
        const now=Date.now();
        setStaticView(true);
        setBoard(old=>({host:false,guestTalk:null,now,talks:seedTalks(now,old?.talks)}));
      } else if(e instanceof Error && 'status' in e && (e.status===401 || e.status===403)) {
        leave();setError(e.message);
      } else setError('暂时无法连接问答专区，正在重试。');
    }
  },[guestEntry,host]);
  useEffect(()=>{
    setBoard(null);setError('');pending.current=false;setBusy(false);
    void refresh();
    const poll=window.setInterval(refresh,6000);
    const clock=window.setInterval(()=>setNow(Date.now()+skew.current),1000);
    const sync=()=>{
      if (!guestEntry) setLocalTalks(readLocalTalks());
      void refresh();
    };
    window.addEventListener('storage',sync);
    return ()=>{version.current++; window.clearInterval(poll);window.clearInterval(clock);window.removeEventListener('storage',sync);};
  },[refresh,guestEntry]);
  useEffect(()=>{
    if (guestEntry && board && now>=board.talks[0]?.end) {
      leave();setError('本场问答已结束，邀请码已失效。');
    }
  },[now,board,guestEntry]);
  async function execute(action?:Record<string,unknown>,invitation?:string):Promise<Result|undefined> {
    if(pending.current || (invitation!==undefined && !guestEntry))return;
    let token=(invitation??code.current).trim();
    if (guestEntry && !token) return;
    if(!guestEntry && action && board) {
      try {
        if ((action.type==='invite' || action.type==='viewInvite') && localAdmin && (!host || isLocalTalk(String(action.talk)))) {
          const editions=[...localTalks,...withDemoAnswers(board.talks)];
          const talk=editions.find(t=>t.id===action.talk);
          if(!talk || talk.end<=now)throw new Error('请先选择未结束的场次。');
          const current=demoInviteFor(talk);
          if (action.type==='invite' && (action.revision ?? '')!==(current?.revision ?? (current?'saved':'')))
            throw new Error('邀请码已有变更，请重新查看。');
          const invitation=action.type==='viewInvite' && current ? current.code : inviteDemoGuest(talk,editions.length-editions.indexOf(talk));
          setBoard({...board});setError('');
          return {...board,talks:withDemoAnswers([...localTalks,...board.talks],true,host),invitation};
        }
        if(action.type==='createLocal'||action.type==='removeLocal'||isLocalTalk(String(action.talk))) {
          const rows=updateLocalTalks(action,localAdmin,now);
          setLocalTalks(rows);setError('');
          const result={...board,talks:[...rows,...board.talks]};
          if (action.type==='createLocal') {
            try {
              const invitation=inviteDemoGuest(rows[0],result.talks.length);
              return {...result,invitation,talks:withDemoAnswers(result.talks,true,host)};
            }
            catch {setError('场次已保存。请检查浏览器存储空间后再查看邀请码。');}
          }
          return result;
        }
      } catch(e) {setError(e instanceof Error?e.message:'本机场次保存失败。');return;}
    }
    pending.current=true;setBusy(true);setError('');
    const current=++version.current;
    try {
      let data:Result;
      if (guestEntry && invitation!==undefined && demoMode) {
        // Only a current or legacy server invitation could match a shared session.
        // Keep all other demo input (including non-ASCII text) in the browser.
        const shared=!staticDemo && /^(?:T-)?[\w-]{24}$/.test(token)
          ? await request(false,token).catch(()=>null) : null;
        if (shared) data=shared;
        else {
          token=demoEntryCode(token);
          data=demoGuestBoard(token);
        }
      } else data=await request(host,token,action);
      if(current!==version.current)return;
      if (guestEntry) code.current=token;
      accept(data);
      return data;
    } catch(e) {
      if(current===version.current){
        if (guestEntry && e instanceof Error && 'status' in e && e.status===401)leave();
        setError(e instanceof Error?e.message:'操作未完成，请重试。');
      }
    } finally {if(current===version.current){pending.current=false;setBusy(false);}}
  }
  const visible=useMemo(()=>guestEntry?board:board && {
    ...board,host:host && board.host,talks:withDemoAnswers([...localTalks,...board.talks],localAdmin,host),
  },[guestEntry,board,localTalks,localAdmin,host]);
  return {board:visible,localAdmin,now,busy,error,execute,staticView,leave};
}
