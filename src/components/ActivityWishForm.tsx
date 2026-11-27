import { useLayoutEffect, useRef, useState } from 'react';
import type { FormEvent, CSSProperties } from 'react';
import { initialWishes, type Wish } from '../data/wishes';
import type { useWishes } from '../hooks/useWishes';
import { useSharedPond } from '../hooks/useSharedPond';
import { Icon } from './Icon';
import './wishing-water.css';

const seedIds = new Set(initialWishes.map(wish => wish.id));
const paperColors = ['#f48c6c', '#ffce70', '#aacbed', '#f4a9be'];
// Moorings leave open channels through the pond. Narrow screens use a longer stretch of water.
const wideMoorings = [[37,25],[74,69],[13,51],[83,21],[49,9],[31,78],[89,54],[51,69],[19,14],[60,39],[66,88],[42,49]];
const narrowMoorings = [[27,18],[74,68],[20,53],[75,12],[59,38],[36,84]];
function mooring(index:number, points:number[][]) {
  const stretch = Math.floor(index / points.length);
  const [x,y] = points[index % points.length];
  return [stretch % 2 ? 100-x : x, stretch*100+y];
}
function boatAppearance(id:string) {
  let hash=2166136261;
  for (const char of id) hash=Math.imul(hash ^ char.charCodeAt(0),16777619) >>> 0;
  return {color:hash % paperColors.length, angle:((hash>>>4)%36)-18, flip:(hash & 256)?1:-1,
    pace:9+(hash>>>9)%7, phase:-((hash>>>12)%137)/10, travel:5+(hash>>>17)%7};
}
function boatPosition(index:number, id:string):CSSProperties {
  const [x,y]=mooring(index,wideMoorings);
  const [nx,ny]=mooring(index,narrowMoorings);
  const look=boatAppearance(id);
  return {'--x':x+'%','--y':y+'%','--nx':nx+'%','--ny':ny+'%',
    '--hull':Math.round(47+(y%100)*.34)+'px','--angle':look.angle+'deg','--flip':look.flip,
    '--pace':look.pace+'s','--phase':look.phase+'s','--travel':look.travel*look.flip+'px',
    '--paper':paperColors[look.color]} as CSSProperties;
}
function Boat({ index }: { index?: number }) {
  return <i className="folded-boat" style={index===undefined ? undefined : { '--paper': paperColors[index % paperColors.length] } as CSSProperties} aria-hidden="true"><i/><b/><em/></i>;
}

