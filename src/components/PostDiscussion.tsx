import { useContext } from 'react';
import { ManageContent, Moderation } from './Moderation';
import { useState } from 'react';
import { PostTextEditor } from './PostTextEditor';
import { DragonSticker } from './MessageExpressions';
import { emptyMessage, trimmedRuns, type MessageDraft, type TextRun } from '../data/postText';
import { PostText, MessageText } from './PostText';
import { AnonymousAvatar, AnonymousIdentityPanel } from './AnonymousIdentityPicker';
import { PostPoll } from './PostPoll';
import { PostMedia } from './PostMedia';
import { asset, type Post } from '../data/town';
import { Icon } from './Icon';

type Props = {
  post: Post;
  bookmarked: boolean;
  onBookmark?: () => void;
  onReply: (text: string, textRuns?: TextRun[]) => void;
  onPin?: (id: string) => void;
  onVote: (option: number) => void;
};

export function PostDiscussion({ post, bookmarked, onBookmark, onReply, onPin, onVote }: Props) {
  const pinned = post.comments.find(comment => comment.id === post.pinnedReplyId);
  const comments = pinned ? [pinned, ...post.comments.filter(comment => comment.id !== pinned.id)] : post.comments;
  return <div className="post-discussion">
    <div className="discussion-reading">
      <div className="discussion-author">
        <span className="discussion-identity">{post.category === 'voice' ? <AnonymousAvatar identity={post.anonymousIdentity}/> : <img src={post.customAvatar ?? asset('characters/' + post.avatar + '.png')} alt=""/>}</span>
        <strong>{post.author}</strong><span>{post.time}</span>
        <ManageContent post={post}/>
        {onBookmark && <button className="discussion-save" aria-pressed={bookmarked} onClick={onBookmark}><Icon name="bookmark" size={16}/>{bookmarked ? '已收藏' : '收藏'}</button>}
      </div>
      {post.meeting && <p className="island-meeting"><Icon name="pin" size={16}/> {post.meeting.when} · {post.meeting.where}</p>}
      <p className="discussion-body"><PostText post={post}/></p>
      <PostMedia post={post} full/><PostPoll post={post} onVote={onVote}/>
      <div className="discussion-replies"><h3>一起聊聊 <span>{comments.length}</span></h3>
        {comments.map(comment => <div className={'comment' + (comment === pinned ? ' comment-pinned' : '')} key={comment.id}>
          <div className="comment-identity">
            {comment.anonymousIdentity ? <AnonymousAvatar identity={comment.anonymousIdentity}/> : comment.avatar && <span className="identity-avatar public-avatar"><img src={comment.customAvatar ?? asset('characters/' + comment.avatar + '.png')} alt=""/></span>}
            <strong>{comment.author}</strong>
            {comment === pinned && <small className="pin-label">精选置顶</small>}
            <ManageContent post={post} reply={comment}/>
            {onPin && <button className="pin-action" aria-pressed={comment === pinned} onClick={() => onPin(comment.id)}>{comment === pinned ? '取消置顶' : '精选置顶'}</button>}
          </div>
          {comment.text && <p><MessageText body={comment.text} textRuns={comment.textRuns}/></p>}
          {comment.sticker && <DragonSticker id={comment.sticker}/>}
        </div>)}
        {!comments.length && <p className="quiet-text">这里还很安静，来打个招呼吧。</p>}
      </div>
      {post.category === 'voice' && <AnonymousIdentityPanel compact/>}
    </div>
    <PostReplyForm onReply={onReply}/>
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
