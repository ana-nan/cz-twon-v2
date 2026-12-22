import { lazy, Suspense, useContext, useState } from 'react';
import { activityDate, activityInfo, activityKinds, ownsActivity, publishedActivity } from '../data/activity';
import type { Post } from '../data/town';
import { useActivities } from '../hooks/useActivities';
import { Moderation } from './Moderation';
import { Icon } from './Icon';
import { FeishuActivityAction } from './FeishuActivityAction';
import './island-panels.css';
import './activities.css';

const Dashboard = lazy(()=>import('./ActivityReports').then(m=>({default:m.ActivityDashboard})));
const Templates = lazy(()=>import('./ActivityReports').then(m=>({default:m.ActivityTemplates})));

type Props = {
  posts:Post[];
  onPost:(post:Post)=>void;
  onWish:()=>void;
  embedded?:boolean;
  query?:string;
  view?:string;
  onReset?:()=>void;
  onView?:(view:string)=>void;
};

export function ActivityIsland({posts,onPost,onWish,embedded=false,query='',view='heart',onReset,onView}:Props) {
  const [localView,setLocalView]=useState('heart');
  const [kinds,setKinds]=useState<string[]>([]);
  const [status,setStatus]=useState('');
  const [date,setDate]=useState('');
  const [panel,setPanel]=useState('审核管理');
  const {records,person,now,joined,saveError}=useActivities();
  const mod=useContext(Moderation);
  const currentView=embedded ? view : localView;
  const mine=currentView==='joined';
  const created=currentView==='organized';
  const admin=currentView==='activity-admin' && mod?.access.manageActivities;
  const reviewing=admin || created;
  const pool=posts.filter(p=>p.category==='heart');
  const events=pool.filter(p=>admin || (created ? ownsActivity(p,person) : publishedActivity(p) && (!mine || joined.includes(p.id))));
  const words=query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const all=events.map(post=>{
    const info=activityInfo(post,now,records,date);
    const review=post.meeting?.review==='pending'?'待审核':post.meeting?.review==='rejected'?'已驳回':'已通过';
    const record=records.find(r=>r.postId===post.id && r.person===person);
    const signup=record?.waiting?'候补中':record?.checkedAt?'已签到':record?'已报名':info.signup;
    return {post,info,review,signup};
  });
  const types=activityKinds.filter(kind=>all.some(row=>row.info.kind===kind) || kinds.includes(kind));
  const shown=all.filter(({post,info,review,signup})=>{
    if (kinds.length && !kinds.includes(info.kind)) return false;
    if (status && (reviewing ? status!==review : status!==info.phase && status!==signup)) return false;
    if (date && !info.slots.some(slot=>activityDate(slot.start)<=date && activityDate(slot.end-1)>=date)) return false;
    const haystack=[post.title,post.author,post.body,info.kind,info.when,info.where,post.meeting?.contact].join(' ').toLocaleLowerCase();
    return words.every(word=>haystack.includes(word));
  }).sort((a,b)=>{
    if(admin || created) return Number(b.review==='待审核')-Number(a.review==='待审核');
    const ended=Number(a.info.phase==='已结束')-Number(b.info.phase==='已结束');
    return ended || ((a.info.start??Infinity)-(b.info.start??Infinity))*(a.info.phase==='已结束'?-1:1);
  });
  const filtering=!!(query||date||status||kinds.length);
  function reset() {setKinds([]);setStatus('');setDate('');onReset?.();}
  function switchView(next:string) {
    if (next===currentView) return;
    if (embedded) onView?.(next);
    else { reset();setLocalView(next); }
  }
  return <>
    <section className={embedded?'community-activities event-directory':'island-panel event-directory'} aria-label="活动列表">
      {!embedded && <div className="island-toolbar">
        <div className="island-tabs">
          <button aria-pressed={!mine&&!created} onClick={()=>switchView('heart')}>全部活动</button>
          <button aria-pressed={mine||created} onClick={()=>switchView(created?'organized':'joined')}>我的活动</button>
        </div>
        <FeishuActivityAction action="发起活动" className="island-action"/>
      </div>}
      {(mine||created) && <nav className="personal-activity-tabs" aria-label="我的活动分类">
        <button aria-pressed={mine} onClick={()=>switchView('joined')}>我参加的</button>
        <button aria-pressed={created} onClick={()=>switchView('organized')}>我发起的</button>
      </nav>}
      {admin && <nav className="event-admin-tabs" aria-label="活动管理">
        {['审核管理','数据看板','卡片模板'].map(tab=><button key={tab} aria-pressed={panel===tab} onClick={()=>setPanel(tab)}>
          {tab}{tab==='审核管理' && all.some(a=>a.review==='待审核') && <b>{all.filter(a=>a.review==='待审核').length}</b>}
        </button>)}
      </nav>}
      {admin && panel!=='审核管理' ? <Suspense fallback={<p>加载中…</p>}>
        {panel==='数据看板'?<Dashboard posts={events.filter(publishedActivity)}/>:<Templates/>}
      </Suspense> : <>
        {(events.length>0 || filtering) && <div className="event-filters">
          <div role="group" aria-label="活动分类" className="event-kinds">
            <button aria-pressed={!kinds.length} onClick={()=>setKinds([])}>全部</button>
            {types.map(kind=><button key={kind} aria-pressed={kinds.includes(kind)}
              onClick={()=>setKinds(kinds.includes(kind)?kinds.filter(v=>v!==kind):[...kinds,kind])}>{kind}</button>)}
          </div>
          <div className="event-constraints">
            <select aria-label={reviewing?'审核状态':'活动与报名状态'} value={status} onChange={e=>setStatus(e.target.value)}>
              <option value="">全部状态</option>
              {reviewing ? ['待审核','已通过','已驳回'].map(label=><option key={label}>{label}</option>) : <>
                <optgroup label="活动进度">
                  {['即将开始','进行中','已结束'].map(label=><option key={label}>{label}</option>)}
                </optgroup>
                <optgroup label="报名状态">
                  {(mine ? ['已报名','候补中','已签到'] : ['可报名','可候补','报名未开始','报名截止','已满员','已报名','候补中','已签到'])
                    .map(label=><option key={label}>{label}</option>)}
                </optgroup>
              </>}
            </select>
            <label className="event-date">
              <Icon name="calendar" size={16}/>{date || '日期'}
              <input type="date" aria-label="筛选活动日期" value={date} onClick={e=>{try{e.currentTarget.showPicker?.();}catch{/* Native date fields also support keyboard edits. */}}} onChange={e=>setDate(e.target.value)}/>
            </label>
            {filtering&&<button onClick={reset}>重置</button>}
          </div>
        </div>}
        <ul className="event-grid">{shown.map(({post,info,review,signup})=>{
          const contact=post.meeting?.contact?.trim() || post.author;
          const label=reviewing ? review : signup;
          const phase=review==='已通过' && info.phase!=='时间待定' ? info.phase : '';
          const action=admin&&review==='待审核'?'去审核':created||admin?review==='已通过'?'查看管理':'查看申报':'查看详情';
          const signupAction=label==='可报名' ? '报名' : label==='可候补' ? '加入候补' : undefined;
          return <li key={post.id}>
            <div className="event-card">
              <div className="event-heading">
                <button className="event-open" type="button" onClick={()=>onPost(post)}
                  aria-label={[post.title,phase,label!==phase?label:'',action].filter(Boolean).join('，')}>
                  <strong title={post.title}>{post.title}</strong>
                </button>
                <span className="event-kind">{info.kind}</span>
              </div>
              <div className="event-summary">
                <div className="event-attribute event-time">
                  <Icon name="calendar" size={16}/>
                  <span>{info.when}{info.slots.length>1 && ' · 共 '+info.slots.length+' 场'}</span>
                  {phase && <span className="event-phase" data-phase={phase}>{phase}</span>}
                </div>
                <div className="event-attribute"><Icon name="pin" size={16}/><span title={info.where}>{info.where}</span></div>
                <div className="event-attribute"><Icon name="people" size={16}/><span title={contact}>联系人　{contact}</span></div>
                <picture className="event-cover">
                  {post.meeting?.review && post.images?.[1] && <source media="(max-width:600px)" srcSet={post.images[1]}/>}
                  <img src={info.cover} loading="lazy" alt="" className={post.id==='town-life-05'?'is-birthday':''}/>
                </picture>
              </div>
              <div className="event-bottom">
                {label!==phase && <span className="event-label" data-state={label}>{label}</span>}
                {review==='已通过' && info.remaining!==undefined && info.signup==='可报名' && <span>剩余 {info.remaining} 席</span>}
                {signupAction ? <FeishuActivityAction action={signupAction} className="event-signup"/>
                  : <b>{action}<Icon name="arrow" size={16}/></b>}
              </div>
            </div>
          </li>;
        })}</ul>
        {!shown.length&&<div className="event-empty"><Icon name="calendar" size={26}/>
          <strong>{filtering?'没有符合条件的活动':mine?'还没有参加活动':created?'还没有发起活动':'暂无活动'}</strong>
          {filtering?<button onClick={reset}>清空筛选</button>:created?<FeishuActivityAction action="发起活动" className="island-action"/>
            :mine?<button onClick={()=>switchView('heart')}>看看全部活动</button>:null}
        </div>}
        {saveError&&<p role="alert">浏览器存储不可用，本次变更仅在当前窗口保留。</p>}
      </>}
    </section>
    {currentView==='heart' && <button type="button" className={embedded?'activity-wish-link':'island-pond-tab'} onClick={onWish}>
      <Icon name="send" size={18}/><span>去许愿池</span>
    </button>}
  </>;
}
