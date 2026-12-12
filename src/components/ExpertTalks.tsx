import { createPortal } from 'react-dom';
import { beijingTime, beijingInputValue } from '../data/townTime';
import { asset } from '../data/town';
import { QuestionWall } from './QuestionWall';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { talkIntroLimit } from '../data/talkLimits.mjs';
import { coverFor, printTitle, talkAction, TalkShelf, TalkStatus, TalkTurns } from './TalkShelf';
import { archiveQuestions, phaseOf, type ExpertTalk } from '../data/expertTalks';
import { useExpertTalks } from '../hooks/useExpertTalks';
import { Icon } from './Icon';
import './expert-talks.css';

const date = new Intl.DateTimeFormat('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Shanghai'});
const timeRange = (talk:ExpertTalk) => date.formatRange(talk.start,talk.end);
const timing = (talk:ExpertTalk) => timeRange(talk)+'（北京时间）';

function TalkIntro({talk,now,open,aside}:{talk:ExpertTalk;now:number;open?:()=>void;aside?:boolean}) {
  const phase = phaseOf(talk,now);
  const root = useRef<HTMLElement>(null);
  const [long,setLong] = useState(false);
  const onShelf = !!open;
  const [reading,setReading] = useState(false);
  useLayoutEffect(()=>{
    if (!root.current || !onShelf || reading) return;
    const fields = Array.from(root.current.querySelectorAll<HTMLElement>('.talk-copy,.talk-guest'));
    const measure = ()=>setLong(talk.title.length>32 || fields.some(el=>el.scrollHeight>el.clientHeight+1 || el.scrollWidth>el.clientWidth+1));
    measure();
    const observer = new ResizeObserver(measure);
    fields.forEach(field=>observer.observe(field));
    return ()=>observer.disconnect();
  },[reading,onShelf,talk.guestBio,talk.summary,talk.title,talk.guest,talk.affiliation]);
  const sections = <div className="talk-chapters">
    <div className="talk-chapter">
      <div className="talk-chapter-heading">
        <h4><Icon name="people" size={17}/>嘉宾介绍</h4>
        <p className="talk-guest"><strong>{talk.guest}</strong> · {talk.affiliation}</p>
      </div>
      {(talk.guestBio || onShelf) && <p className="talk-copy">{talk.guestBio || '暂无嘉宾介绍'}</p>}
    </div>
    <div className="talk-chapter">
      <div className="talk-chapter-heading"><h4><Icon name="book" size={17}/>内容介绍</h4></div>
      <p className="talk-copy">{talk.summary || talk.title}</p>
    </div>
  </div>;
  return <section className="talk-intro" ref={root} aria-label="场次介绍" data-reading={open ? reading : undefined}>
    {aside ? sections : open ? <>
      <header>
        <TalkStatus className="talk-status" phase={phase}/>
        <time title={timing(talk)} dateTime={new Date(talk.start).toISOString()}>
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.8">
            <rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4M17 3v4M3 10h18M8 15h3M14 15h2"/>
          </svg>
          {timeRange(talk)}
        </time>
        {long && <button type="button" className="talk-jump" aria-expanded={reading} onClick={()=>setReading(!reading)}>
          {reading?'收起介绍':'展开介绍'}<Icon name="chevron" size={15} style={{transform:reading?'rotate(-90deg)':'rotate(90deg)'}}/>
        </button>}
        <button type="button" className="talk-open" onClick={open}>{talkAction(phase)}<Icon name="arrow" size={16}/></button>
      </header>
      <div className="talk-reading" tabIndex={reading ? 0 : undefined}>
        <h3>{talk.title}</h3>
        {sections}
      </div>
    </> : <details open={phase==='upcoming'}><summary>嘉宾与内容介绍<Icon name="chevron" size={16}/></summary>{sections}</details>}
  </section>;
}

