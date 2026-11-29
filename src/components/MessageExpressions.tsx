import { useState } from 'react';
import { stickers, type StickerId } from '../data/discussions';
import { asset } from '../data/town';

const groups = {
  表情: [['😊','微笑'],['😂','笑哭'],['🥹','感动'],['🥰','喜欢'],['🤔','思考'],['😮','惊讶'],['😭','大哭'],['😎','酷'],['🥳','开心'],['🤩','星星眼'],['😅','汗'],['🫡','敬礼'],['🤭','偷笑'],['🥺','拜托'],['😴','困了'],['😌','安心']],
  手势: [['👍','赞'],['👏','鼓掌'],['🙌','太好了'],['🤝','握手'],['🫶','比心'],['👋','挥手'],['✌️','耶'],['💪','加油']],
  庆祝: [['🎉','庆祝'],['❤️','爱心'],['✨','闪闪发光'],['🎂','生日'],['🌱','小芽'],['🐉','小龙'],['💡','灵感'],['🎁','礼物']],
};
export function DragonSticker({id}: {id:StickerId}) {
  if (!Object.hasOwn(stickers,id)) return null;
  const {dragon,label} = stickers[id];
  return <span className={'dragon-sticker sticker-'+id}><img src={asset('characters/'+dragon+'.png')} alt=""/><b>{label}</b></span>;
}
export function MessageExpressions({onEmoji,onSticker}: {onEmoji:(symbol:string)=>void;onSticker:(id:StickerId)=>void}) {
  const [group,setGroup] = useState<keyof typeof groups|'小龙贴纸'>('表情');
  const tabs = [...Object.keys(groups) as (keyof typeof groups)[], '小龙贴纸'] as const;
  return <>
    <div className="expression-tabs" role="group" aria-label="表情分类">{tabs.map(tab=><button type="button" key={tab} aria-pressed={group===tab} onClick={()=>setGroup(tab)}>{tab}</button>)}</div>
    {group==='小龙贴纸' ? <div className="expression-stickers">{(Object.keys(stickers) as StickerId[]).map(id=><button type="button" key={id} onClick={()=>onSticker(id)}><DragonSticker id={id}/></button>)}</div> :
      <div className="expression-grid">{groups[group].map(([symbol,label])=><button type="button" key={symbol} aria-label={label} title={label} onClick={()=>onEmoji(symbol)}>{symbol}</button>)}</div>}
  </>;
}
