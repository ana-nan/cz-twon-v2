import { createPortal } from 'react-dom';
import { beijingTime, beijingInputValue } from '../data/townTime';
import { QuestionWall } from './QuestionWall';
import { useEffect, useLayoutEffect, useRef, useState, type FormEvent } from 'react';
import { talkIntroLimit } from '../data/talkLimits.mjs';
import { coverFor, printTitle, talkAction, TalkShelf, TalkStatus, TalkTurns } from './TalkShelf';
import { archiveQuestions, phaseOf, type ExpertTalk } from '../data/expertTalks';
import { useExpertTalks } from '../hooks/useExpertTalks';
import { isLocalTalk } from '../data/localTalks';
import { canInviteLocally } from '../data/talkInvites';
import { Icon } from './Icon';
import { TalkInvitation, type Invitation } from './TalkInvitation';
import { TalkImageFields, type TalkImages } from './TalkImages';
import './expert-talks.css';

const date = new Intl.DateTimeFormat('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Shanghai'});
const timeRange = (talk:ExpertTalk) => date.formatRange(talk.start,talk.end);
const timing = (talk:ExpertTalk) => timeRange(talk)+'（北京时间）';

function TalkIntro({talk,now,open}:{talk:ExpertTalk;now:number;open?:()=>void}) {
  const phase = phaseOf(talk,now);
  const root = useRef<HTMLElement>(null);
  const [long,setLong] = useState(false);
  const onShelf = !!open;
  const [reading,setReading] = useState(false);
  useLayoutEffect(()=>{
    if (!root.current || !onShelf || reading) return;
    const fields = Array.from(root.current.querySelectorAll<HTMLElement>('.talk-copy,.talk-guest,.talk-subject'));
    const measure = ()=>setLong(fields.some(el=>el.scrollHeight>el.clientHeight+1 || el.scrollWidth>el.clientWidth+1));
    measure();
    const observer = new ResizeObserver(measure);
    fields.forEach(field=>observer.observe(field));
    return ()=>observer.disconnect();
  },[reading,onShelf,talk.guestBio,talk.summary,talk.title,talk.guest,talk.affiliation]);
  const sections = <div className="talk-chapters">
    <div className="talk-chapter talk-speaker">
      <div className="talk-chapter-heading">
        <h4><Icon name="people" size={16}/>本期嘉宾</h4>
        <p className="talk-guest"><strong>{talk.guest}</strong>{talk.affiliation}</p>
      </div>
      {(talk.guestBio || onShelf) && <p className="talk-copy">{talk.guestBio || '暂无嘉宾介绍'}</p>}
    </div>
    <div className="talk-chapter">
      <div className="talk-chapter-heading">
        <h4><Icon name="book" size={16}/>本场话题</h4>
        <p className="talk-subject">{talk.title}</p>
      </div>
      <p className="talk-copy">{talk.summary || '暂无活动简介'}</p>
    </div>
  </div>;
  return <section className="talk-intro" ref={root} aria-label="场次介绍" data-reading={open ? reading : undefined}>
    {open ? <>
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
        {sections}
      </div>
    </> : sections}
  </section>;
}

