import { beijingTime } from '../data/townTime';
import { useEffect, useMemo, useRef, useState } from 'react';
import { bannerStatus, initialBanners, type Banner } from '../data/banners';

const legacyKey = 'chuangzhi-banners-v1';
const dbName = 'chuangzhi-banners';
type Change = (current: Banner[]) => Banner[];

function slides(value: unknown): Banner[] {
  if (!Array.isArray(value)) throw new Error('轮播数据格式错误');
  return value.map(item => {
    if (!item || !['id','image','title','summary','starts','ends'].every(k => typeof item[k] === 'string') ||
        !['draft','published','withdrawn'].includes(item.state)) throw new Error('轮播数据格式错误');
    // Older picture-only uploads used their filename as a hidden title.
    const { id, image, title, summary, starts, ends, state } = item;
    return { id, image, title: item.target === 'image' ? '' : title, summary, starts, ends, state };
  });
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open(dbName, 1);
    let migrated: string | null = null;
    open.onupgradeneeded = () => {
      const store = open.result.createObjectStore('carousel');
      try {
        migrated = localStorage.getItem(legacyKey);
        if (migrated !== null) store.put(slides(JSON.parse(migrated)), 'home');
      } catch (error) {
        open.transaction?.abort();
        reject(error);
      }
    };
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      // Release the old quota only after the migration transaction committed.
      try {
        if (migrated !== null && localStorage.getItem(legacyKey) === migrated) localStorage.removeItem(legacyKey);
      } catch { /* The database is already authoritative. */ }
      resolve(open.result);
    };
  });
}

async function transact(change?: Change): Promise<Banner[]> {
  const db = await openDatabase();
  try {
    // A single read/write transaction serializes edits made from different tabs.
    const tx = db.transaction('carousel', change ? 'readwrite' : 'readonly');
    return new Promise((resolve, reject) => {
      const store = tx.objectStore('carousel');
      const read = store.get('home');
      let list: Banner[];
      tx.onabort = () => reject(tx.error ?? new Error('无法保存轮播数据'));
      tx.oncomplete = () => resolve(list);
      read.onsuccess = () => {
        try {
          list = slides(read.result === undefined ? initialBanners : read.result);
          if (change) {
            list = slides(change(list));
            store.put(list, 'home');
          }
        } catch (error) {
          tx.abort();
          reject(error);
        }
      };
    });
  } finally {
    db.close(); // Pending transactions finish before the connection closes.
  }
}

export function useBanners() {
  const [items, setItems] = useState<Banner[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState('');
  const [now, setNow] = useState(Date.now);
  const channel = useRef<BroadcastChannel | null>(null);
  useEffect(() => {
    let disposed = false;
    const sync = async () => {
      try {
        const next = await transact();
        if (disposed) return;
        setItems(next);
        setNow(Date.now());
        setReady(true);
        setError('');
      } catch {
        if (disposed) return;
        setReady(false);
        setError('无法读取本机轮播，请检查浏览器存储设置后刷新。');
      }
    };
    try {
      channel.current = new BroadcastChannel(dbName);
      channel.current.onmessage = sync;
    } catch { window.addEventListener('focus', sync); }
    void sync();
    return () => {
      disposed = true;
      channel.current?.close();
      channel.current = null;
      window.removeEventListener('focus', sync);
    };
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
  const update = async (change: Change) => {
    if (!ready) throw new Error(error || '正在读取轮播');
    const next = await transact(change);
    setItems(next);
    setNow(Date.now());
    channel.current?.postMessage('changed');
  };
  return { items, active, now, update, ready, error };
}
