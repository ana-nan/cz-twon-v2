import { type Outfit, type Point } from '../data/town';

import { characterArt } from '../data/characterArt';
import { SCENE_CHARACTER_HEIGHT, SCENE_CHARACTER_WIDTH_RATIO } from '../data/characterScale';

type Props = { name: string; outfit: Outfit; position: Point; player?: boolean; walking?: boolean; left?: boolean; bubble?: string; bubbleOffset?: number; gesture?: 'idle' | 'wave' | 'celebrate' | 'look'; onClick?: () => void };
export function Character({ name, outfit, position, player, walking, left, bubble, bubbleOffset = 0, gesture = 'idle', onClick }: Props) {
  const height = SCENE_CHARACTER_HEIGHT;
  return <button type="button" className={`character ${player ? 'is-player' : ''} ${walking ? 'is-walking' : ''} gesture-${gesture}`} style={{ left: 0, top: 0, translate: `${position.x}px ${position.y}px`, width: height * SCENE_CHARACTER_WIDTH_RATIO, height, zIndex: Math.round(position.y) }} onClick={event => { event.stopPropagation(); onClick?.(); }} aria-label={player ? '我的小龙' : `和${name}打招呼`}>
    {player && <span className="player-ring" />}
    <span className="character-shadow"/>
    <span className="character-direction" style={{ transform: left ? 'scaleX(-1)' : undefined }}><img className="character-art" src={characterArt(outfit)} alt="" draggable={false} /></span>
    <span className="character-name">{player && <i />} {name}</span>
    {bubble && <span className="speech-bubble" style={bubbleOffset ? { translate: `${Math.max(-60, Math.min(60, bubbleOffset))}px 0` } : undefined}>{bubble}</span>}
  </button>;
}
