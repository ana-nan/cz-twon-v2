import { useEffect, useRef, useState } from 'react';
import { activityInfo, activitySlots } from '../data/activity';
import { postHref } from '../data/postSharing';
import type { Post } from '../data/town';
import QRCode from '../vendor/qr/index.js';
import { getShareTemplates, getShareText } from './ActivityReports';
import { Icon } from './Icon';
import { PostShare } from './PostShare';

function calendar(post:Post) {
  const utc=(t:number)=>new Date(t).toISOString().replace(/[-:]/g,'').replace(/\.\d+Z/,'Z');
  const escape=(s:string)=>s.replace(/([\\;,])/g,'\\$1').replace(/\r?\n|\r/g,'\\n');
  const entries=activitySlots(post.meeting).flatMap(({start,end})=>[
    'BEGIN:VEVENT','UID:'+post.id+'-'+start+'@town','DTSTAMP:'+utc(Date.now()),
    'DTSTART:'+utc(start),'DTEND:'+utc(end),'SUMMARY:'+escape(post.title),
    'LOCATION:'+escape(post.meeting!.where),'DESCRIPTION:'+escape(post.body),'END:VEVENT',
  ]);
  const data=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Town//Events//ZH',...entries,'END:VCALENDAR',''].join('\r\n');
  const link=document.createElement('a');
  link.href=URL.createObjectURL(new Blob([data],{type:'text/calendar;charset=utf-8'}));
  link.download=post.title+'.ics';
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
}

function paintQR(ctx:CanvasRenderingContext2D, value:string, left:number, top:number, size:number) {
  const qr=new QRCode(-1,0);
  qr.addData(value);
  qr.make();
  const count=qr.getModuleCount();
  const scale=Math.floor(size/(count+8));
  const padding=Math.floor((size-scale*count)/2);
  ctx.fillStyle='white';
  ctx.fillRect(left,top,size,size);
  ctx.fillStyle='#172338';
  for(let y=0;y<count;y++) for(let x=0;x<count;x++) {
    if(qr.isDark(y,x)) ctx.fillRect(left+padding+x*scale,top+padding+y*scale,scale,scale);
  }
}

export function CheckinCode({post}:{post:Post}) {
  const canvas=useRef<HTMLCanvasElement>(null);
  useEffect(()=>{
    const target=new URL(postHref(post.id));
    target.searchParams.set('checkin',post.id);
    const ctx=canvas.current?.getContext('2d');
    if(ctx) paintQR(ctx,target.href,0,0,420);
  },[post.id]);
  return <details className="event-code"><summary>现场签到二维码</summary>
    <canvas ref={canvas} width={420} height={420} aria-label="活动签到二维码"/>
    <p>活动 ID　{post.id}</p>
    <small>本机演示可输入活动 ID 签到，跨设备扫码需使用可访问的同一服务和报名记录。</small>
  </details>;
}

const colors=['#293a56','#245752','#7c4433','#3f536b','#514061','#665334','#883c57','#292d32'];
function Poster({post}:{post:Post}) {
  const [ink,setInk]=useState(colors[0]);
  const [layout,setLayout]=useState('横幅');
  const [size,setSize]=useState(58);
  const canvas=useRef<HTMLCanvasElement>(null);
  const [ready,setReady]=useState(false);
  const info=activityInfo(post,Date.now(),[]);
  useEffect(()=>{
    const ctx=canvas.current?.getContext('2d');
    if(!ctx)return;
    setReady(false);
    let cancelled=false;
    const image=new Image();
    image.onload=()=>{
      if(cancelled)return;
      const height=layout==='横幅'?485:layout==='全景'?720:395;
      const top=layout==='留白'?68:0;
      const width=900-2*top;
      const scale=Math.max(width/image.width,height/image.height);
      ctx.fillStyle=ink;ctx.fillRect(0,0,900,1200);
      ctx.save();ctx.beginPath();ctx.rect(top,top,width,height);ctx.clip();
      ctx.drawImage(image,(900-image.width*scale)/2,top+(height-image.height*scale)/2,image.width*scale,image.height*scale);
      ctx.restore();
      ctx.fillStyle='white';
      ctx.font='500 28px sans-serif';
      const y=height+top+66;
      ctx.fillText('创智小镇    /    '+info.kind,64,y);
      ctx.font='bold '+size+'px sans-serif';
      let line='',offset=y+88;
      const bottom=layout==='全景'?954:900;
      for(const ch of post.title){
        if(ctx.measureText(line+ch).width>760) {
          if(offset+size+16>bottom){line=line.slice(0,-1)+'…';break;}
          ctx.fillText(line,64,offset);offset+=size+16;line='';
        }
        line+=ch;
      }
      ctx.fillText(line,64,offset);
      ctx.font='500 32px sans-serif';
      ctx.fillText(info.when,64,1020,535);
      ctx.fillText(info.where,64,1080,535);
      ctx.font='400 25px sans-serif';
      ctx.fillText(post.author+' 发起',64,1140,535);
      paintQR(ctx,postHref(post.id),635,940,210);
      setReady(true);
    };
    image.src=info.cover;
    return ()=>{cancelled=true;};
  },[info.cover,info.kind,info.when,info.where,post,ink,layout,size]);
  return <div className="event-print">
    <canvas ref={canvas} width="900" height="1200" aria-label="活动海报预览"/>
    <div>
      <label>排版<select value={layout} onChange={e=>setLayout(e.target.value)}>{['横幅','全景','留白'].map(v=><option key={v}>{v}</option>)}</select></label>
      <div className="event-swatches">{colors.map((c,i)=><button key={c} aria-pressed={ink===c} aria-label={'配色 '+(i+1)} onClick={()=>setInk(c)} style={{background:c}}/>)}</div>
      <label>标题大小<input type="range" min={36} max={76} value={size} onChange={e=>setSize(Number(e.target.value))}/></label>
      <button disabled={!ready} onClick={()=>{
        const link=document.createElement('a');
        link.href=canvas.current!.toDataURL('image/png');
        link.download=post.title+'.png';link.click();
      }}>下载海报</button>
    </div>
  </div>;
}

export function ActivityShare({post}:{post:Post}) {
  const [mode,setMode]=useState('');
  const [template,setTemplate]=useState('');
  const [copied,setCopied]=useState('');
  const templates=getShareTemplates();
  const text=getShareText(post,template||undefined,postHref(post.id));
  return <div className="event-share">
    <div className="event-tools">
      <PostShare post={post}/>
      {post.meeting?.calendar && <button onClick={()=>calendar(post)}><Icon name="calendar" size={16}/>导出日历</button>}
      {['生成海报','飞书分享'].map(label=><button key={label} onClick={()=>setMode(mode===label?'':label)} aria-expanded={mode===label}>{label}</button>)}
    </div>
    {mode==='生成海报' && <Poster post={post}/>}
    {mode==='飞书分享'&&<div className="event-copy">
      {templates.length>0 && <label>分享模板<select value={template} onChange={e=>{setTemplate(e.target.value);setCopied('');}}>
        <option value="">默认模板</option>{templates.map(t=><option key={t.id} value={t.id}>{t.name}</option>)}
      </select></label>}
      <textarea aria-label="飞书分享文案" readOnly value={text} rows={5} onFocus={e=>e.target.select()}/>
      <button onClick={async()=>{try{await navigator.clipboard.writeText(text);setCopied('已复制，可粘贴至飞书群。');}catch{setCopied('请选中文案手动复制。');}}}>复制分享文案</button>
      <small role="status">{copied||'请复制到飞书群，本机演示不会自动发消息。'}</small>
    </div>}
  </div>;
}
