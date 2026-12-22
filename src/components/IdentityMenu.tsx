import { useEffect, useRef, useState } from 'react';
import type { PublicIdentity, ResidentAvatar } from '../hooks/usePublicIdentity';
import { useAnonymousIdentity } from '../hooks/useAnonymousIdentity';
import { ResidentAvatarEditor } from './ResidentAvatarEditor';
import { Icon } from './Icon';
import { IdentityAvatar, IdentityNameEditor } from './AnonymousIdentityPicker';
import './community-admin.css';
import './staff-tools.css';

import type { Grant, GrantSet, permissions, LocalRole } from '../data/communityRoles';
import { editorialBoards } from '../data/editorial';
import { MuteList } from './Moderation';
export type IdentityProps = {
  profile:PublicIdentity;
  onSave:(nickname:string)=>boolean;
  onSaveAvatar:(value:ResidentAvatar)=>boolean;
  access:ReturnType<typeof permissions>;
  role:LocalRole;
  setRole:(role:LocalRole)=>void;
};
const titles={resident:'居民',anonymous:'悄悄龙',manager:'管理员'};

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

function ManagerIcon() {
  return <span className="manager-mark" aria-hidden="true">
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round">
      <path d="M12 2 4 5v6c0 5 3 8 8 11 5-3 8-6 8-11V5Z"/><path d="m8.5 11.5 2.4 2.4 4.8-5"/>
    </svg>
  </span>;
}

export function IdentityMenu({profile,onSave,onSaveAvatar,role,setRole,access}:IdentityProps) {
  const {manager,canManage}=access;
  const {range,scopes}=contentScopes(access);
  const anonymous=useAnonymousIdentity(access.canUseAnonymous);
  const [view,setView]=useState<'closed'|'list'|'resident'|'anonymous'|'avatar'>('closed');
  const backToList=useRef(false);
  function changeProfile(id:'resident'|'anonymous'|'avatar'){
    backToList.current=view==='list';
    setView(id);
  }
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const current=role==='anonymous'?anonymous.identity:profile;
  const label=role==='resident' && canManage?'普通居民':titles[role];
  function close() { setView('closed'); }
  useEffect(()=>{
    const outside=(event:PointerEvent)=>{if(!root.current?.contains(event.target as Node))close();};
    document.addEventListener('pointerdown',outside);
    return ()=>document.removeEventListener('pointerdown',outside);
  },[]);
  function choose(next:LocalRole) {
    if (next==='manager' && !canManage || next==='anonymous' && !access.canUseAnonymous) return;
    setRole(next);
    if (next!=='manager') close();
  }
  const residentPicture = <button type="button" className="resident-portrait" title="更换居民头像" aria-label="更换居民头像"
    onClick={()=>changeProfile('avatar')}><IdentityAvatar identity={profile}/></button>;
  const closeEditor=()=>setView(backToList.current?'list':'closed');
  if (access.guest) return null;
  return <div className="identity-menu" ref={root} onKeyDown={event=>{if(event.key==='Escape'&&view!=='closed'){event.preventDefault();event.stopPropagation();close();trigger.current?.focus();}}}>
    <div className="identity-controls">
      {manager?<ManagerIcon/>:role==='anonymous'?<IdentityAvatar identity={anonymous.identity}/>:residentPicture}
      {role==='manager'?<strong className="manager-name">{profile.name}</strong>:
        <button className="profile-nickname" aria-label="修改昵称" title={current.name} onClick={()=>changeProfile(role)}>{current.name}</button>}
      <button ref={trigger} type="button" className="identity-menu-trigger" aria-label={'我的身份，当前为'+label} title={canManage||access.canUseAnonymous?'切换身份':'我的身份'}
        onClick={()=>view==='closed'?setView('list'):close()} aria-expanded={view==='list'}>
        <span className="identity-badge" data-kind={label}>{label}</span>
        <Icon name="chevron" size={14} style={{transform:view==='closed'?'rotate(-90deg)':'rotate(90deg)'}}/>
      </button>
    </div>
    {view==='list'&&<div className="identity-account-list role-list">
      <h4>我的身份</h4>
      {(['resident','anonymous'] as const).map(id=>{
        if(id==='anonymous'&&!access.canUseAnonymous)return null;
        const account=id==='resident'?profile:anonymous.identity;
        return <div className="profile-option" key={id} data-selected={role===id}>
          {id==='resident'?residentPicture:<IdentityAvatar identity={anonymous.identity}/>}
          <button className="profile-nickname" aria-label={'修改'+titles[id]+'昵称'} title={account.name} onClick={()=>changeProfile(id)}>{account.name}</button>
          <button className="profile-switch" aria-pressed={role===id} onClick={()=>choose(id)}>
            {canManage?'普通居民':titles[id]+'身份'}<span aria-hidden="true"/>
          </button>
        </div>;
      })}
      {canManage&&<div className="profile-option manager-option" data-selected={manager}>
        <ManagerIcon/>
        <strong className="manager-name">管理员</strong>
        <button type="button" className="profile-switch" aria-label="管理员" aria-pressed={manager} onClick={()=>choose('manager')}>
          仅自己可见<span aria-hidden="true"/>
        </button>
      </div>}
      {manager&&<details open className="staff-tools">
        <summary>管理权限<small>{range}</small><Icon name="chevron" size={15}/></summary>
        {(!!scopes.length||access.banners||access.manageActivities||access.manageWishes||access.localTalks||access.hostTalks)&&<dl className="staff-scopes" aria-label="我的管理权限">
          {scopes.map(({boards,actions})=><div key={boards.join(',')}>
            <dt>{boards.join('、')}</dt>
            {actions.map(action=><dd key={action}>{action}</dd>)}
          </div>)}
          {access.banners&&<div><dt>首页轮播</dt><dd>编辑图文、调整顺序与上下线</dd></div>}
          {access.manageActivities&&<div>
            <dt>活动岛</dt>
            <dd>审核、删除活动及查看报名统计</dd>
          </div>}
          {access.manageWishes&&<div><dt>许愿池</dt><dd>查看心愿列表</dd></div>}
          {(access.localTalks||access.hostTalks)&&<div><dt>大咖面对面</dt><dd>管理场次与邀请码</dd></div>}
        </dl>}
        {!access.grants.length && !scopes.length && <small>暂未分配管理范围</small>}
        <MuteList/>
      </details>}
    </div>}
    {view==='avatar'&&<ResidentAvatarEditor profile={profile} onSave={onSaveAvatar} onClose={closeEditor}/>}
    {(view==='resident'||(view==='anonymous'&&access.canUseAnonymous))&&<IdentityNameEditor key={view} identity={view==='resident'?profile:anonymous.identity} onSave={view==='resident'?onSave:anonymous.save} onClose={closeEditor}/>}
  </div>;
}
