import type { TextRun } from '../data/postText';
import { normalizeIdentity, readAnonymousIdentity, type AnonymousIdentity } from '../data/anonymousIdentity';
import { useEffect, useState } from 'react';
import { initialWishes, initialWishNotices, wishCategories, wishStatusMeta, type ExpectWhenId, type Wish, type WishCategoryId, type WishComment, type WishNotice } from '../data/wishes';
import type { Outfit } from '../data/town';

const key = 'chuangzhi-wishes-v1';
const noticeKey = 'chuangzhi-wish-notices-v1';
const noticeSeenKey = 'chuangzhi-wish-notices-seen-v1';

const STATUS_IDS = Object.keys(wishStatusMeta);

function validWish(wish: unknown): wish is Wish {
  if (!wish || typeof wish !== 'object') return false;
  const item = wish as Record<string, unknown>;
  return typeof item.id === 'string' && typeof item.title === 'string' && typeof item.detail === 'string' && typeof item.author === 'string' && typeof item.time === 'string'
    && typeof item.createdAt === 'number' && typeof item.category === 'string' && wishCategories.some(category => category.id === item.category)
    && typeof item.expect === 'string' && typeof item.status === 'string' && STATUS_IDS.includes(item.status)
    && (item.status === 'proposed' || (!!item.push && typeof (item.push as Record<string, unknown>).department === 'string'))
    && typeof item.plusOnes === 'number' && Array.isArray(item.comments) && item.comments.every(comment => comment && typeof (comment as WishComment).text === 'string');
}
function readWishes(): Wish[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    if (Array.isArray(data) && data.length && data.every(validWish)) return data;
  } catch { /* A fresh local demo also works when storage is unavailable. */ }
  return structuredClone(initialWishes);
}
function readNotices(): WishNotice[] {
  try {
    const data: unknown = JSON.parse(localStorage.getItem(noticeKey) ?? 'null');
    if (Array.isArray(data) && data.every(notice => notice && typeof notice.id === 'string' && typeof notice.wishId === 'string' && typeof notice.text === 'string')) return data;
  } catch { /* Fall back to the seeded notices. */ }
  return structuredClone(initialWishNotices);
}
function readNoticeSeen(): Record<string, true> {
  try { return JSON.parse(localStorage.getItem(noticeSeenKey) ?? '{}') ?? {}; } catch { return {}; }
}

export function useWishes(profile: { name: string; avatar: Outfit; customAvatar?: string; anonymousIdentity?: AnonymousIdentity } = { name: '我', avatar: 'player' }, canUseAnonymous = false) {
  const [storageError, setStorageError] = useState(false);
  const [wishes, setWishes] = useState<Wish[]>(readWishes);
  useEffect(() => { setWishes(current => { const missing = initialWishes.filter(seed => !current.some(wish => wish.id === seed.id)); return missing.length ? [...missing, ...current] : current; }); }, []);
  useEffect(() => { try { localStorage.setItem(key, JSON.stringify(wishes)); setStorageError(false); } catch { setStorageError(true); } }, [wishes]);

  const addWish = (title: string, detail: string, category: WishCategoryId, expect: ExpectWhenId, anonymousIdentity = profile.anonymousIdentity, textRuns?: TextRun[]) => {
    if (anonymousIdentity && !canUseAnonymous) return;
    const anonymous = anonymousIdentity ? normalizeIdentity(anonymousIdentity) : undefined;
    const wish: Wish = {
      id: crypto.randomUUID(), category, title, detail, textRuns, expect,
      author: anonymous ? anonymous.name : profile.name,
      avatar: anonymous ? 'player' : profile.avatar,
      customAvatar: anonymous ? undefined : profile.customAvatar,
      anonymousIdentity: anonymous,
      createdAt: Date.now(), time: '刚刚',
      status: 'proposed',
      plusOnes: 0, comments: [],
    };
    setWishes(current => [wish, ...current]);
    return wish.id;
  };
  const togglePlusOne = (id: string) => setWishes(current => current.map(wish => wish.id === id && wish.status !== 'fulfilled' ? { ...wish, plusByMe: !wish.plusByMe, plusOnes: wish.plusOnes + (wish.plusByMe ? -1 : 1) } : wish));
  const commentWish = (id: string, text: string, textRuns?: TextRun[]) => setWishes(current => current.map(wish => {
    if (wish.id !== id || ((wish.anonymousIdentity || profile.anonymousIdentity) && !canUseAnonymous)) return wish;
    const anonymous = profile.anonymousIdentity ?? (wish.anonymousIdentity ? readAnonymousIdentity() : undefined);
    const comment: WishComment = { id: crypto.randomUUID(), text, textRuns, author: anonymous ? anonymous.name : profile.name, avatar: anonymous ? undefined : profile.avatar, customAvatar: anonymous ? undefined : profile.customAvatar, anonymousIdentity: anonymous, time: '刚刚' };
    return { ...wish, comments: [...wish.comments, comment] };
  }));
  return { wishes, addWish, togglePlusOne, commentWish, storageError };
}

export function useWishNotices() {
  const [notices, setNotices] = useState<WishNotice[]>(readNotices);
  const [seen, setSeen] = useState<Record<string, true>>(readNoticeSeen);
  useEffect(() => { setNotices(current => { const missing = initialWishNotices.filter(seed => !current.some(notice => notice.id === seed.id)); return missing.length ? [...current, ...missing] : current; }); }, []);
  useEffect(() => { try { localStorage.setItem(noticeSeenKey, JSON.stringify(seen)); } catch { /* Badges simply come back next visit. */ } }, [seen]);
  const unread = notices.filter(notice => !seen[notice.id]);
  const markAllSeen = () => setSeen(current => ({ ...current, ...Object.fromEntries(notices.map(notice => [notice.id, true as const])) }));
  return { notices, unread, markAllSeen };
}
