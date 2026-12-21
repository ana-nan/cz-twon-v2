import { useContext, useState } from 'react';
import { activityInfo, ownsActivity, publishedActivity, slotLabel } from '../data/activity';
import type { TextRun } from '../data/postText';
import type { Post } from '../data/town';
import { beijingInputValue } from '../data/townTime';
import { useActivities } from '../hooks/useActivities';
import { ActivityParticipation } from './ActivityParticipation';
import { ActivityReport } from './ActivityReports';
import { ActivityShare, CheckinCode } from './ActivityShare';
import { Icon } from './Icon';
import { AuthorAvatar, ManageContent, Moderation } from './Moderation';
import { DiscussionReplies, PostReplyForm } from './PostDiscussion';
import { PostPoll } from './PostPoll';
import { PostText } from './PostText';
import './activity-detail.css';

type Props = {
  post:Post;
  onEdit:()=>void;
  onReview:(approved:boolean,reason?:string)=>void;
  onReply:(text:string,runs?:TextRun[])=>void;
  onVote:(option:number)=>void;
};
const formatTime=(time:number)=>beijingInputValue(time).replace('T',' ');

export function ActivityDetail({post,onEdit,onReview,onReply,onVote}:Props) {
  const [manage,setManage]=useState(false);
  const [reject,setReject]=useState(false);
  const [reason,setReason]=useState('');
  const mod=useContext(Moderation);
  const {person,now,records}=useActivities();
  const mine=ownsActivity(post,person);
  const admin=mod?.access.manageActivities;
  const published=publishedActivity(post);
  const m=post.meeting;
  const info=activityInfo(post,now,records);
  const canManage=published && (admin || mine);
  const canEdit=mine && mod?.access.activity && !mod.blocked && (!published || !m?.start || m.start>now);
  if (!published && !mine && !admin) return <p>该活动尚未发布。</p>;
  return <article className="event-detail">
    <header className="event-overview">
      <picture>
        {post.images?.[1] && <source media="(max-width:600px)" srcSet={post.images[1]}/>}
        <img src={info.cover} alt="活动海报"/>
      </picture>
      <div>
        <strong>{info.kind} <span>{published ? info.phase : m?.review==='rejected'?'已驳回':'待审核'}</span></strong>
        {info.slots.length>1 ? <details>
          <summary>共 {info.slots.length} 场 · 查看时间安排</summary>
          {info.slots.map(slot=><p key={slot.start}>{slotLabel(slot)}</p>)}
        </details> : <p><Icon name="calendar" size={17}/>{info.when}</p>}
        <p><Icon name="pin" size={17}/>{info.where}</p>
        <p><AuthorAvatar post={post}/>{post.author} 发起</p>
      </div>
    </header>
    {canManage && <nav className="event-admin-tabs" aria-label="活动操作">
      <button aria-pressed={!manage} onClick={()=>setManage(false)}>活动详情</button>
      <button aria-pressed={manage} onClick={()=>setManage(true)}>报名管理 · {info.total}</button>
      {canEdit && <button onClick={onEdit}>修改申报</button>}
      <ManageContent post={post}/>
    </nav>}
    {canManage && manage ? <>
      {m?.checkin==='qr' && <CheckinCode post={post}/>}
      <ActivityReport post={post}/>
    </> : <>
      {published && <ActivityParticipation post={post}/>}
      <section className="event-description">
        <h3>活动简介</h3>
        <p><PostText post={post}/></p>
        <dl>
          {m?.contact && m.contact!==post.author && <><dt>活动联系人</dt><dd>{m.contact}</dd></>}
          {m?.notes && <><dt>注意事项</dt><dd>{m.notes}</dd></>}
          <dt>报名名额</dt><dd>{m?.capacity ? '共 '+m.capacity+' 人'+(m.waitlist?'，满员可候补':'') : '不限人数'}{m?.internalOnly?' · 仅限学院正式师生':''}</dd>
          {m?.signupStart && <><dt>开放报名</dt><dd>{formatTime(m.signupStart)}</dd></>}
          {(m?.signupEnd || m?.start) && <><dt>报名截止</dt><dd>{formatTime(m.signupEnd ?? m.start!)}</dd></>}
          {m?.checkin && <><dt>签到方式</dt><dd>{m.checkin==='qr'?'二维码签到':m.checkin==='button'?'按钮签到':m.checkinNote || '按发起人说明签到'}{m.ticket?' · 电子门票':''}</dd></>}
        </dl>
      </section>
      {!published && <details className="event-application">
        <summary>查看签到与问卷设置</summary>
        <p>{m?.checkinStart && m.checkinEnd ? '签到时间　'+formatTime(m.checkinStart)+' 至 '+formatTime(m.checkinEnd) : '签到时间为活动开始前 30 分钟至结束后 15 分钟。'}</p>
        <p>{m?.calendar?'允许导出日历':'未开启日历导出'} · {m?.feedback?'活动结束后开放反馈':'未开启反馈问卷'}</p>
        {[m?.questions,m?.feedbackQuestions].map((items,index)=>items?.length ? <div key={index}>
          <b>{index?'反馈问卷附加题':'报名问卷'}</b>
          <ol>{items.map(q=><li key={q.id}>{q.label}（{q.required?'必填':'选填'}）{q.options?.join(' / ')}</li>)}</ol>
        </div> : null)}
      </details>}
      {published ? <>
        <PostPoll post={post} onVote={onVote}/>
        <ActivityShare post={post}/>
        <section className="event-discussion">
          <DiscussionReplies post={post}/>
          <PostReplyForm onReply={onReply}/>
        </section>
      </> : <section className="event-review">
        {m?.reason && <p><b>驳回原因　</b>{m.reason}</p>}
        {!reject && <ManageContent post={post}/>}
        {canEdit && !reject && <button onClick={onEdit}>{m?.review==='rejected'?'修改并重新申报':'修改申报'}</button>}
        {admin && m?.review==='pending' && (reject ? <>
          <textarea aria-label="驳回原因" placeholder="请告诉发起人需要修改的地方" value={reason} maxLength={200} onChange={e=>setReason(e.target.value)}/>
          <button onClick={()=>setReject(false)}>取消</button>
          <button className="event-primary" disabled={!reason.trim()} onClick={()=>onReview(false,reason)}>确认驳回</button>
        </> : <>
          <button onClick={()=>setReject(true)}>驳回</button>
          <button className="event-primary" onClick={()=>onReview(true)}>审核通过</button>
        </>)}
      </section>}
    </>}
  </article>;
}
