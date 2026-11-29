import type { TextRun } from '../data/postText';
import { useEffect, useRef, useState } from 'react';
import type { Wish } from '../data/wishes';

type Action = { type: 'launch'; id: string; title: string; detail: string; textRuns?:TextRun[] }
  | { type: 'support'; id: string; on: boolean }
  | { type: 'reply'; id: string; replyId: string; text: string; textRuns?:TextRun[] };

const endpoint = import.meta.env.BASE_URL + 'api/wishing-pond';

export function useSharedPond(name: string) {
  const [shared, setShared] = useState<Wish[]>([]);
  const [mode, setMode] = useState<'loading' | 'shared' | 'local' | 'offline'>('loading');
  const [busy, setBusy] = useState(false);
  const serial = useRef(0);
  const writing = useRef(false);
  useEffect(() => {
    let disposed = false;
    async function refresh() {
      if (writing.current) return;
      const request = ++serial.current;
      const current = () => !disposed && request === serial.current;
      try {
        const result = await fetch(endpoint, { cache: 'no-store' });
        if ((result.ok && result.headers.get('content-type')?.includes('text/html')) || result.status === 404) {
          if (current()) setMode('local');
          return;
        }
        if (!result.ok) throw new Error();
        const data: Wish[] = await result.json();
        if (current()) { setShared(data); setMode('shared'); }
      } catch { if (current()) setMode('offline'); }
    }
    void refresh();
    const timer = window.setInterval(refresh, 4000);
    return () => { disposed = true; window.clearInterval(timer); };
  }, []);

  async function act(action: Action) {
    if (writing.current) return false;
    writing.current = true;
    serial.current++;
    setBusy(true);
    try {
      const result = await fetch(endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...action, name }) });
      if (!result.ok) throw new Error();
      setShared(await result.json()); setMode('shared');
      return true;
    } catch { return false; }
    finally { writing.current = false; setBusy(false); }
  }
  return { shared, mode, busy, act };
}
