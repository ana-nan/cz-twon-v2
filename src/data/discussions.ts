import type { Post } from './town';

export const stickers = {
  hug: { dragon: 'kitty', label: '抱抱' },
  cheer: { dragon: 'jojo', label: '给你打气' },
  join: { dragon: 'mushroom', label: '算我一个' },
  noted: { dragon: 'campus', label: '收到啦' },
} as const;
export type StickerId = keyof typeof stickers;

// The featured series use short topic tags in the feed. Full titles stay searchable.
export const feedTopics:Record<string,string> = {
  'daily-culture':'周末去哪儿', 'daily-learning':'文献互助',
  'daily-ideas':'小作品分享', 'post-4':'本周灵感速递',
};

export function postTopics(post:Post) {
  const topics = new Map<string,string>();
  const add = (tag:string) => topics.set(tag.toLowerCase(),tag);
  if (feedTopics[post.id]) add(feedTopics[post.id]);
  for (const match of (post.title+' '+post.body).matchAll(/[#＃][ \t]*([\p{L}\p{N}_-]{1,40})(?![\p{L}\p{N}_-])/gu)) add(match[1]);
  return topics;
}

export function popularDiscussions(posts: Post[]) {
  const topics = new Map<string,{name:string;count:number;score:number}>();
  const ranked = posts.map(post=>{
    const replies = post.comments.length;
    const people = new Set(post.comments.map(r=>r.fromMe?'me':'user:'+r.author)).size;
    const score = people*2 + replies + Number(!!post.liked);
    postTopics(post).forEach((name,key)=>{
      const group=topics.get(key) ?? {name,count:0,score:0};
      group.count++;
      group.score+=score+2;
      topics.set(key,group);
    });
    return {post,replies,score};
  });
  return {
    topics:[...topics.values()].sort((a,b)=>b.score-a.score).slice(0,5),
    posts:ranked.filter(item=>item.score>0).sort((a,b)=>b.score-a.score).slice(0,5)
  };
}
