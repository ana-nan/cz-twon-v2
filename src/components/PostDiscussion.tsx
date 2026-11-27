import { useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { PostText } from './PostText';
import { AnonymousAvatar, AnonymousIdentityPanel } from './AnonymousIdentityPicker';
import { PostPoll } from './PostPoll';
import { PostMedia } from './PostMedia';
import { asset, type Post } from '../data/town';
import { stickers, type StickerId } from '../data/discussions';
import { Icon } from './Icon';

const replyLimit = 400;
const emojiChoices = [
  ['😊', '微笑'], ['😂', '笑哭'], ['🥹', '感动'], ['🥰', '喜欢'], ['🤔', '思考'], ['😮', '惊讶'],
  ['😭', '大哭'], ['😎', '酷'], ['👍', '赞'], ['👏', '鼓掌'], ['🙌', '太好了'], ['🤝', '握手'],
  ['🫶', '比心'], ['❤️', '爱心'], ['✨', '闪闪发光'], ['🎉', '庆祝'], ['🌱', '小芽'], ['🐉', '小龙'],
] as const;

function DragonSticker({ id }: { id: StickerId }) {
  if (!Object.hasOwn(stickers, id)) return null;
  const sticker = stickers[id];
  return <span className={'dragon-sticker sticker-' + id}>
    <img src={asset('characters/' + sticker.dragon + '.png')} alt=""/>
    <b>{sticker.label}</b>
  </span>;
}

type Props = {
  post: Post;
  bookmarked: boolean;
  onBookmark?: () => void;
  onReply: (text: string, sticker?: StickerId) => void;
  onPin: (id: string) => void;
  onVote: (option: number) => void;
};

export function PostDiscussion({ post, bookmarked, onBookmark, onReply, onPin, onVote }: Props) {
  const [reply, setReply] = useState('');
  const [sticker, setSticker] = useState<StickerId>();
  const [picker, setPicker] = useState(false);
  const [category, setCategory] = useState<'emoji' | 'sticker'>('emoji');
  const [lengthWarning, setLengthWarning] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const pickerTrigger = useRef<HTMLButtonElement>(null);
  function insertEmoji(symbol: string) {
    const field = input.current;
    if (!field) return;
    const start = field.selectionStart ?? reply.length;
    const end = field.selectionEnd ?? start;
    const next = reply.slice(0, start) + symbol + reply.slice(end);
    if (next.length > replyLimit) {
      setLengthWarning(true);
      return;
    }
    flushSync(() => { setReply(next); setLengthWarning(false); });
    field.focus({ preventScroll: true });
    field.setSelectionRange(start + symbol.length, start + symbol.length);
  }
  const pinned = post.comments.find(comment => comment.id === post.pinnedReplyId);
  const comments = pinned ? [pinned, ...post.comments.filter(comment => comment.id !== pinned.id)] : post.comments;
  const canReply = Boolean(reply.trim() || sticker);
  return <div className="post-discussion">
    <div className="discussion-author">
      <span className="discussion-identity">{post.category === 'voice' ? <AnonymousAvatar identity={post.anonymousIdentity}/> : <img src={post.customAvatar ?? asset('characters/' + post.avatar + '.png')} alt=""/>}</span>
      <strong>{post.author}</strong><span>{post.time}</span>
      {onBookmark && <button className="discussion-save" aria-pressed={bookmarked} onClick={onBookmark}>{bookmarked ? '★ 已收藏' : '☆ 收藏'}</button>}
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
          {post.owned && <button className="pin-action" aria-pressed={comment === pinned} onClick={() => onPin(comment.id)}>{comment === pinned ? '取消置顶' : '精选置顶'}</button>}
        </div>
        {comment.text && <p>{comment.text}</p>}
        {comment.sticker && <DragonSticker id={comment.sticker}/>}
      </div>)}
      {!comments.length && <p className="quiet-text">这里还很安静，来打个招呼吧。</p>}
    </div>
    {post.category === 'voice' && <AnonymousIdentityPanel compact/>}
    <form className="discussion-compose" onKeyDown={event => {
      if (picker && event.key === 'Escape') {
        event.preventDefault(); event.stopPropagation(); setPicker(false);
        pickerTrigger.current?.focus({ preventScroll: true });
      }
    }} onSubmit={event => {
      event.preventDefault();
      if (!canReply) return;
      onReply(reply.trim(), sticker); setLengthWarning(false); setReply(''); setSticker(undefined); setPicker(false);
    }}>
      {sticker && <div className="sticker-draft"><DragonSticker id={sticker}/><button type="button" onClick={() => setSticker(undefined)} aria-label="移除待发表情">×</button></div>}
      {picker && <div className="reply-picker">
        <div className="reply-picker-modes" role="group" aria-label="表情类型">
          <button type="button" aria-pressed={category === 'emoji'} onClick={() => setCategory('emoji')}>表情符号</button>
          <button type="button" aria-pressed={category === 'sticker'} onClick={() => setCategory('sticker')}>小龙表情包</button>
        </div>
        {category === 'emoji' ? <div className="emoji-tray" role="group" aria-label="选择表情符号">
          {emojiChoices.map(([symbol, label]) => <button type="button" key={symbol} title={label} aria-label={label}
            onMouseDown={event => event.preventDefault()} onClick={() => insertEmoji(symbol)}>{symbol}</button>)}
        </div> : <div className="sticker-tray" role="group" aria-label="选择小龙表情包">
          {(Object.keys(stickers) as StickerId[]).map(id => <button type="button" key={id} aria-pressed={sticker === id} onClick={() => {
            setSticker(id); setPicker(false); pickerTrigger.current?.focus({ preventScroll: true });
          }}><DragonSticker id={id}/></button>)}
        </div>}
      </div>}
      {lengthWarning && <small role="status">回复已到长度上限，删去几个字就能插入表情。</small>}
      <div className="reply-form"><input ref={input} value={reply} maxLength={replyLimit} onChange={event => {setReply(event.target.value); setLengthWarning(false);}} placeholder="留下你的想法…" aria-label="回复内容"/>
        <button type="button" ref={pickerTrigger} className="sticker-trigger" aria-label="表情符号和表情包" title="表情符号和表情包" aria-expanded={picker} onClick={() => setPicker(!picker)}><Icon name="smile" size={20}/></button>
        <button className="icon-button" disabled={!canReply} aria-label="发送回复"><Icon name="send" size={18}/></button>
      </div>
    </form>
  </div>;
}
