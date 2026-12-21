import { activityInfo } from '../data/activity';
import { useActivities } from '../hooks/useActivities';
import { PlazaLog } from './PlazaLog';
import { useEffect, useRef, useState } from 'react';
import type { popularDiscussions } from '../data/discussions';
import { asset, type Post } from '../data/town';
import type { ExpertTalk } from '../data/expertTalks';
import './community-discovery.css';
import { coverFor } from './TalkShelf';
import { Icon } from './Icon';

type Props = {
  guest:boolean;
  talks: ExpertTalk[];
  activities: Post[];
  open: boolean;
  onClose: () => void;
  query: string;
  onQuery: (query: string) => void;
  isExpert: boolean;
  onActivity: (post:Post)=>void;
  isActivity: boolean;
  isPond: boolean;
  hot: ReturnType<typeof popularDiscussions>;
  onPost: (post: Post) => void;
  onExpert: (id:string)=>void;
  onTopic: (tag:string)=>void;
};

const endTime = new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Shanghai'});

export function CommunitySidebar({ guest, talks, activities, open, onClose, query, onQuery, isExpert, isActivity, isPond, hot, onPost, onExpert, onTopic, onActivity }: Props) {
  const [index,setIndex]=useState(0);
  const [expanded,setExpanded]=useState(false);
  const sessions = talks.map(t => ({
    id:t.id, art:coverFor(t,1).art, title:t.title, type:'大咖面对面',
    status:'问答中', timing:endTime.format(t.end)+' 结束',
    meta:[t.guest,t.affiliation].filter(Boolean).join(' · '),
    bio:t.guestBio, summary:t.summary,
    guest:t.guest, role:t.affiliation,
    visit:()=>onExpert(t.id),
  }));
  const {now,records,person}=useActivities();
  const events = activities.flatMap(p => {
    const info=activityInfo(p,now,records);
    if (!['可报名','可候补'].includes(info.signup) && info.phase!=='进行中') return [];
    const me=records.find(r=>r.postId===p.id && r.person===person);
    return [{
      id:p.id, art:asset('landmarks/heart-gazebo.png'), title:p.title, type:'活动岛',
      status:me ? (me.waiting?'候补中':'已报名') : info.phase==='进行中'?'进行中':info.signup,
      timing:info.start ? info.when.split('–')[0] : p.meeting?.when,
      meta:p.author+' 发起', bio:undefined, summary:p.body || info.where,
      visit:()=>onActivity(p),
    }];
  });
  const all=[...sessions,...events];
  const count = all.length;
  const page = Math.max(0, Math.min(index, count - 1));
  const slide = all[page];
  const touch = useRef<{x:number; y:number} | null>(null);
  function turn(step:number) {
    if (count > 1) setIndex((page + step + count) % count);
  }
  function visit(action:()=>void) { onClose(); action(); }
  const sidebar = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    sidebar.current?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, [open]);

  return <>
    {open && <button type="button" className="community-sidebar-backdrop" tabIndex={-1} aria-label="收起社区侧栏" onClick={onClose}/>}
    <aside ref={sidebar} id="community-sidebar" className={`community-sidebar${open ? ' is-mobile-open' : ''}`} aria-label="社区发现"
      onKeyDown={event => {
        if (!open || !window.matchMedia('(max-width: 1179px)').matches) return;
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); }
        if (event.key !== 'Tab') return;
        const controls = [...(sidebar.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input') ?? [])];
        const first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }}>
      <button type="button" className="community-sidebar-close" aria-label="关闭社区侧栏" onClick={onClose}><Icon name="close" size={18}/></button>
      <form className="editorial-search" role="search" onSubmit={event => { event.preventDefault(); onClose(); }}>
        <Icon name="search" size={17}/>
        <input aria-label={isExpert ? '搜索话题、嘉宾或问答' : isPond ? '搜索活动心愿' : isActivity ? '搜索活动岛内容' : '搜索创智圈内容'} value={query} onChange={event => onQuery(event.target.value)} placeholder={isExpert ? '搜索话题、嘉宾或问答' : isPond ? '搜索心愿、内容或作者' : isActivity ? '搜索活动、发起人或地点' : '搜索内容、作者或板块'}/>
        {query && <button type="button" onClick={() => onQuery('')} aria-label="清空搜索"><Icon name="close" size={15}/></button>}
      </form>
      <div className="community-sidebar-content">
        <section className="discover live-list" aria-label="正在进行">
          <header><h4><i/>正在进行 <small>{all.length}</small></h4>
            {(count>1 || expanded) && <button onClick={()=>setExpanded(!expanded)} aria-expanded={expanded}>{expanded?'收起':'查看全部'}<Icon name="chevron" size={14}/></button>}
          </header>
          {expanded || !slide ?
            <div className="discover-rows" aria-live="polite">
              {all.map(item=><button key={item.type+item.id} title={item.title} onClick={()=>visit(item.visit)}>
                <span className="discover-icon"><Icon name={item.type==='活动岛'?'heart':'mic'} size={17}/></span>
                <span><strong>{item.title}</strong><small>{[item.status,item.meta,item.timing].filter(Boolean).join(' · ')}</small></span>
              </button>)}
              {!count && <p>{guest?'暂无进行中的问答':'暂无进行中的活动'}</p>}
            </div>
          : <div className="live-carousel"
              onKeyDown={e=>{
                if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
                e.preventDefault();
                e.stopPropagation();
                turn(e.key === 'ArrowLeft' ? -1 : 1);
              }}
              onTouchStart={e=>{
                const point = e.touches[0];
                touch.current = e.touches.length === 1 ? {x:point.clientX,y:point.clientY} : null;
              }}
              onTouchCancel={()=>{touch.current=null;}}
              onTouchEnd={e=>{
                const start = touch.current;
                touch.current = null;
                if (!start) return;
                const point = e.changedTouches[0];
                const dx = point.clientX - start.x;
                if (Math.abs(dx) > Math.max(36,Math.abs(point.clientY - start.y))) {
                  if (e.cancelable) e.preventDefault();
                  turn(dx < 0 ? 1 : -1);
                }
              }}>
              <button className="live-banner" title={[slide.title,slide.meta,slide.timing,slide.bio,slide.summary].filter(Boolean).join('\n')} aria-live="polite" onClick={()=>visit(slide.visit)}>
                <img src={slide.art} alt="" draggable={false}/>
                <span key={slide.type+slide.id}>
                  <small><Icon name={slide.type==='活动岛'?'heart':'mic'} size={15}/>{slide.type} · {slide.status}{slide.timing && <time>{slide.timing}</time>}</small>
                  {'guest' in slide && <small className="live-speaker">
                    <span>嘉宾</span><b>{slide.guest}</b><span>{slide.role}</span>
                  </small>}
                  <strong>{slide.title}</strong>
                  {!('guest' in slide) && <small className="live-person">{slide.meta}</small>}
                  {slide.summary && <span className="live-summary">{slide.summary}</span>}
                </span>
              </button>
              {count > 1 && <footer>
                <button aria-label="上一个活动" onClick={()=>turn(-1)}><Icon name="chevron" size={15} style={{transform:'rotate(180deg)'}}/></button>
                <span>{page+1} / {count}</span>
                <button aria-label="下一个活动" onClick={()=>turn(1)}><Icon name="chevron" size={15}/></button>
              </footer>}
            </div>}
        </section>
        {!guest&&<>
        <section className="discover trending" aria-label="正在热议">
          <header><h4><Icon name="chat" size={18}/>正在热议</h4></header>
          <div className="heat-content">
            <div className="discover-tags">{hot.topics.map(tag=><button key={tag.name} title={tag.count+' 条动态'} onClick={()=>visit(()=>onTopic(tag.name))}># {tag.name}</button>)}</div>
            <div className="discover-rows">{hot.posts.map(({post,replies},i)=>
              <button key={post.id} onClick={()=>visit(()=>onPost(post))} title={post.title || post.body}>
                <b>{i+1}</b><strong>{post.title || post.body || '图片动态'}</strong><small><Icon name="chat" size={13}/>{replies}</small>
              </button>)}
              {!hot.posts.length && !hot.topics.length && <p>还没有讨论</p>}
            </div>
          </div>
        </section>
        <PlazaLog/>
        </>}
      </div>
    </aside>
  </>;
}
