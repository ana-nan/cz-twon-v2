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

export type CirclePosition = {board:string; feedQuery:string; expertQuery:string; offset:number};

export function DailyBriefing({ position, saved, identityMenu, publicName, banners, onBanner, posts, unread, onPost, onDismiss, onMarkAll, initialBoard = 'home', onCompose, onBoard, onVote }: { position:RefObject<CirclePosition | null>; saved: ReturnType<typeof useBookmarks>; identityMenu: ReactNode; publicName:string; banners: Banner[]; onBanner: (banner: Banner) => void; onVote: (id: string, option: number) => void; initialBoard?: string; onCompose: () => void; onBoard: (board: string) => void; posts: Post[]; unread: Post[]; onPost: (post: Post) => void; onDismiss: () => void; onMarkAll: () => void }) {
  const [board, updateBoard] = useState(initialBoard);
  const setBoard = (value: string) => { updateBoard(value); onBoard(value); };
  const [resume] = useState(() => position.current?.board === initialBoard ? position.current : null);
  const [feedQuery, setFeedQuery] = useState(resume?.feedQuery ?? '');
  const [expertQuery, setExpertQuery] = useState(resume?.expertQuery ?? '');
  const isExpert = board === 'expert';
  const query = isExpert ? expertQuery : feedQuery;
  const feed = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    feed.current?.scrollTo({ top: 0 });
  }, [board, query]);
  useLayoutEffect(() => {
    if (!resume) return;
    // The parent opens its native dialog after mount, when the feed has dimensions.
    const frame = requestAnimationFrame(() => feed.current?.scrollTo({ top: resume.offset }));
    return () => cancelAnimationFrame(frame);
  }, [resume]);
  function rememberPosition() {
    position.current = {board, feedQuery, expertQuery, offset:feed.current?.scrollTop ?? 0};
  }
  function readPost(post:Post) {
    rememberPosition();
    onPost(post);
  }
  const setQuery = isExpert ? setExpertQuery : setFeedQuery;
  const { bookmarks, toggle, storageError } = saved;
  const entries = posts.filter(post => post.category === 'notice' || post.category === 'voice');
  const hot = board === 'home' && !query.trim() ? popularDiscussions(entries, Date.now()) : [];
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  const visible = entries.filter(post => ((board === 'home') || (board === 'saved' ? bookmarks.includes(post.id) : boardOf(post) === board)) && words.every(word => [post.title,post.body,post.author,editorialBoards.find(item => item.id === boardOf(post))?.name].join(' ').toLocaleLowerCase().includes(word))).sort((a,b) => Number(featuredIds.includes(b.id)) - Number(featuredIds.includes(a.id)));
  const fresh = new Set(unread.map(post => post.id));
  const date = new Intl.DateTimeFormat('zh-CN', { month:'long',day:'numeric',weekday:'long',timeZone:'Asia/Shanghai' }).format(new Date());
  const account = <div className="feed-account"><time>{date}</time><span className="feed-count" role="status">{!isExpert && (visible.length + (query ? ' 篇匹配内容' : ' 篇'))}</span>{identityMenu}</div>;
  return <div className="daily-briefing editorial-paper">

    <HomeBanner banners={banners} onOpen={banner => { rememberPosition(); onBanner(banner); }}/>
    <form className="editorial-search" role="search" onSubmit={event => event.preventDefault()}><Icon name="search" size={19}/><input aria-label="搜索创智圈内容" value={query} onChange={event => setQuery(event.target.value)} placeholder={isExpert ? "搜索话题、嘉宾或问答…" : "搜索标题、内容、作者或板块…"}/>{query && <button type="button" onClick={() => setQuery('')} aria-label="清空搜索">×</button>}<button type="submit">搜索</button></form>
    <div className="editorial-topics"><span>发现：</span>{['活动','文献','小作品'].map(term => <button key={term} onClick={() => {setBoard('home');setFeedQuery(term);}}>{term}</button>)}<small>内容来自创智圈</small></div>
