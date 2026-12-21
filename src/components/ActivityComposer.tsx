import { useEffect, useRef, useState, type ReactNode } from 'react';
import { activityKinds, slotLabel } from '../data/activity';
import { beijingInputValue, beijingTime } from '../data/townTime';
import { neighbors, type ActivityMeeting, type ActivityQuestion, type Post } from '../data/town';
import { readTextRuns, trimmedRuns, type MessageDraft } from '../data/postText';
import { Icon, type IconName } from './Icon';
import { PostTextEditor } from './PostTextEditor';
import { MessageText } from './PostText';
import './activity-compose.css';

type Props = { initial?:Post; onSubmit:(post:Post)=>void|boolean; onCancel:()=>void; publicName:string };
type Draft = MessageDraft & {
  title:string; images:string[]; meeting:ActivityMeeting;
};
const checkinNames = { qr:'二维码签到', button:'按钮签到', other:'其他方式' };
const checkinIcons = {qr:'qr',button:'pointer',other:'checklist'} as const;
const questionTypes = { text:'单行文本', single:'单选', multiple:'多选', rating:'评分', person:'选人' };
const isChoice = (q:ActivityQuestion)=>q.type==='single'||q.type==='multiple';
const newQuestion = ():ActivityQuestion=>({id:crypto.randomUUID(),type:'text',label:'',required:true});
const inputDate = (n?:number)=>n ? beijingInputValue(n) : '';
const minutes = 60_000;

function restore(key:string, initial?:Post):Draft {
  try {
    const saved = JSON.parse(sessionStorage.getItem(key) || 'null');
    if (saved?.meeting && Array.isArray(saved.images) && typeof saved.title==='string' && typeof saved.body==='string') return saved;
    if (!initial) {
      const old = JSON.parse(sessionStorage.getItem('town-compose-heart') || 'null');
      if (old && typeof old.body==='string') return {
        title:old.activityName || '',body:old.body,textRuns:readTextRuns(old.textRuns,old.body),images:old.images || [],
        meeting:{where:old.where||'',when:old.when||'',checkin:'qr',calendar:true},
      };
    }
  } catch { /* Draft storage is optional. */ }
  return {
    title:initial?.title || '', body:initial?.body || '',textRuns:initial?.textRuns,images:initial?.images || [],
    meeting:{where:'',when:'',checkin:'qr',calendar:!initial,...initial?.meeting},
  };
}

function Section({title,icon,children}:{title:string;icon:IconName;children:ReactNode}) {
  return <section><h3><span><Icon name={icon} size={18}/></span>{title}</h3>{children}</section>;
}
function Toggle({label,hint,checked,change,disabled}:{label:string;hint?:string;checked?:boolean;change:(v:boolean)=>void;disabled?:boolean}) {
  return <button type="button" className="ac-toggle" role="switch" aria-checked={!!checked} aria-label={label} onClick={()=>change(!checked)} disabled={disabled}>
    <span>{label}{hint&&<small>{hint}</small>}</span><i aria-hidden/>
  </button>;
}
function Dates({label='',start,end,change}:{label?:string;start?:number;end?:number;change:(a:number,b:number)=>void}) {
  return <div className="ac-dates">
    <label>{label}开始时间<input required type="datetime-local" value={inputDate(start)} onChange={e=>change(beijingTime(e.target.value)||0,end||0)}/></label>
    <label>{label}结束时间<input required type="datetime-local" value={inputDate(end)} onChange={e=>change(start||0,beijingTime(e.target.value)||0)}/></label>
  </div>;
}

