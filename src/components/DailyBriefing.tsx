import type { useBookmarks } from '../hooks/useBookmarks';
import { popularDiscussions } from '../data/discussions';
import { ExpertTalks } from './ExpertTalks';
import { FeedPostText } from './PostText';
import { HomeBanner } from './HomeBanner';
import type { Banner } from '../data/banners';
import { AnonymousAvatar } from './AnonymousIdentityPicker';
import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { asset, type Post } from '../data/town';
import { boardOf, editorialBoards, featuredIds } from '../data/editorial';
import { PostPoll } from './PostPoll';
import { PostMedia } from './PostMedia';
import { Icon } from './Icon';
import { ActivityIsland } from './ActivityIsland';
import { ActivityWishForm } from './ActivityWishForm';
import type { useWishes } from '../hooks/useWishes';
import { CommunitySidebar } from './CommunitySidebar';
import { CommunityModeSwitch } from './CommunityModeSwitch';
import type { PlazaMessage } from '../hooks/usePlazaBroadcast';

export type CirclePosition = {board:string; feedQuery:string; expertQuery:string; offset:number; activityMine?:boolean; activityQuery?:string; wishQuery?:string};

export function DailyBriefing({ isAdmin, onToggleView, bannerCount, onManageBanners, position, saved, identityMenu, publicName, banners, onBanner, posts, unread, onPost, onDismiss, onMarkAll, initialBoard = 'home', onCompose, onBoard, onVote, wishes, onLaunchWish, broadcast }: { isAdmin: boolean; onToggleView: () => void; bannerCount: number; onManageBanners: () => void; position:RefObject<CirclePosition | null>; saved: ReturnType<typeof useBookmarks>; identityMenu: ReactNode; publicName:string; banners: Banner[]; onBanner: (banner: Banner) => void; onVote: (id: string, option: number) => void; initialBoard?: string; onCompose: () => void; onBoard: (board: string) => void; posts: Post[]; unread: Post[]; onPost: (post: Post) => void; onDismiss: () => void; onMarkAll: () => void; wishes: ReturnType<typeof useWishes>; onLaunchWish: (id: string) => void; broadcast: PlazaMessage[] }) {
  const [board, updateBoard] = useState(initialBoard);
  const [resume] = useState(() => position.current?.board === initialBoard ? position.current : null);
  const setBoard = (value: string) => { updateBoard(value); onBoard(value); };
  const [feedQuery, setFeedQuery] = useState(resume?.feedQuery ?? '');
  const [expertQuery, setExpertQuery] = useState(resume?.expertQuery ?? '');
  const [activityQuery, setActivityQuery] = useState(resume?.activityQuery ?? '');
  const [wishQuery, setWishQuery] = useState(resume?.wishQuery ?? '');
  const [activityMine, setActivityMine] = useState(resume?.activityMine ?? false);
  const isExpert = board === 'expert';
  const isPond = board === 'wish';
  const isActivity = board === 'heart' || isPond;
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const query = isExpert ? expertQuery : isPond ? wishQuery : isActivity ? activityQuery : feedQuery;
  const feed = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    feed.current?.scrollTo({ top: 0 });
  }, [board, query, activityMine]);
  useLayoutEffect(() => {
    if (!resume) return;
    // The parent opens its native dialog after mount, when the feed has dimensions.
    const frame = requestAnimationFrame(() => feed.current?.scrollTo({ top: resume.offset }));
    return () => cancelAnimationFrame(frame);
  }, [resume]);
  function rememberPosition(targetBoard = board) {
    position.current = {board:targetBoard, feedQuery, expertQuery, offset:targetBoard === board ? feed.current?.scrollTop ?? 0 : 0, activityMine, activityQuery, wishQuery};
  }
  function readPost(post:Post) {
    rememberPosition();
    onPost(post);
  }
  const setQuery = isExpert ? setExpertQuery : isPond ? setWishQuery : isActivity ? setActivityQuery : setFeedQuery;
  const { bookmarks, toggle, storageError } = saved;
  const entries = posts.filter(post => post.category === 'notice' || post.category === 'voice');
  const hot = popularDiscussions(entries, Date.now());
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const visible = entries.filter(post => ((board === 'home') || (board === 'saved' ? bookmarks.includes(post.id) : boardOf(post) === board)) && words.every(word => [post.title,post.body,post.author,editorialBoards.find(item => item.id === boardOf(post))?.name].join(' ').toLocaleLowerCase().includes(word))).sort((a,b) => Number(featuredIds.includes(b.id)) - Number(featuredIds.includes(a.id)));
  const fresh = new Set(unread.map(post => post.id));
  const date = new Intl.DateTimeFormat('zh-CN', { month:'long',day:'numeric',weekday:'long',timeZone:'Asia/Shanghai' }).format(new Date());
  const boardTitle = isPond ? '活动许愿池' : isExpert ? '大咖面对面' : isActivity && activityMine ? '我参加的活动' : board === 'home' ? '今日推荐' : board === 'saved' ? '我的收藏' : editorialBoards.find(item => item.id === board)?.name;
  function compose() { rememberPosition(); onCompose(); }
  function wish() { setBoard('wish'); }
  return <div className="daily-briefing editorial-paper community-layout">
    <div className="community-navigation">
    <div className="community-nav-groups">
    <nav className="editorial-nav community-nav-group" aria-labelledby="circle-navigation-title">
      <h3 id="circle-navigation-title" className="community-nav-title">创智圈</h3>
      <button className="feed-home-tab" aria-pressed={board === 'home'} onClick={() => setBoard('home')}><Icon name="home" size={18}/>首页推荐</button>
      <button aria-pressed={board === 'saved'} onClick={() => setBoard('saved')}><Icon name="bookmark" size={18}/>我的收藏 <small>{entries.filter(post => bookmarks.includes(post.id)).length}</small></button>
      <button aria-pressed={isExpert} onClick={() => setBoard('expert')}><Icon name="people" size={18}/>大咖面对面</button>
      {editorialBoards.filter(item => item.id !== 'heart').map(item => <button key={item.id} aria-pressed={board === item.id} onClick={() => setBoard(item.id)}><Icon name={item.icon} size={18}/>{item.name}</button>)}
    </nav>
    <nav className="editorial-nav community-nav-group" aria-labelledby="island-navigation-title">
      <h3 id="island-navigation-title" className="community-nav-title">活动岛</h3>
      <button aria-pressed={board === 'heart' && !activityMine} onClick={() => { setActivityMine(false); setBoard('heart'); }}><Icon name="heart" size={18}/>全部活动</button>
      <button aria-pressed={board === 'heart' && activityMine} onClick={() => { setActivityMine(true); setBoard('heart'); }}><Icon name="people" size={18}/>我参加的</button>
      <button aria-pressed={isPond} onClick={wish}><Icon name="send" size={18}/>活动许愿池</button>
    </nav>
    </div>
    <div className="community-navigation-footer">
      {isAdmin && <button className="community-manage-entry" onClick={onManageBanners}><Icon name="poster" size={18}/>Banner 管理</button>}
      <CommunityModeSwitch isAdmin={isAdmin} onToggle={onToggleView}/>
      <time className="circle-date">{date}</time>
    </div>
    </div>
    <div className="circle-workspace">
      <HomeBanner banners={banners} onOpen={banner => { rememberPosition(); onBanner(banner); }}/>
      <header className="editorial-feed-heading">
        <div className="circle-section-title"><h3>{boardTitle}</h3>{!isExpert && !isActivity && <small className="feed-count" role="status">{visible.length} 篇</small>}</div>
        <div className="feed-heading-actions">
          <button className="community-sidebar-toggle" aria-label="搜索与社区发现" aria-controls="community-sidebar" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(true)}><Icon name="search" size={18}/></button>
          <div className="feed-account">{identityMenu}</div>
          {!isPond && <button onClick={compose} title={isActivity ? '发起活动' : '发布创智圈动态'}><Icon name="plus" size={16}/>{isActivity ? '发起活动' : '发动态'}</button>}
        </div>
      </header>
      <section ref={feed} className={'editorial-feed' + (isPond ? ' community-pond-feed' : '')} tabIndex={0} aria-label={boardTitle}>
      {isPond ? <ActivityWishForm embedded query={wishQuery} local={wishes} name={publicName} onIsland={() => { setActivityMine(false); setBoard('heart'); }} onLaunch={id => { setWishQuery(''); onLaunchWish(id); }}/> : isExpert ? <ExpertTalks name={publicName} words={words} canManage={isAdmin}/> : <>
    {isActivity && <ActivityIsland embedded query={query} mine={activityMine} onMine={setActivityMine} posts={posts} onPost={readPost} onCompose={compose} onWish={wish}/>}
    {storageError && <p role="status">浏览器存储不可用，收藏仅在本次打开期间保留。</p>}
    {!visible.length && !isActivity && <div className="editorial-empty"><Icon name="book" size={28}/><h4>{query?'没有找到匹配的内容':board==='saved'?'把值得再读的内容留下来':'这个板块还在等第一份分享'}</h4><p>{query?'试试其他关键词，或切换到首页搜索全部公告。':board==='saved'?'点击内容下方的「收藏」，就能在这里再次找到。':'新的公告会出现在这里。'}</p>{query&&<button onClick={()=>{setQuery('');setBoard('home');}}>查看全部内容</button>}</div>}
    {isActivity && !activityMine && visible.length > 0 && <h4 className="community-activity-notices">活动消息</h4>}
    <div className="editorial-cards">{(!isActivity || !activityMine) && visible.map(post=><article key={post.id} className="editorial-card"><header>{post.category==='voice'?<AnonymousAvatar identity={post.anonymousIdentity}/>:<span className="identity-avatar public-avatar"><img src={post.customAvatar??asset(`characters/${post.avatar}.png`)} alt=""/></span>}<div><strong>{post.author}</strong><button className="editorial-board-tag" onClick={()=>setBoard(boardOf(post))}>{editorialBoards.find(item=>item.id===boardOf(post))?.name} ›</button></div><time>{post.time}</time></header><button className="editorial-story" onClick={()=>readPost(post)}><FeedPostText post={post} unread={fresh.has(post.id)}/></button>{Boolean(post.images?.length)&&<button className="editorial-media-link" onClick={()=>readPost(post)} aria-label={'查看配图：'+post.title}><PostMedia post={post}/></button>}<PostPoll post={post} onVote={option=>onVote(post.id,option)}/><footer>{featuredIds.includes(post.id)&&<span className="editorial-pick">✦ 编辑精选</span>}<button onClick={()=>readPost(post)}><Icon name="chat" size={16}/>评论 {post.comments.length || ''}</button><button aria-pressed={bookmarks.includes(post.id)} aria-label={(bookmarks.includes(post.id)?'取消收藏：':'收藏：')+post.title} onClick={()=>toggle(post.id)}><Icon name="bookmark" size={16}/>{bookmarks.includes(post.id)?'已收藏':'收藏'}</button><button onClick={()=>readPost(post)}>阅读全文 <Icon name="arrow" size={15}/></button></footer></article>)}</div>
    </>}
    {!isPond && <footer className="daily-footer"><button className="daily-mark-read" onClick={onMarkAll} disabled={!unread.length}>全部标为已读</button><button className="primary-button" onClick={onDismiss}>去广场逛逛<Icon name="arrow" size={17}/></button></footer>}
    </section></div>
    <CommunitySidebar administration={isAdmin ? { bannerCount, activeBanners: banners.length, onManageBanners } : undefined} open={sidebarOpen} onClose={() => setSidebarOpen(false)} query={query} onQuery={setQuery} isExpert={isExpert} isActivity={isActivity} isPond={isPond} hot={hot} onPost={readPost} onExpert={() => setBoard('expert')} onWish={wish} messages={broadcast}/>
  </div>;
}
