import { Moderation } from './Moderation';
import { useContext, useState } from 'react';
import { expectWhens, wishCategories, type ExpectWhenId, type WishCategoryId } from '../data/wishes';
import type { AnonymousIdentity } from '../data/anonymousIdentity';
import { useAnonymousIdentity } from '../hooks/useAnonymousIdentity';
import { AnonymousAvatar, IdentityNameEditor } from './AnonymousIdentityPicker';

export function WishComposer({ onSubmit }: { onSubmit: (title: string, detail: string, category: WishCategoryId, expect: ExpectWhenId, anonymousIdentity?: AnonymousIdentity) => void }) {
  const canUseAnonymous=!!useContext(Moderation)?.access.canUseAnonymous;
  const [category, setCategory] = useState<WishCategoryId | null>(null);
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [expect, setExpect] = useState<ExpectWhenId>('anytime');
  const [anonymous, setAnonymous] = useState(false);
  const [identityOpen, setIdentityOpen] = useState(false);
  const { identity, save, error: identityError } = useAnonymousIdentity(canUseAnonymous);
  const meta = category ? wishCategories.find(item => item.id === category) : null;
  const canWish = !!meta && !!title.trim() && !!detail.trim() && (!anonymous || canUseAnonymous);
  return <form className="wish-composer" onSubmit={event => {
    event.preventDefault();
    if (!canWish || !meta) return;
    onSubmit(title.trim(), detail.trim(), meta.id, expect, anonymous ? { ...identity } : undefined);
  }}>
    <fieldset className="wish-category-picker">
      <legend>这个愿望最接近哪一类？<small>负责的老师会按类别收到它</small></legend>
      <div className="wish-category-grid">{wishCategories.map(item => <button key={item.id} type="button" aria-pressed={category === item.id} title={item.hint} onClick={() => setCategory(item.id)}><i style={{ background: item.color }} aria-hidden="true"/><span>{item.symbol} {item.name}</span></button>)}</div>
      {meta && <p className="wish-route-note" role="status">将推送给 <b>{meta.department} · {meta.contact}</b></p>}
    </fieldset>
    <input className="wish-title-input" value={title} onChange={event => setTitle(event.target.value)} maxLength={30} placeholder="用一句话说出你的愿望（30 字内）" aria-label="愿望标题" required/>
    <textarea className="wish-detail-input" value={detail} onChange={event => setDetail(event.target.value)} maxLength={500} rows={4} placeholder="再补充一点细节：为什么想要它？理想中它是什么样子？（500 字内）" aria-label="愿望详情" required/>
    <fieldset className="wish-expect-picker"><legend>期望什么时候实现</legend><div>{expectWhens.map(item => <button key={item.id} type="button" aria-pressed={expect === item.id} onClick={() => setExpect(item.id)}>{item.name}</button>)}</div></fieldset>
    {canUseAnonymous&&<div className="wish-identity-row">
      <label className="x-anonymous-toggle"><input type="checkbox" checked={anonymous} onChange={event => { setAnonymous(event.target.checked); setIdentityOpen(false); }}/><span>匿名许愿</span></label>
      {anonymous && <span className="wish-identity-edit"><AnonymousAvatar identity={identity}/><button type="button" className="author-part" aria-label="修改悄悄龙昵称" onClick={()=>setIdentityOpen(true)}><strong>{identity.name}</strong></button></span>}
    </div>}
    {canUseAnonymous && anonymous && identityOpen && <IdentityNameEditor identity={identity} onSave={save} onClose={() => setIdentityOpen(false)}/>}
    {canUseAnonymous && identityError && <p role="status">匿名身份保存失败。</p>}
    {!canUseAnonymous && anonymous && <p role="status">匿名许愿已关闭，当前草稿不会以公开身份发出。</p>}
    <div className="wish-compose-actions">
      <span className="wish-char-count">{detail.length}<small>/500</small></span>
      <button className="wish-submit" type="submit" disabled={!canWish}>许进池子里 ✦</button>
    </div>
    <p className="wish-demo-note">提交后会模拟飞书机器人推送，对应部门的老师就能看到这个愿望（演示环境仅保存在本浏览器）。</p>
  </form>;
}
