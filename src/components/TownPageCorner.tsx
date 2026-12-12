import { useId } from 'react';
import { Icon } from './Icon';
import { asset, neighbors } from '../data/town';

export function TownPageCorner({ night, onEnter }: { night: boolean; onEnter: () => void }) {
  const id = useId();
  const status = night ? '夜晚' : '白天';
  const presence = `${neighbors.length + 1} 人在广场`;
  const guardian = asset('guardian/classic.png');
  // Keep body, arm and the fixed shoulder overlap behind the same paper edge.
  const arm = 'M176 699C171 674 191 660 215 666L238 680C232 653 261 650 277 671L299 697C342 697 386 720 418 746L407 805L385 836C321 842 271 811 245 792C205 773 181 741 176 699Z';
  return <button type="button" className="community-town-entry" onClick={onEnter} aria-label="去小镇" aria-describedby={id} title={`${status} · ${presence}（你和 ${neighbors.length} 位模拟居民）`}>
    <span className="paper-corner-label">
      <small id={id}><Icon name={night ? 'moon' : 'sun'} size={14}/>{presence}</small>
      <span>去小镇逛逛 <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none">
        <path d="M4 18C12 18 12 7 20 6m-6-2 6 2-2 6" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
      </svg></span>
    </span>
    <svg className="paper-corner-art" aria-hidden="true" width="440" height="190" viewBox="0 0 440 190" fill="none">
      <defs>
        <clipPath id={`${id}-view`}><path d="M36 0H440V185C393 180 342 163 298 133C224 78 133 28 36 0Z"/></clipPath>
        <clipPath id={`${id}-arm`} clipPathUnits="userSpaceOnUse"><path d={arm}/></clipPath>
        <clipPath id={`${id}-shoulder`} clipPathUnits="userSpaceOnUse"><ellipse cx="406" cy="779" rx="37" ry="50"/></clipPath>
        <mask id={`${id}-body`} maskUnits="userSpaceOnUse" x="0" y="0" width="1254" height="1254">
          <rect width="1254" height="1254" fill="white"/><path d={arm} fill="black"/>
        </mask>
        <linearGradient id={`${id}-paper`} x1="190" y1="157" x2="280" y2="100" gradientUnits="userSpaceOnUse">
          <stop stopColor="#d5d0c4"/><stop offset=".18" stopColor="#fffdf7"/><stop offset=".65" stopColor="#f7f5ef"/><stop offset=".9" stopColor="#e7e5dd"/><stop offset="1" stopColor="#c5c7c1"/>
        </linearGradient>
      </defs>
      <g clipPath={`url(#${id}-view)`}>
        <path d="M0 0H440V190H0Z" fill={night ? '#243c64' : '#9fcee0'}/>
        <image className="paper-corner-town" href={asset(`plaza-island-pool-${night ? 'night' : 'day'}.jpg`)} x="-25" y="-10" width="490" height="275" preserveAspectRatio="xMidYMid slice"/>
        <svg x="250" y="2" width="210" height="210" viewBox="0 0 1254 1254" overflow="visible">
          <g className="paper-corner-character">
            <image href={guardian} width="1254" height="1254" mask={`url(#${id}-body)`}/>
            <g className="paper-corner-hand"><image href={guardian} width="1254" height="1254" clipPath={`url(#${id}-arm)`}/></g>
            <image href={guardian} width="1254" height="1254" clipPath={`url(#${id}-shoulder)`}/>
          </g>
        </svg>
      </g>
      <g className="paper-corner-fold">
        <path d="M36 0C133 28 224 78 298 133C342 163 393 180 440 185C367 198 284 188 205 155C188 92 119 27 36 0Z" fill={`url(#${id}-paper)`}/>
        <path d="M205 155C284 188 367 198 440 185" stroke="#b9b6aa" strokeOpacity=".45" strokeWidth="1"/>
        <g stroke="#7c8387" strokeOpacity=".16" strokeWidth="2" transform="translate(46 -8) rotate(28 196 150)">
          <path d="M174 131h37m-33 10h45m-40 10h26m7 0h16m-45 10h56m-50 10h38"/>
        </g>
      </g>
      <g className="paper-corner-wave-marks" stroke="#657d98" strokeWidth="2.2" strokeLinecap="round">
        <path d="M278 99l-5-4m4 13h-6m15-16-2-6"/>
      </g>
    </svg>
  </button>;
}
