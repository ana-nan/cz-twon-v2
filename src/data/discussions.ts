import type { Post } from './town';

export const stickers = {
  hug: { dragon: 'kitty', label: '抱抱' },
  cheer: { dragon: 'jojo', label: '给你打气' },
  join: { dragon: 'mushroom', label: '算我一个' },
  noted: { dragon: 'campus', label: '收到啦' },
} as const;
export type StickerId = keyof typeof stickers;

export function popularDiscussions(posts: Post[], now: number) {
  const since = now - 7 * 24 * 60 * 60 * 1000;
  return posts.map(post => {
    const recent = post.comments.filter(reply => reply.createdAt !== undefined && reply.createdAt >= since && reply.createdAt <= now);
    const participants = new Set(recent.map(reply => reply.fromMe ? 'local-user' : 'guest:' + reply.author)).size;
    const latest = recent.reduce((last, reply) => Math.max(last, reply.createdAt!), 0);
    return { post, participants, replies: recent.length, latest };
  }).filter(item => item.replies > 0)
    .sort((a, b) => b.participants - a.participants || b.replies - a.replies || b.latest - a.latest || a.post.id.localeCompare(b.post.id))
    .slice(0, 3);
}