const guide = [
  {phase:'live', hint:'向嘉宾提问，给感兴趣的问题点赞。'},
  {phase:'upcoming', hint:'提前了解话题，开场后就能提问。'},
  {phase:'ended', hint:'翻阅往期，回看嘉宾的精选回答。'},
] as const;

function TalkGuide({talks,now,filtered,browse,review}:{talks:ExpertTalk[];now:number;filtered:boolean;browse?:(id:string)=>void;review:(id:string)=>void}) {
  const picks = talks.filter(t=>t.end<=now).map(t=>({talk:t,question:archiveQuestions(t.questions)[0]})).filter(item=>item.question).slice(0,3);
  return <>
    <section className="community-side-card talk-guide" aria-label="参与指南">
      <header><h4>参与指南</h4><small>{filtered?'匹配':'共'} {talks.length} 期</small></header>
      {browse && <p>点右侧海报选期，往期按时间从近到远排列。</p>}
      {guide.map(({phase,hint})=>{
        const matches = talks.filter(t=>phaseOf(t,now)===phase);
        const contents = <>
          <TalkStatus phase={phase} className="talk-guide-mark"/>
          <span>{matches.length} 期</span>
          {browse && matches.length>0 && <Icon name="arrow" size={16}/>}
          <small>{hint}</small>
        </>;
        return browse && matches.length>0
          ? <button key={phase} className="talk-route" onClick={()=>browse(matches[0].id)}>{contents}</button>
          : <div key={phase} className="talk-route">{contents}</div>;
      })}
    </section>
    {browse && picks.length>0 && <section className="community-side-card talk-picks" aria-label="往期精选">
      <header><h4>往期精选</h4><Icon name="chat" size={18}/></header>
      {picks.map(({talk,question})=><button key={talk.id} onClick={()=>review(talk.id)}>
        <span>{question.text}</span><small>{talk.guest} · {talk.affiliation}</small>
      </button>)}
    </section>}
  </>;
}