export function ExpertTalks({name, words, toolbar, onNavigate, onClearSearch, state, selected, select}:{
  name:string; words:string[]; toolbar:HTMLDivElement|null; selected:string; select:(id:string)=>void;
  onNavigate:()=>void; onClearSearch:()=>void; state:ReturnType<typeof useExpertTalks>;
}) {
  const {board,now,busy,error,execute,staticView,localAdmin}=state;
  const canManage=!!(board?.host || board?.guestTalk);
  const [front,choose]=useState('');
  const [introId,setIntroId]=useState('');
  const showIntro = introId===selected;
  const [panel,setPanel]=useState<'none'|'manage'>('none');

  const [invitation,setInvitation]=useState<Invitation>();
  const [inviteId,setInviteId]=useState('');
  const [images,setImages]=useState<TalkImages>({});
  const [processing,setProcessing]=useState(false);
  const [draft,setDraft]=useState(()=>({title:'',guest:'',affiliation:'',guestBio:'',summary:'',start:beijingInputValue(Date.now()),end:beijingInputValue(Date.now()+2*3600000)}));
  const host = canManage && Boolean(board?.host);
  const scheduler=host||localAdmin;
  const local=isLocalTalk(selected);
  useEffect(() => {setPanel('none');setInvitation(undefined);setInviteId('');},[host,localAdmin]);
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
  const creating = scheduler && !talk && panel==='manage';
  const showShelf = board && !talk && !creating;
  const introduction = (edition:ExpertTalk) => <TalkIntro key={edition.id} talk={edition} now={now} open={()=>open(edition.id)}/>;
  function open(id:string,nextPanel:'none'|'manage'='none') {setInvitation(undefined);setInviteId('');setIntroId('');onNavigate();if (id) choose(id);select(id);setPanel(nextPanel);}
  const edition=talk ?? (showShelf ? talks[browsing.index] : undefined);
  const target=edition && now<edition.end && (
    (host && !isLocalTalk(edition.id)) || (localAdmin && canInviteLocally(edition.id))
  ) ? edition : undefined;
  const showingCode=target && inviteId===target.id;
  const current=invitation && invitation.talk.id===target?.id &&
    invitation.talk.invitationVersion===target.invitationVersion ? invitation : undefined;
  async function showCode(t:ExpertTalk,reset=false) {
    if(busy)return;
    if (reset && !window.confirm('重置后，原邀请码会立即失效，嘉宾需要使用新码进入。确认重置？')) return;
    setInviteId(t.id);
    if (!reset) setInvitation(undefined);
    if (!reset && t.invitationVersion==='legacy') return;
    const result=await execute({type:reset?'invite':'viewInvite',talk:t.id,revision:t.invitationVersion || ''});
    const updated=result?.talks.find(row=>row.id===t.id);
    if(result?.invitation && updated)setInvitation({talk:updated,code:result.invitation});
  }
  async function create(e:FormEvent) {
    e.preventDefault();
    if (!scheduler || processing || busy) return;
    const data=await execute({...draft,...images,type:host?'create':'createLocal',start:beijingTime(draft.start),end:beijingTime(draft.end)});
    if(!data)return;
    setImages({});
    setDraft({...draft,title:'',guest:'',affiliation:'',guestBio:'',summary:''});
    const created=data.talks[0];
    onClearSearch();
    open(created.id);
    if(data.invitation){
      setInvitation({talk:created,code:data.invitation});
      setInviteId(created.id);
    }
  }
  const questions=talk ? publicQuestions(talk).filter(q => matches([talkText(talk),q.author,q.text,q.answer].join(' '))) : [];
  const volume = board?.guestVolume ?? (board && talk ? board.talks.length-board.talks.indexOf(talk) : 0);
  const launch = scheduler && <button type="button" className="expert-primary expert-launch" onClick={()=>open('','manage')}>
    <Icon name="plus" size={16}/>发起大咖面对面
  </button>;
  const turns = showShelf && <TalkTurns {...browsing}/>;
  return <section className="expert-board" aria-label="大咖面对面">
    {toolbar && createPortal(talk || creating
      ? <button type="button" className="expert-back" onClick={()=>open('')}>
          <Icon name="arrow" size={16} style={{transform:'rotate(180deg)'}}/>全部场次
        </button>
      : launch || turns,toolbar)}
    {scheduler && <>
      {!creating && <div className="expert-head expert-tools">
        {turns}
        {target && <button type="button" aria-expanded={showingCode} disabled={busy} onClick={()=>{
          if (showingCode) {setInviteId('');setInvitation(undefined);}
          else void showCode(target);
        }}>{showingCode?'收起邀请码':'查看邀请码'}</button>}
        {talk && launch}
      </div>}
      {target && showingCode && <div className="invitation-panel">
        <div>
          <strong>{target.guest} · {target.title}</strong>
          {target.invitationVersion && <button type="button" disabled={busy} onClick={()=>showCode(target,true)}>重置邀请码</button>}
        </div>
        {current ? <TalkInvitation key={current.code} {...current}/>
          : target.invitationVersion==='legacy'? <small>旧版邀请码仍然有效，无法查看原码。重置后请将新码发给嘉宾。</small>
          : busy ? <small role="status">正在读取邀请码…</small>
          : <button type="button" onClick={()=>showCode(target)}>重新读取</button>}
      </div>}
    </>}
    {error && <p role="alert" className="expert-error">{error}</p>}
    {staticView && !local && !localAdmin && <p className="expert-muted">静态预览 · 连接小镇服务后可参与现场问答。</p>}
    {!board && !error && <p role="status">正在打开问答专区…</p>}
    {creating ? <div className="expert-manage">
      <form className="expert-form" onSubmit={create}><h4>发起大咖面对面</h4>
        {!host&&<small>本机场次和邀请码仅在当前浏览器可用。</small>}
        <label>话题名称<input required maxLength={80} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
        <div className="expert-pair"><label>来访嘉宾<input required maxLength={30} value={draft.guest} onChange={e=>setDraft({...draft,guest:e.target.value})}/></label><label>单位或研究方向<input required maxLength={80} value={draft.affiliation} onChange={e=>setDraft({...draft,affiliation:e.target.value})}/></label></div>
        <TalkImageFields images={images} disabled={processing||busy} onChange={setImages} onPending={setProcessing}/>
        <label><span>嘉宾介绍<small aria-hidden="true">{draft.guestBio.length} / {talkIntroLimit}</small></span><textarea aria-label="嘉宾介绍" required maxLength={talkIntroLimit} rows={5} value={draft.guestBio} onChange={e=>setDraft({...draft,guestBio:e.target.value})} placeholder="介绍嘉宾的经历和擅长的领域"/></label>
        <label><span>内容介绍<small aria-hidden="true">{draft.summary.length} / {talkIntroLimit}</small></span><textarea aria-label="内容介绍" required maxLength={talkIntroLimit} rows={5} value={draft.summary} onChange={e=>setDraft({...draft,summary:e.target.value})} placeholder="这次交流会聊到哪些问题？"/></label>
        <div className="expert-pair"><label>开始时间（北京）<input type="datetime-local" required value={draft.start} onChange={e=>setDraft({...draft,start:e.target.value})}/></label><label>结束时间（北京）<input type="datetime-local" required value={draft.end} onChange={e=>setDraft({...draft,end:e.target.value})}/></label></div>
        <button className="expert-primary" disabled={processing||busy||!board}>保存场次</button></form>
      {localAdmin&&board?.talks.filter(t=>isLocalTalk(t.id)).map(t=><div key={t.id} className="expert-manage-row">
        <strong>{t.title}</strong><button onClick={()=>{if(window.confirm('删除本机场次及相关问答？'))void execute({type:'removeLocal',talk:t.id});}}>删除本机场次</button>
      </div>)}
    </div> : board && !talk ? <>
      {talks.length>0 && <div className="talk-stage"><TalkShelf {...browsing} all={board.talks} now={now} open={open} introduction={introduction}/></div>}
      {!words.length && !talks.length && <p className="expert-muted">下一场嘉宾交流正在安排中。</p>}
      {words.length > 0 && !searchableTalks.length && <p className="expert-muted" role="status">没有找到匹配的场次或问答。</p>}
    </> : talk && <div className="expert-session" key={talk.id} data-upcoming={upcoming}>
      <header className="expert-room">
        <img src={coverFor(talk,volume).art} alt=""/>
        <div className="session-meta">
          <TalkStatus className="expert-phase" phase={phaseOf(talk,now)}/>
          <span>VOL. {String(volume).padStart(2,'0')}</span>
          <time title={timing(talk)} dateTime={new Date(talk.start).toISOString()}>{timeRange(talk)}</time>
        </div>
        <h4>{printTitle(talk)}</h4>
        <p>{talk.guestAvatar && <img className="talk-portrait" src={talk.guestAvatar} alt=""/>}<strong>{talk.guest}</strong><svg role="img" aria-label="认证嘉宾" viewBox="0 0 20 20" width="16" height="16">
          <circle cx="10" cy="10" r="9" fill="currentColor"/><path d="m5.5 10 3 3 6-6" fill="none" stroke="var(--ui-rail)" strokeWidth="2"/>
        </svg>{talk.affiliation}
          {!upcoming && <button type="button" className="session-intro-toggle" aria-expanded={showIntro}
            onClick={()=>setIntroId(showIntro?'':selected)}>
            {showIntro?'收起介绍':'本期介绍'}<Icon name="chevron" size={14}/>
          </button>}
        </p>
      </header>
      {local&&<p className="expert-muted">本机演示 · 仅本浏览器可见</p>}
      {upcoming && <p className="session-next"><Icon name="chat" size={17}/>本场将于{date.format(talk.start)}开放提问。</p>}
      {(upcoming || showIntro) && <TalkIntro talk={talk} now={now}/>}
      {!upcoming && <QuestionWall talk={talk} questions={questions} name={name} onClearSearch={words.length ? onClearSearch : undefined} live={!!live}
        staticView={staticView&&!local} host={local?localAdmin:host} guest={guest?.id===talk.id} canManage={local?localAdmin||!!guest:canManage} busy={busy} execute={execute}/>}
    </div>}
  </section>;
}
