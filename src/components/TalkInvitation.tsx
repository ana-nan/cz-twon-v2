import { useState } from 'react';
import type { ExpertTalk } from '../data/expertTalks';
import { isDemoCode } from '../data/talkInvites';
import { Icon } from './Icon';

export type Invitation = {talk:ExpertTalk;code:string};
export function TalkInvitation({talk,code}:{talk:ExpertTalk;code:string}) {
  const entry=new URL(window.location.pathname,window.location.origin);
  entry.searchParams.set('guest','1');
  const local=isDemoCode(code);
  const [notice,setNotice]=useState('');
  async function copy(text:string) {
    try { await navigator.clipboard.writeText(text);setNotice('已复制'); }
    catch { setNotice('请手动复制下方链接和邀请码'); }
  }
  return <section className="invitation-slip" aria-label="本场邀请">
    <div><span>邀请码</span><code>{code}</code><button type="button" onClick={()=>copy(code)}>复制邀请码</button></div>
    <div><a href={entry.href} target="_blank" rel="noopener noreferrer">打开嘉宾入口 <Icon name="arrow" size={14}/></a>
      <button type="button" onClick={()=>copy(talk.title+'\n嘉宾入口 '+entry.href+'\n邀请码 '+code)}>复制邀请信息</button>
      <span role="status">{notice}</span>
    </div>
    {notice.startsWith('请') && <code>{entry.href}</code>}
    <small>{local?'本机演示，请在同一浏览器中打开嘉宾入口。':''}邀请码仅限本场使用，场次结束后自动失效。</small>
  </section>;
}
