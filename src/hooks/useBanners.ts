import { beijingTime } from '../data/townTime';
import { useEffect, useMemo, useState } from 'react';
import { bannerStatus, initialBanners, type Banner } from '../data/banners';

const key = 'chuangzhi-banners-v1';

function readBanners(): Banner[] {
  const raw = localStorage.getItem(key);
  if (raw === null) return initialBanners;
  const list: unknown = JSON.parse(raw);
  if (!Array.isArray(list) || !list.every(item => item && typeof item.id === 'string' &&
    ['title','summary','image','link','starts','ends'].every(field => typeof item[field] === 'string') &&
    ['post','url'].includes(item.target) && ['draft','published','withdrawn'].includes(item.state))) {
    throw new Error('Invalid banner configuration');
  }
  return list;
}

export function useBanners() {
  const [items, setItems] = useState(() => { try { return readBanners(); } catch { return initialBanners; } });
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key !== key && event.key !== null) return;
      try { setItems(readBanners()); setNow(Date.now()); } catch { /* Keep the last valid list. */ }
    };
    window.addEventListener('storage', sync);
    return () => window.removeEventListener('storage', sync);
  }, []);
  useEffect(() => {
    const refresh = () => setNow(Date.now());
    const boundaries = items.filter(b => b.state === 'published')
      .flatMap(b => [beijingTime(b.starts), beijingTime(b.ends)]).filter(t => t > now);
    const timer = boundaries.length ? window.setTimeout(refresh, Math.min(2147483647, Math.max(1, Math.min(...boundaries) - Date.now()))) : undefined;
    document.addEventListener('visibilitychange', refresh);
    window.addEventListener('focus', refresh);
    return () => { clearTimeout(timer); document.removeEventListener('visibilitychange', refresh); window.removeEventListener('focus', refresh); };
  }, [items, now]);
  const active = useMemo(() => items.filter(b => bannerStatus(b, now) === '展示中'), [items, now]);
  const update = (change: (current: Banner[]) => Banner[]) => {
    const next = change(readBanners());
    localStorage.setItem(key, JSON.stringify(next));
    setItems(next);
    setNow(Date.now());
  };
  return { items, active, now, update };
}
