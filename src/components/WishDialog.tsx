import { useState } from 'react';
import type { ExpectWhenId, Wish, WishCategoryId } from '../data/wishes';
import type { AnonymousIdentity } from '../data/anonymousIdentity';
import { WishPool } from './WishPool';
import { WishComposer } from './WishComposer';

// The wishing-pool dialog: a wall of wish cards plus the wish form, behind two tabs.
type Props = { wishes: Wish[]; onSubmit: (title: string, detail: string, category: WishCategoryId, expect: ExpectWhenId, anonymousIdentity?: AnonymousIdentity) => void; onOpenWish: (id: string) => void; onPlusWish: (id: string) => void };
export function WishDialog({ wishes, onSubmit, onOpenWish, onPlusWish }: Props) {
  const [tab, setTab] = useState<'wall' | 'compose'>('wall');
  const [fresh, setFresh] = useState(false);
  return <div className="wish-dialog">
    <div className="wish-dialog-tabs" role="tablist" aria-label="许愿池视图">
      <button type="button" role="tab" aria-selected={tab === 'wall'} onClick={() => setTab('wall')}>🫧 愿望墙</button>
      <button type="button" role="tab" aria-selected={tab === 'compose'} onClick={() => setTab('compose')}>✦ 许个愿</button>
    </div>
    {tab === 'wall'
      ? <WishPool key={fresh ? 'fresh' : 'wall'} initialSort={fresh ? 'new' : 'hot'} wishes={wishes} onOpenWish={onOpenWish} onCompose={() => setTab('compose')} onPlusWish={onPlusWish}/>
      : <WishComposer onSubmit={(...args) => { onSubmit(...args); setFresh(true); setTab('wall'); }}/>}
  </div>;
}
