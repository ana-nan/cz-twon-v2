import { useCallback, useRef, useState } from 'react';

export type PlazaBroadcastInput = {
  author: string;
  kind: 'message' | 'emote';
  text: string;
};

export type PlazaMessage = PlazaBroadcastInput & {
  id: string;
  createdAt: number;
};

const MAX_MESSAGES = 24;

/** This session's actual plaza messages, with the newest event first. */
export function usePlazaBroadcast() {
  const [messages, setMessages] = useState<PlazaMessage[]>([]);
  const sequence = useRef(0);

  const publish = useCallback((event: PlazaBroadcastInput) => {
    const text = event.text.trim();
    const author = event.author.trim();
    if (!text || !author) return;

    const createdAt = Date.now();
    const message: PlazaMessage = {
      ...event,
      author,
      text,
      createdAt,
      id: `plaza-${createdAt}-${++sequence.current}`,
    };
    setMessages(current => [message, ...current].slice(0, MAX_MESSAGES));
  }, []);

  return { messages, publish };
}
