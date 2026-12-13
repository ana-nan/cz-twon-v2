import { Moderation } from './Moderation';
import { PlazaLog } from './PlazaLog';
import { useContext, useState, type CSSProperties } from 'react';
import { circleTheme } from '../data/circleTheme';
import { outfits, type Outfit } from '../data/town';
import { Icon } from './Icon';
import { OutfitPortrait } from './OutfitPortrait';

type Props = { outfit: Outfit; onWardrobe: () => void; onMessage: (text: string) => void };
export function PlayerDock({ outfit, onWardrobe, onMessage }: Props) {
  const blocked=useContext(Moderation)?.blocked;
  const [message, setMessage] = useState('');
  const outfitName = outfits.find(item => item.id === outfit)?.name ?? '我的小龙';
  return <div className="player-dock" style={circleTheme as CSSProperties}>
    <div className="player-customization">
      <button type="button" className="player-portrait" data-outfit={outfit} onClick={onWardrobe} aria-label={`换装，当前装扮：${outfitName}`}>
        <span className="portrait-art"><OutfitPortrait outfit={outfit}/></span>
        <span className="more-outfits" aria-hidden="true"><Icon name="plus" size={16}/></span>
        <span className="portrait-switch-label" aria-hidden="true">换装</span>
      </button>
    </div>
    <PlazaLog town/>
    <form className="chat-input" onSubmit={event => { event.preventDefault(); if (!blocked && message.trim()) { onMessage(message.trim()); setMessage(''); } }}><Icon name="chat" size={18}/><input disabled={!!blocked} title={blocked} value={message} maxLength={60} onChange={event => setMessage(event.target.value)} placeholder={blocked||"和广场上的小伙伴说句话…"} aria-label="广场聊天"/><button disabled={!!blocked||!message.trim()} aria-label="发送广场消息"><Icon name="send" size={19}/></button></form>
  </div>;
}