function Questions({rows,change,optional=false}:{rows:ActivityQuestion[];change:(rows:ActivityQuestion[])=>void;optional?:boolean}) {
  function patch(index:number, values:Partial<ActivityQuestion>) {
    change(rows.map((q,i)=>i===index ? {...q,...values} : q));
  }
  return <div className="ac-questions">
    {rows.map((q,i)=><div key={q.id} className="ac-question">
      <div className="ac-row">
        <strong>第 {i+1} 题</strong>
        <select value={q.type} aria-label={'第'+(i+1)+'题题型'} onChange={e=>patch(i,{type:e.target.value as ActivityQuestion['type']})}>
          {Object.entries(questionTypes).map(([k,v])=><option key={k} value={k}>{v}</option>)}
        </select>
        <label><input type="checkbox" checked={!!q.required} onChange={e=>patch(i,{required:e.target.checked})}/>必填</label>
        {(optional||rows.length>1)&&<button className="ac-link" type="button" onClick={()=>change(rows.filter(x=>x.id!==q.id))}>删除</button>}
      </div>
      <input placeholder="请输入题目" aria-label={'第'+(i+1)+'题题目'} maxLength={120} value={q.label} onChange={e=>patch(i,{label:e.target.value})}/>
      {isChoice(q)&&<textarea aria-label={'第'+(i+1)+'题选项'} rows={3} placeholder="每行一个选项，至少填写两项" value={q.options?.join('\n')||''} onChange={e=>patch(i,{options:e.target.value.split('\n')})}/>}
    </div>)}
    <button type="button" className="ac-link" onClick={()=>change([...rows,newQuestion()])}>＋ 添加题目</button>
  </div>;
}

// Crop both renditions around the same point and retain only the compressed results.
function renderPoster(image:ImageBitmap, width:number, height:number, focus:number[]) {
  const [x,y,zoom]=focus;
  const scale=Math.min(image.width/width,image.height/height)*100/zoom;
  const w=width*scale, h=height*scale;
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const ctx=canvas.getContext('2d')!;
  ctx.fillStyle='#f1f3f6';ctx.fillRect(0,0,width,height);
  ctx.drawImage(image,(image.width-w)*x/100,(image.height-h)*y/100,w,h,0,0,width,height);
  return canvas.toDataURL('image/jpeg',.83);
}
function Poster({images,onChange,busy,setBusy}:{images:string[];onChange:(value:string[])=>void;busy:boolean;setBusy:(busy:boolean)=>void}) {
  const file=useRef<HTMLInputElement>(null);
  const [source,setSource]=useState<ImageBitmap>();
  const [focus,setFocus]=useState([50,50,100]);
  const [error,setError]=useState('');
  useEffect(()=>()=>source?.close(),[source]);
  function crop(image:ImageBitmap,point:number[]) {
    setFocus(point);
    onChange([renderPoster(image,960,540,point),renderPoster(image,640,480,point)]);
  }
  async function upload(value?:File) {
    if (!value) return;
    if (!['image/png','image/jpeg','image/webp'].includes(value.type)||value.size>8*1024*1024) {
      setError('请上传 8 MB 以内的 JPG、PNG 或 WebP 图片。');return;
    }
    setBusy(true);setError('');
    try {
      const image=await createImageBitmap(value);
      crop(image,[50,50,100]);setSource(image);
    } catch {setError('图片读取失败，请换一张图片。');}
    finally {setBusy(false);}
  }
  return <div className="ac-poster">
    <strong>活动海报</strong>
    <input ref={file} hidden type="file" accept="image/jpeg,image/png,image/webp" aria-label="上传活动海报" onChange={e=>{void upload(e.target.files?.[0]);e.target.value='';}}/>
    {!images.length ? <button type="button" disabled={busy} className="ac-upload" onClick={()=>file.current?.click()}>
      <Icon name="upload" size={23}/>{busy?'正在处理图片…':'点击上传海报'}<small>支持 JPG、PNG、WebP，最大 8 MB。上传后可调整桌面和手机端构图</small>
    </button> : <>
      <div className="ac-crops">
        <figure><img src={images[0]} alt="桌面端海报预览"/><figcaption>桌面端 16:9</figcaption></figure>
        <figure><img src={images[1]||images[0]} alt="移动端海报预览"/><figcaption>移动端 4:3</figcaption></figure>
      </div>
      {source&&<div className="ac-crop-tools">{['水平','垂直','缩放'].map((title,i)=><label key={title}>{title}
        <input type="range" min={i===2?100:0} max={i===2?300:100} value={focus[i]}
          onChange={e=>crop(source,focus.map((n,j)=>i===j?Number(e.target.value):n))}/>
      </label>)}</div>}
      <div className="ac-row">
        <button type="button" disabled={busy} className="ac-link" onClick={()=>file.current?.click()}>更换海报</button>
        <button type="button" disabled={busy} className="ac-link" onClick={()=>{onChange([]);setSource(undefined);setError('');}}>移除海报</button>
      </div>
    </>}
    {error&&<small role="alert">{error}</small>}
  </div>;
}

