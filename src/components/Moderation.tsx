import { createContext, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Post, Reply } from '../data/town';
import { permissions, type LocalRole } from '../data/communityRoles';
import { Modal } from './Modal';

type Mute = { id:string; name:string; until:number };
const key='town-post-mutes-v1';
const hour=3600000;
function readMutes():Mute[] {
  try {
    const rows=JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(rows)?rows.filter(m=>m && typeof m.id==='string' && typeof m.name==='string' && Number.isFinite(m.until) && m.until>Date.now()):[];
  } catch { return []; }
}
// Posts are local. The browser owner keeps one account across profile changes.
// Imported snapshots and anonymous samples have no account ID, so isolate them.
function account(post:Post,reply?:Reply) {
  if (reply ? reply.fromMe : post.owned) return 'local';
  const item=reply??post;
  return post.category==='voice'||post.time==='来自转发' ? 'item:'+item.id : 'sample:'+item.author;
}
const timestamp=(value:number)=>new Date(value).toLocaleString('zh-CN',{hour12:false});
export function useModeration(role:LocalRole,notify:(text:string)=>void) {
  const [mutes,setMutes]=useState(readMutes);
  const access=permissions(role);
  useEffect(()=>{
    const sync=(event:StorageEvent)=>{if(event.key===key)setMutes(readMutes());};
    window.addEventListener('storage',sync);
    return ()=>window.removeEventListener('storage',sync);
  },[]);
  useEffect(()=>{
    if(!mutes.length)return;
    const timer=setTimeout(()=>setMutes(readMutes()),Math.max(0,Math.min(...mutes.map(m=>m.until))-Date.now())+50);
    return ()=>clearTimeout(timer);
  },[mutes]);
  function change(id:string,name:string,hours:number) {
    if(!access.mute)return;
    const next=readMutes().filter(m=>m.id!==id);
    if(hours)next.push({id,name,until:Date.now()+hours*hour});
    try { localStorage.setItem(key,JSON.stringify(next));setMutes(next); }
    catch { notify('无法保存禁言设置，请检查浏览器存储。');return; }
    notify(hours?'已禁言 '+name:'已解除禁言');
  }
  const mine=mutes.find(m=>m.id==='local');
  return { access,mutes,change,blocked:mine?'发言已暂停，恢复时间为 '+timestamp(mine.until):'' };
}
export const Moderation=createContext<(ReturnType<typeof useModeration> & {
  remove:(post:Post,reply?:Reply)=>void;
})|null>(null);

export function MuteList() {
  const mod=useContext(Moderation);
  if(!mod?.access.mute)return null;
  return <details className="mute-list"><summary>禁言名单（{mod.mutes.length}）</summary>
    {!mod.mutes.length&&<p>暂无禁言记录</p>}
    {mod.mutes.map(m=><div className="role-row" key={m.id}>
      <span>{m.name}<small>{timestamp(m.until)} 到期</small></span>
      <button onClick={()=>mod.change(m.id,m.name,0)}>解禁</button>
    </div>)}
  </details>;
}

export function ManageContent({post,reply}:{post:Post;reply?:Reply}) {
  const mod=useContext(Moderation);
  const [open,setOpen]=useState(false);
  const [hours,setHours]=useState(24);
  const [confirm,setConfirm]=useState(false);
  if(!mod?.access.moderate)return null;
  const id=account(post,reply);
  const name=(reply??post).author;
  const muted=mod.mutes.find(m=>m.id===id);
  const kind=reply?'评论':post.category==='heart'?'活动':'帖子';
  const close=()=>{setOpen(false);setConfirm(false);};
  return <>
    <button type="button" className="manage-content" aria-label={'管理'+name+'的'+kind} onClick={()=>setOpen(true)}>{muted?'已禁言 · ':''}管理</button>
    {open&&createPortal(<Modal title={'管理'+kind} onClose={close}>
      <div className="moderation-panel">
        <strong>{name}</strong><p>{reply?reply.text||'表情评论':post.title}</p>
        {confirm ? <>
          <p>确定从本机删除这条{kind}吗？{!reply&&'相关评论也会删除。'}此操作无法撤销。</p>
          <div><button onClick={()=>setConfirm(false)}>取消</button>
          <button className="danger" onClick={()=>{close();mod.remove(post,reply);}}>确认删除</button></div>
        </> : <>
          {mod.access.mute&&<>
            <small>本机演示 · 暂停发帖、评论、广场聊天、提问和许愿</small>
            {muted?<div>禁言至 {timestamp(muted.until)}<button onClick={()=>{mod.change(id,name,0);close();}}>解除禁言</button></div>:
            <div><select aria-label="禁言时长" value={hours} onChange={e=>setHours(Number(e.target.value))}>
              <option value={1}>1 小时</option><option value={24}>1 天</option><option value={168}>7 天</option>
            </select><button onClick={()=>{mod.change(id,name,hours);close();}}>禁言作者</button></div>}
          </>}
          <button className="danger" onClick={()=>setConfirm(true)}>删除{kind}</button>
        </>}
      </div>
    </Modal>,document.body)}
  </>;
}
