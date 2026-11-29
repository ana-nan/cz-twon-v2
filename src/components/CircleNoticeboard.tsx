import { asset } from '../data/town';
import type { WorldStyle } from '../data/worldStyle';
import './circle-noticeboard.css';

export function CircleNoticeboard({ worldStyle, onOpen }: { worldStyle: WorldStyle; onOpen: () => void }) {
  const image = worldStyle === 'pixel' ? 'pixel/poster-kiosk.png' : 'landmarks/poster-kiosk.png';
  return <button type="button" className="circle-noticeboard" onClick={onOpen} aria-label="创智圈板报：查看讨论与分享">
    <img src={asset(image)} alt="" draggable={false}/>
    <span className="circle-noticeboard-name" aria-hidden="true">创智圈</span>
  </button>;
}
