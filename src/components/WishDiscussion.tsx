import { Moderation } from './Moderation';
import { useContext, useState } from 'react';
import { wishCategoryOf, wishStatusMeta, type Wish, type WishStatus } from '../data/wishes';
import { asset } from '../data/town';
import { AnonymousAvatar, AnonymousIdentityPanel } from './AnonymousIdentityPicker';
import { Icon } from './Icon';
import { WishPushCard } from './WishPushCard';

const STEPS: WishStatus[] = ['pushed', 'processing', 'fulfilled'];

export function WishDiscussion({ wish, onPlusWish, onReply }: { wish: Wish; onPlusWish: (id: string) => void; onReply: (text: string) => void }) {
  const canUseAnonymous = useContext(Moderation)?.access.canUseAnonymous;
  const canReply = !wish.anonymousIdentity || !!canUseAnonymous;
  const [reply, setReply] = useState('');
  const category = wishCategoryOf(wish.category);
  const stepIndex = STEPS.indexOf(wish.status);
  return <div className="wish-discussion">
    <header className="wish-discussion-head">
      <i className="wish-card-dot" style={{ background: category.color }} aria-hidden="true"/><span>{category.name}</span>
      <b className={`wish-card-status is-${wish.status}`}>{wishStatusMeta[wish.status].name}</b>
    </header>
    <ol className="wish-steps" aria-label="愿望进度">
      {STEPS.map((step, index) => <li key={step} className={index < stepIndex ? 'done' : index === stepIndex ? 'current' : ''}><b>{wishStatusMeta[step].name}</b>{index === stepIndex && <small>{wishStatusMeta[step].note}</small>}</li>)}
    </ol>
    <h3 className="wish-discussion-title">{wish.title}</h3>
    <div className="discussion-author"><span className="discussion-identity">{wish.anonymousIdentity ? <AnonymousAvatar identity={wish.anonymousIdentity}/> : <img src={wish.customAvatar ?? asset(`characters/${wish.avatar ?? 'player'}.png`)} alt=""/>}</span><strong>{wish.author}</strong>{wish.anonymousIdentity && <span>匿名许愿</span>}<span>{wish.time}</span></div>
    <p className="discussion-body">{wish.detail}</p>
    <div className="wish-action-row">
      <button className="wish-plus-button wish-plus-big" aria-pressed={wish.plusByMe} disabled={wish.status === 'fulfilled'} onClick={() => onPlusWish(wish.id)}>+1<small>{wish.plusOnes} 人同愿</small></button>
    </div>
    <WishPushCard wish={wish}/>
    {wish.fulfillment && <figure className="wish-fulfillment">
      <figcaption>✨ 还愿反馈</figcaption>
      <p>{wish.fulfillment.summary}</p>
      <dl>
        <div><dt>关联活动</dt><dd>{wish.fulfillment.activity}</dd></div>
        <div><dt>时间</dt><dd>{wish.fulfillment.when}</dd></div>
        <div><dt>负责老师</dt><dd>{wish.fulfillment.by}</dd></div>
      </dl>
    </figure>}
    <div className="discussion-replies"><h3>一起聊聊 <span>{wish.comments.length}</span></h3>
      {wish.comments.map(comment => <div className="comment" key={comment.id}><div className="comment-identity">{comment.anonymousIdentity ? <AnonymousAvatar identity={comment.anonymousIdentity}/> : comment.avatar ? <span className="identity-avatar public-avatar"><img src={comment.customAvatar ?? asset(`characters/${comment.avatar}.png`)} alt=""/></span> : null}<strong>{comment.author}</strong>{comment.time && <span>{comment.time}</span>}</div><p>{comment.text}</p></div>)}
      {!wish.comments.length && canReply && <p className="quiet-text">还没有人留言，+1 或说句鼓励的话吧。</p>}
    </div>
    {!canReply?<p className="quiet-text">此心愿的匿名留言仅供查看。</p>:<>
    {wish.anonymousIdentity && <AnonymousIdentityPanel compact/>}
    <form className="reply-form" onSubmit={event => { event.preventDefault(); if (reply.trim()) { onReply(reply.trim()); setReply(''); } }}><input value={reply} maxLength={400} onChange={event => setReply(event.target.value)} placeholder="留下你的想法…" aria-label="回复内容" required/><button className="icon-button" disabled={!reply.trim()} aria-label="发送回复"><Icon name="send" size={18}/></button></form></>}
    <p className="wish-demo-note">演示环境：愿望与留言仅保存在当前浏览器；愿望实现后由负责老师填写还愿反馈，系统会通知许愿者和所有 +1 的同学。</p>
  </div>;
}
