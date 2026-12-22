import { useEffect, useRef, useState } from 'react';
import { bannerStatus, type Banner } from '../data/banners';
import type { useBanners } from '../hooks/useBanners';
import { BannerPoster } from './BannerPoster';
import { Icon } from './Icon';
import { Modal } from './Modal';

type Props = Omit<ReturnType<typeof useBanners>, 'active'> & { initialId?: string; onClose: () => void };
type Content = Pick<Banner, 'image' | 'title' | 'summary'>;
const blank: Content = { image: '', title: '', summary: '' };
const formats = ['image/png', 'image/jpeg', 'image/webp'];
const same = (a: Content, b: Content) => a.image === b.image && a.title === b.title && a.summary === b.summary;
const nameOf = (item: Banner) => item.title || item.summary || '无标题轮播';

async function readImage(file: File) {
  if (!formats.includes(file.type) || file.size > 1024 * 1024)
    throw new Error('请选择 1 MB 以内的 JPG、PNG 或 WebP 图片。');
  const src = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('无法读取图片，请重新选择。'));
    reader.readAsDataURL(file);
  });
  const image = new Image();
  image.src = src;
  await image.decode();
  if (image.naturalWidth <= image.naturalHeight) throw new Error('请使用横版图片，建议尺寸为 1600 × 320 像素。');
  return src;
}

