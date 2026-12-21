import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { phaseLabels, phaseOf, type ExpertTalk } from '../data/expertTalks';
import { asset } from '../data/town';
import { Icon } from './Icon';
import './talk-shelf.css';

const covers = {
  'reading-club': { topic:'阅读手记', art:'editorial/reading-desk.webp', crop:'79%' },
  'first-prototype': { topic:'原型设计', art:'editorial/maker-dragon.webp', crop:'47%' },
  'first-research': { topic:'研究入门', art:'expert/first-research.svg', crop:'62%' },
  'field-notes': { topic:'田野笔记', art:'expert/field-notes.svg', crop:'83%' },
  'workshop-bird': { topic:'机械造物', art:'editorial/workshop-evening.webp', crop:'70%' },
  'campus-ride': { topic:'骑行摄影', art:'editorial/lakeside-ride.webp', crop:'45%' },
  'star-map': { topic:'星空漫游', art:'expert/star-map.svg', crop:'70%' },
  'sound-walk': { topic:'声音采集', art:'expert/sound-walk.svg', crop:'52%' },
  'city-sketch': { topic:'城市手绘', art:'editorial/lake-walk.webp', crop:'72%' },
};
const editions = Object.values(covers).reverse();
export function coverFor(talk:ExpertTalk, volume:number) {
  if (talk.cover) return {topic:talk.title, art:talk.cover, crop:'50%'};
  const theme = Object.hasOwn(covers,talk.id)
    ? covers[talk.id as keyof typeof covers]
    : {...editions[(volume-1)%editions.length], topic:talk.title};
  return {...theme,art:asset(theme.art)};
}

// The same printed mark follows a session from the shelf to the Q&A.
export function TalkStatus({phase, className}:{phase:ReturnType<typeof phaseOf>; className:string}) {
  return <span className={className+' talk-mark '+phase}>
    <svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none">
      {phase==='ended'
        ? <><circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/></>
        : phase==='live'
          ? <><circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M8 8q-4 4 0 8M16 8q4 4 0 8M5 5q-7 7 0 14M19 5q7 7 0 14"/></>
          : <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/></>}
    </svg>
    {phaseLabels[phase]}
  </span>;
}
export function printTitle(talk:ExpertTalk) {
  const breakAt = talk.id === 'field-notes' ? 7 : talk.title.indexOf('，')+1;
  if (!breakAt || breakAt>8 || talk.title.length-breakAt>8) return talk.title;
  return <>{talk.title.slice(0,breakAt)}<br/>{talk.title.slice(breakAt)}</>;
}

const date = new Intl.DateTimeFormat('zh-CN', {year:'numeric',month:'2-digit',day:'2-digit', timeZone:'Asia/Shanghai'});
const clock = new Intl.DateTimeFormat('zh-CN', {hour:'2-digit',minute:'2-digit',hour12:false,timeZone:'Asia/Shanghai'});
const pad = (n:number) => String(n).padStart(2,'0');
// The receding edges follow the same proportions at any viewport size.
const posterHeights = [100,92,86,81,77,74,72,71,70];

type Browsing = { talks: ExpertTalk[]; index: number; choose: (id:string) => void };
type ShelfProps = Browsing & { all: ExpertTalk[]; now:number; open:(id:string) => void; introduction:(talk:ExpertTalk)=>ReactNode };
type Drag = { pointer:number; x:number; y:number; moved:boolean };

export function TalkTurns({talks,index,choose}:Browsing) {
  const count = talks.length;
  if (!count) return null;
  const turn = (by:number) => choose(talks[(index+by+count)%count].id);
  return <nav className="talk-turns" aria-label="翻阅场次">
    {count>1 && <button type="button" aria-label="上一期" onClick={()=>turn(-1)}><Icon name="arrow" size={18} style={{transform:'rotate(180deg)'}}/></button>}
    <span aria-live="polite" aria-atomic="true"><b>{pad(index+1)}</b> / {pad(count)}</span>
    {count>1 && <><button type="button" aria-label="下一期" onClick={()=>turn(1)}><Icon name="arrow" size={18}/></button>
      <span className="talk-hint">悬停预览，点击选期</span></>}
  </nav>;
}