function normalized(rows:ActivityQuestion[]) {
  return rows.map(q=>({...q,label:q.label.trim(),options:isChoice(q)?q.options?.map(s=>s.trim()).filter(Boolean):undefined}));
}
function validate(d:Draft):[string,string]|undefined {
  const m=d.meeting;
  if (!d.title.trim()||d.title.length>50) return ['name','请填写 1 至 50 字的活动名称。'];
  if (!m.kind || !activityKinds.includes(m.kind)) return ['kind','请选择活动分类。'];
  if (!m.start||!m.end||m.end<=m.start) return ['time','请填写活动起止时间，结束时间须晚于开始时间。'];
  if (m.end<=Date.now()) return ['time','活动结束时间须晚于当前时间。'];
  if (m.signupStart!=null && (!m.signupStart||!m.signupEnd||m.signupEnd<=m.signupStart||m.signupEnd>m.end))
    return ['signup','请填写有效的报名时间，报名截止时间不能晚于首场结束时间。'];
  let previous=m.end;
  for (const slot of m.extraSlots||[]) {
    if (!slot.start||!slot.end||slot.start<previous||slot.end<=slot.start)
      return ['slots','请按时间顺序填写各场次，场次之间不能重叠。'];
    previous=slot.end;
  }
  if (!m.where.trim()||m.where.length>100) return ['where','请填写活动地点。'];
  if (m.capacity!=null&&(!Number.isSafeInteger(m.capacity)||m.capacity<1)) return ['capacity','请填写有效的报名人数上限。'];
  if ((m.notes?.length||0)>200) return ['intro','备注最多填写 200 字。'];
  if (!d.body.trim()||d.body.length>500) return ['intro','请填写 1 至 500 字的活动简介。'];
  if (m.checkin==='other'&&!m.checkinNote?.trim()) return ['method','请说明其他签到方式。'];
  if (m.checkinStart!=null && (!m.checkinStart||!m.checkinEnd||m.checkinEnd<=m.checkinStart))
    return ['checkin','请填写有效的签到起止时间。'];
  for (const [section,rows] of [['survey',m.questions],['feedback',m.feedbackQuestions]] as const) {
    for (const q of normalized(rows||[])) {
      if (!q.label) return [section,'请填写问卷中的每一道题目。'];
      if (isChoice(q)&&(!q.options||q.options.length<2||new Set(q.options).size!==q.options.length))
        return [section,'选择题需要至少两个选项，选项不能重复。'];
    }
  }
}

function Preview({draft,author}:{draft:Draft;author:string}) {
  const {title,images,meeting:m,body,textRuns}=draft;
  return <article className="ac-preview">
    <small>活动预览 · {m.kind}</small>
    <h3>{title}</h3>
    {images[0]&&<picture>{images[1]&&<source media="(max-width:600px)" srcSet={images[1]}/>}<img alt="活动海报" src={images[0]}/></picture>}
    <dl>
      <dt>活动时间</dt><dd>{slotLabel({start:m.start!,end:m.end!})}{m.extraSlots?.map(slot=><div key={slot.start}>{slotLabel(slot)}</div>)}</dd>
      <dt>活动地点</dt><dd>{m.where}{m.room?'（会议室）':''}</dd>
      <dt>报名时间</dt><dd>{m.signupStart&&m.signupEnd?slotLabel({start:m.signupStart,end:m.signupEnd}):'通过审核后至活动开始'}</dd>
      <dt>报名条件</dt><dd>{m.capacity?m.capacity+' 人':'不限人数'}{m.waitlist?' · 可候补':''}{m.internalOnly?' · 仅限学院正式师生':''}</dd>
      <dt>活动联系人</dt><dd>{m.contact || author}</dd>
      <dt>签到方式</dt><dd>{checkinNames[m.checkin||'qr']}{m.checkin==='other'&&m.checkinNote?' · '+m.checkinNote:''}{m.ticket?' · 电子门票':''}</dd>
      <dt>签到时间</dt><dd>{m.checkinStart&&m.checkinEnd?slotLabel({start:m.checkinStart,end:m.checkinEnd}):'开始前 30 分钟至结束后 15 分钟'}</dd>
    </dl>
    <strong>活动简介</strong><p><MessageText body={body} textRuns={textRuns}/></p>
    {m.notes&&<><strong>备注</strong><p>{m.notes}</p></>}
    {m.feedback&&<p>活动后反馈包括活动评分和反馈意见。</p>}
    {[m.questions,m.feedbackQuestions].map((qs,index)=>qs?.length?<div key={index}>
      <strong>{index?'活动后反馈':'报名问卷'}</strong>
      <ol>{qs.map(q=><li key={q.id}>{q.label}{q.required?' *':''}<small>{questionTypes[q.type]} {isChoice(q)&&q.options?.join('、')}</small></li>)}</ol>
    </div>:null)}
  </article>;
}