<div className="editorial-layout"><nav className="editorial-nav" aria-label="创智圈板块"><button className="feed-home-tab" aria-pressed={board==='home'} onClick={()=>setBoard('home')}><Icon name="home" size={18}/>首页推荐</button><button aria-pressed={board==='saved'} onClick={()=>setBoard('saved')}><Icon name="bookmark" size={18}/>我的收藏 <small>{entries.filter(post=>bookmarks.includes(post.id)).length}</small></button><p>全部板块</p><button aria-pressed={board==='expert'} onClick={()=>setBoard('expert')}><Icon name="people" size={18}/>大咖面对面</button>{editorialBoards.map(item=><button key={item.id} aria-pressed={board===item.id} onClick={()=>setBoard(item.id)}><Icon name={item.icon} size={18}/>{item.name}</button>)}<small className="bookmark-note">收藏保存在当前浏览器</small></nav>
    <section ref={feed} className="editorial-feed" tabIndex={0} aria-label={isExpert ? '大咖面对面' : '推荐内容'}>
      <header className="editorial-feed-heading"><h3>{isExpert ? '大咖面对面' : board==='home' ? '今日推荐' : board==='saved' ? '我的收藏' : editorialBoards.find(item=>item.id===board)?.name}</h3>
        <div className="feed-heading-actions">{account}<button onClick={() => { rememberPosition(); onCompose(); }} title="发布创智圈动态"><Icon name="plus" size={16}/>发动态</button></div>
      </header>
      {isExpert ? <ExpertTalks name={publicName} words={words}/> : <>
    {hot.length > 0 && <section className="hot-discussions" aria-label="热门讨论">
      <header><strong>热门讨论</strong><small>近 7 天</small></header>
      <ol>{hot.map(({ post, replies }, index) => <li key={post.id}>
        <button onClick={() => readPost(post)}><i aria-hidden="true">{index + 1}</i><span>{post.title}</span><small>{replies} 条回复</small></button>
      </li>)}</ol>
    </section>}
    {storageError && <p role="status">浏览器存储不可用，收藏仅在本次打开期间保留。</p>}
    {!visible.length && <div className="editorial-empty"><Icon name="book" size={28}/><h4>{query?'没有找到匹配的内容':board==='saved'?'把值得再读的内容留下来':'这个板块还在等第一份分享'}</h4><p>{query?'试试其他关键词，或切换到首页搜索全部公告。':board==='saved'?'点击内容下方的「收藏」，就能在这里再次找到。':'新的公告会出现在这里。'}</p>{query&&<button onClick={()=>{setQuery('');setBoard('home');}}>查看全部内容</button>}</div>}
    <div className="editorial-cards">{visible.map(post=><article key={post.id} className="editorial-card"><header>{post.category==='voice'?<AnonymousAvatar identity={post.anonymousIdentity}/>:<span className="identity-avatar public-avatar"><img src={post.customAvatar??asset(`characters/${post.avatar}.png`)} alt=""/></span>}<div><strong>{post.author}</strong><button className="editorial-board-tag" onClick={()=>setBoard(boardOf(post))}>{editorialBoards.find(item=>item.id===boardOf(post))?.name} ›</button></div><time>{post.time}</time></header><button className="editorial-story" onClick={()=>readPost(post)}><FeedPostText post={post} unread={fresh.has(post.id)}/></button>{Boolean(post.images?.length)&&<button className="editorial-media-link" onClick={()=>readPost(post)} aria-label={'查看配图：'+post.title}><PostMedia post={post}/></button>}<PostPoll post={post} onVote={option=>onVote(post.id,option)}/><footer>{featuredIds.includes(post.id)&&<span className="editorial-pick">✦ 编辑精选</span>}<button onClick={()=>readPost(post)}><Icon name="chat" size={16}/>评论 {post.comments.length || ''}</button><button aria-pressed={bookmarks.includes(post.id)} aria-label={(bookmarks.includes(post.id)?'取消收藏：':'收藏：')+post.title} onClick={()=>toggle(post.id)}><Icon name="bookmark" size={16}/>{bookmarks.includes(post.id)?'已收藏':'收藏'}</button><button onClick={()=>readPost(post)}>阅读全文 <Icon name="arrow" size={15}/></button></footer></article>)}</div>
    </>}
    <footer className="daily-footer"><button className="daily-mark-read" onClick={onMarkAll} disabled={!unread.length}>全部标为已读</button><button className="primary-button" onClick={onDismiss}>去广场逛逛<Icon name="arrow" size={17}/></button></footer>
    </section></div>
  </div>;
}
