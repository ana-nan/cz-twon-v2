import type { Post } from './town';
export const editorialBoards = [
  { id:'signal', name:'前沿信号', icon:'sun' },
  { id:'poster', name:'创智海报栏', icon:'poster' },
  { id:'learning', name:'学习交流', icon:'book' },
  { id:'culture', name:'文化生活', icon:'coffee' },
  { id:'voice', name:'匿名开麦', icon:'mic' },
  { id:'heart', name:'活动岛', icon:'heart' },
  { id:'ideas', name:'智汇先锋', icon:'sparkle' },
] as const;
export type EditorialBoard = typeof editorialBoards[number]['id'];
export const boardOf = (post: Post): EditorialBoard => post.category === 'heart' ? 'heart' : post.category === 'voice' ? 'voice' : post.editorialBoard ?? (post.noticeType === 'signal' ? 'signal' : 'poster');
export function compareFeedPosts(a:Post,b:Post) {
  return (b.pinnedAt ?? 0) - (a.pinnedAt ?? 0) || Number(!!b.featured) - Number(!!a.featured);
}
