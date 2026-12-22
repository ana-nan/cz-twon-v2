import { AuthorAvatar, ContentBadges, ManageContent, Moderation } from './Moderation';
import { feedTopics } from '../data/discussions';
import { useContext, useEffect, useEffectEvent, useId, useLayoutEffect, useRef, useState } from 'react';
import { boardOf, editorialBoards } from '../data/editorial';
import { PostShare } from './PostShare';
import type { Post } from '../data/town';
import type { TextRun } from '../data/postText';
import { AnonymousIdentityPanel } from './AnonymousIdentityPicker';
import { Icon } from './Icon';
import { DragonSticker } from './MessageExpressions';
import { PostReplyForm } from './PostDiscussion';
import { PostMedia } from './PostMedia';
import { PostPoll } from './PostPoll';
import { MessageText, PostText } from './PostText';
import './feed-post.css';

export type FeedActions = {
  onRead: (post:Post) => void;
  onLike: (id:string) => void;
  onReply: (id:string, text:string, runs?:TextRun[]) => void;
};

type Props = FeedActions & {
  post:Post;
  unread:boolean;
  saved:boolean;
  onBookmark:()=>void;
  onVote:(option:number)=>void;
  onBoard:(board:string)=>void;
  target?:{comments:boolean;shared?:boolean};
};

