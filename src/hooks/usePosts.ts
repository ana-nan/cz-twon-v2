import { localAccountId } from '../data/demoAccounts';
import { permissions, readGrants, type LocalRole } from '../data/communityRoles';
import type { StickerId } from '../data/discussions';
import { readTextRuns, type TextRun } from '../data/postText';
import { normalizeIdentity, readAnonymousIdentity, type AnonymousIdentity } from '../data/anonymousIdentity';
import { useCallback, useEffect, useState } from 'react';
import { activitySamples, seedActivity, ownsActivity } from '../data/activity';
import { initialPosts as basePosts, outfits, places, type Post, type PostCategoryId, type NoticeType, type Poll, type Outfit } from '../data/town';

const initialPosts = [...basePosts, ...activitySamples];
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
  if (post.category !== 'voice') return post;
  const anonymousIdentity = normalizeIdentity(post.anonymousIdentity ?? {name:post.anonymousName});
  return {
    ...post, anonymousIdentity, author:anonymousIdentity.name, avatar:'player', customAvatar:undefined,
    comments:post.comments.map(comment=>{
      const anonymous = comment.anonymousIdentity ? normalizeIdentity(comment.anonymousIdentity) : undefined;
      return {...comment, author:anonymous?.name ?? '匿名回应', anonymousIdentity:anonymous, avatar:undefined, customAvatar:undefined};
    }),
  };
}
// Date the sample replies once, when this browser first imports the demo.
const seedPosts = new Map(initialPosts.map(post => [post.id, post]));
function restorePost(post: Post): Post {
  const seed = seedPosts.get(post.id);
  const minutes = Number(seed?.time.match(/^(\d+) 分钟前$/)?.[1] ?? 60);
  const sampleTime = Date.now() - minutes * 60000;
  const pinnedReplyId = post.pinnedReplyId ?? seed?.pinnedReplyId;
  return anonymize({
    ...seedActivity(post),
    featured: post.featured ?? seed?.featured ?? false,
    // Old snapshots had a single combined featured/pinned comment.
    featuredReplyIds: post.featuredReplyIds ?? (pinnedReplyId ? [pinnedReplyId] : []),
    // Update the two original invitations without rewriting user-authored posts.
    body: seed && ['daily-heart', 'post-3'].includes(post.id) && post.body === seed.body.replace('活动岛', '心情驿站')
      ? seed.body : post.body,
    owned: post.owned ?? !seed,
    pinnedReplyId,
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
export function usePosts(profile: {name:string;avatar:Outfit;customAvatar?:string} = {name:'我',avatar:'player'},role:LocalRole='resident',blocked=false,access=permissions(role,readGrants())) {
  const [removed,setRemoved]=useState(readRemoved);
  const [storageError, setStorageError] = useState(false);
  const [posts, setPosts] = useState<Post[]>(()=>readPosts().filter(p=>!removed.includes(p.id)));
  useEffect(()=>{
    function syncRemoved(event:StorageEvent) {
      if (event.key!==removedKey) return;
      const ids=readRemoved();
      if (!ids.some(id=>!removed.includes(id))) return;
      const all=[...new Set([...removed,...ids])];
      setRemoved(all);
      setPosts(readPosts().filter(post=>!all.includes(post.id)));
    }
    window.addEventListener('storage',syncRemoved);
    return ()=>window.removeEventListener('storage',syncRemoved);
  },[removed]);
  useEffect(() => { setPosts(current => { const missing = initialPosts.filter(seed => !removed.includes(seed.id) && !current.some(post => post.id === seed.id)); return missing.length ? [...missing.map(restorePost), ...current] : current; }); }, [removed]);
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(posts));
      localStorage.setItem(removedKey,JSON.stringify(removed));
      setStorageError(false);
    } catch { setStorageError(true); }
  }, [posts,removed]);
  const importSharedPost = useCallback((post: Post) => {
    if(access.guest || removed.includes(post.id))return;
    setPosts(current => current.some(item => item.id === post.id)
      ? current : [anonymize({ ...post, owned: false }), ...current]);
  }, [removed,access.guest]);
  function removePost(id:string,replyId?:string) {
    const target=posts.find(post=>post.id===id);
    if(!target || !access.content(target,replyId!==undefined).remove)return false;
    if(replyId===undefined){
      setRemoved(ids=>[...ids,id]);
      setPosts(current=>current.filter(post=>post.id!==id));
      return true;
    }
    setPosts(current=>current.map(post=>{
      if(post.id!==id)return post;
      const comments=post.comments.filter(c=>c.id!==replyId);
      return {...post,comments,replies:comments.length,featuredReplyIds:post.featuredReplyIds?.filter(id=>id!==replyId),pinnedReplyId:post.pinnedReplyId===replyId?'':post.pinnedReplyId};
    }));
    return true;
  }
  const createPost = (title: string, body: string, category: PostCategoryId, noticeType?: NoticeType, images?: string[], poll?: Poll, anonymousName?: string, anonymousIdentity?: AnonymousIdentity, textRuns?: TextRun[], editorialBoard?:Post['editorialBoard']) => {
    if(!access.canUseAnonymous && (category==='voice' || editorialBoard==='voice' || role==='anonymous'))return;
    if(blocked || category==='heart' || access.guest || (role==='anonymous' && category!=='voice'))return;
    const post: Post = anonymize({ owned: true, authorId:localAccountId(access.person), id: crypto.randomUUID(), title, body, textRuns, category, images, poll, editorialBoard: category==='notice'?editorialBoard:undefined, anonymousIdentity:category==='voice'?normalizeIdentity(anonymousIdentity??{name:anonymousName}):undefined, anonymousName: category === 'voice' ? anonymousName?.trim().slice(0,20) : undefined, noticeType: category === 'notice' ? noticeType ?? 'poster' : undefined, author: profile.name, avatar: category==='voice'?'player':profile.avatar, customAvatar:category==='voice'?undefined:profile.customAvatar, time: '刚刚', replies: 0, comments: [] });
    setPosts(current => [post, ...current]);
  };
  function submitActivity(draft: Post) {
    if (blocked || !access.activity || removed.includes(draft.id) || draft.category !== 'heart' || !draft.meeting) return false;
    const prior = posts.find(post => post.id === draft.id);
    if (prior && (!ownsActivity(prior,access.person) || (prior.meeting?.review==='approved' && (prior.meeting.start ?? Infinity)<=Date.now()))) return false;
    const next: Post = {...draft, author:profile.name, avatar:profile.avatar, customAvatar:profile.customAvatar,
      owned:true, authorId:localAccountId(access.person), meeting:{...draft.meeting, owner:access.person, review:'pending', reason:undefined}};
    setPosts(list=>prior ? list.map(p=>p.id===next.id ? next : p) : [next,...list]);
    return true;
  }
  function reviewActivity(id:string, approve:boolean, reason='') {
    if (!access.manageActivities || (!approve && !reason.trim())) return;
    setPosts(list=>list.map(p=>p.category==='heart' && p.id===id && p.meeting?.review==='pending'
      ? {...p, meeting:{...p.meeting, review:approve?'approved':'rejected', reason:approve?undefined:reason.trim()}} : p));
  }
  const replyToPost = (id: string, text: string, sticker?: StickerId, textRuns?: TextRun[]) => {
    if (access.guest || blocked || (!text.trim() && !sticker)) return;
    const reply = { id: crypto.randomUUID(), createdAt: Date.now(), fromMe: true, authorId:localAccountId(access.person), text: text.trim(), textRuns, sticker };
    setPosts(current => current.map(post => {
      if (post.id !== id) return post;
      const anonymous = post.category==='voice' || role==='anonymous';
      if (anonymous && !access.canUseAnonymous) return post;
      const anonymousIdentity = anonymous ? readAnonymousIdentity() : undefined;
      const comments = [...post.comments, { ...reply, author: anonymousIdentity?.name ?? profile.name,
        avatar: anonymousIdentity ? undefined : profile.avatar, customAvatar: anonymousIdentity ? undefined : profile.customAvatar, anonymousIdentity }];
      return { ...post, comments, replies: comments.length };
    }));
  };
  function setCuration(id:string, action:'feature'|'pin', on:boolean, replyId?:string) {
    const now = Date.now();
    setPosts(current => current.map(post => {
      if (post.id !== id || !access.content(post,replyId!==undefined)[action]) return post;
      if (replyId === undefined) {
        return action === 'pin' ? {...post, pinnedAt: on ? now : undefined} : {...post, featured:on};
      }
      if (!post.comments.some(reply => reply.id === replyId)) return post;
      const featuredReplyIds = post.featuredReplyIds ?? [];
      if (action === 'pin') {
        // An empty string keeps a cleared example comment unpinned on reload.
        return {...post, featuredReplyIds, pinnedReplyId:on ? replyId : ''};
      }
      const remaining = featuredReplyIds.filter(item => item !== replyId);
      return {...post, featuredReplyIds:on ? [...remaining,replyId] : remaining};
    }));
  }
  const voteOnPost = (id: string, option: number) => setPosts(current => current.map(post => {
    if (access.guest || post.id !== id || !post.poll || post.poll.selected !== undefined || !Number.isInteger(option) || !post.poll.options[option]) return post;
    return {...post, poll: {...post.poll, selected: option, options: post.poll.options.map((item,index) => ({...item,votes:item.votes+(index===option?1:0)}))}};
  }));
  const toggleLike = (id:string) => setPosts(current => current.map(post =>
    !access.guest && post.id === id ? {...post,liked:!post.liked} : post));
  return { submitActivity, reviewActivity, posts, removed, removePost, importSharedPost, createPost, replyToPost, setCuration, voteOnPost, toggleLike, storageError };
}
