import { asset } from '../data/town';
import './scene-wordmark.css';

const lettering = { '活动岛': 'activity', '许愿池': 'wish', '创智圈': 'circle' } as const;

/** Illustrated lettering uses the same rounded forms as the original town logo. */
export function SceneWordmark({ text }: { text: '活动岛' | '许愿池' | '创智圈' }) {
  return <span className="scene-wordmark" aria-hidden="true"><img
    src={asset(`ui/scene-signs/wordmark-${lettering[text]}.png`)} alt="" draggable={false}/></span>;
}