export const talkAction = (phase:ReturnType<typeof phaseOf>) =>
  phase==='ended' ? '回看问答' : phase==='live' ? '进入问答' : '查看场次';

function Cover({talk,front,volume,now,preview}:{talk:ExpertTalk;front:boolean;volume:number;now:number;preview?:boolean}) {
  const theme = coverFor(talk, volume);
  const phase = phaseOf(talk,now);
  const ended = phase==='ended';
  return <span className="talk-print" aria-hidden="true" style={{
    '--crop':theme.crop,
  } as CSSProperties}>
    <img className={'talk-art'+(theme.art.endsWith('maker-dragon.webp')?' talk-prototype':talk.cover||theme.art.includes('/editorial/')?' talk-landscape':'')} src={theme.art} alt="" draggable={false} loading={front?'eager':'lazy'}/>
    {front ? <span className="talk-face">
      <span className="talk-mast">
        <svg viewBox="0 0 32 24" fill="currentColor">
          <path d="M0 10C0 4 4 0 11 0s11 4 11 10-5 9-11 9H8l-6 4 1-6Q0 14 0 10Z"/>
          <path d="M18 19Q26 14 23 6c6 0 9 4 9 8q0 4-3 6l1 4-5-3q-4 0-7-2Z"/>
        </svg>
        大咖面对面<i/>VOL. {pad(volume)}
      </span>
      <span className={'talk-title'+(talk.title.length>16?' long':'')}>{printTitle(talk)}</span>
      <span className="talk-byline">{talk.guestAvatar && <img className="talk-portrait" src={talk.guestAvatar} alt=""/>}<b>{talk.guest}</b><span>{talk.affiliation}</span></span>
      <span className="talk-imprint">
        <span>{date.format(talk.start).replaceAll('/','.')} {!ended && clock.format(talk.start)}</span>
        <b>{preview ? '点击选中' : <>{talkAction(phase)} <Icon name="arrow"/></>}</b>
      </span>
      <TalkStatus className="talk-stamp" phase={phase}/>
    </span> : <span className="talk-edge">
      <span className="talk-volume">{pad(volume)}</span>
      <span className="talk-edge-copy"><b>{theme.topic}</b><span>{talk.guest}</span></span>
    </span>}
  </span>;
}

