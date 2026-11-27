import type { Post } from '../data/town';

export function PostText({ post, start = 0, end = post.body.length }: { post: Post; start?: number; end?: number }) {
  if (!post.textRuns) return <>{post.body.slice(start,end)}</>;
  let offset = 0;
  return <span className="formatted-post">{post.textRuns.map((run, index) => {
    const text = run.text.slice(Math.max(0,start-offset),Math.max(0,end-offset));
    offset += run.text.length;
    return text && (
    <span key={index} style={{ fontWeight: run.bold ? 700 : 400, fontStyle: run.italic ? 'italic' : undefined, color: run.color, fontSize: run.size }}>{text}</span>
    );
  })}</span>;
}


export function FeedPostText({ post, unread }: { post: Post; unread: boolean }) {
  const firstLineIsTitle = !!post.textRuns && post.body.split('\n')[0] === post.title;
  const bodyStart = firstLineIsTitle ? post.title.length + 1 : 0;
  return <><h4>{unread && <i aria-label="未读"/>}{firstLineIsTitle ? <PostText post={post} end={post.title.length}/> : post.title}</h4>
    {post.body !== post.title && post.body.length > bodyStart && <p><PostText post={post} start={bodyStart}/></p>}
  </>;
}
