import { useEffect, useRef } from 'react';
import type { popularDiscussions } from '../data/discussions';
import type { Post } from '../data/town';
import type { PlazaMessage } from '../hooks/usePlazaBroadcast';
import { Icon } from './Icon';

type Props = {
  administration?: { bannerCount: number; activeBanners: number; onManageBanners: () => void };
  open: boolean;
  onClose: () => void;
  query: string;
  onQuery: (query: string) => void;
  isExpert: boolean;
  onTalkAside: (element:HTMLDivElement | null) => void;
  isActivity: boolean;
  isPond: boolean;
  hot: ReturnType<typeof popularDiscussions>;
  onPost: (post: Post) => void;
  onExpert: () => void;
  onWish: () => void;
  messages: PlazaMessage[];
};

const broadcastTime = new Intl.DateTimeFormat('zh-CN', { hour: '2-digit', minute: '2-digit', hour12: false });

export function CommunitySidebar({ administration, open, onClose, query, onQuery, isExpert, onTalkAside, isActivity, isPond, hot, onPost, onExpert, onWish, messages }: Props) {
  const sidebar = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    sidebar.current?.querySelector<HTMLInputElement>('input')?.focus({ preventScroll: true });
    return () => { if (previous?.isConnected) previous.focus({ preventScroll: true }); };
  }, [open]);

  return <>
    {open && <button type="button" className="community-sidebar-backdrop" tabIndex={-1} aria-label="收起社区侧栏" onClick={onClose}/>}
    <aside ref={sidebar} id="community-sidebar" className={`community-sidebar${open ? ' is-mobile-open' : ''}`} aria-label="社区发现与广场动态"
      onKeyDown={event => {
        if (!open || !window.matchMedia('(max-width: 1179px)').matches) return;
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onClose(); }
        if (event.key !== 'Tab') return;
        const controls = [...(sidebar.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input') ?? [])];
        const first = controls[0], last = controls[controls.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }}>
      <button type="button" className="community-sidebar-close" aria-label="关闭社区侧栏" onClick={onClose}><Icon name="close" size={18}/></button>
      <form className="editorial-search" role="search" onSubmit={event => { event.preventDefault(); onClose(); }}>
        <Icon name="search" size={17}/>
        <input aria-label={isExpert ? '搜索话题、嘉宾或问答' : isPond ? '搜索活动心愿' : isActivity ? '搜索活动岛内容' : '搜索创智圈内容'} value={query} onChange={event => onQuery(event.target.value)} placeholder={isExpert ? '搜索话题、嘉宾或问答' : isPond ? '搜索心愿、内容或作者' : isActivity ? '搜索活动、发起人或地点' : '搜索内容、作者或板块'}/>
        {query && <button type="button" onClick={() => onQuery('')} aria-label="清空搜索"><Icon name="close" size={15}/></button>}
      </form>
      <div className="community-sidebar-content">
        {isExpert && <div ref={onTalkAside}/>}
        {administration && <section className="community-side-card community-admin-card" aria-label="社区运营管理">
          <header><h4>运营管理</h4><small>管理员</small></header>
          <dl className="community-admin-counts"><div><dt>全部 Banner</dt><dd>{administration.bannerCount}</dd></div><div><dt>展示中</dt><dd>{administration.activeBanners}</dd></div></dl>
          <button className="community-side-link" onClick={() => { onClose(); administration.onManageBanners(); }}>管理首页 Banner<Icon name="arrow" size={17}/></button>
          <p className="community-admin-note">管理封面、跳转链接、展示顺序与上下线时间。</p>
        </section>}
        {!isExpert && <>
        <section className="community-side-card" aria-label="热门讨论">
          <header><h4>热门讨论</h4><small>近 7 天</small></header>
          {hot.length ? <ol className="community-hot-list">{hot.map(({ post, replies }, index) =>
            <li key={post.id}><button onClick={() => { onClose(); onPost(post); }}><i aria-hidden="true">{index + 1}</i><span><strong>{post.title}</strong><small>{replies} 条回复</small></span></button></li>)}</ol>
            : <p className="community-side-empty">新的讨论正在发生，来留下第一条回复吧。</p>}
        </section>
        <section className="community-side-card community-expert-card">
          <header><h4>大咖面对面</h4><Icon name="people" size={20}/></header>
          <p>向来访嘉宾提问，也可以回看往期留下的好问题。</p>
          <button className="community-side-link" onClick={() => { onExpert(); onClose(); }}>进入问答专区<Icon name="arrow" size={17}/></button>
        </section>
        <section className="community-side-card community-wish-card">
          <header><h4>活动许愿池</h4><Icon name="send" size={20}/></header>
          <p>想一起做些什么？放一艘纸船，让大家看到你的活动心愿。</p>
          <button className="community-side-link" onClick={() => { onClose(); onWish(); }}>去许愿池看看<Icon name="arrow" size={17}/></button>
        </section>
        <section className="community-side-card community-broadcast" aria-label="广场动态">
          <header><h4>广场动态</h4><small>刚刚在广场</small></header>
          {messages.length ? <ol className="community-broadcast-list">{messages.map(message => <li key={message.id}>
            <header><strong>{message.author}</strong><time dateTime={new Date(message.createdAt).toISOString()}>{broadcastTime.format(message.createdAt)}</time></header>
            <p>{message.kind === 'emote' ? <><Icon name="smile" size={16}/>发了一个「{message.text}」表情</> : message.text}</p>
          </li>)}</ol> : <p className="community-side-empty">广场里的聊天和表情会留在这里。去和小伙伴打个招呼吧。</p>}
        </section>
        </>}
      </div>
    </aside>
  </>;
}