export function TalkShelf({talks,index,choose,all,now,open,introduction}:ShelfProps) {
  const drag = useRef<Drag|null>(null);
  const skipClick = useRef(false);
  const stack = useRef<HTMLDivElement>(null);
  const count = talks.length;
  const current = talks[index];
  // Selection and preview never affect the contents or order of the catalogue.
  const volumes = new Map(all.map((talk,i)=>[talk.id,all.length-i]));
  const [hover,setHover] = useState('');
  const [previewId,setPreviewId] = useState('');
  const preview = hover && hover!==current.id && hover===previewId ? talks.find(t=>t.id===previewId) : undefined;
  const featured = preview ?? current;
  useEffect(()=>{
    if (!hover) return;
    const timeout = window.setTimeout(()=>setPreviewId(hover),180);
    return ()=>window.clearTimeout(timeout);
  },[hover]);
  useEffect(()=>{setHover('');},[current.id]);
  function peek(id:string) {
    if (id===current.id || hover===id || drag.current) return;
    setPreviewId('');
    setHover(id);
  }

  function turn(step:number) {
    choose(talks[(index+step+count)%count].id);
  }
  function onKey(event:KeyboardEvent<HTMLDivElement>) {
    if (event.altKey || event.ctrlKey || event.metaKey || (event.target as HTMLElement).closest('.talk-intro')) return;
    setHover('');
    if (event.key==='Escape' && hover) {event.stopPropagation();event.preventDefault();return;}
    if (event.key==='ArrowRight') turn(1);
    else if (event.key==='ArrowLeft') turn(-1);
    else if (event.key==='Home') choose(talks[0].id);
    else if (event.key==='End') choose(talks[count-1].id);
    else return;
    event.preventDefault();
    requestAnimationFrame(()=>stack.current?.querySelector('button')?.focus({preventScroll:true}));
  }
  function start(event:PointerEvent<HTMLButtonElement>) {
    skipClick.current=false;
    if (count<2 || event.button!==0 || !event.isPrimary) return;
    const deck = event.currentTarget.closest('.talk-deck');
    if (event.pointerType!=='mouse' && deck && deck.scrollWidth>deck.clientWidth) return;
    drag.current={pointer:event.pointerId,x:event.clientX,y:event.clientY,moved:false};
    event.currentTarget.setPointerCapture(event.pointerId);
  }
  function move(event:PointerEvent<HTMLButtonElement>) {
    const from=drag.current;
    if (from?.pointer!==event.pointerId || !stack.current) return;
    const dx=event.clientX-from.x;
    from.moved ||= Math.hypot(dx,event.clientY-from.y)>8;
    if (!from.moved) return;
    setHover('');
    stack.current.style.setProperty('--pull', Math.max(-56,Math.min(56,dx*.45))+'px');
  }
  function finish(event:PointerEvent<HTMLButtonElement>) {
    const from=drag.current;
    if (from?.pointer!==event.pointerId) return;
    const dx=event.clientX-from.x;
    const dy=event.clientY-from.y;
    drag.current=null;
    stack.current?.style.removeProperty('--pull');
    skipClick.current=from.moved || Math.hypot(dx,dy)>8;
    if (event.type==='pointerup' && Math.abs(dx)>36 && Math.abs(dx)>Math.abs(dy)) turn(dx<0?1:-1);
  }
  function poster(talk:ExpertTalk,depth?:number) {
    const front = depth===undefined;
    const printed = front ? featured : talk;
    return <div className="talk-layer" key={front?'cover':talk.id} data-front={front} data-preview={!front && talk.id===preview?.id || undefined}
      style={front ? undefined : {height:posterHeights[Math.min(depth,posterHeights.length-1)]+'%',zIndex:count-depth}}>
      <Cover talk={printed} volume={volumes.get(printed.id)!} front={front} now={now} preview={front && !!preview}/>
      <button type="button" className="talk-pick"
        aria-pressed={front ? undefined : talk.id===current.id}
        aria-label={(front?'打开':'翻到')+'《'+talk.title+'》 · '+talk.guest+' · '+phaseLabels[phaseOf(talk,now)]}
        onPointerLeave={()=>setHover('')} onBlur={()=>setHover('')}
        onFocus={event=>{if (!front && event.currentTarget.matches(':focus-visible')) peek(talk.id);}}
        onPointerMove={event=>{
          if (!front && !event.buttons && event.pointerType==='mouse') peek(talk.id);
          move(event);
        }}
        onPointerDown={start} onPointerUp={finish} onPointerCancel={finish} onLostPointerCapture={finish}
        onClick={event=>{
          if (event.detail && skipClick.current) return;
          setHover('');
          if (front) open(talk.id); else choose(talk.id);
        }}/>
    </div>;
  }
  return <div className="talk-shelf" role="region" aria-label="大咖面对面海报">
    <span className="talk-current" role="status">{current.title}，{current.guest}，{phaseLabels[phaseOf(current,now)]}</span>
    <div className="talk-stack" ref={stack} onKeyDown={onKey}>
      {poster(current)}
      <div className="talk-deck" role="group" aria-label="全部场次">{talks.map(poster)}</div>
      {introduction(featured)}
    </div>
  </div>;
}
