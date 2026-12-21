import { useActivities, type FeishuAction } from '../hooks/useActivities';
import { Icon } from './Icon';

export function FeishuActivityAction({action,className}:{action:FeishuAction;className?:string}) {
  const {person,previewFeishu}=useActivities();
  if (person==='guest') return null;
  return <button type="button" className={className} onClick={()=>previewFeishu(action)}
    title={'前往飞书'+action+'（仅演示）'}>
    去飞书{action}<Icon name="arrow" size={16} style={{transform:'rotate(-45deg)'}}/>
  </button>;
}
