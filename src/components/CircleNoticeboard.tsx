import { asset } from '../data/town';
import { SceneWordmark } from './SceneWordmark';
import './circle-noticeboard.css';

export function TalkWordmark({ width }: { width: number | string }) {
  return <svg width={width} viewBox="0 0 500 114" aria-hidden="true" focusable="false" style={{display:'block'}}>
    <text x="250" y="86" textAnchor="middle" fontFamily="PingFang SC, Microsoft YaHei, sans-serif"
      fontSize="92" fontWeight="900" letterSpacing="3" fill="#fff6de" stroke="#102350"
      strokeWidth="13" strokeLinejoin="round" paintOrder="stroke">大咖面对面</text>
  </svg>;
}

export function CircleNoticeboard({ onOpen, guest = false }: { onOpen: () => void; guest?: boolean }) {
  return <button type="button" className="circle-noticeboard" onClick={onOpen} aria-label={guest?'大咖面对面：查看场次':'创智圈板报：查看讨论与分享'}>
    <img src={asset('landmarks/poster-kiosk.png')} alt="" draggable={false}/>
    <span className="circle-noticeboard-name" aria-hidden="true">{guest?<TalkWordmark width={88}/>:<SceneWordmark text="创智圈"/>}</span>
  </button>;
}
