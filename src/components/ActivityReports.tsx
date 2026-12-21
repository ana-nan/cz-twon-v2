import { useState } from 'react';
import { activityDate, activityInfo, publishedActivity } from '../data/activity';
import { postHref } from '../data/postSharing';
import type { ActivityQuestion, Post } from '../data/town';
import { beijingInputValue } from '../data/townTime';
import { useActivities, type Registration } from '../hooks/useActivities';
import { Icon } from './Icon';
import './activity-reports.css';

const stamp = (value?: number) => value ? beijingInputValue(value).replace('T', ' ') : '—';
const rate = (part: number, total: number) => total ? Math.round(100 * part / total) + '%' : '—';
const status = (r: Registration) => r.waiting ? '候补' : r.checkedAt ? '已签到' : '未签到';

// Store the five OOXML parts in an uncompressed ZIP. No attendee data leaves the device.
function workbook(rows: string[][]) {
  const escape = (s: string) => String(s).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '')
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  // Inline strings preserve leading zeros and keep user responses out of spreadsheet formulas.
  const data = rows.map(row => '<row>' + row.map(value =>
    '<c t="inlineStr"><is><t xml:space="preserve">' + escape(value) + '</t></is></c>').join('') + '</row>').join('');
  const pkg = 'http://schemas.openxmlformats.org/package/2006';
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const sheet = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const mime = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const relationship = (type: string, target: string) =>
    `<Relationships xmlns="${pkg}/relationships"><Relationship Id="rId1" Type="${rel}/${type}" Target="${target}"/></Relationships>`;
  const files = {
    '[Content_Types].xml': `<Types xmlns="${pkg}/content-types">
      <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
      <Override PartName="/xl/workbook.xml" ContentType="${mime}.sheet.main+xml"/>
      <Override PartName="/xl/worksheets/sheet1.xml" ContentType="${mime}.worksheet+xml"/></Types>`,
    '_rels/.rels': relationship('officeDocument', 'xl/workbook.xml'),
    'xl/workbook.xml': `<workbook xmlns="${sheet}" xmlns:r="${rel}"><sheets><sheet name="报名与签到" sheetId="1" r:id="rId1"/></sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': relationship('worksheet', 'worksheets/sheet1.xml'),
    'xl/worksheets/sheet1.xml': `<worksheet xmlns="${sheet}">
      <sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" state="frozen"/></sheetView></sheetViews>
      <cols><col min="1" max="${rows[0].length}" width="22" customWidth="1"/></cols><sheetData>${data}</sheetData></worksheet>`,
  };
  const utf8 = new TextEncoder();
  const chunks: BlobPart[] = [];
  const directory: BlobPart[] = [];
  let offset = 0, size = 0;
  for (const [path, xml] of Object.entries(files)) {
    const name = utf8.encode(path), bytes = utf8.encode(xml);
    let crc = -1;
    for (const byte of bytes) {
      crc ^= byte;
      for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(12, 33, true); // ZIP epoch, 1980-01-01
    local.setUint32(14, ~crc, true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, name.length, true);
    chunks.push(local, name, bytes);
    const entry = new DataView(new ArrayBuffer(46));
    entry.setUint32(0, 0x02014b50, true);
    entry.setUint16(4, 20, true);
    new Uint8Array(entry.buffer, 6).set(new Uint8Array(local.buffer, 4));
    entry.setUint32(42, offset, true);
    directory.push(entry, name);
    offset += local.byteLength + name.length + bytes.length;
    size += entry.byteLength + name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, Object.keys(files).length, true);
  end.setUint16(10, Object.keys(files).length, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  return new Blob([...chunks, ...directory, end], { type: mime + '.sheet' });
}

function exportReport(post: Post, records: Registration[]) {
  const { questions = [], feedbackQuestions = [] } = post.meeting ?? {};
  const rows = [
    ['姓名','学号 / 工号','手机号','报名状态','报名时间（北京）','签到状态','签到时间（北京）','验票时间（北京）',
      ...questions.map(q => '报名 · ' + q.label),'评分','反馈意见', ...feedbackQuestions.map(q => '反馈 · ' + q.label),'活动名称','活动 ID'],
    ...records.map(r => [r.name, r.number || '', r.phone || '', r.waiting ? '候补' : '已报名', stamp(r.createdAt),
      r.waiting ? '—' : status(r), stamp(r.checkedAt), stamp(r.verifiedAt), ...questions.map(q => r.answers?.[q.id] ?? ''),
      String(r.feedback?.rating ?? ''), r.feedback?.text ?? '', ...feedbackQuestions.map(q => r.feedback?.answers?.[q.id] ?? ''),
      post.title, post.id])
  ];
  const a = document.createElement('a');
  const url = URL.createObjectURL(workbook(rows));
  a.href = url;
  a.download = post.title.replace(/[\\/:*?"<>|]/g, '-') + '-报名与签到.xlsx';
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 10000);
}

function Metrics({ items }: { items: [string, number | string][] }) {
  return <dl className="ar-metrics">{items.map(([label, value]) =>
    <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

function Answers({ questions, answers }: { questions?: ActivityQuestion[]; answers?: Record<string,string> }) {
  if (!questions?.length) return null;
  return <dl className="ar-answers">{questions.map(q=>
    <div key={q.id}><dt>{q.label}</dt><dd>{answers?.[q.id] || '未填写'}</dd></div>
  )}</dl>;
}

export function ActivityReport({ post }: { post: Post }) {
  const { records } = useActivities();
  const [tab, setTab] = useState('报名名单');
  const list = records.filter(r=>r.postId===post.id).sort((a,b)=>a.createdAt-b.createdAt);
  const confirmed = list.filter(r=>!r.waiting);
  const checked = confirmed.filter(r=>r.checkedAt);
  const feedback = confirmed.filter(r=>r.feedback);
  const displayed = tab==='报名名单' ? list : tab==='签到统计' ? confirmed : feedback;
  const mean = feedback.length ? (feedback.reduce((sum,r)=>sum+r.feedback!.rating,0)/feedback.length).toFixed(1) : '—';
  return <section className="activity-reports" aria-label="报名与签到管理">
    <div className="ar-heading">
      <h3>活动管理</h3>
      <button type="button" className="ar-primary" disabled={!list.length} onClick={()=>exportReport(post,list)}>导出数据 · Excel</button>
    </div>
    <p className="ar-hint">活动 ID　<code>{post.id}</code></p>
    <Metrics items={[['正式报名', confirmed.length], ['候补', list.length-confirmed.length], ['已签到', checked.length], ['签到率', rate(checked.length,confirmed.length)]]}/>
    <div className="ar-switch" role="group" aria-label="管理明细">
      {['报名名单','签到统计','活动反馈'].map(label=>
        <button type="button" key={label} aria-pressed={tab===label} onClick={()=>setTab(label)}>{label}</button>)}
    </div>
    {tab==='签到统计' && <p className="ar-hint">已签到 {checked.length} 人，未签到 {confirmed.length-checked.length} 人。候补人员不计入签到率。</p>}
    {tab==='活动反馈' && <p className="ar-hint">{feedback.length} 份反馈　平均评分 {mean}</p>}
    {displayed.map(r=><div className="ar-row" key={r.id}>
      <div className="ar-heading">
        <strong>{r.name}</strong>
        <span className="ar-tag" data-on={Boolean(r.checkedAt)}>{tab==='报名名单' ? (r.waiting?'候补':'已报名') : tab==='签到统计' ? status(r) : r.feedback!.rating+' 分'}</span>
      </div>
      {tab==='报名名单' && <>
        <small>学号 / 工号 {r.number || '—'}　手机 {r.phone || '—'}　报名于 {stamp(r.createdAt)}</small>
        {!!post.meeting?.questions?.length && <details><summary>报名问卷</summary>
          <Answers questions={post.meeting.questions} answers={r.answers}/>
        </details>}
      </>}
      {tab==='签到统计' && <small>学号 / 工号 {r.number || '—'}　签到时间 {stamp(r.checkedAt)}{post.meeting?.ticket && '　验票时间 '+stamp(r.verifiedAt)}</small>}
      {tab==='活动反馈' && <><p>{r.feedback!.text || '未填写意见'}</p>
        <Answers questions={post.meeting?.feedbackQuestions} answers={r.feedback!.answers}/></>}
    </div>)}
    {!displayed.length && <p className="ar-empty">{tab==='活动反馈' ? '还没有收到反馈。' : tab==='签到统计' ? '暂无正式报名人员。' : '暂时还没有人报名。'}</p>}
  </section>;
}

function ParticipationTrend({ records, now }: { records: Registration[]; now: number }) {
  const [weeks, setWeeks] = useState(false);
  const days = weeks ? 7 : 1;
  const dayMs = 86400000;
  const buckets = Array.from({length:7}, (_,i)=>{
    const last = now - (6-i)*days*dayMs;
    const start = activityDate(last - (days-1)*dayMs);
    const end = activityDate(last);
    return { start, end, registered:0, checked:0 };
  });
  for (const r of records) {
    const date = activityDate(r.createdAt);
    const check = r.checkedAt && activityDate(r.checkedAt);
    for (const bucket of buckets) {
      if (date>=bucket.start && date<=bucket.end) bucket.registered++;
      if (check && check>=bucket.start && check<=bucket.end) bucket.checked++;
    }
  }
  const max = Math.max(1, ...buckets.flatMap(b=>[b.registered,b.checked]));
  const short = (day:string)=>day.slice(5).replace('-','/');
  return <div className="ar-box">
    <div className="ar-heading">
      <h3>参与趋势</h3>
      <div className="ar-switch">
        <button type="button" aria-pressed={!weeks} onClick={()=>setWeeks(false)}>近 7 天</button>
        <button type="button" aria-pressed={weeks} onClick={()=>setWeeks(true)}>近 7 周</button>
      </div>
    </div>
    <p className="ar-key"><span>正式报名</span><span>签到</span>人次</p>
    <div className="ar-chart">
      {buckets.map(b=>{
        const label = b.start===b.end ? b.start : b.start+' 至 '+b.end;
        const text = label+'，报名 '+b.registered+' 人次，签到 '+b.checked+' 人次';
        return <div key={b.start} title={text} role="img" aria-label={text}>
          <div className="ar-bars">{[b.registered,b.checked].map((n,i)=>
            <span key={i} style={{height:n/max*100+'%'}}><b>{n}</b></span>)}</div>
          <small>{short(b.start)}</small>
        </div>;
      })}
    </div>
    <small>{weeks?'横轴为每周起始日期。':''}按北京时间统计，已取消报名和候补不计入。</small>
  </div>;
}

export function ActivityDashboard({ posts }: { posts: Post[] }) {
  const { records, now } = useActivities();
  const [query,setQuery] = useState('');
  const events = new Map(posts.filter(publishedActivity).map(post=>[post.id,post]));
  const rows = records.filter(r=>events.has(r.postId)).sort((a,b)=>b.createdAt-a.createdAt);
  const registered = rows.filter(r=>!r.waiting);
  const participants = new Set(registered.map(r=>r.person));
  const started = registered.filter(r=>{
    const meeting=events.get(r.postId)?.meeting;
    return r.checkedAt || (meeting?.checkinStart ?? ((meeting?.start ?? Infinity)-30*60000))<=now;
  });
  const checked = started.filter(r=>r.checkedAt);
  const search = query.trim().toLowerCase();
  const results = rows.filter(r=>!search || [r.name,r.phone,r.number].some(value=>value?.toLowerCase().includes(search)));
  return <section className="activity-reports" aria-label="活动数据看板">
    <Metrics items={[['已发布活动',events.size],['报名人数', participants.size], ['报名人次',registered.length], ['签到率',rate(checked.length,started.length)]]}/>
    <p className="ar-hint">已开放签到的活动中，{started.length} 人次正式报名，{checked.length} 人次签到。</p>
    <ParticipationTrend records={registered} now={now}/>
    <div className="ar-heading">
      <h3>用户参与记录 <small>{results.length} 条</small></h3>
      <input type="search" aria-label="搜索参与人" placeholder="搜索姓名、学号或手机号" value={query} onChange={e=>setQuery(e.target.value)}/>
    </div>
    {results.map(r=>{
      const post=events.get(r.postId)!;
      return <div className="ar-row" key={r.id}>
        <div className="ar-heading"><strong>{r.name}　<small>{r.number}</small></strong>
          <span className="ar-tag" data-on={Boolean(r.checkedAt)}>{status(r)}</span></div>
        <p>{post.title}</p>
        <small>{activityInfo(post,now,[]).kind}　报名于 {stamp(r.createdAt)}{r.checkedAt?'　签到于 '+stamp(r.checkedAt):''}</small>
      </div>;
    })}
    {!results.length && <p className="ar-empty">{search?'未找到匹配的参与记录。':'暂无报名记录。'}</p>}
  </section>;
}

type Template = { id:string; name:string; description:string; json:string; isDefault:boolean };
const templateKey='town-activity-cards-v1';
const example=JSON.stringify({
  title:'{{title}}',
  body:'{{when}} · {{where}}\n{{author}} 邀你参加',
  footer:'查看活动 {{link}}'
},null,2);
const builtin:Template={id:'default',name:'活动邀请',description:'标题、时间、地点和活动链接',json:example,isDefault:true};
const sample={title:'共读一小时',kind:'学术科研',body:'带一本最近在读的书来分享。',author:'学习小组',when:'周五 19:00–20:00',where:'图书馆二楼',link:'活动链接'};

function card(json:string, values=sample) {
  let data;
  try {data=JSON.parse(json);} catch {throw new Error('JSON 格式错误，请检查引号、换行和逗号。');}
  if(!data || typeof data.title!=='string' || !data.title.trim() || typeof data.body!=='string' || !data.body.trim()
    || (data.footer!==undefined && typeof data.footer!=='string')
    || Object.keys(data).some(key=>!['title','body','footer'].includes(key))) {
    throw new Error('请填写非空的 title 和 body 字符串，可选填 footer。');
  }
  const fill=(text:string)=>text.replace(/\{\{(.*?)\}\}/g,(_,key:string)=>{
    if(!Object.hasOwn(values,key)) throw new Error('无法识别变量 '+key);
    return values[key as keyof typeof sample];
  });
  const lines=[fill(data.title),fill(data.body),fill(data.footer || '')];
  if(!lines.some(line=>line.includes(values.link))) lines.push(values.link);
  return lines.filter(Boolean);
}

export function getShareTemplates():Template[] {
  try {
    const list=JSON.parse(localStorage.getItem(templateKey)||'[]');
    if(Array.isArray(list)&&list.length&&list.every(t=>t&&typeof t.name==='string'&&typeof t.id==='string'&&card(t.json))) return list;
  } catch { /* Fall back to a working invitation if local data is unavailable. */ }
  return [builtin];
}

export function getShareText(post:Post, templateId?:string, link=postHref(post.id)):string {
  const templates=getShareTemplates();
  const selected=templates.find(t=>t.id===templateId) ?? templates.find(t=>t.isDefault) ?? templates[0];
  const {when,where,kind}=activityInfo(post,Date.now(),[]);
  return card(selected.json,{title:post.title,body:post.body,author:post.author,when,where,kind,link}).join('\n');
}

export function ActivityTemplates() {
  const [items,setItems]=useState(getShareTemplates);
  const [draft,setDraft]=useState<Template>();
  const [pending,setPending]=useState('');
  const [error,setError]=useState('');
  const [preview,setPreview]=useState<string[]>([]);
  function edit(item?:Template) {
    setDraft(item);setPending('');setPreview([]);setError('');
  }
  function persist(next:Template[]) {
    if(!next.length) next=[builtin];
    if(!next.some(t=>t.isDefault)) next[0]={...next[0],isDefault:true};
    try {localStorage.setItem(templateKey,JSON.stringify(next));}
    catch {setError('保存失败，请检查浏览器存储空间。');return;}
    setItems(next);edit();
  }
  function validate(save:boolean) {
    if(!draft)return;
    try {
      const lines=card(draft.json);
      setError('');setPreview(lines);
      if(!save)return;
      const name=draft.name.trim();
      if(!name)throw new Error('请填写模板名称。');
      if(items.some(t=>t.name===name && t.id!==draft.id))throw new Error('该名称已被使用。');
      const item={...draft,name,id:draft.id||crypto.randomUUID()};
      const next=draft.id?items.map(t=>t.id===item.id?item:t):[...items,item];
      persist(item.isDefault ? next.map(t=>({...t,isDefault:t.id===item.id})) : next);
    } catch (e) {setError(e instanceof Error?e.message:'请检查模板内容。');}
  }
  return <section className="activity-reports" aria-label="卡片模板管理">
    <div className="ar-heading">
      <h3>{draft ? draft.id?'编辑模板':'新建模板' : '飞书分享模板'}</h3>
      {!draft && <button type="button" className="ar-primary" onClick={()=>edit({...builtin,id:'',name:'',description:'',isDefault:false})}><Icon name="plus" size={16}/>新建模板</button>}
    </div>
    {draft ? <div className="ar-form">
      <label>模板名称<input value={draft.name} onChange={e=>setDraft({...draft,name:e.target.value})}/></label>
      <label>描述<input value={draft.description} onChange={e=>setDraft({...draft,description:e.target.value})}/></label>
      <label>模板 JSON<textarea rows={7} spellCheck={false} value={draft.json} onChange={e=>{setDraft({...draft,json:e.target.value});setError('');setPreview([]);}}/></label>
      <small>可用变量　{Object.keys(sample).map(k=>'{{'+k+'}}').join('　')}。活动链接会自动补齐。</small>
      <label className="ar-check"><input type="checkbox" checked={draft.isDefault} disabled={items.some(t=>t.id===draft.id&&t.isDefault)} onChange={e=>setDraft({...draft,isDefault:e.target.checked})}/>设为默认模板</label>
      <div className="ar-actions">
        <button type="button" onClick={()=>edit()}>取消</button>
        <button type="button" onClick={()=>validate(false)}>预览</button>
        <button type="button" className="ar-primary" onClick={()=>validate(true)}>保存模板</button>
      </div>
      {!!preview.length && <div className="ar-preview" aria-label="模板预览"><strong>{preview[0]}</strong><p>{preview.slice(1).join('\n')}</p></div>}
    </div> : <>
      <p className="ar-hint">模板保存在本机，可在活动详情的「飞书分享」中选用。</p>
      {items.map(t=><div className="ar-row" key={t.id}>
        <div className="ar-heading">
          <strong>{t.name} {t.isDefault&&<span className="ar-tag">默认</span>}</strong>
          <div className="ar-actions">
            {!t.isDefault&&<button type="button" onClick={()=>persist(items.map(row=>({...row,isDefault:row.id===t.id})))}>设为默认</button>}
            <button type="button" onClick={()=>edit(t)}>编辑</button>
            <button type="button" onClick={()=>setPending(t.id)}>删除</button>
          </div>
        </div>
        <small>{t.description}</small>
        {t.id===pending&&<div className="ar-actions">
          <span>确认删除？{items.length===1?'将恢复内置模板。':t.isDefault?'将使用列表中的下一套模板。':''}</span>
          <button type="button" onClick={()=>setPending('')}>取消</button>
          <button type="button" onClick={()=>persist(items.filter(row=>row.id!==t.id))}>确认删除</button>
        </div>}
      </div>)}
    </>}
    {error&&<p role="alert">{error}</p>}
  </section>;
}
