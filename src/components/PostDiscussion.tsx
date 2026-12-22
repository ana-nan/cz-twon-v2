import { useContext } from 'react';
import { AuthorAvatar, ContentBadges, ManageContent, Moderation } from './Moderation';
import { useState } from 'react';
import { PostTextEditor } from './PostTextEditor';
import { DragonSticker } from './MessageExpressions';
import { emptyMessage, trimmedRuns, type MessageDraft, type TextRun } from '../data/postText';
import { PostText, MessageText } from './PostText';
import { AnonymousIdentityPanel } from './AnonymousIdentityPicker';
import { PostPoll } from './PostPoll';
import { PostMedia } from './PostMedia';
import type { Post } from '../data/town';
import { Icon } from './Icon';

type Props = {
  post: Post;
  bookmarked: boolean;
  onBookmark?: () => void;
  onReply: (text: string, textRuns?: TextRun[]) => void;
  onVote: (option: number) => void;
};

export function PostDiscussion({ post, bookmarked, onBookmark, onReply, onVote }: Props) {
  const canUseAnonymous=useContext(Moderation)?.access.canUseAnonymous;
  return <div className="post-discussion">
    <div className="discussion-reading">
      <div className="discussion-author">
        <span className="discussion-identity"><AuthorAvatar post={post}/></span>
        <strong>{post.author}</strong><ContentBadges post={post}/><span>{post.time}</span>
        {onBookmark && <button className="discussion-save" aria-pressed={bookmarked} onClick={onBookmark}><Icon name="bookmark" size={16}/>{bookmarked ? '已收藏' : '收藏'}</button>}
        <ManageContent post={post}/>
      </div>
      {post.meeting && <p className="island-meeting"><Icon name="pin" size={16}/> {post.meeting.when} · {post.meeting.where}</p>}
      <p className="discussion-body"><PostText post={post}/></p>
      <PostMedia post={post} full/><PostPoll post={post} onVote={onVote}/>
      <DiscussionReplies post={post}/>
      {canUseAnonymous && post.category === 'voice' && <AnonymousIdentityPanel compact/>}
    </div>
    {!canUseAnonymous&&post.category==='voice'?<p>当前身份无法参与此讨论。</p>:<PostReplyForm onReply={onReply}/>}
  </div>;
}

export function PostReplyForm({onReply,inline=false}:Pick<Props,'onReply'> & {inline?:boolean}) {
  const [draft,setDraft] = useState<MessageDraft>(emptyMessage);
  const blocked=useContext(Moderation)?.blocked;
  if(blocked)return <p role="status">{blocked}</p>;
  const canReply = Boolean(draft.body.trim());
  return <form className={inline ? 'feed-compose' : 'discussion-compose'} onSubmit={event=>{
      event.preventDefault();
      if (!canReply) return;
      onReply(draft.body.trim(),trimmedRuns(draft.textRuns,draft.body));
      setDraft(emptyMessage);
    }}>
      <div className="reply-form">
        <PostTextEditor compact autoFocus={inline} submitOnEnter {...draft} maxLength={400} label="回复内容" placeholder="留下你的想法…" onChange={setDraft}/>
        <button className="icon-button" disabled={!canReply} aria-label="发送回复"><Icon name="send" size={18}/></button>
      </div>
    </form>;
}

export function DiscussionReplies({post}:Pick<Props,"post">) {
  const pinned = post.comments.find(comment => comment.id === post.pinnedReplyId);
  const comments = pinned ? [pinned, ...post.comments.filter(comment => comment.id !== pinned.id)] : post.comments;
  return <div className="discussion-replies"><h3>一起聊聊 <span>{comments.length}</span></h3>
        {comments.map(comment => <div className={'comment' + (comment === pinned ? ' comment-pinned' : '')} key={comment.id}>
          <div className="comment-identity">
            <AuthorAvatar post={post} reply={comment}/><strong>{comment.author}</strong>
            <ContentBadges post={post} reply={comment}/>
            <ManageContent post={post} reply={comment}/>
          </div>
          {comment.text && <p><MessageText body={comment.text} textRuns={comment.textRuns}/></p>}
          {comment.sticker && <DragonSticker id={comment.sticker}/>}
        </div>)}
        {!comments.length && <p className="quiet-text">这里还很安静，来打个招呼吧。</p>}
      </div>;
}
