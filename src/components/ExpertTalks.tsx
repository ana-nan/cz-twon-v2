import { beijingTime, beijingInputValue } from '../data/townTime';
import { PostTextEditor } from './PostTextEditor';
import { MessageText } from './PostText';
import { emptyMessage, trimmedRuns, type MessageDraft } from '../data/postText';
import { useEffect, useState, type FormEvent } from 'react';
import { asset } from '../data/town';
import { archiveQuestions, phaseOf, type ExpertTalk } from '../data/expertTalks';
import { useExpertTalks } from '../hooks/useExpertTalks';
import { Icon } from './Icon';
import './expert-talks.css';

const labels = { live:'互动中', upcoming:'即将开始', ended:'已结束' };
const date = new Intl.DateTimeFormat('zh-CN',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Shanghai'});
const timing = (talk:ExpertTalk) => date.format(talk.start)+' — '+date.format(talk.end)+'（北京时间）';

export function ExpertTalks({name, words, canManage = false}:{name:string; words:string[]; canManage?:boolean}) {
  const {board,now,busy,error,execute,staticView}=useExpertTalks();
  const [selected,select]=useState('');
  const [panel,setPanel]=useState<'none'|'login'|'manage'>('none');
  const [code,setCode]=useState('');
  const [invitation,setInvitation]=useState('');
  const [question,setQuestion]=useState<MessageDraft>(emptyMessage);
  const [questionId,setQuestionId]=useState(()=>crypto.randomUUID());
  const [replyTo,setReplyTo]=useState('');
  const [reply,setReply]=useState<MessageDraft>(emptyMessage);
  const [sort,setSort]=useState<'recent'|'popular'>('recent');
  const [draft,setDraft]=useState(()=>({title:'',guest:'',affiliation:'',start:beijingInputValue(Date.now()),end:beijingInputValue(Date.now()+2*3600000)}));
  const host = canManage && Boolean(board?.host);
  useEffect(() => { if (!canManage) { setPanel('none'); setInvitation(''); } }, [canManage]);
  const talk=board?.talks.find(t=>t.id===selected);
  const guest=board?.talks.find(t=>t.id===board.guestTalk && now<t.end);
  const live=talk && phaseOf(talk,now)==='live';
  const ended=talk && phaseOf(talk,now)==='ended';
  const matches = (text:string) => words.every(word => text.toLocaleLowerCase().includes(word));
  const talkText = (t:ExpertTalk) => [t.title,t.guest,t.affiliation].join(' ');
  const publicQuestions = (t:ExpertTalk) => phaseOf(t,now)==='ended' && !host ? archiveQuestions(t.questions) : t.questions;
  const searchableTalks = (board?.talks ?? []).filter(t => matches([talkText(t), ...publicQuestions(t).flatMap(q => [q.author,q.text,q.answer])].join(' ')));
  const activeTalks=searchableTalks.filter(t=>phaseOf(t,now)!=='ended').sort((a,b)=>Number(phaseOf(b,now)==='live')-Number(phaseOf(a,now)==='live')||a.start-b.start);
  const past=searchableTalks.filter(t=>phaseOf(t,now)==='ended').sort((a,b)=>b.end-a.end);
  function open(id:string) {select(id);setPanel('none');setQuestion(emptyMessage);setReply(emptyMessage);setReplyTo('');setQuestionId(crypto.randomUUID());setSort('recent');}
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
    if(data?.invitation){setInvitation(data.talks[0].guest+' · '+data.talks[0].title+'\n'+data.invitation);setDraft({...draft,title:'',guest:'',affiliation:''});}
  }
  async function ask(e:FormEvent) {
    e.preventDefault();
    if(!talk || !question.body.trim()) return;
    const result=await execute({type:'ask',talk:talk.id,question:questionId,text:question.body.trim(),textRuns:trimmedRuns(question.textRuns,question.body),author:name==='我'?'小镇同学':name});
    if(result){setQuestion(emptyMessage);setQuestionId(crypto.randomUUID());setSort('recent');}
  }
  async function answer(e:FormEvent) {
    e.preventDefault();
    if(talk && reply.body.trim() && await execute({type:'answer',talk:talk.id,question:replyTo,text:reply.body.trim(),textRuns:trimmedRuns(reply.textRuns,reply.body)})){setReply(emptyMessage);setReplyTo('');}
  }
  const questions=talk ? publicQuestions(talk).filter(q => matches([talkText(talk),q.author,q.text,q.answer].join(' '))) : [];
  if(sort==='popular')questions.sort((a,b)=>b.likes-a.likes);
  return <section className="expert-board" aria-label="大咖面对面">
    {board && !staticView && <div className="expert-head expert-tools"><div>{(host || guest) && <span>{host?'主持人':guest?.guest+' · 嘉宾'}</span>}
        {host && <button onClick={()=>{setPanel(panel==='manage'?'none':'manage');select('');}}>场次管理</button>}
        {board.host || guest ? <button disabled={busy} onClick={async()=>{if(await execute(undefined,'')){setInvitation('');setPanel('none');}}}>退出身份</button>
          : <button onClick={()=>setPanel(panel==='login'?'none':'login')}>{canManage ? '嘉宾 / 主持人入口' : '嘉宾入口'}</button>}</div></div>}
    {error && <p role="alert" className="expert-error">{error}</p>}
    {staticView && <p className="expert-muted">静态预览 · 连接小镇服务后可参与现场问答。</p>}
    {panel==='login' && <form className="expert-form expert-access" onSubmit={login}><label>活动凭证<input type="password" autoFocus required autoComplete="off" value={code} onChange={e=>setCode(e.target.value)} placeholder={canManage ? '输入嘉宾邀请码或主持人凭证' : '输入本场嘉宾邀请码'}/></label><button className="expert-primary" disabled={!code.trim()||busy}>验证身份</button></form>}
    {!board && !error && <p role="status">正在打开问答专区…</p>}
    {host && panel==='manage' ? <div className="expert-manage">
      <form className="expert-form" onSubmit={create}><h4>开设限时话题</h4>
        <label>话题名称<input required maxLength={80} value={draft.title} onChange={e=>setDraft({...draft,title:e.target.value})}/></label>
        <div className="expert-pair"><label>来访嘉宾<input required maxLength={30} value={draft.guest} onChange={e=>setDraft({...draft,guest:e.target.value})}/></label><label>单位或研究方向<input required maxLength={80} value={draft.affiliation} onChange={e=>setDraft({...draft,affiliation:e.target.value})}/></label></div>
        <div className="expert-pair"><label>开始时间（北京）<input type="datetime-local" required value={draft.start} onChange={e=>setDraft({...draft,start:e.target.value})}/></label><label>结束时间（北京）<input type="datetime-local" required value={draft.end} onChange={e=>setDraft({...draft,end:e.target.value})}/></label></div>
        <button className="expert-primary" disabled={busy}>创建场次并签发嘉宾邀请码</button></form>
      {invitation && <div className="expert-invite" role="status"><strong>本场嘉宾邀请码</strong><pre>{invitation}</pre><small>将邀请码交给本场嘉宾，到结束时间自动失效。</small></div>}
      {activeTalks.map(t=><div key={t.id} className="expert-manage-row"><strong>{t.title}</strong><button disabled={busy} onClick={async()=>{const d=await execute({type:'invite',talk:t.id});if(d?.invitation)setInvitation(t.guest+' · '+t.title+'\n'+d.invitation);}}>换发邀请码</button></div>)}
    </div> : board && !talk ? <>
      {activeTalks.map(t=><article key={t.id} className="expert-poster"><div>
        <span className={'expert-phase '+phaseOf(t,now)}>{labels[phaseOf(t,now)]}</span>
        <h4>{t.title}</h4><p><strong>{t.guest}</strong> <span>／ {t.affiliation}</span></p>
        <time>{timing(t)}</time><button className="expert-primary" onClick={()=>open(t.id)}>{phaseOf(t,now)==='live'?'进入问答':'查看场次'} <Icon name="arrow" size={16}/></button>
      </div><img src={asset('landmarks/open-stage.png')} alt=""/></article>)}
      {!words.length && !activeTalks.length && <p className="expert-muted">下一场嘉宾交流正在安排中。</p>}
      {(!words.length || past.length > 0) && <h4 className="expert-archive-title">往期精选</h4>}
      {past.map(t=><button className="expert-archive" key={t.id} onClick={()=>open(t.id)}><span className="expert-book"><Icon name="book" size={23}/></span><span><strong>{t.title}</strong><small>{t.guest} · {archiveQuestions(t.questions).length} 组精选问答</small></span><Icon name="chevron" size={17}/></button>)}
      {!words.length && !past.length && <p className="expert-muted">首场结束后，在这里回看精选问答。</p>}
      {words.length > 0 && !searchableTalks.length && <p className="expert-muted" role="status">没有找到匹配的场次或问答。</p>}
    </> : talk && <>
      <button className="expert-back" onClick={()=>open('')}>‹ 全部场次</button>
      <div className="expert-room"><span className={'expert-phase '+phaseOf(talk,now)}>{labels[phaseOf(talk,now)]}</span><h4>{talk.title}</h4>
        <p><strong>{talk.guest}</strong> <span className="expert-verified">✓ 认证嘉宾</span> · {talk.affiliation}</p><time>{timing(talk)}</time></div>
      {live && !staticView && guest?.id!==talk.id && <form className="expert-form expert-ask" onSubmit={ask}><strong>向{talk.guest}提问</strong><PostTextEditor compact label="提问内容" {...question} maxLength={300} disabled={busy} onChange={setQuestion} placeholder="写下你想请教的问题…"/><button className="expert-primary" disabled={busy||!question.body.trim()}>提交问题</button></form>}
      <div className="expert-list-title"><h4>{ended?(host?'归档管理':'精选问答'):'现场问答'} <small>{questions.length}</small></h4>
        {!ended && <button aria-pressed={sort==='popular'} onClick={()=>setSort(sort==='recent'?'popular':'recent')}>{sort==='popular'?'按热度 ↓':'按最新 ↓'}</button>}</div>
      {questions.map(q=><article key={q.id} className="expert-question"><header><small>{q.author} 提问</small>{q.featured && <span>精选</span>}</header><h5><MessageText body={q.text} textRuns={q.textRuns}/></h5>
        {q.answer && <blockquote><strong>{talk.guest} <small>嘉宾回复</small></strong><p><MessageText body={q.answer} textRuns={q.answerRuns}/></p></blockquote>}
        <footer><button disabled={!live||staticView||busy} aria-label={'点赞：'+q.text} aria-pressed={!!q.liked} onClick={()=>execute({type:'like',talk:talk.id,question:q.id,on:!q.liked})}>♡ 赞同 {q.likes}</button>
          {live && guest?.id===talk.id && !q.answer && <button onClick={()=>{setReplyTo(replyTo===q.id?'':q.id);setReply(emptyMessage);}}>回复问题</button>}
          {canManage && (host || (live && guest?.id===talk.id)) && q.answer && <button disabled={busy} onClick={()=>execute({type:'feature',talk:talk.id,question:q.id,on:!q.featured})}>{q.featured?'取消精选':'设为精选'}</button>}</footer>
        {replyTo===q.id && live && guest?.id===talk.id && !q.answer && <form className="expert-form" onSubmit={answer}><PostTextEditor compact autoFocus label="嘉宾回复内容" {...reply} disabled={busy} maxLength={1200} onChange={setReply} placeholder="回复这个问题…"/><button className="expert-primary" disabled={busy||!reply.body.trim()}>以嘉宾身份回复</button></form>}
      </article>)}
      {!questions.length && <p className="expert-muted">{words.length?'本场没有匹配的问答。':ended?'本场暂无可回看的问答。':live?'还没有提问，来问第一个问题吧。':'话题开始后开放提问。'}</p>}
    </>}
  </section>;
}