function FeedBody({post, target, onRead, unread}:Pick<Props,'post'|'target'|'onRead'|'unread'>) {
  const text = useRef<HTMLParagraphElement>(null);
  const id = useId();
  const [long,setLong] = useState(false);
  const [expanded,setExpanded] = useState(false);
  // The composer derives the title from the first 60 characters of the body.
  const separateTitle = post.title && !feedTopics[post.id] && !post.body.startsWith(post.title) &&
    (post.body || post.title !== '分享图片');
  useLayoutEffect(() => {
    const node = text.current;
    if (!node) return;
    const measure = () => {
      // Measure at the current width, including line breaks, formatting and stickers.
      node.classList.add('feed-clamped');
      const overflow = node.scrollHeight > node.clientHeight + 1;
      if (expanded) node.classList.remove('feed-clamped');
      setLong(overflow);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [post.body,expanded]);

  const markSeen = useEffectEvent(() => onRead(post));
  useEffect(() => { if (target) setExpanded(true); },[target]);
  useEffect(() => {
    const node = text.current;
    if (!node || !unread || long || !node.textContent) return;
    // Short updates no longer have a separate opening action.
    let timer:number;
    const observer = new IntersectionObserver(([entry]) => {
      clearTimeout(timer);
      if (entry.intersectionRatio >= .99) timer = window.setTimeout(markSeen,2000);
    }, {threshold:.99});
    observer.observe(node);
    return () => {clearTimeout(timer);observer.disconnect();};
  }, [post,unread,long]);

  return <>
    <p id={id} ref={text} className={'feed-copy'+(expanded?'':' feed-clamped')}>
      {separateTitle && <>{post.title}{post.body && '\n'}</>}<PostText post={post}/>
    </p>
    {long && <button type="button" className="feed-toggle" aria-controls={id} aria-expanded={expanded}
      onClick={()=>{
        const card = text.current?.closest('article');
        const feed = card?.closest('.editorial-feed');
        if (expanded && card && feed && card.getBoundingClientRect().top < feed.getBoundingClientRect().top) {
          card.scrollIntoView({block:'start'});
        }
        setExpanded(!expanded);
      }}>{expanded?'收起':'看全文'}</button>}
  </>;
}

export function FeedPost({post,unread,saved,onBookmark,onVote,onBoard,target,onLike,onReply,onRead}:Props) {
  const {guest,canUseAnonymous}=useContext(Moderation)?.access ?? {};
  const article = useRef<HTMLElement>(null);
  const editor = useRef<HTMLDivElement>(null);
  const commentsId = useId();
  const [all,setAll] = useState(false);
  const [writing,setWriting] = useState(false);
  const [zoom,setZoom] = useState(false);
  const board = editorialBoards.find(item=>item.id===boardOf(post))!;
  const topic = feedTopics[post.id];
  const pinned = post.comments.find(c=>c.id===post.pinnedReplyId);
  const comments = pinned ? [pinned,...post.comments.filter(c=>c!==pinned)] : post.comments;

  useEffect(() => {
    if (!target) return;
    setAll(target.comments);
    const node = article.current;
    node?.focus({preventScroll:true});
    node?.scrollIntoView({block:'start'});
  }, [target]);
  useEffect(() => {
    if (writing) editor.current?.scrollIntoView({block:'nearest'});
  }, [writing]);

  return <article className="feed-post" ref={article} tabIndex={-1} aria-label={post.title}
    onClickCapture={()=>{ if (unread) onRead(post); }}>
    <div className="feed-avatar">
      <AuthorAvatar post={post}/>
      {unread && <i aria-label="未读"/>}
    </div>
    <div className="feed-content">
      <header className="feed-author">
        <strong>{post.author}</strong>
        {target?.shared && <span className="feed-shared"><Icon name="share" size={14}/>分享的动态</span>}
        <ContentBadges post={post}/>
        {post.time!=='推荐阅读' && !(target?.shared && post.time==='来自转发') && <time>{post.time}</time>}
        <ManageContent post={post}/>
      </header>
      <button className="feed-category" type="button" onClick={()=>onBoard(board.id)}>
        <Icon name={board.icon} size={14}/>{board.name}<Icon name="chevron" size={11}/>
      </button>
      <FeedBody post={post} unread={unread} target={target} onRead={onRead}/>
      {topic && <span className="feed-topic"># {topic}</span>}
      {!!post.images?.length && <button type="button" className="feed-image" aria-expanded={zoom}
        aria-label={(zoom?'收起配图：':'查看配图：')+post.title} onClick={()=>setZoom(!zoom)}>
        <PostMedia post={post} full={zoom}/>
      </button>}
      <PostPoll post={post} onVote={onVote} hideQuestion={post.poll?.question===post.body}/>
      <div className="feed-actions">
        <button type="button" aria-pressed={!!post.liked} onClick={()=>onLike(post.id)}>
          <Icon name="heart" size={17}/>{post.liked?'已赞':'赞'}
        </button>
        <button type="button" aria-expanded={writing} aria-controls={commentsId} onClick={()=>{
          setWriting(!writing);
          if (!writing) setAll(true);
        }}><Icon name="chat" size={17}/>评论{comments.length>0 && ' '+comments.length}</button>
        {!guest&&<button type="button" aria-pressed={saved} aria-label={(saved?'取消收藏：':'收藏：')+post.title} onClick={onBookmark}>
          <Icon name="bookmark" size={17}/>{saved?'已收藏':'收藏'}
        </button>}
        <PostShare post={post}/>
      </div>
      <div id={commentsId}>
        {comments.length>0 && <div className="feed-replies">
          {(all ? comments : comments.slice(0,1)).map(comment=>
            <div className="feed-reply" key={comment.id}>
              <div className="feed-reply-content">
                <AuthorAvatar post={post} reply={comment}/><strong>{comment.author}</strong>
                <ContentBadges post={post} reply={comment}/>
                <MessageText body={comment.text} textRuns={comment.textRuns}/>
                {comment.sticker && <DragonSticker id={comment.sticker}/>}
              </div>
              <ManageContent post={post} reply={comment}/>
            </div>)}
          {comments.length>1 && <button className="feed-toggle" type="button" aria-expanded={all}
            onClick={()=>setAll(!all)}>{all?'收起评论':'查看全部 '+comments.length+' 条评论'}</button>}
        </div>}
        {writing && <div ref={editor} className="feed-editor">
          {!canUseAnonymous&&post.category==='voice'?<small>当前身份无法参与此讨论。</small>:<>
          {post.category==='voice' && <AnonymousIdentityPanel compact/>}
          <PostReplyForm inline onReply={(text,runs)=>{onReply(post.id,text,runs);setAll(true);}}/>
          </>}
        </div>}
      </div>
    </div>
  </article>;
}
