import { useId, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { asset } from '../data/town';
import { TalkWordmark } from './CircleNoticeboard';

type Props = { onEnter: () => void; guest?: boolean };
type PeelGesture = { pointerId: number; x: number; y: number; moved: boolean };
const OPEN_DISTANCE = 65;
const DRAG_SLOP = 8;
const paperEdge = 'M0 38C20 82 43 126 84 150C123 170 155 176 192 194C240 220 276 250 320 260';

export function TownCommunityCorner({ onEnter, guest = false }: Props) {
  const id = useId();
  const gesture = useRef<PeelGesture | null>(null);
  const suppressPointerClick = useRef(false);
  const entered = useRef(false);
  const [progress, setProgress] = useState(0);
  const [dragging, setDragging] = useState(false);

  const enter = () => {
    if (entered.current) return;
    entered.current = true;
    onEnter();
  };
  const distance = (event: PointerEvent<HTMLButtonElement>, start: PeelGesture) => {
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    start.moved ||= Math.hypot(dx, dy) > DRAG_SLOP;
    // Allow a little drift when pulling straight up or to the right.
    if (dx < -DRAG_SLOP || dy > DRAG_SLOP) return 0;
    return Math.max(0, (dx - dy) / Math.SQRT2);
  };
  const resetGesture = (element: HTMLButtonElement, pointerId: number) => {
    gesture.current = null;
    // Keep the lifted edge in the snapshot until the new page takes over.
    if (!entered.current) {
      setDragging(false);
      setProgress(0);
    }
    if (element.hasPointerCapture(pointerId)) element.releasePointerCapture(pointerId);
  };
  const cancelGesture = (event: PointerEvent<HTMLButtonElement>) => {
    if (gesture.current?.pointerId !== event.pointerId) return;
    suppressPointerClick.current = true;
    resetGesture(event.currentTarget, event.pointerId);
  };

  return <button type="button" className={`town-community-corner${dragging ? ' is-dragging' : ''}`}
    aria-label={guest?'大咖面对面':'校园新鲜事'}
    style={{ '--peel-progress': progress, touchAction: 'none' } as CSSProperties}
    onPointerDown={event => {
      if (event.button !== 0 || !event.isPrimary || entered.current) return;
      event.stopPropagation();
      suppressPointerClick.current = false;
      gesture.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, moved: false };
      event.currentTarget.setPointerCapture(event.pointerId);
      setDragging(true);
    }}
    onPointerMove={event => {
      const start = gesture.current;
      if (!start || start.pointerId !== event.pointerId) return;
      event.stopPropagation();
      setProgress(Math.min(1, distance(event, start) / OPEN_DISTANCE));
    }}
    onPointerUp={event => {
      const start = gesture.current;
      if (!start || start.pointerId !== event.pointerId) return;
      event.stopPropagation();
      const shouldOpen = distance(event, start) >= OPEN_DISTANCE;
      // Browsers dispatch a click after pointerup, including after a drag.
      // A cancelled/short drag must return home without becoming a tap.
      suppressPointerClick.current = start.moved;
      if (shouldOpen) enter();
      resetGesture(event.currentTarget, event.pointerId);
    }}
    onPointerCancel={cancelGesture}
    onLostPointerCapture={cancelGesture}
    onClick={event => {
      event.stopPropagation();
      if (event.detail !== 0 && suppressPointerClick.current) {
        event.preventDefault();
        suppressPointerClick.current = false;
        return;
      }
      enter();
    }}>
    <span className="community-corner-surface" aria-hidden="true">
      <svg className="community-corner-paper" viewBox="0 0 320 260" preserveAspectRatio="none" fill="none" aria-hidden="true" focusable="false">
        <defs>
          <linearGradient id={`${id}-sheet`} x1="43" y1="250" x2="90" y2="158" gradientUnits="userSpaceOnUse">
            <stop stopColor="#fffaf0"/><stop offset=".66" stopColor="#fffdf6"/><stop offset="1" stopColor="#d5cbb7"/>
          </linearGradient>
          <linearGradient id={`${id}-curl`} x1="105" y1="184" x2="120" y2="157" gradientUnits="userSpaceOnUse">
            <stop stopColor="#bfb5a6"/><stop offset=".28" stopColor="#f7f0df"/><stop offset=".62" stopColor="white"/><stop offset="1" stopColor="#ede4cf"/>
          </linearGradient>
        </defs>
        <path className="community-corner-sheet" d={`${paperEdge}H0Z`} fill={`url(#${id}-sheet)`}/>
        <path d="M173 229v31M184 233h28m-28 6h44m-44 6h61m-61 6h40" stroke="#887556" strokeOpacity=".2" strokeWidth="1.5"/>
        <path d={`${paperEdge}C250 251 206 229 165 209C127 191 98 180 73 159C35 124 28 77 0 38Z`} fill={`url(#${id}-curl)`}/>
        <path className="community-corner-edge" d={paperEdge} stroke="white" strokeWidth="1.5"/>
      </svg>
      <span className="community-corner-dragon">
        <img src={asset('community/corner-dragon.png')} alt="" draggable={false}/>
        <svg className="community-corner-rays" viewBox="0 0 44 44" fill="none" strokeLinecap="round" strokeWidth="5">
          <path d="M7 15 11 4M17 23l16-12M23 34l13-1" stroke="#fff1a5"/>
        </svg>
      </span>
    </span>
    <span className="community-corner-copy" aria-hidden="true">
      {guest ? <TalkWordmark width="84%"/> : <img src={asset('community/community-title.svg')} alt="" draggable={false}/>}
      <svg className="community-corner-hint" viewBox="0 0 46 42" strokeLinejoin="round" strokeWidth="3.5" fill="#ffcb62" stroke="#102350">
        <path d="M4 35Q21 30 24 16L16 14Q13 13 16 11L37 4Q41 3 41 7L40 27Q40 31 37 29L32 23Q22 38 5 38Q1 38 4 35Z"/>
        <path d="M25 12 36 9" stroke="#fff4c1" strokeWidth="3" strokeLinecap="round"/>
      </svg>
    </span>
  </button>;
}
