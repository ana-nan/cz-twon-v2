import { useContext, useLayoutEffect, useRef, useState } from 'react';
import { PlazaHistory, type PlazaMessage } from '../hooks/usePlazaBroadcast';
import { Icon } from './Icon';
import './plaza-log.css';

const clock = new Intl.DateTimeFormat('zh-CN',{hour:'2-digit',minute:'2-digit',hour12:false});
function Line({row}:{row:PlazaMessage}) {
  return <span className="plaza-line">
    <time dateTime={new Date(row.createdAt).toISOString()} title={new Date(row.createdAt).toLocaleString()}>{clock.format(row.createdAt)}</time>
    <b>{row.author}</b>{row.local && <em>仅本机</em>}{row.kind==='emote' ? '做了个动作 · ' : ''}{row.text}
  </span>;
}

function History({messages,town}:{messages:PlazaMessage[];town:boolean}) {
  const list = useRef<HTMLDivElement>(null);
  const [scroll,setScroll] = useState({max:0,top:0,height:0});
  function measure() {
    const el = list.current;
    if (el && town) setScroll({max:el.scrollHeight-el.clientHeight, top:el.scrollTop, height:el.clientHeight});
  }
  useLayoutEffect(()=>{
    if (!town || !list.current) return;
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(list.current);
    return ()=>observer.disconnect();
  },[messages,town]);
  return <div className="plaza-window">
    <div ref={list} className="plaza-scroll" onScroll={measure} tabIndex={0} aria-label="广场历史消息">
      {messages.map(row=><Line key={row.id} row={row}/>)}
      {!messages.length && <span className="plaza-empty">广场还很安静，去和小伙伴打声招呼吧。</span>}
    </div>
    {town && scroll.max>0 && <input type="range" aria-label="滚动广场消息" className="plaza-slider"
      min={0} max={scroll.max} value={scroll.top}
      style={{'--thumb':Math.max(24,scroll.height**2/(scroll.max+scroll.height))+'px'} as React.CSSProperties}
      onChange={e=>{if(list.current) list.current.scrollTop=e.currentTarget.valueAsNumber;}}/>}
  </div>;
}

export function PlazaLog({town=false}:{town?:boolean}) {
  const messages = useContext(PlazaHistory);
  const [open,setOpen] = useState(false);
  if (town && !messages.length) return null;
  const history = <History town={town} messages={messages}/>;
  if (!town) return <section className="discover plaza-history">
    <header><h4><Icon name="chat" size={18}/>广场消息</h4><small>最新在前</small></header>
    {history}
  </section>;

  return <div className={'plaza-overlay'+(open?' is-open':'')}
    onKeyDown={event=>{if(event.key==='Escape') {event.stopPropagation();setOpen(false);}}}
    onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget)) setOpen(false);}}>
    <button type="button" className="plaza-preview" aria-expanded={open} aria-label={open?'收起广场消息':'查看广场历史消息'} onClick={()=>setOpen(!open)}>
      {open ? <span className="plaza-caption">广场消息 <small>最近 {messages.length} 条</small><Icon name="close" size={15}/></span>
        : messages.slice(0,3).reverse().map(row=><Line key={row.id} row={row}/>)}
    </button>
    {open && history}
  </div>;
}
