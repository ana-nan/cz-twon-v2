import {useEffect, useEffectEvent, useRef, useState, type FormEvent} from 'react';
import type {ActivityQuestion,Post} from '../data/town';
import {activityInfo, publishedActivity, slotLabel} from '../data/activity';
import {beijingInputValue} from '../data/townTime';
import {canCancel, checkinWindow, useActivities} from '../hooks/useActivities';
import {FeishuActivityAction} from './FeishuActivityAction';
import './activity-participation.css';

const dateTime=(time:number)=>beijingInputValue(time).replace('T',' ');

function Questions({items}:{items:ActivityQuestion[]}) {
  return items.map(q=><fieldset key={q.id}>
    <legend>{q.label}{!q.required && <small>（选填）</small>}</legend>
    {q.type==='text'||q.type==='person'
      ? <input name={'q-'+q.id} aria-label={q.label} required={q.required} maxLength={200}
          placeholder={q.type==='person'?'填写姓名':'填写回答'}/>
      : <div className="participation-options">
        {(q.type==='rating'?['1','2','3','4','5']:q.options??[]).map((option,index)=>
          <label key={index}>
            <input name={'q-'+q.id} type={q.type==='multiple'?'checkbox':'radio'}
              required={q.required&&q.type!=='multiple'} value={option}/>{option}{q.type==='rating'&&' 分'}
          </label>)}
      </div>}
  </fieldset>);
}

