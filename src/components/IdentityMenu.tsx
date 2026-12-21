import { useEffect, useRef, useState } from 'react';
import type { PublicIdentity, ResidentAvatar } from '../hooks/usePublicIdentity';
import { useAnonymousIdentity } from '../hooks/useAnonymousIdentity';
import type { useExpertTalks } from '../hooks/useExpertTalks';
import { ResidentAvatarEditor } from './ResidentAvatarEditor';
import { Icon } from './Icon';
import { IdentityAvatar, IdentityNameEditor } from './AnonymousIdentityPicker';
import './community-admin.css';
import './staff-tools.css';

import type { Grant, GrantSet, permissions, LocalRole } from '../data/communityRoles';
import { editorialBoards } from '../data/editorial';
import { MuteList } from './Moderation';
export type IdentityProps = {
  setInvited:(value:boolean)=>void;
  profile:PublicIdentity;
  onSave:(nickname:string)=>boolean;
  onSaveAvatar:(value:ResidentAvatar)=>boolean;
  access:ReturnType<typeof permissions>;
  role:LocalRole;
  setRole:(role:LocalRole)=>void;
  manageBanners:()=>void;
};
const titles={resident:'居民',anonymous:'悄悄龙',host:'场次主持人',guest:'大咖嘉宾'};

const actions = [
  ['feature','精选'],
  ['pin','置顶'],
  ['delete','删除'],
] as const;

function contentActions(grants:Grant[]) {
  const list = (item:'post'|'comment') =>
    actions.filter(([key])=>grants.includes(`${item}.${key}`)).map(([,label])=>label).join('、');
  const posts = list('post');
  const replies = list('comment');
  if (posts === replies) return posts ? ['帖子与评论　'+posts] : [];
  return [posts && '帖子　'+posts, replies && '评论　'+replies].filter(Boolean);
}

function contentScopes({grants,boardGrants}:GrantSet) {
  const global = contentActions(grants);
  const groups = new Map<string,{boards:string[]; actions:string[]}>();
  if (global.length) groups.set('*',{boards:['全部板块'],actions:global});
  for (const board of editorialBoards) {
    const local = boardGrants[board.id];
    if (!local?.length) continue;
    const actions = contentActions(local);
    if (!actions.length) continue;
    const key = actions.join('|');
    const group = groups.get(key) ?? {boards:[],actions};
    group.boards.push(board.name);
    groups.set(key,group);
  }
  const count = Object.keys(boardGrants).length;
  const range = global.length ? '全部板块' : count ? count+' 个板块' : '';
  return {range,scopes:Array.from(groups.values())};
}

