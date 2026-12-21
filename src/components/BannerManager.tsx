import { beijingTime } from '../data/townTime';
import { useRef, useState, type FormEvent } from 'react';
import { bannerCovers, bannerStatus, isHttps, type Banner } from '../data/banners';
import { useLinkTarget } from '../hooks/usePostLink';
import { linkedPostId, postHref } from '../data/postSharing';
import type { Post } from '../data/town';
import { BannerPoster } from './BannerPoster';

type Props = {
  items: Banner[]; posts: Post[]; now: number;
  removed: string[]; onImport: (post: Post) => void;
  update: (change: (list: Banner[]) => Banner[]) => void;
};

export function BannerManager({ items, posts, removed, onImport, now, update }: Props) {
  const [draft, setDraft] = useState<Banner | null>(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const dragging = useRef('');
  const uploadSequence = useRef(0);

  const id = draft?.target === 'post' ? linkedPostId(draft.link) : undefined;
  const { post: match, needsImport, loading, failed } = useLinkTarget(id, posts, removed, false);

  function displayStatus(item: Banner) {
    if (item.target === 'post' && !posts.some(p => p.id === item.link && p.category !== 'bottle')) {
      return '链接失效';
    }
    return bannerStatus(item, now);
  }
  function edit(item: Banner) {
    uploadSequence.current++;
    setBusy(false);
    setMessage('');
    setDraft(item.target==='post' && item.link ? {...item,link:postHref(item.link)} : item);
  }
  function commit(change: (list: Banner[]) => Banner[], success: string) {
    try { update(change); setMessage(success); return true; }
    catch { setMessage('保存失败，请检查浏览器存储空间，或换用较小的封面。'); return false; }
  }
  function move(id: string, before: string) {
    if (id === before) return;
    commit(list => {
      const from = list.findIndex(b => b.id === id);
      const to = list.findIndex(b => b.id === before);
      if (from < 0 || to < 0) return list;
      const next = [...list];
      next.splice(to, 0, ...next.splice(from, 1));
      return next;
    }, '展示顺序已保存。');
  }
  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!draft || busy || loading) return;
    const intent = ((event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null)?.value;
    const item: Banner = { ...draft, title: draft.title.trim(), summary: draft.summary.trim(), link: match?.id ?? draft.link.trim(), state: intent === 'draft' ? 'draft' : 'published' };
    if (!item.title) { setMessage('请填写海报标题。'); return; }
    if (item.target==='post' && !match) { setMessage('请粘贴本站可访问的活动或帖子链接。'); return; }
    if (item.target==='url' && !isHttps(item.link)) { setMessage('请填写完整的 HTTPS 链接。'); return; }
    if (item.starts && item.ends && beijingTime(item.ends) <= beijingTime(item.starts)) {
      setMessage('下线时间需要晚于上线时间。'); return;
    }
    if (commit(list => list.some(b => b.id === item.id) ? list.map(b => b.id === item.id ? item : b) : [...list, item],
      '已保存 · ' + bannerStatus(item, Date.now()))) {
      if (needsImport && match) onImport(match);
      setDraft(null);
    }
  }
  async function upload(file?: File) {
    if (!file || !draft) return;
    const seq = ++uploadSequence.current;
    setBusy(false);
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type) || file.size > 1024 * 1024) {
      setMessage('请选择 1 MB 以内的 PNG、JPG 或 WebP 图片。'); return;
    }
    setBusy(true);
    setMessage('');
    try {
      const image = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      const check = new Image();
      check.src = image;
      await check.decode();
      if (seq === uploadSequence.current) setDraft(current => current && ({ ...current, image }));
    } catch { if (seq === uploadSequence.current) setMessage('封面读取失败，请重新选择图片。'); }
    finally { if (seq === uploadSequence.current) setBusy(false); }
  }

  return <div className="banner-admin">
    {draft ? <form onSubmit={save}>
      <div className="banner-preview"><BannerPoster banner={draft}/></div>
      <label>海报标题<input autoFocus required maxLength={32} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })}/></label>
      <label>摘要（选填）<input maxLength={60} value={draft.summary} onChange={e => setDraft({ ...draft, summary: e.target.value })}/></label>
      <fieldset><legend>封面</legend><div className="banner-covers">
        {bannerCovers.map(cover => <button type="button" key={cover.src} aria-pressed={draft.image === cover.src} disabled={busy} onClick={() => setDraft({ ...draft, image: cover.src })}>{cover.name}</button>)}
        <label className="banner-upload">上传图片<input type="file" accept="image/png,image/jpeg,image/webp" onChange={e => { void upload(e.target.files?.[0]); e.target.value = ''; }}/></label>
      </div></fieldset>
      <div className="banner-fields">
        <label>跳转方式<select value={draft.target} onChange={e=>{
          setMessage('');
          setDraft({...draft,target:e.target.value as Banner['target']});
        }}><option value="post">站内内容</option><option value="url">外部链接</option></select></label>
        <div className="banner-destination">
          <label>{draft.target==='post'?'活动或帖子链接':'跳转链接'}
            <input type={draft.target==='post'?'text':'url'} inputMode="url" required spellCheck={false}
              aria-invalid={draft.target === 'post' && !!draft.link.trim() && !loading && !match}
              placeholder={draft.target==='post'?'粘贴站内活动或帖子链接':'https://'}
              value={draft.link} onFocus={e=>e.currentTarget.select()} onChange={e=>{setMessage('');setDraft({...draft,link:e.target.value});}}/>
          </label>
          {draft.target==='post'&&draft.link.trim()&&<small role="status" data-valid={loading ? undefined : !!match}>
            {loading ? '正在读取链接…' : failed ? '暂时无法读取分享，请重新粘贴链接。'
              : match ? '已关联「'+match.title+'」' : '未找到站内内容。外部网址请选择「外部链接」。'}
          </small>}
        </div>
      </div>
      <fieldset><legend>展示时间（北京时间）</legend><div className="banner-fields">
        <label>上线<input type="datetime-local" value={draft.starts} onChange={e => setDraft({ ...draft, starts: e.target.value })}/></label>
        <label>下线<input type="datetime-local" value={draft.ends} onChange={e => setDraft({ ...draft, ends: e.target.value })}/></label>
      </div><small>上线留空即刻展示，下线留空持续展示。</small></fieldset>
      <div className="banner-actions"><button type="button" onClick={() => { uploadSequence.current++; setDraft(null); setMessage(''); }}>返回列表</button>
        <button type="submit" value="draft" disabled={busy || loading}>存为草稿</button><button className="banner-primary" type="submit" value="publish" disabled={busy || loading}>保存并发布</button></div>
    </form> : <>
      <div className="banner-list-head"><span>展示顺序 · {items.length} 张海报</span><button className="banner-primary" onClick={() => edit({ id: crypto.randomUUID(), title: '', summary: '', image: bannerCovers[0].src, target: 'post', link: '', state: 'draft', starts: '', ends: '' })}>＋ 新建海报</button></div>
      <ol className="banner-list">{items.map((item, index) => <li key={item.id} draggable
        onDragStart={e => { dragging.current = item.id; e.dataTransfer.setData('text/plain', item.id); }}
        onDragEnd={() => { dragging.current = ''; }} onDragOver={e => e.preventDefault()}
        onDrop={e => { e.preventDefault(); if (dragging.current) move(dragging.current, item.id); }}>
        <img src={item.image} alt="" draggable={false}/>
        <div className="banner-row-title"><button onClick={() => edit(item)}>{item.title}</button><small>{displayStatus(item)}{item.starts && ' · ' + item.starts.replace('T', ' ')}{item.ends && ' 至 ' + item.ends.replace('T', ' ')}</small></div>
        <div className="banner-row-tools">
          <button aria-label={'上移' + item.title} disabled={!index} onClick={() => move(item.id, items[index - 1].id)}>↑</button>
          <button aria-label={'下移' + item.title} disabled={index === items.length - 1} onClick={() => move(item.id, items[index + 1].id)}>↓</button>
          <button onClick={() => edit(item)}>编辑</button>
          {item.state === 'published' && <button onClick={() => commit(list => list.map(b => b.id === item.id ? { ...b, state: 'withdrawn' } : b), '海报已撤下。')}>撤下</button>}
        </div>
      </li>)}</ol>
      <small>演示配置保存在当前浏览器。</small>
    </>}
    {message && <p role="status">{message}</p>}
  </div>;
}
