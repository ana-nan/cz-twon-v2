import { useLayoutEffect, useRef, useState } from 'react';
import type { AnonymousIdentity } from '../data/anonymousIdentity';
import { nextRename, useAnonymousIdentity } from '../hooks/useAnonymousIdentity';
import { avatarSource, nicknameLimit, publicByline, type PublicIdentity } from '../hooks/usePublicIdentity';
import './reply-identity.css';

type Identity = PublicIdentity | AnonymousIdentity;

export function AnonymousAvatar({identity}:{identity?:AnonymousIdentity}) {
  return <span className="identity-avatar" style={{background:identity?.color??'#65768c'}} aria-hidden="true">
    {identity?.symbol??'◇'}
  </span>;
}

export function IdentityAvatar({identity}:{identity:Identity}) {
  if (!('realName' in identity)) return <AnonymousAvatar identity={identity}/>;
  return <span className="identity-avatar public-avatar" aria-hidden="true">
    <img src={avatarSource(identity)} alt=""/>
  </span>;
}

export function IdentityNameEditor({identity,onSave,onClose}:{
  identity:Identity;
  onSave:(nickname:string)=>boolean;
  onClose:()=>void;
}) {
  const resident = 'realName' in identity;
  const title = resident ? '居民昵称' : '悄悄龙昵称';
  const [draft,setDraft] = useState(resident ? identity.nickname : identity.name);
  const [error,setError] = useState('');
  const until = resident ? 0 : nextRename();
  const locked = until>0;
  function save() {
    if (locked || (!resident && !draft.trim())) return;
    if (onSave(draft.trim())) onClose();
    else setError('保存失败，请检查改名时间或浏览器存储空间。');
  }
  return <section className="identity-editor" aria-label={title} onKeyDown={event=>{
    if (event.key==='Escape') {event.preventDefault();event.stopPropagation();onClose();}
    if (event.key==='Enter' && event.target instanceof HTMLInputElement && !event.nativeEvent.isComposing) {
      event.preventDefault();event.stopPropagation();save();
    }
  }}>
    <header><strong>{title}</strong><button type="button" onClick={onClose} aria-label="关闭身份设置">×</button></header>
    <div className="identity-custom">
      <IdentityAvatar identity={identity}/>
      <div>
        <strong>{resident ? publicByline(identity.realName,draft) : draft.trim() || identity.name}</strong>
        <small>{resident ? '公开署名' : '匿名署名'}</small>
      </div>
    </div>
    <label className="nickname-field">{resident?'昵称或外号（选填）':'匿名昵称'}
      <input disabled={locked} autoFocus={!locked} value={draft} maxLength={resident?nicknameLimit(identity.realName):20}
        onChange={event=>setDraft(event.target.value)} placeholder={resident?'留空只显示姓名':'输入匿名昵称'}/>
    </label>
    <p className="rename-rule">{resident ? '姓名由校园账号提供。' : locked ?
      '下次可改名时间为 '+new Date(until).toLocaleString('zh-CN',{hour12:false}) : '头像随机配色，每 7 天可改名一次。'}</p>
    {error&&<p className="identity-error" role="alert">{error}</p>}
    <footer>
      <button type="button" onClick={onClose}>{locked?'关闭':'取消'}</button>
      {!locked&&<button type="button" className="identity-save" disabled={!resident&&!draft.trim()} onClick={save}>保存</button>}
    </footer>
  </section>;
}

export function AnonymousIdentityPanel({compact=false}:{compact?:boolean}) {
  const {identity,save}=useAnonymousIdentity();
  const [open,setOpen]=useState(false);
  const dialog=useRef<HTMLDialogElement>(null);
  const close=()=>setOpen(false);

  // A scrolling feed must not clip the editor.
  useLayoutEffect(()=>{
    const node=dialog.current;
    if(!node)return;
    node.showModal();
    node.querySelector<HTMLInputElement>('input:enabled')?.focus();
    return ()=>node.close();
  },[open]);

  return <div className="reply-identity">
    <AnonymousAvatar identity={identity}/>
    <button type="button" className="reply-nickname" aria-label={'修改悄悄龙昵称，当前为'+identity.name}
      aria-haspopup="dialog" onClick={()=>setOpen(true)}>{identity.name}</button>
    <small>{compact?'匿名回复':'不展示小镇昵称与装扮'}</small>
    {open&&<dialog ref={dialog} className="reply-identity-dialog" aria-label="修改悄悄龙昵称"
      onCancel={event=>{event.preventDefault();event.stopPropagation();close();}}
      onClick={event=>{if(event.target===event.currentTarget)close();}}>
      <IdentityNameEditor identity={identity} onSave={save} onClose={close}/>
    </dialog>}
  </div>;
}
