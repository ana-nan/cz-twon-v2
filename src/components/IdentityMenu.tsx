import { useEffect, useRef, useState } from 'react';
import type { AnonymousIdentity } from '../data/anonymousIdentity';
import { useAnonymousIdentity } from '../hooks/useAnonymousIdentity';
import type { useExpertTalks } from '../hooks/useExpertTalks';
import { Icon } from './Icon';
import { AnonymousAvatar, AnonymousIdentityPicker } from './AnonymousIdentityPicker';
import './community-admin.css';

import { admins, permissions, type LocalRole } from '../data/communityRoles';
import { MuteList } from './Moderation';
export type IdentityProps = {
  profile:AnonymousIdentity;
  onSave:(value:AnonymousIdentity)=>void;
  role:LocalRole;
  setRole:(role:LocalRole)=>void;
  manageBanners:()=>void;
};
const titles={resident:'居民',anonymous:'悄悄龙',host:'场次主持人',guest:'大咖嘉宾',
  editor:admins.editor.title,moderator:admins.moderator.title,admin:admins.admin.title};
export function IdentityMenu({profile,onSave,role,setRole,talks,visitTalk,manageBanners,createActivity}:IdentityProps & {
  talks:ReturnType<typeof useExpertTalks>;visitTalk:(id:string)=>void;createActivity:()=>void;
}) {
  const anonymous=useAnonymousIdentity();
  const [view,setView]=useState<'closed'|'list'|'resident'|'anonymous'|'verify'>('closed');
  const [code,setCode]=useState('');
  const root=useRef<HTMLDivElement>(null);
  const trigger=useRef<HTMLButtonElement>(null);
  const guest=talks.board?.talks.find(t=>t.id===talks.board?.guestTalk && t.end>talks.now);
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
  return <div className="identity-menu" ref={root} onKeyDown={event=>{if(event.key==='Escape'&&view!=='closed'){event.preventDefault();event.stopPropagation();close();trigger.current?.focus();}}}>
    <button ref={trigger} type="button" className="identity-menu-trigger" aria-label={'我的身份，当前为'+label} title={'我的身份 · '+label}
      onClick={()=>view==='closed'?setView('list'):close()} aria-expanded={view!=='closed'}>
      <AnonymousAvatar identity={current}/>
      <span className="identity-menu-name">我的身份<small>{label}</small></span>
      <Icon name="chevron" size={15} style={{transform:'rotate(-90deg)'}}/>
    </button>
    {(view==='list'||view==='verify')&&<div className="identity-account-list role-list">
      <h4>我的身份</h4>
      {(['resident','anonymous'] as const).map(id=>{
        const account=id==='resident'?profile:anonymous.identity;
        return <div className="role-row" key={id}>
          <button disabled={talks.busy} aria-pressed={active===id} onClick={()=>choose(id)}>
            <AnonymousAvatar identity={account}/><span><strong>{titles[id]}身份</strong>
            <small>{account.name} · {id==='anonymous'?'匿名发言':'校园公开身份'}</small></span>
          </button>
          <button aria-label={'编辑'+titles[id]+'身份'} onClick={()=>setView(id)}>编辑</button>
        </div>;
      })}
      <h5>管理员身份 <small>本机演示</small></h5>
      {(Object.keys(admins) as (keyof typeof admins)[]).map(id=><div className="role-row" key={id}>
        <button disabled={talks.busy} aria-pressed={active===id} onClick={()=>choose(id)}>
          <Icon name={admins[id].icon} size={18}/><span><strong>{titles[id]}</strong>
          <small>{admins[id].description}</small></span>
        </button>
      </div>)}
      {permissions(role).banners&&<div className="admin-shortcuts">
        <button onClick={()=>{close();manageBanners();}}>管理轮播</button>
        <button onClick={()=>{close();createActivity();}}>发起活动</button>
      </div>}
      <MuteList/>
      <h5>大咖面对面</h5>
      {guest || active==='host' ? <div className="role-row">
        <button aria-pressed="true" onClick={()=>{close();visitTalk(guest?.id??'');}}>
          <Icon name="mic" size={18}/><span><strong>{label}</strong><small>{guest?.title??'进入场次管理'}</small></span>
        </button>
      </div> : view==='list' ? <div className="role-row">
        <button onClick={()=>setView('verify')}><Icon name="mic" size={18}/><span><strong>申领嘉宾身份 / 开设场次</strong><small>输入嘉宾邀请码或主持人凭证</small></span><Icon name="chevron" size={16}/></button>
      </div> : <form onSubmit={e=>{e.preventDefault();void verify();}}>
        <input autoFocus type="password" autoComplete="off" aria-label="邀请码或主持人凭证" placeholder="邀请码或主持人凭证" value={code} onChange={e=>setCode(e.target.value)}/>
        <button disabled={!code.trim()||talks.busy}>验证</button>
      </form>}
      {view==='verify'&&talks.error&&<p role="alert">{talks.error}</p>}
    </div>}
    {(view==='resident'||view==='anonymous')&&<AnonymousIdentityPicker key={view} anonymous={view==='anonymous'} title={titles[view]+'身份'} identity={view==='resident'?profile:anonymous.identity} onSave={view==='resident'?onSave:anonymous.save} onClose={()=>setView('list')}/>}
  </div>;
}