export function ActivityComposer({initial,onSubmit,onCancel,publicName}:Props) {
  const [key]=useState(()=>'town-activity-draft:'+JSON.stringify([publicName,initial?.id]));
  const [draft,setDraft]=useState(()=>restore(key,initial));
  const [busy,setBusy]=useState(false);
  const [preview,setPreview]=useState(false);
  const [storageError,setStorageError]=useState(false);
  const [error,setError]=useState('');
  const form=useRef<HTMLFormElement>(null);
  const submitted=useRef(false);
  const m=draft.meeting;
  const update=(patch:Partial<Draft>)=>{setDraft(prev=>({...prev,...patch}));setError('');};
  const amend=(patch:Partial<ActivityMeeting>)=>update({meeting:{...m,...patch}});
  const slots=m.extraSlots||[];
  const addSlot=()=>{
    const last=slots.at(-1)||m;
    amend({extraSlots:[...slots,{start:last.start?last.start+7*86400000:0,end:last.end?last.end+7*86400000:0}]});
  };
  useEffect(()=>{
    if(submitted.current)return;
    try {sessionStorage.setItem(key,JSON.stringify(draft));setStorageError(false);}
    catch {setStorageError(true);}
  },[draft,key]);
  function showPreview(value:boolean) {
    setPreview(value);
    form.current?.closest('dialog')?.scrollTo({top:0});
  }
  function proceed(onlyPreview:boolean) {
    if (submitted.current||busy) return;
    const issue=validate(draft);
    if (issue) {
      setError(issue[1]);setPreview(false);
      requestAnimationFrame(()=>{
        const group=form.current?.querySelector<HTMLElement>('[data-field="'+issue[0]+'"]');
        group?.scrollIntoView({block:'center'});
        group?.querySelector<HTMLElement>('input:not([hidden]),.ProseMirror,button,textarea')?.focus({preventScroll:true});
      });
      return;
    }
    if(onlyPreview){showPreview(true);return;}
    const meeting:ActivityMeeting={
      ...m,when:slotLabel({start:m.start!,end:m.end!}),where:m.where.trim(),contact:m.contact?.trim()||publicName,
      checkinNote:m.checkin==='other'?m.checkinNote?.trim():undefined,notes:m.notes?.trim(),
      questions:m.questions?normalized(m.questions):undefined,
      feedbackQuestions:m.feedback&&m.feedbackQuestions?normalized(m.feedbackQuestions):undefined,
      review:'pending',reason:undefined,
    };
    const post:Post={
      id:crypto.randomUUID(),author:publicName,avatar:'player',time:'刚刚',category:'heart',owned:true,replies:0,comments:[],
      ...initial,title:draft.title.trim(),body:draft.body.trim(),textRuns:trimmedRuns(draft.textRuns,draft.body),images:draft.images,meeting,
    };
    if (onSubmit(post)===false) {
      setError('申报未提交，草稿已保留。请检查当前身份及活动状态。');
      return;
    }
    submitted.current=true;
    try {sessionStorage.removeItem(key);if(!initial)sessionStorage.removeItem('town-compose-heart');} catch { /* Storage may be unavailable. */ }
  }

  return <form className="activity-composer" ref={form} noValidate onSubmit={e=>{e.preventDefault();proceed(false);}}>
    {preview?<Preview draft={draft} author={publicName}/>:<>
      <Section title="基本信息" icon="form">
        {initial?.meeting?.reason&&<p className="ac-note">审核意见 · {initial.meeting.reason}</p>}
        <label data-field="name"><span>活动名称 <em>*</em></span>
          <input required maxLength={50} placeholder="请输入活动名称" value={draft.title} onChange={e=>update({title:e.target.value})}/>
        </label>
        <div data-field="kind"><strong>活动分类 <em>*</em></strong>
          <div className="ac-kinds" role="group" aria-label="活动分类">
            {activityKinds.map(kind=><button key={kind} type="button" aria-pressed={m.kind===kind} onClick={()=>amend({kind})}>{kind}</button>)}
          </div>
        </div>
        <Poster images={draft.images} busy={busy} setBusy={setBusy} onChange={images=>update({images})}/>
      </Section>

      <Section title="时间安排" icon="calendar">
        <div data-field="time">
          <small>以下时间均为北京时间{!m.start&&m.when?' · 原定时间为 '+m.when:''}</small>
          <Dates start={m.start} end={m.end} change={(start,end)=>amend({start,end})}/>
        </div>
        <Toggle label="设置报名时间" hint="默认从审核通过到首场活动开始" checked={m.signupStart!=null}
          change={on=>amend({signupStart:on?Math.floor(Date.now()/minutes)*minutes:undefined,signupEnd:on?m.start:undefined})}/>
        {m.signupStart!=null&&<div data-field="signup"><Dates label="报名" start={m.signupStart} end={m.signupEnd} change={(signupStart,signupEnd)=>amend({signupStart,signupEnd})}/></div>}
        <Toggle label="周期性活动" hint="在首场之后逐一添加其他场次" checked={!!slots.length}
          change={on=>on?addSlot():amend({extraSlots:undefined})}/>
        {!!slots.length&&<div data-field="slots" className="ac-questions">
          {slots.map((slot,index)=><div key={index} className="ac-question">
            <div className="ac-row"><strong>第 {index+2} 场</strong><button type="button" className="ac-link" onClick={()=>amend({extraSlots:slots.filter((_,i)=>index!==i)})}>移除</button></div>
            <Dates label={'第'+(index+2)+'场'} {...slot} change={(start,end)=>amend({extraSlots:slots.map((s,i)=>i===index?{start,end}:s)})}/>
          </div>)}
          <button type="button" className="ac-link" onClick={addSlot}>＋ 添加场次</button>
        </div>}
        <Toggle label="导出日历" hint="允许参加者下载日历文件，导入飞书日历" checked={m.calendar} change={calendar=>amend({calendar})}/>
      </Section>

      <Section title="地点与人数" icon="pin">
        <div><strong>地点类型 <em>*</em></strong>
          <div className="ac-options" role="group" aria-label="地点类型">
            <button type="button" aria-pressed={!m.room} onClick={()=>amend({room:false})}><Icon name="pin" size={16}/>普通地点</button>
            <button type="button" aria-pressed={!!m.room} onClick={()=>amend({room:true})}><Icon name="search" size={16}/>会议室</button>
          </div>
        </div>
        <label data-field="where"><span>活动地点 <em>*</em></span>
          <input required maxLength={100} placeholder={m.room?'请输入会议室名称及房间号':'请输入活动地点'} value={m.where} onChange={e=>amend({where:e.target.value})}/>
        </label>
        {m.room&&<p className="ac-note">此处仅标注会议室，请另到智能会议平台完成预订。</p>}
        <Toggle label="限制报名人数" hint={m.capacity==null?'默认不限人数，设置上限后可开启候补':'报名人数达到上限后停止直接报名'} checked={m.capacity!=null} change={on=>amend({capacity:on?30:undefined,waitlist:false})}/>
        {m.capacity!=null&&<div className="ac-capacity" data-field="capacity">
          <label>报名人数上限<input type="number" min="1" step="1" value={m.capacity||''} onChange={e=>amend({capacity:Number(e.target.value)})}/></label>
          <Toggle label="开启报名候补" checked={m.waitlist} hint="名额空出时按候补顺序自动递补" change={waitlist=>amend({waitlist})}/>
        </div>}
        <Toggle label="仅学院正式师生可报名" hint="访问学生和校外人员仅可浏览" checked={m.internalOnly} change={internalOnly=>amend({internalOnly})}/>
      </Section>

      <Section title="活动详情" icon="book">
        <div data-field="intro"><span className="ac-row"><strong>活动简介 <em>*</em></strong><small>{draft.body.length} / 500</small></span>
          <PostTextEditor label="活动简介" body={draft.body} textRuns={draft.textRuns} placeholder="介绍活动内容和参加方式…" maxLength={Math.max(500,draft.body.length)} onChange={update}/>
        </div>
        <label>活动联系人
          <input list="activity-contact-list" maxLength={60} placeholder={'默认使用申报人 · '+publicName} value={m.contact||''} onChange={e=>amend({contact:e.target.value})}/>
          <datalist id="activity-contact-list">{[...new Set([publicName,...neighbors.map(n=>n.name)])].map(name=><option value={name} key={name}/>)}</datalist>
        </label>
        <label><span className="ac-row">备注<small>{m.notes?.length||0} / 200</small></span>
          <textarea rows={2} placeholder="选填，可补充入场要求或注意事项" maxLength={200} value={m.notes||''} onChange={e=>amend({notes:e.target.value})}/>
        </label>
      </Section>

      <Section title="签到设置" icon="clock">
        <div data-field="method"><strong>签到方式</strong>
          <div className="ac-options" role="group" aria-label="签到方式">
            {(Object.keys(checkinNames) as Array<keyof typeof checkinNames>).map(k=><button type="button" key={k} aria-pressed={m.checkin===k} onClick={()=>amend({checkin:k})}><Icon name={checkinIcons[k]} size={17}/>{checkinNames[k]}</button>)}
          </div>
          {m.checkin==='other'&&<input aria-label="其他签到说明" placeholder="请填写签到方式和操作说明" maxLength={200} value={m.checkinNote||''} onChange={e=>amend({checkinNote:e.target.value})}/>}
        </div>
        <Toggle label="自定义签到时间" hint="默认活动开始前 30 分钟至结束后 15 分钟" checked={m.checkinStart!=null}
          change={on=>amend({checkinStart:on?(m.start?m.start-30*minutes:0):undefined,checkinEnd:on&&m.end?m.end+15*minutes:undefined})}/>
        {m.checkinStart!=null&&<div data-field="checkin"><Dates label="签到" start={m.checkinStart} end={m.checkinEnd} change={(checkinStart,checkinEnd)=>amend({checkinStart,checkinEnd})}/>{!!slots.length&&<small>按首场设置，后续场次沿用相同的提前和延后时长。</small>}</div>}
        <Toggle label="启用电子门票" hint="报名成功后可在「我参加的」中查看电子票" checked={m.ticket} change={ticket=>amend({ticket})}/>
      </Section>

      <Section title="问卷设置" icon="form">
        <Toggle label="报名问卷" hint="在报名时收集参加者的需求和偏好" checked={!!m.questions?.length}
          change={on=>amend({questions:on?[newQuestion()]:undefined})}/>
        {!!m.questions?.length&&<div data-field="survey"><Questions rows={m.questions} change={questions=>amend({questions})}/></div>}
        <Toggle label="活动后反馈" hint="活动结束后，已签到的参加者可评分、填写建议" checked={m.feedback}
          change={feedback=>amend({feedback,feedbackQuestions:feedback?[]:undefined})}/>
        {m.feedback&&<div data-field="feedback"><Questions optional rows={m.feedbackQuestions||[]} change={feedbackQuestions=>amend({feedbackQuestions})}/></div>}
      </Section>
    </>}
    <footer>
      {error&&<p role="alert">{error}</p>}
      <small>{storageError?'草稿未保存，请检查浏览器存储空间。':<><Icon name="check" size={14}/>草稿已保存在当前标签页</>}</small>
      <div className="ac-actions">
        <button type="button" onClick={onCancel}>取消</button>
        <button type="button" disabled={busy} onClick={()=>preview?showPreview(false):proceed(true)}>{!preview&&<Icon name="preview" size={16}/>}{preview?'继续修改':'预览'}</button>
        <button type="submit" disabled={busy}>提交申报<Icon name="arrow" size={16}/></button>
      </div>
    </footer>
  </form>;
}