export function IdentityMenu({profile,onSave,onSaveAvatar,role,setRole,access,talks,visitTalk,manageBanners,reviewActivities}:IdentityProps & {
  talks:ReturnType<typeof useExpertTalks>;visitTalk:(id:string)=>void;reviewActivities:()=>void;
}) {
  const {manager}=access;
  const {range,scopes}=contentScopes(access);

  const anonymous=useAnonymousIdentity();
  const [view,setView]=useState<'closed'|'list'|'resident'|'anonymous'|'avatar'|'verify'>('closed');
  const backToList=useRef(false);
  function changeProfile(id:LocalRole|'avatar'){
    backToList.current=view==='list';
    setView(id);
  }
  const [code,setCode]=useState('');
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const guest=talks.board?.talks.find(t=>t.id===talks.board?.guestTalk && t.end>talks.now);
  const showTalkAccess=access.localTalks||guest||talks.board?.host;
  const tools=access.banners||access.manageActivities||access.mute||showTalkAccess;
  const active=guest?'guest':talks.board?.host?'host':role;
  const current=active==='anonymous'?anonymous.identity:profile;
  const label=guest?guest.guest+' · 大咖':titles[active];
  function close() { setView('closed');setCode(''); }
  useEffect(()=>{
    const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))close();};
    document.addEventListener('pointerdown',outside);
    return ()=>document.removeEventListener('pointerdown',outside);
  },[]);
  async function choose(next:LocalRole) {
    if ((talks.board?.guestTalk || talks.board?.host) && !await talks.execute(undefined,'')) return;
    setRole(next);
    close();
  }
  async function verify() {
    if (!code.trim()) return;
    const result=await talks.execute(undefined,code.trim());
    if (!result) return;
    setRole('resident');
    close();
    visitTalk(result.guestTalk ?? '');
  }
  const displayName=guest?.guest??current.name;
  const badge=access.guest||guest?'嘉宾':active==='anonymous'?'悄悄龙':manager?'管理员':titles[active];
  const residentPicture = access.guest || guest ? <IdentityAvatar identity={profile}/> :
    <button type="button" className="resident-portrait" title="更换居民头像" aria-label="更换居民头像"
      onClick={()=>changeProfile('avatar')}><IdentityAvatar identity={profile}/></button>;
  const closeEditor=()=>setView(backToList.current?'list':'closed');
  const summary=<><IdentityAvatar identity={current}/>
    <span className="identity-menu-name">
      <strong>{displayName}</strong>
      <span className="identity-badge" data-kind={badge}>{badge}</span>
    </span>
  </>;
  if(access.person==='guest')return <div className="identity-menu guest-profile" aria-label="我的身份">{summary}</div>;
  return <div className="identity-menu" ref={root} onKeyDown={event=>{if(event.key==='Escape'&&view!=='closed'){event.preventDefault();event.stopPropagation();close();trigger.current?.focus();}}}>
    <div className="identity-controls" data-verified={!!guest}>
      {!guest&&<>
        {active==='anonymous'?<IdentityAvatar identity={anonymous.identity}/>:residentPicture}
        <button className="profile-nickname" aria-label="修改昵称" title={displayName} onClick={()=>changeProfile(role)}>{displayName}</button>
      </>}
      <button ref={trigger} type="button" className="identity-menu-trigger" aria-label={'我的身份，当前为'+label+(manager?'，管理员':'')} title="切换身份"
        onClick={()=>view==='closed'?setView('list'):close()} aria-expanded={view==='list'||view==='verify'}>
        {guest&&<strong>{displayName}</strong>}
        <span className="identity-badge" data-kind={badge}>{badge}</span>
        <Icon name="chevron" size={14} style={{transform:view==='closed'?'rotate(-90deg)':'rotate(90deg)'}}/>
      </button>
    </div>
    {(view==='list'||view==='verify')&&<div className="identity-account-list role-list">
      <h4>我的身份</h4>
      {(['resident','anonymous'] as const).map(id=>{
        if(id==='anonymous'&&(guest||access.guest))return null;
        const account=id==='resident'?profile:anonymous.identity;
        return <div className="profile-option" key={id} data-selected={active===id}>
          {id==='resident'?residentPicture:<IdentityAvatar identity={anonymous.identity}/>}
          <button className="profile-nickname" aria-label={'修改'+titles[id]+'昵称'} title={account.name} onClick={()=>changeProfile(id)}>{account.name}</button>
          <button className="profile-switch" disabled={talks.busy} aria-pressed={active===id} onClick={()=>choose(id)}>
            {titles[id]}身份<span aria-hidden="true"/>
          </button>
        </div>;
      })}
      {(manager||showTalkAccess)&&<details className="staff-tools" onToggle={event=>{
        if (!event.currentTarget.open && view==='verify') {setCode('');setView('list');}
      }}>
        <summary>
          {manager?'管理工具':'我的场次'}
          <small><span>{range}</span>{manager&&<span>仅自己可见</span>}</small><Icon name="chevron" size={15}/>
        </summary>
        {(!!scopes.length||access.manageActivities)&&<dl className="staff-scopes" aria-label="我的管理权限">
          {scopes.map(({boards,actions})=><div key={boards.join(',')}>
            <dt>{boards.join('、')}</dt>
            {actions.map(action=><dd key={action}>{action}</dd>)}
          </div>)}
          {access.manageActivities&&<div>
            <dt>活动岛</dt>
            <dd>审核、删除活动及查看报名统计</dd>
          </div>}
        </dl>}
        {tools&&<div className="staff-actions">
          {access.banners&&<button type="button" onClick={()=>{close();manageBanners();}}>
            <Icon name="poster" size={16}/>管理轮播
          </button>}
          {access.manageActivities&&<button type="button" onClick={()=>{close();reviewActivities();}}>
            <Icon name="calendar" size={16}/>活动管理
          </button>}
          {showTalkAccess&&<div className="staff-talk">
            <button type="button" onClick={()=>{close();visitTalk(guest?.id??'');}}>
              <Icon name="mic" size={16}/>{guest?'进入嘉宾问答':active==='host'?'场次管理':'大咖面对面'}
            </button>
            {!guest&&active!=='host'&&<button type="button" aria-expanded={view==='verify'}
              onClick={()=>{setCode('');setView(view==='verify'?'list':'verify');}}>
              {view==='verify'?'取消':'验证凭证'}
            </button>}
          </div>}
          {showTalkAccess&&view==='verify'&&<form onSubmit={e=>{e.preventDefault();void verify();}}>
            <input autoFocus type="password" autoComplete="off" aria-label="邀请码或主持人凭证" placeholder="邀请码或主持人凭证" value={code} onChange={e=>setCode(e.target.value)}/>
            <button disabled={!code.trim()||talks.busy}>验证</button>
            {talks.error&&<p role="alert">{talks.error}</p>}
          </form>}
          <MuteList/>
        </div>}
      </details>}
    </div>}
    {view==='avatar'&&!access.guest&&!guest&&<ResidentAvatarEditor profile={profile} onSave={onSaveAvatar} onClose={closeEditor}/>}
    {(view==='resident'||view==='anonymous')&&<IdentityNameEditor key={view} identity={view==='resident'?profile:anonymous.identity} onSave={view==='resident'?onSave:anonymous.save} onClose={closeEditor}/>}
  </div>;
}
