import type { CSSProperties } from 'react';

const paths = {
  qr: <><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4m-7 0v-2m7-5h.01"/><path d="M6.5 6.5h.01m11 0h.01m-11 11h.01" strokeWidth="2.5"/></>,
  pointer: <path d="m9 9 12 4-5 2 4 4-1.5 1.5-4-4-2 5ZM4 4l2 2M3 11h2m6-8v2M4 17l2-2m9-9 2-2"/>,
  checklist: <path d="m3 6 1.5 1.5L7 4.8m3 1.4h11M3 12l1.5 1.5L7 10.8m3 1.4h11M3 18l1.5 1.5L7 16.8m3 1.4h11"/>,
  preview: <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/></>,
  upload: <path d="M12 16V3m-5 5 5-5 5 5M4 14v5a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-5"/>,
  form: <><rect x="5" y="4" width="14" height="17" rx="2"/><rect x="9" y="2" width="6" height="4" rx="1" fill="white"/><path d="M9 11h6m-6 4h4"/></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18M8 15h2m4 0h2"/></>,
  clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  check: <path d="m4 12 5 5L20 6"/>,
  filter: <path d="M4 7h8m4 0h4M4 17h3m4 0h9M12 4v6M7 14v6"/>,
  ticket: <path d="M3 5h18v5a2 2 0 0 0 0 4v5H3v-5a2 2 0 0 0 0-4ZM15 5v2m0 4v2m0 4v2"/>,

  trash: <path d="M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7"/>,
  home: <><path d="m3 10 9-7 9 7v10H3Z"/><path d="M9 20v-7h6v7"/></>,
  bookmark: <path d="M6 4h12v17l-6-4-6 4Z"/>,
  share: <path d="m14 4 8 7-8 7v-4c-5 0-8 1.5-11 6 0-7 3-11 11-12z"/>,
  poster: <><rect x="3" y="3" width="18" height="18" rx="3"/><circle cx="9" cy="9" r="1.4"/><path d="m4 18 5-5 3 3 4-6 5 7"/></>,
  coffee: <><path d="M3 8h13v5a6.5 6.5 0 0 1-13 0ZM16 8h2a3 3 0 0 1 0 6h-2M3 21h15M7 3v2m4-2v2"/></>,
  mic: <><rect x="9" y="2" width="6" height="13" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4m-4 0h8"/></>,
  heart: <path d="M20.8 4.9a5.3 5.3 0 0 0-7.5 0L12 6.2l-1.3-1.3a5.3 5.3 0 0 0-7.5 7.5L12 21l8.8-8.6a5.3 5.3 0 0 0 0-7.5Z"/>,
  medal: <><circle cx="12" cy="9" r="6.5"/><circle cx="12" cy="9" r="3"/><path d="m7.5 14-2 7 4.5-2 2 2 1.5-5.5M16.5 14l2 7-4-1.8"/></>,
  map: <><path d="m3 5 6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16M15 5v16" /></>,
  chat: <><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5H4l-1 1v-9.5a8.5 8.5 0 0 1 17 0Z"/><path d="M8 9h8M8 13h5"/></>,
  shirt: <path d="m8 3-5 3 3 5 2-1v11h8V10l2 1 3-5-5-3c0 4-8 4-8 0Z"/>,
  bag: <><rect x="5" y="7" width="14" height="15" rx="4"/><path d="M9 7V5a3 3 0 0 1 6 0v2M5 13h14M9 13v3M15 13v3"/></>,
  smile: <><circle cx="12" cy="12" r="9"/><path d="M8 14s1 3 4 3 4-3 4-3M8 8h.01M16 8h.01"/></>,
  send: <><path d="m21 3-7 18-4-7-7-4zM10 14 21 3"/></>,
  sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5 19 19M19 5l-1.5 1.5M6.5 17.5 5 19"/></>,
  moon: <path strokeWidth="1.6" d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>,
  settings: <g strokeWidth="1.6"><path d="M9.5 2.5h5l.5 2.3 1.8 1 2.2-.7 2.5 4.3-1.8 1.6v2l1.8 1.6-2.5 4.3-2.2-.7-1.8 1-.5 2.3h-5L9 19.2l-1.8-1-2.2.7-2.5-4.3L4.3 13v-2L2.5 9.4 5 5.1l2.2.7 1.8-1Z"/><circle cx="12" cy="12" r="3"/></g>,
  arrow: <path d="M4 12h16m-5-5 5 5-5 5"/>,
  close: <path d="m6 6 12 12M6 18 18 6"/>,
  plus: <path d="M12 5v14M5 12h14"/>,
  pin: <><path d="M19 10c0 6-7 11-7 11S5 16 5 10a7 7 0 0 1 14 0Z"/><circle cx="12" cy="10" r="2"/></>,
  book: <><path d="M12 5c-3-2-7-2-10-1v15c3-1 7-1 10 1 3-2 7-2 10-1V4c-3-1-7-1-10 1Zm0 0v15"/></>,
  search: <><circle cx="10" cy="10" r="6"/><path d="m15 15 6 6"/></>,
  chevron: <path d="m9 5 7 7-7 7"/>,
  sparkle: <><path d="m12 3 2.5 6.5L21 12l-6.5 2.5L12 21l-2.5-6.5L3 12l6.5-2.5Z"/><path d="M20 2v4M18 4h4"/></>,
  help: <><circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 2-3 4M12 17h.01"/></>,
  people: <><circle cx="9" cy="8" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M16 5a3 3 0 0 1 0 6M18 15a4 4 0 0 1 3 4v2"/></>,
};
export type IconName = keyof typeof paths;
export function Icon({ name, size = 20, style }: { name: IconName; size?: number; style?: CSSProperties }) {
  return <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" style={style}>{paths[name]}</svg>;
}
