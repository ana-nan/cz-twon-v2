import { demoMode, localAccountId } from '../data/demoAccounts';
import { createContext, useContext, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type { Post, Reply } from '../data/town';
import { demoGrants, permissions, type Person, type LocalRole } from '../data/communityRoles';
import { useGrants } from '../hooks/useGrants';
import { useActivities } from '../hooks/useActivities';
import { Icon } from './Icon';
import { boardOf, editorialBoards, type EditorialBoard } from '../data/editorial';
import type { usePosts } from '../hooks/usePosts';
import { Modal } from './Modal';
import { AnonymousAvatar } from './AnonymousIdentityPicker';
import { avatarSource } from '../hooks/usePublicIdentity';
import './moderation.css';

type Mute = { id:string; name:string; until:number };
const key='town-post-mutes-v1';
const hour=3600000;
function readMutes():Mute[] {
  try {
    const rows=JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(rows)?rows.filter(m=>m && typeof m.id==='string' && typeof m.name==='string' && Number.isFinite(m.until) && m.until>Date.now()):[];
  } catch { return []; }
}
// Both the public name and the anonymous alias belong to one demo account.
// Imported snapshots and anonymous samples have no account ID, so isolate them.
function account(post:Post,reply?:Reply) {
  if (reply ? reply.fromMe : post.owned) return (reply??post).authorId ?? 'local';
  const item=reply??post;
  return post.category==='voice'||post.time==='来自转发' ? 'item:'+item.id : 'sample:'+item.author;
}
const timestamp=(value:number)=>new Date(value).toLocaleString('zh-CN',{hour12:false});
export function useModeration(role:LocalRole,notify:(text:string)=>void,person:Person,anonymousEnabled=false) {
  const [mutes,setMutes]=useState(readMutes);
  const grants=useGrants();
  const simulation=demoMode && person==='manager';
  const [boards,setBoards]=useState<EditorialBoard[] | null>(()=>{
    if (!demoMode) return null;
    try {
      const raw=sessionStorage.getItem('town-demo-boards');
      if (raw===null) return null;
      const ids:unknown=JSON.parse(raw);
      return editorialBoards.filter(b=>Array.isArray(ids)&&ids.includes(b.id)).map(b=>b.id);
    } catch { return []; }
  });
  useEffect(()=>{
    if(!simulation)return;
    try {
      if (boards===null) sessionStorage.removeItem('town-demo-boards');
      else sessionStorage.setItem('town-demo-boards',JSON.stringify(boards));
    } catch { /* In-memory simulation still works. */ }
  },[boards,simulation]);
  const managedBoards=anonymousEnabled || !boards ? boards : boards.filter(id=>id!=='voice');
  const assigned=simulation?demoGrants(managedBoards):grants;
  // A global rehearsal must not mask a host grant already verified by the server.
  if (simulation && managedBoards===null && grants.grants.includes('guest.session.host'))
    assigned.grants.push('guest.session.host');
  const access=permissions(role,assigned,person,anonymousEnabled);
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
  const selfId=localAccountId(person);
  function change(id:string,name:string,hours:number) {
    if(!access.mute || (hours && id===selfId))return;
    const next=readMutes().filter(m=>m.id!==id);
    if(hours)next.push({id,name,until:Date.now()+hours*hour});
    try { localStorage.setItem(key,JSON.stringify(next));setMutes(next); }
    catch { notify('无法保存禁言设置，请检查浏览器存储。');return; }
    notify(hours?'已禁言 '+name:'已解除禁言');
  }
  const mine=mutes.find(m=>m.id===selfId);
  return { access,boards,setBoards,mutes,change,selfId,blocked:mine?'发言已暂停，恢复时间为 '+timestamp(mine.until):'' };
}
export const Moderation=createContext<(ReturnType<typeof useModeration> & {
  setCuration:ReturnType<typeof usePosts>['setCuration'];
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

type Target = {post:Post;reply?:Reply};

export function AuthorAvatar({post,reply}:Target) {
  const mod=useContext(Moderation);
  const [open,setOpen]=useState(false);
  const [hours,setHours]=useState(24);
  const author=reply??post;
  const name=author.author;
  const portrait=post.category==='voice' || author.anonymousIdentity
    ? <AnonymousAvatar identity={author.anonymousIdentity}/>
    : <span className="identity-avatar public-avatar">
        <img src={avatarSource({avatar:author.avatar??'player',customAvatar:author.customAvatar})} alt=""/>
      </span>;
  if(!mod?.access.mute)return portrait;
  const id=account(post,reply);
  if(id===mod.selfId)return portrait;
  const muted=mod.mutes.find(m=>m.id===id);
  const action=muted?'解除禁言':'禁言作者';
  const close=()=>setOpen(false);
  return <>
    <button type="button" className="author-avatar-action" data-muted={!!muted}
      aria-haspopup="dialog" aria-label={action+' '+name} title={muted?'已禁言，点击解禁':'禁言作者'}
      onClick={()=>{setHours(24);setOpen(true);}}>
      {portrait}
    </button>
    {open&&createPortal(<Modal title={action} onClose={close}>
      <div className="moderation-panel mute-panel">
        <div className="mod-target">
          {portrait}
          <div><strong>{name}</strong><small>{muted?'已禁言 · '+timestamp(muted.until)+' 到期':'当前可发言'}</small></div>
        </div>
        {muted ? <p>提前解禁后，该用户将立即恢复发言权限。</p> : <>
          <fieldset><legend>禁言时长</legend>
            {[1,24,168].map(n=><button type="button" key={n} onClick={()=>setHours(n)} aria-pressed={hours===n}>{n===1?'1 小时':n/24+' 天'}</button>)}
          </fieldset>
          <p>禁言期间，该用户将无法发帖、评论、在广场聊天、提问或许愿。</p>
        </>}
        <p className="mod-note">仅在本机演示中生效。{!muted&&'到期自动恢复，也可以在禁言名单中提前解禁。'}</p>
        <footer><button type="button" onClick={close}>取消</button>
          <button type="button" key={action} className={muted?'mod-primary':'mod-delete'}
            onClick={()=>{mod.change(id,name,muted?0:hours);close();}}>{muted?'确认解禁':'确认禁言'}</button>
        </footer>
      </div>
    </Modal>,document.getElementById('root')!)}
  </>;
}

function marks(post:Post,reply?:Reply) {
  return {
    featured:reply ? !!post.featuredReplyIds?.includes(reply.id) : !!post.featured,
    pinned:reply ? post.pinnedReplyId===reply.id : !!post.pinnedAt,
  };
}

export function ContentBadges({post,reply}:Target) {
  const {featured,pinned}=marks(post,reply);
  return <>
    {pinned&&<span className="feed-pick feed-top"><Icon name="arrow" size={13} style={{transform:'rotate(-90deg)'}}/>置顶</span>}
    {featured&&<span className="feed-pick"><Icon name="sparkle" size={13}/>精选</span>}
  </>;
}

function ActivityDeletionWarning({post}:{post:Post}) {
  const {records}=useActivities();
  const participants=records.filter(r=>r.postId===post.id);
  const waiting=participants.filter(r=>r.waiting).length;
  return <>
    {participants.length>0 && <p>已有 {participants.length-waiting} 人报名，{waiting} 人候补。</p>}
    <p>{post.meeting?.extraSlots?.length?'所有场次及相关记录都将删除。':''}确认删除后，报名、候补、签到、反馈和评论将一并清除，无法恢复。</p>
  </>;
}

export function ManageContent({post,reply}:Target) {
  const mod=useContext(Moderation);
  const [confirming,setConfirming]=useState(false);
  const allowed=mod?.access.content(post,!!reply);
  if(!mod || !allowed || (!allowed.remove&&!allowed.feature&&!allowed.pin))return null;
  const {featured,pinned}=marks(post,reply);
  const activity=!reply && post.category==='heart';
  const kind=reply?'评论':activity?'活动':'帖子';
  const board=post.category==='bottle'?'漂流瓶':editorialBoards.find(board=>board.id===boardOf(post))?.name;
  const close=()=>setConfirming(false);
  return <>
    {activity ? <button type="button" className="event-delete" onClick={()=>setConfirming(true)}>
      <Icon name="trash" size={15}/>删除活动
    </button> : <div className="content-actions" role="group" aria-label={'管理'+(reply??post).author+'的'+kind}>
      {allowed.feature&&<button type="button" onClick={()=>mod.setCuration(post.id,'feature',!featured,reply?.id)}>
        <Icon name="sparkle" size={14}/>{featured?'取消精选':'精选'}
      </button>}
      {allowed.pin&&<button type="button" title={reply&&!pinned&&post.pinnedReplyId?'替换当前置顶评论':undefined}
        onClick={()=>mod.setCuration(post.id,'pin',!pinned,reply?.id)}>
        <Icon name="arrow" size={14} style={{transform:'rotate(-90deg)'}}/>{pinned?'取消置顶':'置顶'}
      </button>}
      {allowed.remove&&<button type="button" className="mod-danger" aria-haspopup="dialog" onClick={()=>setConfirming(true)}>
        <Icon name="trash" size={14}/>删除
      </button>}
    </div>}
    {confirming&&allowed.remove&&createPortal(<Modal title={'删除'+kind} onClose={close}>
      <div className="moderation-panel">
        <div className="mod-preview"><small>{board} · {(reply??post).author}</small>
          <p>{reply?reply.text||'表情评论':post.title}</p>
        </div>
        {activity ? <ActivityDeletionWarning post={post}/> : <p>确定删除这条{kind}吗？{!reply&&'相关评论也会删除。'}此操作无法撤销。</p>}
        <footer><button type="button" onClick={close}>取消</button>
          <button type="button" className="mod-delete" onClick={()=>{close();mod.remove(post,reply);}}>确认删除</button>
        </footer>
      </div>
    </Modal>,document.getElementById('root')!)}
  </>;
}
