import { useEffect, useState } from 'react';

const bookmarkKey = 'chuangzhi-daily-bookmarks-v1';
function readBookmarks(): string[] {
  try { const value: unknown = JSON.parse(localStorage.getItem(bookmarkKey) ?? '[]'); return Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string') : []; } catch { return []; }
}
export function useBookmarks() {
  const [bookmarks, setBookmarks] = useState(readBookmarks);
  const [storageError, setStorageError] = useState(false);
  useEffect(() => { try { localStorage.setItem(bookmarkKey, JSON.stringify(bookmarks)); setStorageError(false); } catch { setStorageError(true); } }, [bookmarks]);
  const toggle = (id: string) => setBookmarks(current => current.includes(id) ? current.filter(item => item !== id) : [...current,id]);
  return { bookmarks, toggle, storageError };
}
