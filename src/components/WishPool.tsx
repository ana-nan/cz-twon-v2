import { useMemo, useState } from 'react';
import { wishCategories, wishCategoryOf, wishStatusMeta, type Wish, type WishCategoryId, type WishStatus } from '../data/wishes';
import { asset } from '../data/town';
import { AnonymousAvatar } from './AnonymousIdentityPicker';
import { Icon } from './Icon';

type StatusFilter = 'all' | WishStatus;
type SortKey = 'hot' | 'new';
type Props = { wishes: Wish[]; initialSort?: SortKey; onOpenWish: (id: string) => void; onCompose: () => void; onPlusWish: (id: string) => void };

export function WishPool({ wishes, initialSort = 'hot', onOpenWish, onCompose, onPlusWish }: Props) {
  const [category, setCategory] = useState<'all' | WishCategoryId>('all');
  const [status, setStatus] = useState<StatusFilter>('all');
  const [sort, setSort] = useState<SortKey>(initialSort);
  const entries = useMemo(() => {
    const filtered = wishes.filter(wish => (category === 'all' || wish.category === category) && (status === 'all' || wish.status === status));
    return filtered.sort((a, b) => sort === 'hot' ? (b.plusOnes - a.plusOnes) || (b.comments.length - a.comments.length) : b.createdAt - a.createdAt);
  }, [wishes, category, status, sort]);
  const countOf = (id: 'all' | WishCategoryId) => id === 'all' ? wishes.length : wishes.filter(wish => wish.category === id).length;
  return <div className="wish-pool">
    <div className="wish-pool-head">
      <p>许下一个想要的活动，等它被点亮。看到同愿的也可以 <b>+1</b>，让负责的老师听见大家的心意。</p>
      <button className="wish-compose-cta" onClick={onCompose}>✦ 我要许愿</button>
    </div>
    <div className="wish-filters" aria-label="愿望筛选">
      <div className="wish-filter-chips">
        <button type="button" aria-pressed={category === 'all'} onClick={() => setCategory('all')}>全部 <small>{countOf('all')}</small></button>
        {wishCategories.map(item => <button key={item.id} type="button" aria-pressed={category === item.id} title={item.hint} onClick={() => setCategory(item.id)}><i style={{ background: item.color }} aria-hidden="true"/>{item.name} <small>{countOf(item.id)}</small></button>)}
      </div>
      <div className="wish-filter-meta">
        <label>状态 <select value={status} onChange={event => setStatus(event.target.value as StatusFilter)}><option value="all">全部</option>{(Object.keys(wishStatusMeta) as WishStatus[]).map(id => <option key={id} value={id}>{wishStatusMeta[id].name}</option>)}</select></label>
        <div className="wish-sort" role="group" aria-label="排序方式">{(['hot', 'new'] as SortKey[]).map(key => <button key={key} type="button" aria-pressed={sort === key} onClick={() => setSort(key)}>{key === 'hot' ? '最热' : '最新'}</button>)}</div>
      </div>
    </div>
    <div className="wish-wall">
      {entries.map(wish => <WishCard key={wish.id} wish={wish} onOpen={onOpenWish} onPlus={onPlusWish}/>)}
      {!entries.length && <p className="wish-empty quiet-text">这个筛选下还没有愿望，换个类别看看，或者许下第一个。</p>}
    </div>
  </div>;
}

function WishCard({ wish, onOpen, onPlus }: { wish: Wish; onOpen: (id: string) => void; onPlus: (id: string) => void }) {
  const category = wishCategoryOf(wish.category);
  return <article className={`wish-card${wish.status === 'fulfilled' ? ' is-lit' : ''}`}>
    <button type="button" className="wish-card-main" onClick={() => onOpen(wish.id)} aria-label={`查看愿望：${wish.title}`}>
      <header><i className="wish-card-dot" style={{ background: category.color }} aria-hidden="true"/><span>{category.name}</span><b className={`wish-card-status is-${wish.status}`}>{wish.status === 'fulfilled' ? '✨ ' : ''}{wishStatusMeta[wish.status].name}</b></header>
      <h4>{wish.title}</h4>
      <p>{wish.detail}</p>
      <footer>
        <span className="wish-card-author">{wish.anonymousIdentity ? <AnonymousAvatar identity={wish.anonymousIdentity}/> : <img src={wish.customAvatar ?? asset(`characters/${wish.avatar ?? 'player'}.png`)} alt=""/>}{wish.author}{wish.anonymousIdentity ? '（匿名）' : ''}</span>
        <span className="wish-card-time">{wish.time}</span>
      </footer>
    </button>
    <div className="wish-card-actions">
      <button className="wish-plus-button" aria-pressed={wish.plusByMe} disabled={wish.status === 'fulfilled'} onClick={event => { event.stopPropagation(); onPlus(wish.id); }}>+1<small>{wish.plusOnes}</small></button>
      <span className="wish-card-comments" aria-label={`${wish.comments.length} 条留言`}><Icon name="chat" size={14}/>{wish.comments.length}</span>
    </div>
  </article>;
}
