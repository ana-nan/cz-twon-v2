import type { usePostLink } from '../hooks/usePostLink';
import type { useBookmarks } from '../hooks/useBookmarks';
import { popularDiscussions, postTopics, feedTopics } from '../data/discussions';
import { FeedPost, type FeedActions } from './FeedPost';
import { HomeBanner } from './HomeBanner';
import type { Banner } from '../data/banners';
import { lazy, Suspense, useMemo, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, type RefObject } from 'react';
import type { Post } from '../data/town';
import { boardOf, editorialBoards, featuredIds } from '../data/editorial';
import { Icon } from './Icon';
import { ActivityIsland } from './ActivityIsland';
import { ActivityWishForm } from './ActivityWishForm';
import type { useWishes } from '../hooks/useWishes';
import { CommunitySidebar } from './CommunitySidebar';
import { IdentityMenu, type IdentityProps } from './IdentityMenu';
import { useExpertTalks } from '../hooks/useExpertTalks';

const ExpertTalks = lazy(() => import('./ExpertTalks').then(module=>({default:module.ExpertTalks})));

export type CirclePosition = {board:string; feedQuery:string; expertQuery:string; offset:number; activityMine?:boolean; activityQuery?:string; wishQuery?:string};

export function DailyBriefing({ postLink, onRead, onLike, onPin, onReply, identity, position, saved, publicName, banners, onBanner, posts, unread, onPost, onDismiss, onMarkAll, initialBoard = 'home', onCompose, onBoard, onVote, wishes, onLaunchWish }: FeedActions & { postLink:ReturnType<typeof usePostLink>; identity:IdentityProps; position:RefObject<CirclePosition | null>; saved: ReturnType<typeof useBookmarks>; publicName:string; banners: Banner[]; onBanner: (banner: Banner) => void; onVote: (id: string, option: number) => void; initialBoard?: string; onCompose: (activity?:boolean) => void; onBoard: (board: string) => void; posts: Post[]; unread: Post[]; onPost: (post: Post) => void; onDismiss: () => void; onMarkAll: () => void; wishes: ReturnType<typeof useWishes>; onLaunchWish: (id: string) => void; }) {
  const [board, updateBoard] = useState(initialBoard);
  const [resume] = useState(() => position.current?.board === initialBoard ? position.current : null);
  const [target,setTarget] = useState<{id:string;comments:boolean;shared?:boolean}>();
  const openShared = useEffectEvent(() => {
    if (!postLink.post) return;
    onRead(postLink.post);
    setTarget({id:postLink.post.id,comments:false,shared:true});
  });
  useEffect(() => { openShared(); }, [postLink.post?.id]);
  const setBoard = (value: string) => { setSelectedTalk(''); if (/^[#＃]/.test(feedQuery)) setFeedQuery(''); postLink.clear(); setTarget(undefined); updateBoard(value); onBoard(value); };
  const [feedQuery, setFeedQuery] = useState(resume?.feedQuery ?? '');
  const [talkToolbar,setTalkToolbar] = useState<HTMLDivElement|null>(null);
  const talks = useExpertTalks(identity.role==='admin');
  const [selectedTalk,setSelectedTalk]=useState('');
  function visitTalk(id:string) {
    setBoard('expert');
    setExpertQuery('');
    setSelectedTalk(id);
    feed.current?.scrollTo({top:0});
  }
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
  const setQuery = (value:string) => {
    postLink.clear();
    setTarget(undefined);
    const change = isExpert ? setExpertQuery : isPond ? setWishQuery : isActivity ? setActivityQuery : setFeedQuery;
    change(value);
  };
  const { bookmarks, toggle, storageError } = saved;
  const entries = useMemo(()=>posts.filter(post => post.category === 'notice' || post.category === 'voice'),[posts]);
  const hot = useMemo(()=>popularDiscussions(entries),[entries]);
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const visible = entries.filter(post => ((board === 'home') || (board === 'saved' ? bookmarks.includes(post.id) : boardOf(post) === board)) && words.every(word => /^[#＃]/.test(word) ? postTopics(post).has(word.slice(1)) : [post.title,post.body,post.author,feedTopics[post.id],editorialBoards.find(item => item.id === boardOf(post))?.name].join(' ').toLocaleLowerCase().includes(word))).sort((a,b) => Number(featuredIds.includes(b.id)) - Number(featuredIds.includes(a.id)));
  function showInline(post:Post,comments:boolean) {
    postLink.clear();
    if (isExpert || isActivity || !visible.includes(post)) {
      setFeedQuery('');
      setBoard('home');
    }
    onRead(post);
    setTarget({id:post.id,comments});
  }
  function openBanner(banner:Banner) {
    const post = banner.target === 'post' && entries.find(item => item.id===banner.link);
    if (post) showInline(post,false);
    else {rememberPosition();onBanner(banner);}
  }
  const fresh = new Set(unread.map(post => post.id));
  const date = new Intl.DateTimeFormat('zh-CN', { month:'long',day:'numeric',weekday:'long',timeZone:'Asia/Shanghai' }).format(new Date());
  const boardTitle = isPond ? '活动许愿池' : isExpert ? '大咖面对面' : isActivity && activityMine ? '我参加的活动' : board === 'home' ? '今日推荐' : board === 'saved' ? '我的收藏' : editorialBoards.find(item => item.id === board)?.name;
  function compose() { rememberPosition(); onCompose(); }
  function wish() { setBoard('wish'); }
  return <div className="daily-briefing editorial-paper community-layout">
    <div className="community-navigation">
    <nav className="community-tabs" aria-label="社区栏目">
      <button aria-pressed={!isActivity && !isExpert} onClick={()=>setBoard('home')}>创智圈</button>
      <button aria-pressed={isExpert} onClick={()=>setBoard('expert')}>大咖面对面</button>
      <button aria-pressed={isActivity} onClick={()=>{setActivityMine(false);setBoard('heart');}}>活动岛</button>
    </nav>
    <div className="community-nav-groups">
    <nav className="editorial-nav community-nav-group" aria-labelledby="circle-navigation-title">
      <h3 id="circle-navigation-title" className="community-nav-title">创智圈</h3>
      <button className="feed-home-tab" aria-pressed={board === 'home'} onClick={() => setBoard('home')}><Icon name="home" size={18}/>首页推荐</button>
      <button aria-pressed={board === 'saved'} onClick={() => setBoard('saved')}><Icon name="bookmark" size={18}/>我的收藏 <small>{entries.filter(post => bookmarks.includes(post.id)).length}</small></button>
      {editorialBoards.filter(item => item.id !== 'heart').map(item => <button key={item.id} aria-pressed={board === item.id} onClick={() => setBoard(item.id)}><Icon name={item.icon} size={18}/>{item.name}</button>)}
    </nav>
    <nav className="editorial-nav community-nav-group community-talk-nav" aria-label="大咖面对面">
      <button aria-pressed={isExpert} onClick={() => setBoard('expert')}>大咖面对面<Icon name="chevron" size={16}/></button>
    </nav>
    <nav className="editorial-nav community-nav-group" aria-labelledby="island-navigation-title">
      <h3 id="island-navigation-title" className="community-nav-title">活动岛</h3>
      <button aria-pressed={board === 'heart' && !activityMine} onClick={() => { setActivityMine(false); setBoard('heart'); }}><Icon name="heart" size={18}/>全部活动</button>
      <button aria-pressed={board === 'heart' && activityMine} onClick={() => { setActivityMine(true); setBoard('heart'); }}><Icon name="people" size={18}/>我参加的</button>
      <button aria-pressed={isPond} onClick={wish}><Icon name="send" size={18}/>活动许愿池</button>
    </nav>
    </div>
    <div className="community-navigation-footer">
      <IdentityMenu createActivity={()=>{rememberPosition();onCompose(true);}} {...identity} talks={talks} visitTalk={visitTalk}/>
      <time className="circle-date">{date}</time>
    </div>
    </div>
    <div className={'circle-workspace'+(isExpert?' talk-workspace':'')}>
      <HomeBanner banners={banners} onOpen={openBanner}/>
      <header className="editorial-feed-heading">
        <div className="circle-section-title"><h3>{boardTitle}</h3>{!isExpert && !isActivity && <small className="feed-count" role="status">{visible.length} 条</small>}</div>
        <div className="feed-heading-actions">
          {isExpert && <div ref={setTalkToolbar}/>}
          <button className="community-sidebar-toggle" aria-label="搜索与社区发现" aria-controls="community-sidebar" aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(true)}><Icon name="search" size={18}/></button>
          {!isPond && !isExpert && <button onClick={compose} title={isActivity ? '发起活动' : '发布创智圈动态'}><Icon name="plus" size={16}/>{isActivity ? '发起活动' : '发动态'}</button>}
        </div>
      </header>
      <section ref={feed} className={'editorial-feed' + (isPond ? ' community-pond-feed' : '')} tabIndex={0} aria-label={boardTitle}>
      {isPond ? <ActivityWishForm embedded query={wishQuery} local={wishes} name={publicName} onIsland={() => { setActivityMine(false); setBoard('heart'); }} onLaunch={id => { setWishQuery(''); onLaunchWish(id); }}/> : isExpert ? <Suspense fallback={<p role="status">正在加载海报…</p>}>
        <ExpertTalks toolbar={talkToolbar} state={talks} selected={selectedTalk} select={setSelectedTalk} onNavigate={()=>{ setSidebarOpen(false); feed.current?.scrollTo({top:0}); }}
          onClearSearch={()=>setExpertQuery('')} name={publicName} words={words}/>
      </Suspense> : <>
    {isActivity && <ActivityIsland embedded query={query} mine={activityMine} onMine={setActivityMine} posts={posts} onPost={readPost} onCompose={compose} onWish={wish}/>}
    {storageError && <p role="status">浏览器存储不可用，收藏仅在本次打开期间保留。</p>}
    {postLink.message && <div className="feed-link-message" role="status">
      <Icon name="share" size={17}/>{postLink.message}
      <button type="button" aria-label="关闭分享提示" onClick={postLink.clear}><Icon name="close" size={16}/></button>
    </div>}
    {!visible.length && !isActivity && <div className="editorial-empty"><Icon name="book" size={28}/><h4>{query?'没有找到匹配的内容':board==='saved'?'把值得再读的内容留下来':'这个板块还在等第一份分享'}</h4><p>{query?'试试其他关键词，或切换到首页搜索全部动态。':board==='saved'?'点击内容下方的「收藏」，就能在这里再次找到。':'新的动态会出现在这里。'}</p>{query&&<button onClick={()=>{setQuery('');setBoard('home');}}>查看全部内容</button>}</div>}
    {isActivity && !activityMine && visible.length > 0 && <h4 className="community-activity-notices">活动消息</h4>}
    <div className="editorial-cards">
      {(!isActivity || !activityMine) && visible.map(post=>
        <FeedPost key={post.id} post={post} target={target?.id===post.id ? target : undefined}
          saved={bookmarks.includes(post.id)} unread={fresh.has(post.id)}
          onBookmark={()=>toggle(post.id)} onVote={option=>onVote(post.id,option)}
          onBoard={value=>{setActivityMine(false);setBoard(value);}}
          onRead={onRead} onReply={onReply} onPin={onPin} onLike={onLike}/>)}
    </div>
    </>}
    {!isPond && !isExpert && <footer className="daily-footer"><button className="daily-mark-read" onClick={onMarkAll} disabled={!unread.length}>全部标为已读</button><button className="primary-button" onClick={onDismiss}>去广场逛逛<Icon name="arrow" size={17}/></button></footer>}
    </section></div>
    <CommunitySidebar open={sidebarOpen} onClose={()=>setSidebarOpen(false)} query={query} onQuery={setQuery}
      isExpert={isExpert} isActivity={isActivity} isPond={isPond} hot={hot}
      talks={(talks.board?.talks ?? []).filter(t=>t.start<=talks.now && talks.now<t.end).sort((a,b)=>a.end-b.end)}
      activities={posts.filter(p=>p.category==='heart')} onExpert={visitTalk} onActivity={readPost}
      onPost={post=>showInline(post,true)} onTopic={tag=>{setBoard('home');setFeedQuery('#'+tag);}}/>
  </div>;
}
