import { asset } from '../data/town';
import { SceneWordmark } from './SceneWordmark';
import './circle-noticeboard.css';

export function CircleNoticeboard({ onOpen }: { onOpen: () => void }) {
  return <button type="button" className="circle-noticeboard" onClick={onOpen} aria-label="创智圈板报：查看讨论与分享">
    <img src={asset('landmarks/poster-kiosk.png')} alt="" draggable={false}/>
    <span className="circle-noticeboard-name" aria-hidden="true"><SceneWordmark text="创智圈"/></span>
  </button>;
}