export function BannerManager({ initialId, items, now, update, ready, error, onClose }: Props) {
  const input = useRef<HTMLInputElement>(null);
  const selectedRow = useRef<HTMLLIElement>(null);
  const [selected, setSelected] = useState(initialId);
  const [draft, setDraft] = useState<{ original?: Banner; content: Content }>();
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [failure, setFailure] = useState('');
  const [notice, setNotice] = useState('');
  const item = draft ? draft.original : items.find(b => b.id === selected) ?? items[0];
  const content = draft?.content ?? item ?? blank;
  const dirty = !same(content, item ?? blank);
  const status = item && bannerStatus(item, now);
  const adding = !item;
  const conflict = '这张轮播已在其他页面修改，请取消编辑并重新选择。';

  const position = items.findIndex(row => row.id === item?.id);
  useEffect(() => {
    selectedRow.current?.scrollIntoView({block: 'nearest', inline: 'nearest'});
  }, [item?.id, position]);

  function canLeave() {
    return !busy && (!dirty || window.confirm('还有未保存的修改，确定放弃吗？'));
  }
  function select(next?: Banner) {
    setFailure('');
    setNotice('');
    setSelected(next?.id);
    setDraft(undefined);
  }
  function edit(change: Partial<Content>) {
    setDraft({ original: item, content: { ...content, ...change } });
    setNotice('');
    setFailure('');
  }
  async function upload(files: FileList | null) {
    if (!files?.length || busy) return;
    if (files.length !== 1) { setFailure('每张轮播只能使用一张图片。'); return; }
    setBusy(true);
    try { edit({ image: await readImage(files[0]) }); }
    catch (e) { setFailure(e instanceof Error && !(e instanceof DOMException) ? e.message : '图片无法打开，请换一张试试。'); }
    finally { setBusy(false); }
  }
  async function commit(change: (list: Banner[]) => Banner[], message: string, next?: Banner) {
    if (busy) return;
    setBusy(true);
    setFailure('');
    try {
      await update(change);
      select(next);
      setNotice(message);
    } catch (e) {
      setFailure(e instanceof Error && e.message === conflict ? conflict : '保存失败，请检查浏览器存储空间后重试。');
    } finally { setBusy(false); }
  }
  function revise(change: (current: Banner) => Banner | null, message: string) {
    if (!item) return;
    void commit(list => {
      const index = list.findIndex(b => b.id === item.id);
      if (index < 0 || !same(item, list[index]) || item.state !== list[index].state) throw new Error(conflict);
      const result = change(list[index]);
      return list.flatMap((row, i) => i !== index ? row : result ?? []);
    }, message, item);
  }
  function save() {
    if (!content.image || busy) return;
    const fields = { image: content.image, title: content.title.trim(), summary: content.summary.trim() };
    if (item) revise(row => ({ ...row, ...fields }), '修改已保存');
    else {
      const added: Banner = { ...fields, id: crypto.randomUUID(), state: 'published', starts: '', ends: '' };
      void commit(list => [added, ...list], '已发布到轮播首位', added);
    }
  }
  function move(id: string, step: number) {
    if (busy || dirty) return;
    void commit(list => {
      const index = list.findIndex(b => b.id === id);
      const to = index + step;
      if (index < 0 || !list[to]) throw new Error(conflict);
      const next = [...list];
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    }, '顺序已更新', item);
  }
  return <Modal wide title="首页轮播管理" onClose={() => { if (canLeave()) onClose(); }}>
    <div className="banner-admin" aria-busy={busy || (!ready && !error)}>
      {!ready ? <p role="status">{error || '正在读取轮播…'}</p> : <>
        <aside className="banner-library">
          <div className="banner-list-head">
            <strong>轮播顺序 <span>{items.length}</span></strong>
            <button type="button" disabled={busy || adding} onClick={() => {
              if (canLeave()) { select(item); setDraft({ content: blank }); }
            }}><Icon name="plus" size={16}/>新增轮播</button>
          </div>
          <ol className="banner-list" aria-label="轮播顺序">
            {items.map((row, index) => {
              const active = item?.id === row.id;
              const label = nameOf(row);
              const state = bannerStatus(row, now);
              return <li key={row.id} ref={active ? selectedRow : undefined} data-selected={active}>
                <button type="button" className="banner-pick" aria-label={'编辑' + label} aria-pressed={active} disabled={busy}
                  onClick={() => { if (!active && canLeave()) select(row); }}>
                  <img src={row.image} alt="" draggable={false}/>
                  <span><strong title={label}>{label}</strong>
                    <small data-live={state==='展示中'}>{state}</small>
                  </span>
                </button>
                {active && items.length > 1 && <div className="banner-order">
                  {[-1,1].map(step => <button key={step} type="button" disabled={!items[index+step] || busy || dirty}
                    aria-label={(step<0?'上移':'下移') + label} title={step<0?'上移':'下移'} onClick={() => move(row.id,step)}>
                    <Icon name="chevron" size={16} style={{transform:'rotate('+step*90+'deg)'}}/>
                  </button>)}
                </div>}
              </li>;
            })}
          </ol>
          {!items.length && <p>还没有轮播图</p>}
          <small className="banner-local">演示内容仅保存在当前浏览器</small>
        </aside>
        <form className="banner-editor" onSubmit={e => {e.preventDefault();save();}}>
          <input hidden ref={input} type="file" aria-label="选择轮播图片" accept={formats.join(',')} disabled={busy}
            onChange={e => {void upload(e.currentTarget.files);e.currentTarget.value='';}}/>
          <div className="banner-editor-head">
            <strong>{adding?'新增轮播':'首页预览'}</strong>
            {content.image && <button type="button" disabled={busy} onClick={()=>input.current?.click()}>
              <Icon name="upload" size={15}/>更换图片</button>}
          </div>
          <button type="button" className="banner-preview" data-over={dragOver} disabled={busy}
            aria-label={content.image?'点击预览图更换图片':'上传图片'} onClick={()=>input.current?.click()}
            onDragOver={e=>{e.preventDefault();setDragOver(true);}}
            onDragLeave={()=>setDragOver(false)}
            onDrop={e=>{e.preventDefault();setDragOver(false);void upload(e.dataTransfer.files);}}>
            {content.image ? <BannerPoster banner={content}/> : <span className="banner-drop">
              <Icon name="upload" size={24}/><strong>点击上传图片</strong><span>或拖放到这里</span>
            </span>}
          </button>
          <small className="banner-spec">建议横图 1600 × 320 像素 · JPG、PNG、WebP · 最大 1 MB</small>
          <label><span>标题<small>{content.title.length} / 28</small></span>
            <input type="text" aria-label="标题" placeholder="输入轮播标题" maxLength={28} disabled={busy}
              value={content.title} onChange={e=>edit({title:e.target.value})}/>
          </label>
          <label><span>说明<small>{content.summary.length} / 60</small></span>
            <input type="text" aria-label="说明" placeholder="选填，用一句话补充内容" maxLength={60} disabled={busy}
              value={content.summary} onChange={e=>edit({summary:e.target.value})}/>
          </label>
          {failure && <p role="alert">{failure}</p>}
          <footer className="banner-actions">
            {item && !dirty && <button type="button" className="banner-remove" disabled={busy} onClick={() => {
              if (window.confirm('确定移除「'+nameOf(item)+'」吗？移除后无法恢复。')) revise(()=>null,'轮播已移除');
            }}><Icon name="trash" size={16}/>移除</button>}
            <span role="status">{notice}</span>
            {dirty || adding ? (items.length>0 || dirty) && <button type="button" disabled={busy} onClick={()=>select(item ?? items.find(row=>row.id===selected))}>取消</button>
              : <button type="button" disabled={busy} onClick={() => {
                const hide = status==='展示中' || status==='待上线';
                revise(row => ({...row, state:hide?'withdrawn':'published', starts:'', ends:''}), hide?'已撤下':'已上线');
              }}>{status==='展示中' || status==='待上线' ? '撤下' : '上线'}</button>}
            <button type="submit" className="banner-primary" disabled={busy || !content.image || !dirty}>
              {adding?'发布轮播':'保存修改'}
            </button>
          </footer>
        </form>
      </>}
    </div>
  </Modal>;
}
