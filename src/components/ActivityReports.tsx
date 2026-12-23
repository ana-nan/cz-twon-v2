import { useState } from 'react';
import { activityInfo } from '../data/activity';
import { postHref } from '../data/postSharing';
import type { ActivityQuestion, Post } from '../data/town';
import { beijingInputValue } from '../data/townTime';
import { useActivities, type Registration } from '../hooks/useActivities';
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
      <h3>报名管理</h3>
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
