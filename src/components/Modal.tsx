import { useId, useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { circleTheme } from '../data/circleTheme';
import { Icon } from './Icon';

export function Modal({ title, kicker, onClose, children, wide, drawer, circle = true }: { title: string; kicker?: string; onClose: () => void; children: ReactNode; wide?: boolean; drawer?: boolean; circle?: boolean }) {
  const titleId = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { const element = dialog.current!; element.showModal(); return () => element.close(); }, []);
  return <dialog className={`town-dialog ${circle ? 'circle-dialog' : ''} ${wide ? 'wide' : ''} ${drawer ? 'daily-drawer' : ''}`} ref={dialog} style={circle ? circleTheme as CSSProperties : undefined} onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === dialog.current) { const rect = dialog.current.getBoundingClientRect(); if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) onClose(); } }} aria-labelledby={titleId}>
    <div className="dialog-heading">{kicker && <span className="small-eyebrow">{kicker}</span>}<button className="icon-button" onClick={onClose} aria-label="关闭窗口"><Icon name="close" size={20}/></button><h2 id={titleId}>{title}</h2></div>
    {drawer ? <div className="daily-sheet-body">{children}</div> : children}
  </dialog>;
}