function TicketSlider({onVerify}:{onVerify:()=>void}) {
  const [progress,setProgress]=useState(0);
  const dragged=useRef(false);
  function finish() {
    if(progress>=95) onVerify();
    setProgress(0);
  }
  return <label className="ticket-slider">
    <span>请检票员向右滑动验票</span>
    <input type="range" min={0} max={100} value={progress} aria-label="滑动验票"
      onChange={e=>setProgress(Number(e.target.value))}
      onPointerDown={e=>{
        dragged.current=e.clientX-e.currentTarget.getBoundingClientRect().left<=42;
        e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerUp={()=>{if(dragged.current)finish();else setProgress(0);dragged.current=false;}}
      onPointerCancel={()=>{dragged.current=false;setProgress(0);}} onBlur={()=>setProgress(0)}
      onKeyUp={e=>{if(e.key==='End'||e.key==='Enter'||(e.key==='ArrowRight'&&progress===100))finish();}}/>
  </label>;
}

function scannedCode(id:string) {
  const query=new URLSearchParams(window.location.search);
  if (query.get('post')!==id || !query.has('checkin')) return;
  return query.getAll('post').length===1 && query.getAll('checkin').length===1 && query.get('checkin')===id;
}

export function ActivityParticipation({post}:{post:Post}) {
  const {person,records,now,saveError,participate,mood,setMood,onCheckedIn}=useActivities();
  const [form,setForm]=useState<'code'|'feedback'>();
  const [error,setError]=useState('');
  const [success,setSuccess]=useState(false);
  const returnToMine=useEffectEvent(()=>onCheckedIn?.());
  useEffect(()=>{
    if (!success) return;
    const timer=window.setTimeout(()=>returnToMine(),3000);
    return ()=>window.clearTimeout(timer);
  },[success]);
  if (!publishedActivity(post) || person==='guest') return null;
  const info=activityInfo(post,now,records);
  const mine=records.find(r=>r.postId===post.id && r.person===person);
  const meeting=post.meeting;
  const ended=info.phase==='已结束';
  const queued=info.signup==='可候补';
  const open=info.signup==='可报名'||queued;
  const slot=checkinWindow(post,now);
  const active=slot && now>=slot.start && now<slot.end;
  const qr=meeting?.checkin==='qr';
  const other=meeting?.checkin==='other';
  const scan=qr?scannedCode(post.id):undefined;
  const waitPosition=mine?.waiting ? records.filter(r=>r.postId===post.id && r.waiting)
    .sort((a,b)=>a.createdAt-b.createdAt).indexOf(mine)+1:0;
  const questions=meeting?.feedbackQuestions??[];
  const ratingQuestion=questions.find(q=>q.type==='rating'&&q.required);
  const textQuestion=questions.find(q=>q.type==='text');
  const cancelLabel=mine?.waiting?'退出候补':'取消报名';
  const status=mine?.waiting?'候补中':mine?.checkedAt?'已签到':mine?'已报名':info.signup;
  function changeForm(next?:typeof form) {setForm(next);setError('');}
  function submitFeedback(event:FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data=new FormData(event.currentTarget);
    const get=(key:string)=>String(data.get(key)??'').trim();
    const answers:Record<string,string>={};
    for (const q of questions) {
      const answer=data.getAll('q-'+q.id).map(v=>String(v).trim()).join('、');
      if (q.required && !answer) {setError('请完成「'+q.label+'」。');return;}
      answers[q.id]=answer;
    }
    const rating=Number(ratingQuestion?answers[ratingQuestion.id]:get('rating'));
    const text=textQuestion?answers[textQuestion.id]:get('feedback');
    if (!text&&!textQuestion) {setError('请填写反馈意见。');return;}
    const result=participate(post,{type:'feedback',feedback:{rating,text,answers}});
    if (result) setError(result);
    else changeForm();
  }
  function checkin(code?:string) {
    const message=participate(post,{type:'checkin',code});
    if (message) {setError(message);return;}
    changeForm();
    setSuccess(true);
  }
  const feedback=mine?.checkedAt && !mine.waiting && ended && meeting?.feedback && !mine.feedback;
  return <section className="activity-participation" aria-label="参加活动">
    <div className="participation-row">
      <b role="status" data-active={!!mine&&!mine.waiting}>{status}</b>
      {mine?.waiting ? <span>候补第 {waitPosition} 位</span> :
        info.remaining!==undefined && !ended && <span>剩余 {info.remaining} 席</span>}
      {!mine&&open&&<FeishuActivityAction action={queued?'加入候补':'报名'} className="participation-primary"/>}
      {mine&&canCancel(post,mine,now)&&<FeishuActivityAction action={cancelLabel}/>}
      {feedback&&form!=='feedback'&&<button className="participation-primary" onClick={()=>changeForm('feedback')}>填写反馈</button>}
    </div>
    {mine?.waiting&&<p>候补顺序和递补结果以飞书为准。</p>}
    {feedback&&form==='feedback'&&<form onSubmit={submitFeedback} autoComplete="off">
      <h4>活动反馈</h4>
      <p>演示数据仅保存在本机浏览器，请使用测试信息。</p>
      {!ratingQuestion&&<fieldset><legend>活动评分</legend>
        <div className="participation-options">{[1,2,3,4,5].map(score=>
          <label key={score}><input type="radio" name="rating" value={score} required/>{score} 分</label>)}</div>
      </fieldset>}
      {!textQuestion&&<label>反馈意见<textarea name="feedback" placeholder="分享这次体验或改进建议" rows={3} required maxLength={500}/></label>}
      <Questions items={questions}/>
      <div className="participation-row">
        <button type="button" onClick={()=>changeForm()}>取消</button>
        <button className="participation-primary">提交反馈</button>
      </div>
    </form>}
    {mine&&!mine.waiting&&<>
      {meeting?.ticket&&<details className="participation-ticket"><summary>电子票</summary>
        <strong>{post.title}</strong><p>{mine.name}　{info.when}</p><p>{info.where}</p><small>票号　{mine.id}</small>
        {mine.verifiedAt ? <p role="status">已验票　{dateTime(mine.verifiedAt)}</p>
          : active ? <TicketSlider onVerify={()=>setError(participate(post,{type:'verify'}))}/>
          : <p>{slot && now>=slot.end?'验票已结束':'签到时段内可验票'}</p>}
      </details>}
      {mine.checkedAt ? <p role="status">{success?'签到成功':'签到时间'}　{dateTime(mine.checkedAt)}{success&&onCheckedIn&&'，3 秒后返回「我参加的」。'}</p>
        : slot&&<>
          {other&&<p>{meeting?.checkinNote||'请按发起人说明签到。'}</p>}
          <p>签到时间　{slotLabel(slot)}（北京时间）</p>
          {now>=slot.end && <p>签到已结束</p>}
          {active&&<>
            {qr&&scan!==true&&<p>{scan===false?'签到链接不匹配，请重新扫码或输入活动 ID。':'请用手机扫描现场二维码打开签到链接，或手动输入活动 ID。'}</p>}
            <div className="participation-row">
              {!other&&(!qr||scan===true)&&<button className="participation-primary" onClick={()=>checkin(qr?post.id:undefined)}>{qr?'确认签到':'立即签到'}</button>}
              {form!=='code'&&<button onClick={()=>changeForm('code')}>手动签到</button>}
            </div>
            {form==='code'&&<form onSubmit={event=>{
              event.preventDefault();
              checkin(String(new FormData(event.currentTarget).get('code')??'').trim());
            }}>
              <label>活动 ID<input name="code" autoFocus required maxLength={100}/></label>
              <div className="participation-row">
                <button type="button" onClick={()=>changeForm()}>取消</button>
                <button className="participation-primary">确认签到</button>
              </div>
            </form>}
          </>}
        </>}
      {mine.feedback&&<p role="status">已提交反馈，评分 {mine.feedback.rating} 分。</p>}
    </>}
    {post.id==='post-6'&&!ended&&<div className="participation-options" role="group" aria-label="今日心情">
      {['晴朗','平静','有点累','想抱抱'].map(item=><button key={item} aria-pressed={mood===item} onClick={()=>setMood(item)}>{item}</button>)}
    </div>}
    {error&&<p role="alert">{error}</p>}
    {saveError&&<p role="alert">浏览器存储不可用，本次变更仅在当前窗口保留。</p>}
  </section>;
}