export function ActivityWishForm({ local, name, onIsland, onLaunch }: {
  local: ReturnType<typeof useWishes>; name: string; onIsland: () => void; onLaunch: (id: string) => void;
}) {
  const pond = useSharedPond(name);
  const [view, setView] = useState<'water'|'write'|'read'>('water');
  const [selected, setSelected] = useState('');
  const [launched, setLaunched] = useState('');
  const [ripple, setRipple] = useState({ x: 0, y: 0, sequence: 0 });
  const water = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const letterTitle = useRef<HTMLHeadingElement>(null);
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState('');
  const [reply, setReply] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [launchId, setLaunchId] = useState(() => crypto.randomUUID());
  const [replyId, setReplyId] = useState(() => crypto.randomUUID());
  const hasShared = pond.mode === 'shared' || pond.shared.length > 0;
  const byRecency = (a: Wish, b: Wish) => b.createdAt - a.createdAt;
  const privateBoats = hasShared ? local.wishes.filter(item => !seedIds.has(item.id) && !pond.shared.some(shared => shared.id === item.id)).sort(byRecency) : [];
  const boats = hasShared ? [...pond.shared].sort(byRecency).concat(privateBoats) : pond.mode === 'loading' ? [] : [...local.wishes].sort(byRecency);
  const wish = boats.find(item => item.id === selected);
  const isPrivate = !!wish && hasShared && !pond.shared.some(item => item.id === selected);
  const localAction = pond.mode === 'local' || isPrivate;
  const blocked = pond.busy || pond.mode === 'loading' || pond.mode === 'offline';
  useLayoutEffect(() => {
    if (view !== 'water') {
      letterTitle.current?.focus({ preventScroll: true });
    } else {
      trigger.current?.focus({ preventScroll: true });
      trigger.current = null;
    }
  }, [view]);
  function openBoat(item: Wish, button: HTMLButtonElement) {
    trigger.current = button;
    setLaunched(''); setSelected(item.id); setReply(''); setReplyId(crypto.randomUUID()); setError(''); setNotice(''); setView('read');
  }
  async function launch(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || blocked) return;
    let id: string = launchId;
    if (pond.mode === 'local') id = local.addWish(title.trim(), detail.trim(), 'misc', 'anytime');
    else if (!await pond.act({ type:'launch', id, title:title.trim(), detail:detail.trim() })) { setError('纸船还没放出，请再试一次。'); return; }
    if (water.current) water.current.scrollTop = 0;
    onLaunch(id); setLaunched(id); setSelected(id); setView('water'); setNotice('你的纸船已下水。'); setTitle(''); setDetail(''); setError(''); setLaunchId(crypto.randomUUID());
  }
  async function respond(event: FormEvent) {
    event.preventDefault();
    if (!wish || !reply.trim() || blocked) return;
    if (localAction) local.commentWish(wish.id, reply.trim());
    else if (!await pond.act({type:'reply', id:wish.id, text:reply.trim(), replyId})) { setError('留言还没送到，请重试。'); return; }
    setReply(''); setReplyId(crypto.randomUUID()); setError(''); setNotice('留言已系在船上。');
  }
  async function support() {
    if (!wish || blocked) return;
    if (localAction) local.togglePlusOne(wish.id);
    else if (!await pond.act({type:'support', id:wish.id, on:!wish.plusByMe})) { setError('未能更新同愿，请重试。'); return; }
    setError('');
  }
  async function sharePrivate() {
    if (!wish || !isPrivate || blocked) return;
    if (await pond.act({type:'launch', id:wish.id, title:wish.title, detail:wish.detail})) {
      setNotice('这艘纸船已经漂入公共池面。'); setError('');
    } else setError('这艘船还在本机，请重试。');
  }
  const back = () => { setView('water'); setError(''); setNotice(''); };
  return <section className={'wishing-water pond-' + view} onKeyDown={event => {
    if (event.key === 'Escape' && view !== 'water') {
      event.preventDefault(); event.stopPropagation();
      if (!pond.busy) back();
    }
  }}>
    <header hidden={view !== 'water'} className="pond-heading">
      <div><h2 aria-hidden="true">活动许愿池</h2><p>捞起一艘纸船，读读大家想办的活动。</p></div>
    </header>
    <div className="pond-stage">
      <div className="pond-life" aria-hidden="true">
        <span className="pond-fish"><i/><i/></span>
        <i className="pond-glint glint-one"/><i className="pond-glint glint-two"/><i className="pond-glint glint-three"/>
        <i className="pond-petal"/>
      </div>
      <div ref={water} className="pond-boats" inert={view !== 'water'} aria-label="池中纸船" onPointerDown={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top + event.currentTarget.scrollTop;
        setRipple(last => ({ x, y, sequence: last.sequence + 1 }));
      }}>
        {ripple.sequence > 0 && <i key={ripple.sequence} className="touch-ripple" aria-hidden="true" style={{left:ripple.x,top:ripple.y}}/>}
        {boats.map((item,index) =>
          <button key={item.id} style={boatPosition(index,item.id)} className={'pond-boat' + (index%5===0 || index%12===3 || launched===item.id ? ' has-note' : '') + (launched===item.id ? ' just-launched' : '')} onClick={event => openBoat(item, event.currentTarget)} aria-label={'捞起纸船：' + item.title}>
            <span className="boat-current"><span className="boat-figure"><i className="boat-wake"/><Boat/></span>
              <span className="boat-caption"><strong>{item.title}</strong><small>{privateBoats.includes(item) ? '本机纸船' : item.author} · {item.plusOnes} 人同愿</small></span>
            </span>
          </button>)}
      </div>
    {view !== 'water' && <div className="pond-sheet-layer">
    {view === 'write' ? <form className="pond-letter" onSubmit={launch}>
      <div className="pond-letter-heading"><h3 ref={letterTitle} tabIndex={-1}>折一艘心愿船</h3><Boat index={2}/></div>
      <label>想在活动岛做什么？<input required maxLength={60} value={title} onChange={e=>setTitle(e.target.value)} placeholder="想约大家一起看一场露天电影"/></label>
      <label>写在船里的话 <small>选填</small><textarea rows={3} maxLength={500} value={detail} onChange={e=>setDetail(e.target.value)} placeholder="想怎么玩，有什么好点子……"/></label>
      <div className="pond-sign"><small>{pond.mode === 'local' ? '这艘船将保存在当前浏览器' : '放出后，来池边的人都能读到并留言'}</small><button className="pond-ink" disabled={!title.trim() || blocked}>放入水中</button></div>
    </form> : wish && <article className="pond-letter pond-reading">
      <div className="pond-letter-heading"><small>{isPrivate ? '本机纸船 · ' : ''}{wish.author} 放出的纸船</small><Boat index={boatAppearance(wish.id).color}/></div>
      <h3 ref={letterTitle} tabIndex={-1}>{wish.title}</h3>{wish.detail && <p className="pond-message">{wish.detail}</p>}
      {isPrivate && <div className="pond-legacy"><span>这艘旧纸船只在本机可见。可以将心愿正文放到公共池面。</span><button className="pond-ink" disabled={blocked} onClick={sharePrivate}>公开心愿</button></div>}
      {wish.fulfillment && <p className="pond-fulfilled">心愿已实现 · {wish.fulfillment.activity}</p>}
      <button className="pond-support" aria-pressed={!!wish.plusByMe} disabled={blocked || wish.status==='fulfilled'} onClick={support}>{wish.plusByMe ? '♥ 已同愿' : '♡ 我也想参加'} · {wish.plusOnes}</button>
      <h4>船上的留言 <span>{wish.comments.length}</span></h4>
      {wish.comments.map(comment=><p className="pond-comment" key={comment.id}><strong>{comment.author}</strong>{comment.text}</p>)}
      <form className="pond-reply" onSubmit={respond}><input aria-label="给这艘船留言" maxLength={400} placeholder="给这艘船系一句话…" value={reply} onChange={e=>setReply(e.target.value)}/><button className="pond-ink" disabled={!reply.trim() || blocked}>留言</button></form>
    </article>}
    </div>}
    {(notice || error || pond.mode === 'offline' || pond.mode === 'local') && <p className="pond-notice" role="status">{error || notice || (pond.mode === 'offline' ? '暂时连不上池畔，正在重新连接…' : '本机体验 · 纸船和留言保存在这个浏览器。')}</p>}
    </div>
    <footer className="pond-dock">
      {view === 'water' ? <button onClick={onIsland}>‹ 活动岛</button>
        : <button disabled={pond.busy} onClick={back}>‹ 回到池边</button>}
      <button className="pond-gold" style={{ visibility: view === 'water' ? 'visible' : 'hidden' }} onClick={event => {
        trigger.current = event.currentTarget;
        setView('write'); setNotice(''); setError('');
      }}><Icon name="send" size={16}/>折一艘心愿船</button>
    </footer>
  </section>;
}
