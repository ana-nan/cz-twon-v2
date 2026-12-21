import { Moderation } from './Moderation';
import { useContext, useId, useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import type { ExpertTalk, TalkQuestion } from '../data/expertTalks';
import { emptyMessage, trimmedRuns, type MessageDraft } from '../data/postText';
import type { useExpertTalks } from '../hooks/useExpertTalks';
import { Icon } from './Icon';
import { MessageText } from './PostText';
import { PostTextEditor } from './PostTextEditor';
import './question-wall.css';

type Actions = Pick<ReturnType<typeof useExpertTalks>, 'busy'|'execute'>;
type WallProps = Actions & {
  talk:ExpertTalk;
  questions:TalkQuestion[];
  name:string;
  onClearSearch?:()=>void;
  live:boolean;
  staticView:boolean;
  host:boolean;
  guest:boolean;
  canManage:boolean;
};
type NoteProps = Actions & {
  talk:ExpertTalk;
  question:TalkQuestion;
  expanded:boolean;
  toggle:()=>void;
  canVote:boolean;
  canReply:boolean;
  canFeature:boolean;
  fullAnswer:boolean;
};

function QuestionNote({talk,question:q,expanded,toggle,canVote,canReply,canFeature,fullAnswer,busy,execute}:NoteProps) {
  const text = useRef<HTMLHeadingElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panelId = useId();
  const [long,setLong] = useState(false);
  const [reply,setReply] = useState<MessageDraft>(emptyMessage);
  const writing = canReply && !q.answer;
  useLayoutEffect(()=>{
    const node = text.current;
    if (!node || fullAnswer) return;
    const measure = () => setLong(node.scrollHeight > node.clientHeight + 1);
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    measure();
    return ()=>observer.disconnect();
  },[q.text,fullAnswer]);
  useLayoutEffect(()=>{
    if (!expanded || !panel.current) return;
    const node = panel.current;
    const feed = node.closest('.editorial-feed');
    if (feed && (node.getBoundingClientRect().bottom > feed.getBoundingClientRect().bottom ||
      node.getBoundingClientRect().top < feed.getBoundingClientRect().top)) {
      node.scrollIntoView({block:node.offsetHeight>feed.clientHeight ? 'start' : 'nearest'});
    }
  },[expanded]);
  async function answer(event:FormEvent) {
    event.preventDefault();
    if (!writing || !reply.body.trim()) return;
    const result = await execute({type:'answer',talk:talk.id,question:q.id,text:reply.body.trim(),textRuns:trimmedRuns(reply.textRuns,reply.body)});
    if (result) setReply(emptyMessage);
  }
  function close() {
    toggle();
    trigger.current?.focus();
  }
  function closeOnEscape(event:KeyboardEvent) {
    if (!expanded || event.key!=='Escape' || event.defaultPrevented) return;
    event.preventDefault();
    event.stopPropagation();
    close();
  }
  const signature = <span className="answer-signature">{talk.guestAvatar && <img className="talk-portrait" src={talk.guestAvatar} alt=""/>}{talk.guest}<svg viewBox="0 0 20 20" width="15" height="15" aria-label="认证嘉宾" role="img">
    <circle cx="10" cy="10" r="9" fill="currentColor"/><path d="m5.5 10 3 3 6-6" stroke="white" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round"/>
  </svg></span>;
  const response = q.answer && <blockquote>
    <strong>{signature}<small>嘉宾回复</small></strong>
    <p><MessageText body={q.answer} textRuns={q.answerRuns}/></p>
  </blockquote>;
  return <>
    <article className="expert-question" data-answered={!!q.answer} data-open={expanded} data-full={fullAnswer}
      onKeyDown={closeOnEscape}>
      <header>
        <span className="note-author">{q.author}</span>
        {q.featured && <span className="note-feature"><Icon name="sparkle" size={14}/>精选</span>}
      </header>
      <h5 ref={text}><MessageText body={q.text} textRuns={q.textRuns}/></h5>
      {fullAnswer ? <div className="note-detail">{response}</div>
        : q.answer && <p className="note-excerpt">{signature}{q.answer}</p>}
      <footer>
        <button type="button" className="note-like" disabled={!canVote || busy}
          aria-pressed={!!q.liked} aria-label={'赞同「'+q.text+'」，已有 '+q.likes+' 人赞同'}
          onClick={()=>execute({type:'like',talk:talk.id,question:q.id,on:!q.liked})}>
          <Icon name="heart" size={16}/>{q.likes}
        </button>
        {canFeature && q.answer && <button type="button" className="note-feature-toggle" disabled={busy}
          onClick={()=>execute({type:'feature',talk:talk.id,question:q.id,on:!q.featured})}>{q.featured?'取消精选':'设为精选'}</button>}
        {fullAnswer ? null : q.answer || writing || long || expanded
          ? <button ref={trigger} type="button" className="note-open" aria-expanded={expanded} aria-controls={expanded?panelId:undefined} onClick={toggle}>
            <Icon name={q.answer?'chat':'help'} size={15}/>
            {expanded?'收起':q.answer?'查看回复':writing?'回复问题':'展开问题'}
            <Icon name="chevron" size={13}/>
          </button>
          : <span className="note-pending"><i/>待回复</span>}
      </footer>
    </article>
    {expanded && <div className="note-detail" id={panelId} ref={panel} role="region" aria-label={q.author+'的提问'}
      onKeyDown={closeOnEscape}>
      <button className="note-close" type="button" onClick={close} aria-label="收起问答"><Icon name="close" size={18}/></button>
      <h5><span>{q.author} 提问</span><MessageText body={q.text} textRuns={q.textRuns}/></h5>
      {response}
      {writing && <form className="expert-form note-composer" onSubmit={answer}>
        <PostTextEditor compact autoFocus label="嘉宾回复内容" {...reply} disabled={busy} maxLength={1200}
          onChange={setReply} placeholder="回复这个问题…"/>
        <button className="expert-primary" disabled={busy||!reply.body.trim()}>以嘉宾身份回复</button>
      </form>}
    </div>}
  </>;
}

const filters = {all:'全部',answered:'已回复',pending:'待回复'} as const;
type Filter = keyof typeof filters;
export function QuestionWall({talk,questions,name,onClearSearch,live,staticView,host,guest,canManage,busy,execute}:WallProps) {
  const [writing,setWriting] = useState(false);
  const [draft,setDraft] = useState<MessageDraft>(emptyMessage);
  const [questionId,setQuestionId] = useState(()=>crypto.randomUUID());
  const [opened,setOpened] = useState('');
  const [popular,setPopular] = useState(false);
  const [filter,setFilter] = useState<Filter>('all');
  const blocked=useContext(Moderation)?.blocked;
  const canAsk = !blocked && live && !staticView && !guest;
  const canFilter = live || host;
  const singleArchive = !canFilter && questions.length===1;
  const active = canFilter ? filter : 'all';
  const answered = questions.filter(q=>q.answer).length;
  const counts = {all:questions.length,answered,pending:questions.length-answered};
  const visible = questions.filter(q=>active==='all'||(active==='answered' ? q.answer : !q.answer));
  if (popular) visible.sort((a,b)=>b.likes-a.likes);

  async function ask(event:FormEvent) {
    event.preventDefault();
    if (!canAsk || !draft.body.trim()) return;
    const result = await execute({type:'ask',talk:talk.id,question:questionId,text:draft.body.trim(),
      textRuns:trimmedRuns(draft.textRuns,draft.body),author:name==='我'?'小镇同学':name});
    if (result) {
      setDraft(emptyMessage);
      setQuestionId(crypto.randomUUID());
      setWriting(false);
      setOpened('');
      setFilter('all');
      setPopular(false);
      onClearSearch?.();
    }
  }

  return <section className="question-wall" aria-label="提问墙">
    <header className="wall-toolbar">
      <h4>{live?'提问墙':host?'归档管理':'精选问答'}<small>{questions.length}</small></h4>
      {canFilter && <div className="wall-filters" role="group" aria-label="回复状态">
        {(Object.keys(filters) as Filter[]).map(key=><button type="button" key={key} aria-pressed={key===active}
          onClick={()=>{setFilter(key);setOpened('');}}>{filters[key]}{key!=='all' && <span>{counts[key]}</span>}</button>)}
      </div>}
      <div className="wall-actions">
        {questions.length>1 && <button type="button" className="wall-sort" aria-pressed={popular}
          onClick={()=>setPopular(!popular)} title={popular?'切换为最新优先':'切换为热度优先'}>
          <svg width="16" height="16" viewBox="0 0 16 16" stroke="currentColor" strokeWidth="1.5" fill="none" aria-hidden="true"><path d="M1 3h9M1 7h6M1 11h4M12 3v10m-3-3 3 3 3-3"/></svg>
          {popular?'最热':'最新'}
        </button>}
        {canAsk && <button className="expert-primary" type="button" aria-expanded={writing} onClick={()=>setWriting(!writing)}>
          <Icon name={writing?'close':'plus'} size={17}/>{writing?'收起提问':'我要提问'}
        </button>}
      </div>
    </header>
    {blocked && live && <p role="status">{blocked}</p>}
    {canAsk && writing && <form className="expert-form expert-ask note-composer" onSubmit={ask}>
      <strong>向{talk.guest}提问</strong>
      <PostTextEditor compact autoFocus label="提问内容" {...draft} maxLength={300} disabled={busy} onChange={setDraft} placeholder="写下你想请教的问题…"/>
      <button className="expert-primary" disabled={busy||!draft.body.trim()}>提交问题</button>
    </form>}
    <div className="wall-paper">
      {visible.map(q=><QuestionNote key={q.id} talk={talk} question={q}
        fullAnswer={singleArchive} expanded={opened===q.id && !singleArchive}
        toggle={()=>setOpened(opened===q.id?'':q.id)} canVote={live && !staticView} canReply={!blocked && live && guest}
        canFeature={canManage && (host || (live && guest))} busy={busy} execute={execute}/>)}
      {!visible.length && <p className="wall-empty" role="status">
        {onClearSearch?<>没有匹配的问答。<button type="button" onClick={onClearSearch}>清空搜索</button></>:active==='pending'?'目前没有待回复的问题。':active==='answered'?'嘉宾还没有回复。':
          !live?'本场暂无可回看的问答。':canAsk?'还没有提问，来贴下第一个问题吧。':'还没有人提问。'}
      </p>}
    </div>
  </section>;
}
