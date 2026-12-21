import { useEffect, useState } from 'react';
import { postHref, publishSharedPost } from '../data/postSharing';
import type { Post } from '../data/town';
import { Icon } from './Icon';

const shareMessages = {
  idle:'', manual:'', publishing:'正在生成链接…', copied:'链接已复制', error:'转发失败，请稍后重试',
};

export function PostShare({post}:{post:Post}) {
  const [status,setStatus] = useState<keyof typeof shareMessages>('idle');
  const link = postHref(post.id);
  const activity = post.category==='heart';
  useEffect(() => {
    if (status !== 'copied' && status !== 'error') return;
    const timer = window.setTimeout(() => setStatus('idle'), 2600);
    return () => clearTimeout(timer);
  }, [status]);

  async function copyLink() {
    setStatus('publishing');
    // Activities use the local activity record. Copying a link never publishes one.
    if (post.owned && !activity) {
      try { await publishSharedPost(post); }
      catch { setStatus('error'); return; }
    }
    try {
      await navigator.clipboard.writeText(link);
      setStatus('copied');
    } catch {
      setStatus('manual');
    }
  }

  return <>
    <span className={activity?'feed-share activity-share':'feed-share'}>
      <button type="button" className={activity?'discussion-save':undefined}
        title={activity?'复制活动链接':'复制动态链接'} disabled={status==='publishing'} onClick={copyLink}>
        <Icon name="share" size={17}/>{activity?'复制活动链接':'转发'}
      </button>
      <span role="status">{activity && post.owned && status==='copied' ? '链接已复制，仅本机可用' : shareMessages[status]}</span>
    </span>
    {status==='manual' && <div className="feed-link-message">
      <label>请手动复制链接<input readOnly autoFocus value={link}
        onFocus={event=>event.currentTarget.select()} onClick={event=>event.currentTarget.select()}/></label>
      <button type="button" aria-label="关闭链接" onClick={()=>setStatus('idle')}><Icon name="close" size={16}/></button>
    </div>}
  </>;
}
