import { useState, type CSSProperties } from 'react';
import { demoMode } from '../data/demoAccounts';
import { circleTheme } from '../data/circleTheme';
import { asset } from '../data/town';
import { useExpertTalks } from '../hooks/useExpertTalks';
import { ExpertTalks } from './ExpertTalks';
import { Icon } from './Icon';
import './guest-talk.css';

export function GuestTalkPage({onBack}:{onBack?:()=>void}) {
  const talks=useExpertTalks(false,false,true);
  const [code,setCode]=useState('');
  const id=talks.board?.guestTalk;
  const guest=talks.board?.talks.find(t=>t.id===id);
  return <main className="guest-talk-page circle-dialog" style={circleTheme as CSSProperties}>
    <header className="guest-talk-bar">
      <strong><Icon name="mic" size={20}/>大咖面对面</strong>
      {guest && <button onClick={talks.leave}>退出场次</button>}
      {!guest && onBack && <button onClick={onBack}>返回广场</button>}
    </header>
    {guest ? <section className="guest-talk-room" aria-label="受邀场次">
      <ExpertTalks state={talks} selected={guest.id} name={guest.guest} words={[]} toolbar={null}
        select={()=>{}} onNavigate={()=>{}} onClearSearch={()=>{}}/>
    </section> : <div className="guest-talk-gate">
      <form onSubmit={async e=>{
        e.preventDefault();
        if (await talks.execute(undefined,code.trim())) setCode('');
      }}>
        <div className="guest-welcome">
          <div><small>创智小镇</small><h1>嘉宾入口</h1></div>
          <img src={asset('community/corner-dragon.png')} alt=""/>
        </div>
        <label htmlFor="guest-code">场次邀请码</label>
        <input id="guest-code" type="text" placeholder={demoMode?'输入任意内容，如 121':'请输入邀请人发来的邀请码'} autoComplete="off" spellCheck={false}
          maxLength={100} required value={code} onChange={e=>setCode(e.target.value)}/>
        {talks.error && <p role="alert">{talks.error}</p>}
        <button className="guest-join" type="submit" disabled={talks.busy||!code.trim()}>{talks.busy?'正在进入…':demoMode?'进入场次':'进入受邀场次'}<Icon name="arrow" size={18}/></button>
        <small>{demoMode?'演示模式下，输入任意内容即可体验问答。有邀请码可进入指定场次。':'邀请码仅限本场使用，场次结束后自动失效。'}</small>
      </form>
    </div>}
  </main>;
}
