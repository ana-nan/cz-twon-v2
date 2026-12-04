import { Icon } from './Icon';
import './community-admin.css';

export function CommunityModeSwitch({ isAdmin, onToggle }: { isAdmin: boolean; onToggle: () => void }) {
  return <button type="button" className={'community-mode-switch' + (isAdmin ? ' is-admin' : '')}
    aria-label={isAdmin ? '切换到用户视图' : '切换到管理员视图'} onClick={onToggle}>
    <Icon name={isAdmin ? 'settings' : 'people'} size={18}/>
    <span><small>演示视图</small><strong>{isAdmin ? '管理员视图' : '用户视图'}</strong></span>
    <span className="community-mode-action">切换<Icon name="chevron" size={13}/></span>
  </button>;
}
