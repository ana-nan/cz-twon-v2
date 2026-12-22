import { Moderation } from './Moderation';
import { PostTextEditor } from './PostTextEditor';
import { MessageText } from './PostText';
import { emptyMessage, trimmedRuns, type MessageDraft } from '../data/postText';
import { useContext, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import type { FormEvent, CSSProperties } from 'react';
import { initialWishes, type Wish } from '../data/wishes';
import type { useWishes } from '../hooks/useWishes';
import { useSharedPond } from '../hooks/useSharedPond';
import { Icon } from './Icon';
import './wishing-water.css';

const seedIds = new Set(initialWishes.map(wish => wish.id));
const paperColors = ['#f48c6c', '#ffce70', '#aacbed', '#f4a9be'];
// Moorings are anchored to the painted waterline.
const wideMoorings = [[37,25],[74,69],[13,51],[83,21],[49,9],[31,78],[89,54],[51,69],[19,14],[60,39],[66,88],[42,49]];
const narrowMoorings = [[27,18],[74,68],[20,53],[75,12],[59,38],[36,84]];
const narrowScreen = window.matchMedia('(max-width: 680px)');
function subscribeToWidth(notify: () => void) {
  narrowScreen.addEventListener('change', notify);
  return () => narrowScreen.removeEventListener('change', notify);
}
function currentMoorings() {
  return narrowScreen.matches ? narrowMoorings : wideMoorings;
}
function boatAppearance(id:string) {
  let hash=2166136261;
  for (const char of id) hash=Math.imul(hash ^ char.charCodeAt(0),16777619) >>> 0;
  return {color:hash % paperColors.length, angle:((hash>>>4)%36)-18, flip:(hash & 256)?1:-1,
    pace:9+(hash>>>9)%7, phase:-((hash>>>12)%137)/10, travel:5+(hash>>>17)%7};
}
function boatPosition([x,y]:number[], id:string):CSSProperties {
  const look=boatAppearance(id);
  return {'--x':x+'%','--y':y+'%',
    '--hull':Math.round(47+y*.34)+'px','--angle':look.angle+'deg','--flip':look.flip,
    '--pace':look.pace+'s','--phase':look.phase+'s','--travel':look.travel*look.flip+'px',
    '--paper':paperColors[look.color]} as CSSProperties;
}
function Boat({ index }: { index?: number }) {
  return <i className="folded-boat" style={index===undefined ? undefined : { '--paper': paperColors[index % paperColors.length] } as CSSProperties} aria-hidden="true"><i/><b/><em/></i>;
}

const wishTime = new Intl.DateTimeFormat('zh-CN', {
  timeZone:'Asia/Shanghai', year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23',
});

function signature(item: Pick<Wish, 'author' | 'anonymousIdentity'>) {
  return item.anonymousIdentity ? item.anonymousIdentity.name || '匿名' : item.author;
}

function WishList({ wishes, searching, mode }: {
  wishes: Wish[]; searching: boolean; mode: ReturnType<typeof useSharedPond>['mode'];
}) {
  if (mode === 'loading') return <p className="wish-list-message" role="status">正在加载心愿…</p>;
  return <section className="wish-list" aria-label="心愿列表">
    {mode === 'offline' && <p role="status">暂时无法更新心愿，正在重新连接…</p>}
    {wishes.length ? <>
      <div className="wish-columns">
        <span>心愿内容 · {wishes.length}</span><span>许愿人</span><span>许愿时间 ↓</span><span>同愿</span><span>留言</span>
      </div>
      {wishes.map(wish => <details key={wish.id}>
        <summary>
          <span className="wish-copy">
            <strong>{wish.title}</strong>
            {wish.detail && <span><MessageText body={wish.detail} textRuns={wish.textRuns}/></span>}
          </span>
          <span className="wish-author">{signature(wish)}</span>
          <time dateTime={new Date(wish.createdAt).toISOString()}>{wishTime.format(wish.createdAt)}</time>
          <span className="wish-number" aria-label={wish.plusOnes+' 人同愿'}><Icon name="heart" size={14}/>{wish.plusOnes}</span>
          <span className="wish-number" aria-label={wish.comments.length+' 条留言'}><Icon name="chat" size={14}/>{wish.comments.length}</span>
          <Icon name="chevron" size={16}/>
        </summary>
        <div className="wish-comments">
          {wish.fulfillment && <p>已实现 · {wish.fulfillment.activity}</p>}
          {wish.comments.length ? wish.comments.map(comment => <p key={comment.id}>
            <strong>{signature(comment)}</strong><MessageText body={comment.text} textRuns={comment.textRuns}/>
          </p>) : <p>暂无留言</p>}
        </div>
      </details>)}
    </> : mode !== 'offline' && <p className="wish-list-message" role="status">{searching?'没有找到匹配的心愿，试试其他关键词。':'还没有人许愿。'}</p>}
  </section>;
}

export function ActivityWishForm({ local, name, onIsland, onLaunch, embedded = false, query = '' }: {
  local: ReturnType<typeof useWishes>; name: string; onIsland: () => void; onLaunch: (id: string) => void; embedded?: boolean; query?: string;
}) {
  const pond = useSharedPond(name);
  const moderation = useContext(Moderation);
  const managing = !!moderation?.access.manageWishes;
  const [view, setView] = useState<'water'|'write'|'read'>('water');
  const [selected, setSelected] = useState('');
  const [launched, setLaunched] = useState('');
  const [ripple, setRipple] = useState({ x: 0, y: 0, sequence: 0 });
  const viewportMoorings = useSyncExternalStore(subscribeToWidth, currentMoorings);
  const [waterWidth, setWaterWidth] = useState(0);
  const moorings = embedded ? (waterWidth < 680 ? narrowMoorings : wideMoorings) : viewportMoorings;
  const water = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!embedded || !water.current) return;
    const element = water.current;
    const resize = () => setWaterWidth(element.clientWidth);
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    return () => observer.disconnect();
  }, [embedded, managing]);
  const trigger = useRef<HTMLButtonElement | null>(null);
  const letterTitle = useRef<HTMLHeadingElement>(null);
  const [title, setTitle] = useState('');
  const [detail, setDetail] = useState<MessageDraft>(emptyMessage);
  const [reply, setReply] = useState<MessageDraft>(emptyMessage);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [launchId, setLaunchId] = useState(() => crypto.randomUUID());
  const [replyId, setReplyId] = useState(() => crypto.randomUUID());
  const hasShared = pond.mode === 'shared' || pond.shared.length > 0;
  const byRecency = (a: Wish, b: Wish) => b.createdAt - a.createdAt;
  const privateBoats = !managing && hasShared ? local.wishes.filter(item => !seedIds.has(item.id) && !pond.shared.some(shared => shared.id === item.id)).sort(byRecency) : [];
  // Management never falls back to private boats when the shared pond is offline.
  const useLocal = pond.mode === 'local' || (!managing && pond.mode === 'offline');
  const allBoats = hasShared ? [...pond.shared].sort(byRecency).concat(privateBoats) : useLocal ? [...local.wishes].sort(byRecency) : [];
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const boats = allBoats.filter(item => words.every(word => [item.title, item.detail, managing ? signature(item) : item.author].join(' ').toLocaleLowerCase().includes(word)));
  const [driftOrder, setDriftOrder] = useState<string[]>([]);
  const nextMooring = useRef(0);
  const byId = new Map(boats.map(boat => [boat.id, boat]));
  const known = new Set(driftOrder);
  const order = [...boats.filter(boat => !known.has(boat.id)).map(boat => boat.id), ...driftOrder.filter(id => byId.has(id))];
  const capacity = moorings.length;
  const driftOneBoat = useEffectEvent(() => {
    if (document.hidden || view !== 'water' || order.length <= capacity) return;
    for (let attempt = 0; attempt < capacity; attempt++) {
      const slot = nextMooring.current++ % capacity;
      if (water.current?.querySelector(`[data-mooring="${slot}"]`)?.matches(':hover, :focus-within')) continue;
      const next = [...order];
      const [arriving] = next.splice(capacity, 1);
      next.push(next[slot]);
      next[slot] = arriving;
      setDriftOrder(next);
      break;
    }
  });
  const crowded = !managing && boats.length > capacity;
  useEffect(() => {
    if (!crowded || view !== 'water') return;
    const timer = window.setInterval(driftOneBoat, 3600);
    return () => window.clearInterval(timer);
  }, [crowded, view]);
  const wish = allBoats.find(item => item.id === selected);
  const isPrivate = !!wish && hasShared && !pond.shared.some(item => item.id === selected);
  const localAction = pond.mode === 'local' || isPrivate;
  const muted=moderation?.blocked;
  const canReply = !wish?.anonymousIdentity || !!moderation?.access.canUseAnonymous;
  const blocked = pond.busy || pond.mode === 'loading' || pond.mode === 'offline';
  useLayoutEffect(() => {
    if (view !== 'water') {
      letterTitle.current?.focus({ preventScroll: true });
    } else {
      trigger.current?.focus({ preventScroll: true });
      trigger.current = null;
    }
  }, [view]);
  if (managing) return <WishList key={query} wishes={boats} searching={words.length > 0} mode={pond.mode}/>;

  function openBoat(item: Wish, button: HTMLButtonElement) {
    trigger.current = button;
    setLaunched(''); setSelected(item.id); setReply(emptyMessage); setReplyId(crypto.randomUUID()); setError(''); setNotice(''); setView('read');
  }
  async function launch(event: FormEvent) {
    event.preventDefault();
    if (!title.trim() || !!muted || blocked) return;
    const textRuns=trimmedRuns(detail.textRuns,detail.body);
    const id = pond.mode === 'local' ? local.addWish(title.trim(), detail.body.trim(), 'misc', 'anytime', undefined, textRuns) : launchId;
    if (!id || (pond.mode !== 'local' && !await pond.act({ type:'launch', id, title:title.trim(), detail:detail.body.trim(), textRuns }))) { setError('纸船还没放出，请再试一次。'); return; }
    setDriftOrder([]);
    onLaunch(id); setLaunched(id); setSelected(id); setView('water'); setNotice('你的纸船已下水。'); setTitle(''); setDetail(emptyMessage); setError(''); setLaunchId(crypto.randomUUID());
  }
  async function respond(event: FormEvent) {
    event.preventDefault();
    if (!wish || !canReply || !reply.body.trim() || !!muted || blocked) return;
    const textRuns=trimmedRuns(reply.textRuns,reply.body);
    if (localAction) local.commentWish(wish.id, reply.body.trim(),textRuns);
    else if (!await pond.act({type:'reply', id:wish.id, text:reply.body.trim(), textRuns, replyId})) { setError('留言还没送到，请重试。'); return; }
    setReply(emptyMessage); setReplyId(crypto.randomUUID()); setError('');
  }
  async function support() {
    if (!wish || blocked) return;
    if (localAction) local.togglePlusOne(wish.id);
    else if (!await pond.act({type:'support', id:wish.id, on:!wish.plusByMe})) { setError('未能更新同愿，请重试。'); return; }
    setError('');
  }
  async function sharePrivate() {
    if (!wish || wish.anonymousIdentity || !isPrivate || muted || blocked) return;
    if (await pond.act({type:'launch', id:wish.id, title:wish.title, detail:wish.detail,textRuns:wish.textRuns})) {
      setNotice('这艘纸船已经漂入公共池面。'); setError('');
    } else setError('这艘船还在本机，请重试。');
  }
  const back = () => { setView('water'); setError(''); setNotice(''); };
  return <section className={'wishing-water pond-' + view + (embedded ? ' pond-embedded' : '')} onKeyDown={event => {
    if (event.key === 'Escape' && view !== 'water') {
      event.preventDefault(); event.stopPropagation();
      if (!pond.busy) back();
    }
  }}>
    <div className="pond-stage">
      <div className="pond-life" aria-hidden="true">
        <span className="pond-fish"><i/><i/></span>
        <i className="pond-glint glint-one"/><i className="pond-glint glint-two"/><i className="pond-glint glint-three"/>
        <i className="pond-petal"/>
      </div>
    {words.length > 0 && boats.length === 0 && view === 'water' && <p className="pond-search-empty" role="status">没有找到匹配的心愿，试试其他关键词。</p>}
      <div ref={water} className="pond-boats" role="group" inert={view !== 'water'} aria-label="池中纸船" onPointerDown={event => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        const x = event.clientX - rect.left;
        const y = event.clientY - rect.top;
        setRipple(last => ({ x, y, sequence: last.sequence + 1 }));
      }}>
        {ripple.sequence > 0 && <i key={ripple.sequence} className="touch-ripple" aria-hidden="true" style={{left:ripple.x,top:ripple.y}}/>}
        {order.slice(0, capacity).map((id,index) => {
          const item = byId.get(id)!;
          const point = moorings[index];
          return <button key={id} data-mooring={index} style={boatPosition(point,id)} className={'pond-boat' + (point[1] > 62 ? ' caption-above' : '') + (index%5===0 || index%12===3 || launched===item.id ? ' has-note' : '') + (launched===item.id ? ' just-launched' : '')} onClick={event => openBoat(item, event.currentTarget)} aria-label={'捞起纸船：' + item.title}>
            <span className="boat-current"><span className="boat-figure"><i className="boat-wake"/><Boat/></span></span>
            <span className="boat-caption"><strong>{item.title}</strong><small>{privateBoats.includes(item) ? '本机纸船' : item.author} · {item.plusOnes} 人同愿</small></span>
          </button>;
        })}
      </div>
    {view !== 'water' && <div className="pond-sheet-layer">
    <button type="button" className="pond-sheet-backdrop" aria-label="收起信纸，回到池边" tabIndex={-1} disabled={pond.busy} onClick={back}/>
    <div className="pond-letter">
      <div className="pond-letter-heading">
        <span className="pond-sender"><Boat index={view === 'read' && wish ? boatAppearance(wish.id).color : 2}/>
          {view === 'read' && wish ? (isPrivate ? '本机纸船 · ' : '') + wish.author + ' 的纸船' : '活动许愿池'}
        </span>
        <button type="button" className="pond-return" disabled={pond.busy} onClick={back}><Icon name="arrow" size={15}/>回到池边</button>
      </div>
    {view === 'write' ? <form className="pond-letter-body" onSubmit={launch}>
      <h3 ref={letterTitle} tabIndex={-1}>折一艘心愿船</h3>
      <label>想在活动岛做什么？<input className="pond-write-title" required maxLength={60} value={title} onChange={e=>setTitle(e.target.value)} placeholder="想约大家一起看一场露天电影"/></label>
      <div className="pond-detail-field"><strong>写在船里的话</strong> <small>选填</small><PostTextEditor label="写在船里的话" {...detail} maxLength={500} disabled={pond.busy} onChange={setDetail} placeholder="想怎么玩，有什么好点子……"/></div>
      <div className="pond-sign"><small>{pond.mode === 'local' ? '这艘船将保存在当前浏览器' : '放出后，来池边的人都能读到并留言'}</small><button className="pond-ink" disabled={!title.trim() || !!muted || blocked}>放入水中</button></div>
    </form> : wish && <><article className="pond-letter-body pond-reading">
      <h3 ref={letterTitle} tabIndex={-1}>{wish.title}</h3>{wish.detail && <p className="pond-message"><MessageText body={wish.detail} textRuns={wish.textRuns}/></p>}
      {isPrivate && !wish.anonymousIdentity && <div className="pond-legacy"><span>这艘旧纸船只在本机可见。可以将心愿正文放到公共池面。</span><button className="pond-ink" disabled={!!muted||blocked} onClick={sharePrivate}>公开心愿</button></div>}
      {wish.fulfillment && <p className="pond-fulfilled">心愿已实现 · {wish.fulfillment.activity}</p>}
      <button className="pond-support" aria-pressed={!!wish.plusByMe} disabled={blocked || wish.status==='fulfilled'} onClick={support}><Icon name="heart" size={16}/>{wish.plusByMe ? '已同愿' : '我也想参加'} <span className="support-count">{wish.plusOnes}</span></button>
      <h4>船上的留言{wish.comments.length > 0 && <span> · {wish.comments.length}</span>}</h4>
      {wish.comments.map(comment=><p className="pond-comment" key={comment.id}><strong>{comment.author}</strong><MessageText body={comment.text} textRuns={comment.textRuns}/></p>)}
      {!canReply && <small>此心愿的匿名留言仅供查看。</small>}
    </article>
      {canReply && <form className="pond-reply" onSubmit={respond}><PostTextEditor compact submitOnEnter label="给这艘船留言" {...reply} disabled={pond.busy} maxLength={400} onChange={setReply} placeholder="给这艘船系一句话…"/><button className="pond-ink" disabled={!reply.body.trim() || !!muted || blocked}>留言</button></form>}
    </>}
    </div>
    </div>}
    {(muted || notice || error || pond.mode === 'offline' || (pond.mode === 'local' && view === 'water')) && <p className="pond-notice" role="status">{muted || error || notice || (pond.mode === 'offline' ? '暂时连不上池畔，正在重新连接…' : '本机体验 · 纸船和留言保存在这个浏览器。')}</p>}
    </div>
    <footer className="pond-dock" inert={view !== 'water'}>
      <div className="pond-dock-copy">
        <div className="pond-location"><button onClick={onIsland}>活动岛</button><span aria-hidden="true">/</span><h2>活动许愿池</h2></div>
        <p>点一艘纸船，看看大家想办什么活动。</p>
      </div>
      <button className="pond-gold" onClick={event => {
        trigger.current = event.currentTarget;
        setView('write'); setNotice(''); setError('');
      }}><Icon name="send" size={16}/>折一艘心愿船</button>
    </footer>
  </section>;
}