export function ExpertTalks({name, words, aside, toolbar, onNavigate, onClearSearch, canManage = false}:{
  name:string; words:string[]; aside:HTMLDivElement|null; toolbar:HTMLDivElement|null;
  onNavigate:()=>void; onClearSearch:()=>void; canManage?:boolean;
}) {
  const {board,now,busy,error,execute,staticView}=useExpertTalks();
  const [selected,select]=useState('');
  const [front,choose]=useState('');
  const [panel,setPanel]=useState<'none'|'login'|'manage'>('none');
  const [code,setCode]=useState('');
  const [invitation,setInvitation]=useState('');
  const [draft,setDraft]=useState(()=>({title:'',guest:'',affiliation:'',guestBio:'',summary:'',start:beijingInputValue(Date.now()),end:beijingInputValue(Date.now()+2*3600000)}));
  const host = canManage && Boolean(board?.host);
  useEffect(() => { if (!canManage) { setPanel('none'); setInvitation(''); setCode(''); } }, [canManage]);
  const talk=board?.talks.find(t=>t.id===selected);
  const guest=board?.talks.find(t=>t.id===board.guestTalk && now<t.end);
  const live=talk && phaseOf(talk,now)==='live';
  const upcoming=talk && phaseOf(talk,now)==='upcoming';
  const matches = (text:string) => words.every(word => text.toLocaleLowerCase().includes(word));
  const talkText = (t:ExpertTalk) => [t.title,t.guest,t.affiliation,t.guestBio,t.summary].join(' ');
  const publicQuestions = (t:ExpertTalk) => phaseOf(t,now)==='ended' && !host ? archiveQuestions(t.questions) : t.questions;
  const searchableTalks = (board?.talks ?? []).filter(t => !words.length || matches([talkText(t), ...publicQuestions(t).flatMap(q => [q.author,q.text,q.answer])].join(' ')));
  const activeTalks=searchableTalks.filter(t=>phaseOf(t,now)!=='ended').sort((a,b)=>Number(phaseOf(b,now)==='live')-Number(phaseOf(a,now)==='live')||a.start-b.start);
  const past=searchableTalks.filter(t=>phaseOf(t,now)==='ended').sort((a,b)=>b.end-a.end);
  const talks = [...activeTalks, ...past];
  const browsing = {talks, index: Math.max(0,talks.findIndex(t=>t.id===front)), choose};
  const showShelf = board && !talk && !(host && panel==='manage');
  function toShelf(id:string) {
    choose(id);
    onNavigate();
    document.querySelector<HTMLButtonElement>('.talk-pick')?.focus({preventScroll:true});
  }
  const introduction = (edition:ExpertTalk) => <TalkIntro key={edition.id} talk={edition} now={now} open={()=>open(edition.id)}/>;
  function open(id:string) {onNavigate();if (id) choose(id);select(id);setPanel('none');}
  async function login(e:FormEvent) {
    e.preventDefault();
    const data=await execute(undefined,code.trim());
    if(!data) return;
    setCode('');setInvitation('');open(data.guestTalk??'');if(data.host && canManage)setPanel('manage');
  }
  async function create(e:FormEvent) {
    e.preventDefault();
    if (!host) return;
    const data=await execute({...draft,type:'create',start:beijingTime(draft.start),end:beijingTime(draft.end)});
    if(data?.invitation){setInvitation(data.talks[0].guest+' · '+data.talks[0].title+'\n'+data.invitation);setDraft({...draft,title:'',guest:'',affiliation:'',guestBio:'',summary:''});}
  }
  const questions=talk ? publicQuestions(talk).filter(q => matches([talkText(talk),q.author,q.text,q.answer].join(' '))) : [];
  const volume = board && talk ? board.talks.length-board.talks.indexOf(talk) : 0;
  return <section className="expert-board" aria-label="大咖面对面">
    {showShelf && toolbar && createPortal(<TalkTurns {...browsing}/>,toolbar)}
    {talk && toolbar && createPortal(<button type="button" className="expert-back" onClick={()=>open('')}>
      <Icon name="arrow" size={16} style={{transform:'rotate(180deg)'}}/>全部场次
    </button>,toolbar)}
    {board && canManage && !staticView && <div className="expert-head expert-tools">
      <div>{(host || guest) && <span>{host?'主持人':guest?.guest+' · 嘉宾'}</span>}
        {host && <button onClick={()=>{setPanel(panel==='manage'?'none':'manage');select('');}}>场次管理</button>}
        {board.host || guest ? <button disabled={busy} onClick={async()=>{if(await execute(undefined,'')){setInvitation('');setPanel('none');}}}>退出身份</button>
          : <button onClick={()=>setPanel(panel==='login'?'none':'login')}>场次管理</button>}</div></div>}
    {board && aside && createPortal(talk && !upcoming
      ? <TalkIntro key={talk.id} talk={talk} now={now} aside/>
      : <TalkGuide talks={talks} now={now} filtered={!!words.length} browse={showShelf ? toShelf : undefined} review={open}/>,aside)}
    {error && <p role="alert" className="expert-error">{error}</p>}
    {staticView && <p className="expert-muted">静态预览 · 连接小镇服务后可参与现场问答。</p>}
    {canManage && panel==='login' && <form className="expert-form expert-access" onSubmit={login}><label>主持人凭证<input type="password" autoFocus required autoComplete="off" value={code} onChange={e=>setCode(e.target.value)} placeholder="输入主持人凭证"/></label><button className="expert-primary" disabled={!code.trim()||busy}>验证身份</button></form>}
    {!board && !error && <p role="status">正在打开问答专区…</p>}
    {host && panel==='manage' ? <div className="expert-manage">
      <form className="expert-form" onSubmit={create}><h4>开设限时话题</h4>
        <label>话题名称<input required maxLength={80} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
        <div className="expert-pair"><label>来访嘉宾<input required maxLength={30} value={draft.guest} onChange={e=>setDraft({...draft,guest:e.target.value})}/></label><label>单位或研究方向<input required maxLength={80} value={draft.affiliation} onChange={e=>setDraft({...draft,affiliation:e.target.value})}/></label></div>
        <label><span>嘉宾介绍<small aria-hidden="true">{draft.guestBio.length} / {talkIntroLimit}</small></span><textarea aria-label="嘉宾介绍" required maxLength={talkIntroLimit} rows={5} value={draft.guestBio} onChange={e=>setDraft({...draft,guestBio:e.target.value})} placeholder="介绍嘉宾的经历和擅长的领域"/></label>
        <label><span>内容介绍<small aria-hidden="true">{draft.summary.length} / {talkIntroLimit}</small></span><textarea aria-label="内容介绍" required maxLength={talkIntroLimit} rows={5} value={draft.summary} onChange={e=>setDraft({...draft,summary:e.target.value})} placeholder="这次交流会聊到哪些问题？"/></label>
        <div className="expert-pair"><label>开始时间（北京）<input type="datetime-local" required value={draft.start} onChange={e=>setDraft({...draft,start:e.target.value})}/></label><label>结束时间（北京）<input type="datetime-local" required value={draft.end} onChange={e=>setDraft({...draft,end:e.target.value})}/></label></div>
        <button className="expert-primary" disabled={busy}>创建场次并签发嘉宾邀请码</button></form>
      {invitation && <div className="expert-invite" role="status"><strong>本场嘉宾邀请码</strong><pre>{invitation}</pre><small>将邀请码交给本场嘉宾，到结束时间自动失效。</small></div>}
      {activeTalks.map(t=><div key={t.id} className="expert-manage-row"><strong>{t.title}</strong><button disabled={busy} onClick={async()=>{const d=await execute({type:'invite',talk:t.id});if(d?.invitation)setInvitation(t.guest+' · '+t.title+'\n'+d.invitation);}}>换发邀请码</button></div>)}
    </div> : board && !talk ? <>
      {talks.length>0 && <div className="talk-stage"><TalkShelf {...browsing} all={board.talks} now={now} open={open} introduction={introduction}/></div>}
      {!words.length && !talks.length && <p className="expert-muted">下一场嘉宾交流正在安排中。</p>}
      {words.length > 0 && !searchableTalks.length && <p className="expert-muted" role="status">没有找到匹配的场次或问答。</p>}
    </> : talk && <div className="expert-session" key={talk.id} data-upcoming={upcoming}>
      <header className="expert-room">
        <img src={asset(coverFor(talk,volume).art)} alt=""/>
        <div className="session-meta">
          <TalkStatus className="expert-phase" phase={phaseOf(talk,now)}/>
          <span>VOL. {String(volume).padStart(2,'0')}</span>
          <time title={timing(talk)} dateTime={new Date(talk.start).toISOString()}>{timeRange(talk)}</time>
        </div>
        <h4>{printTitle(talk)}</h4>
        <p><strong>{talk.guest}</strong><svg role="img" aria-label="认证嘉宾" viewBox="0 0 20 20" width="16" height="16">
          <circle cx="10" cy="10" r="9" fill="currentColor"/><path d="m5.5 10 3 3 6-6" fill="none" stroke="var(--ui-rail)" strokeWidth="2"/>
        </svg>{talk.affiliation}</p>
      </header>
      {upcoming && <p className="session-next"><Icon name="chat" size={17}/>本场将于{date.format(talk.start)}开放提问。</p>}
      <TalkIntro talk={talk} now={now}/>
      {!upcoming && <QuestionWall talk={talk} questions={questions} name={name} onClearSearch={words.length ? onClearSearch : undefined} live={!!live}
        staticView={staticView} host={host} guest={guest?.id===talk.id} canManage={canManage} busy={busy} execute={execute}/>}
    </div>}
  </section>;
}
