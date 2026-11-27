import { useEffect, useRef, useState } from 'react';
import type { WishNotice } from '../data/wishes';

// Header bell for wish notices (e.g. "your wish was lit"). Opening the panel
// snapshots the unread ones for highlighting, then marks everything seen.
export function WishNotices({ notices, unread, onMarkAllSeen }: { notices: WishNotice[]; unread: WishNotice[]; onMarkAllSeen: () => void }) {
  const [open, setOpen] = useState(false);
  const [freshIds, setFreshIds] = useState<ReadonlySet<string>>(new Set());
  const wrap = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (event: PointerEvent) => { if (!wrap.current?.contains(event.target as Node)) setOpen(false); };
    const key = (event: KeyboardEvent) => { if (event.key === 'Escape') { setOpen(false); (wrap.current?.querySelector('button') as HTMLElement)?.focus(); } };
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', key); };
  }, [open]);
  return <div className="wish-bell" ref={wrap}>
    <button className="scene-settings-button wish-bell-button" aria-label={`愿望通知，${unread.length} 条未读`} aria-expanded={open} title="愿望通知" onClick={() => {
      const next = !open;
      setOpen(next);
      if (next) { setFreshIds(new Set(unread.map(notice => notice.id))); onMarkAllSeen(); }
    }}><span aria-hidden="true">🔔</span>{unread.length > 0 && <b className="wish-bell-count">{unread.length}</b>}</button>
    {open && <div className="wish-bell-panel" role="dialog" aria-label="愿望通知列表">
      <header>愿望通知<small>老师还愿时会自动提醒你</small></header>
      {notices.length ? notices.map(notice => <p key={notice.id} className={freshIds.has(notice.id) ? 'is-fresh' : ''}>{notice.text}<small>{notice.time}</small></p>) : <p className="quiet-text">还没有通知。当你的愿望被点亮时，会在这里告诉你。</p>}
    </div>}
  </div>;
}
