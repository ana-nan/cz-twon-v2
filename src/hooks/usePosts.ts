import { permissions, type LocalRole } from '../data/communityRoles';
import type { StickerId } from '../data/discussions';
import { readTextRuns, type TextRun } from '../data/postText';
import { normalizeIdentity, readAnonymousIdentity, type AnonymousIdentity } from '../data/anonymousIdentity';
import { useCallback, useEffect, useState } from 'react';
import { initialPosts, outfits, places, type Post, type ActivityMeeting, type PostCategoryId, type NoticeType, type Poll, type Outfit } from '../data/town';

const key = 'chuangzhi-town-posts-v3';
const removedKey='town-removed-posts-v1';
function readRemoved():string[] {
  try {
    const ids=JSON.parse(localStorage.getItem(removedKey)??'[]');
    return Array.isArray(ids)?ids.filter(id=>typeof id==='string'):[];
  } catch {return [];}
}
const legacyCategories: Record<string, PostCategoryId> = { signal: 'notice', poster: 'notice', learning: 'bottle', culture: 'bottle', voice: 'voice', heart: 'heart', ideas: 'bottle' };
function anonymize(post: Post): Post {
  return post.category === 'voice' ? { ...post, anonymousIdentity: normalizeIdentity(post.anonymousIdentity ?? {name:post.anonymousName}), author: normalizeIdentity(post.anonymousIdentity ?? {name:post.anonymousName}).name, avatar: 'player', comments: post.comments.map(comment => ({ ...comment, author: comment.anonymousIdentity ? normalizeIdentity(comment.anonymousIdentity).name : '匿名回应', anonymousIdentity:comment.anonymousIdentity?normalizeIdentity(comment.anonymousIdentity):undefined })) } : post;
}
// Date the sample replies once, when this browser first imports the demo.
const seedPosts = new Map(initialPosts.map(post => [post.id, post]));
function restorePost(post: Post): Post {
  const seed = seedPosts.get(post.id);
  const minutes = Number(seed?.time.match(/^(\d+) 分钟前$/)?.[1] ?? 60);
  const sampleTime = Date.now() - minutes * 60000;
  return anonymize({
    ...post,
    // Update the two original invitations without rewriting user-authored posts.
    body: seed && ['daily-heart', 'post-3'].includes(post.id) && post.body === seed.body.replace('活动岛', '心情驿站')
      ? seed.body : post.body,
    owned: post.owned ?? !seed,
    pinnedReplyId: post.pinnedReplyId ?? seed?.pinnedReplyId,
    comments: post.comments.map(reply =>
      reply.createdAt == null && seed?.comments.some(item => item.id === reply.id)
        ? { ...reply, createdAt: sampleTime } : reply),
  });
}
function readPosts(): Post[] {
  try {
    const saved = localStorage.getItem(key);
    let data: unknown = JSON.parse(saved ?? localStorage.getItem('chuangzhi-town-posts-v2') ?? 'null');
    if (!saved && Array.isArray(data)) data = data.map(post => {
      if (!post || typeof post !== 'object') return post;
      const seed = initialPosts.find(item => item.id === post.id);
      return seed ? { ...seed, comments: post.comments, replies: post.comments?.length ?? 0 } : { ...post, category: legacyCategories[post.category] ?? post.category, noticeType: post.category === 'signal' ? 'signal' : 'poster' };
    });
    if (Array.isArray(data) && data.length && data.every(post => post && typeof post.id === 'string' && typeof post.title === 'string' && typeof post.body === 'string' && typeof post.author === 'string' && typeof post.time === 'string' && typeof post.replies === 'number' && places.some(place => place.id === post.category) && (outfits.some(outfit=>outfit.id===post.avatar)||post.avatar==='campus') && Array.isArray(post.comments) && post.comments.every((comment: { id?: unknown; text?: unknown; author?: unknown }) => comment && typeof comment.id === 'string' && typeof comment.text === 'string' && typeof comment.author === 'string'))) return data.map(post => restorePost({ ...post, textRuns: readTextRuns(post.textRuns, post.body) }));
  } catch { /* A fresh local demo also works when storage is unavailable. */ }
  return structuredClone(initialPosts).map(restorePost);
}
export function usePosts(profile: {name:string;avatar:Outfit;customAvatar?:string} = {name:'我',avatar:'player'},role:LocalRole='resident',blocked=false) {
  const access=permissions(role);
  const [removed,setRemoved]=useState(readRemoved);
  const [storageError, setStorageError] = useState(false);
  const [posts, setPosts] = useState<Post[]>(()=>readPosts().filter(p=>!removed.includes(p.id)));
  useEffect(() => { setPosts(current => { const missing = initialPosts.filter(seed => !removed.includes(seed.id) && !current.some(post => post.id === seed.id)); return missing.length ? [...missing.map(restorePost), ...current] : current; }); }, [removed]);
  useEffect(() => { try { localStorage.setItem(removedKey,JSON.stringify(removed)); localStorage.setItem(key, JSON.stringify(posts)); setStorageError(false); } catch { setStorageError(true); } }, [posts,removed]);
  const importSharedPost = useCallback((post: Post) => {
    if(removed.includes(post.id))return;
    setPosts(current => current.some(item => item.id === post.id)
      ? current : [anonymize({ ...post, owned: false }), ...current]);
  }, [removed]);
  function removePost(id:string,replyId?:string) {
    if(!access.moderate)return;
    if(replyId===undefined){
      setRemoved(ids=>[...ids,id]);
      setPosts(current=>current.filter(post=>post.id!==id));
      return;
    }
    setPosts(current=>current.map(post=>{
      if(post.id!==id)return post;
      const comments=post.comments.filter(c=>c.id!==replyId);
      return {...post,comments,replies:comments.length,pinnedReplyId:post.pinnedReplyId===replyId?'':post.pinnedReplyId};
    }));
  }
  const createPost = (title: string, body: string, category: PostCategoryId, noticeType?: NoticeType, images?: string[], poll?: Poll, anonymousName?: string, anonymousIdentity?: AnonymousIdentity, meeting?: ActivityMeeting, textRuns?: TextRun[]) => {
    if(blocked || (role==='anonymous' && category!=='voice'))return;
    const post: Post = anonymize({ owned: true, id: crypto.randomUUID(), title, body, textRuns, category, images, poll, meeting: category === 'heart' ? meeting : undefined, anonymousIdentity:category==='voice'?normalizeIdentity(anonymousIdentity??{name:anonymousName}):undefined, anonymousName: category === 'voice' ? anonymousName?.trim().slice(0,20) : undefined, noticeType: category === 'notice' ? noticeType ?? 'poster' : undefined, author: profile.name, avatar: category==='voice'?'player':profile.avatar, customAvatar:category==='voice'?undefined:profile.customAvatar, time: '刚刚', replies: 0, comments: [] });
    setPosts(current => [post, ...current]);
  };
  const replyToPost = (id: string, text: string, sticker?: StickerId, textRuns?: TextRun[]) => {
    if (blocked || (!text.trim() && !sticker)) return;
    const reply = { id: crypto.randomUUID(), createdAt: Date.now(), fromMe: true, text: text.trim(), textRuns, sticker };
    setPosts(current => current.map(post => {
      if (post.id !== id) return post;
      const anonymousIdentity = post.category === 'voice' || role==='anonymous' ? readAnonymousIdentity() : undefined;
      const comments = [...post.comments, { ...reply, author: anonymousIdentity?.name ?? profile.name,
        avatar: anonymousIdentity ? undefined : profile.avatar, customAvatar: anonymousIdentity ? undefined : profile.customAvatar, anonymousIdentity }];
      return { ...post, comments, replies: comments.length };
    }));
  };
  const pinReply = (id: string, replyId: string) => setPosts(current => current.map(post => {
    if (post.id !== id || !access.moderate || !post.comments.some(reply => reply.id === replyId)) return post;
    // Keep an explicit cleared value so restoring a seeded post does not re-pin it.
    return { ...post, pinnedReplyId: post.pinnedReplyId === replyId ? '' : replyId };
  }));
  const voteOnPost = (id: string, option: number) => setPosts(current => current.map(post => {
    if (post.id !== id || !post.poll || post.poll.selected !== undefined || !Number.isInteger(option) || !post.poll.options[option]) return post;
    return {...post, poll: {...post.poll, selected: option, options: post.poll.options.map((item,index) => ({...item,votes:item.votes+(index===option?1:0)}))}};
  }));
  const toggleLike = (id:string) => setPosts(current => current.map(post =>
    post.id === id ? {...post,liked:!post.liked} : post));
  return { posts, removed, removePost, importSharedPost, createPost, replyToPost, pinReply, voteOnPost, toggleLike, storageError };
}
