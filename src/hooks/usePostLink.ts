import { useEffect, useState } from 'react';
import { publishedActivity } from '../data/activity';
import { boardOf } from '../data/editorial';
import { fetchSharedPost, linkedPostId } from '../data/postSharing';
import { isSharedPostId } from '../data/sharedPost';
import type { Post } from '../data/town';

const unavailable = '这条分享的动态不存在或暂时无法查看。';

export function useLinkTarget(id: string | undefined, posts: Post[], removed: string[], guest: boolean, canReadVoice=false) {
  const local = id ? posts.find(post => post.id === id) : undefined;
  const allowed = !guest && !!id && !removed.includes(id);
  const lookupId = allowed && !local && isSharedPostId(id) ? id : undefined;
  const [result, setResult] = useState<{ id: string; post?: Post; failed?: boolean }>();

  useEffect(() => {
    if (!lookupId) { setResult(undefined); return; }
    const request = new AbortController();
    fetchSharedPost(lookupId, request.signal).then(post => {
      if (!request.signal.aborted) setResult({ id: lookupId, post });
    }).catch(() => {
      if (!request.signal.aborted) setResult({ id: lookupId, failed: true });
    });
    return () => request.abort();
  }, [lookupId]);

  const remote = lookupId && result?.id === lookupId ? result : undefined;
  const candidate = local ?? remote?.post;
  const post = allowed && candidate && (canReadVoice || boardOf(candidate)!=='voice') && (candidate.category === 'notice' || candidate.category === 'voice' || publishedActivity(candidate))
    ? candidate : undefined;
  return { post, needsImport: !!post && !local, loading: !!lookupId && !remote, failed: remote?.failed };
}

export function usePostLink(posts: Post[], importPost: (post:Post) => void, removed:string[], guest:boolean, canReadVoice=false) {
  const [id, setId] = useState(() => new URLSearchParams(window.location.search).has('post')
    ? linkedPostId(window.location.href) ?? '' : null);
  const target = useLinkTarget(id || undefined, posts, removed, guest, canReadVoice);
  const { post, needsImport } = target;
  useEffect(() => {
    if (needsImport && post) importPost(post);
  }, [needsImport, post, importPost]);

  function clear() {
    if (id === null) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('post');
    url.searchParams.delete('checkin');
    window.history.replaceState(window.history.state, '', url);
    setId(null);
  }

  let message = '';
  if (id !== null && !post) {
    message = target.loading ? '正在加载分享的动态…' : target.failed ? '无法加载分享的动态，请刷新重试。' : unavailable;
  }
  return { active: id !== null, post: needsImport ? undefined : post, message, clear };
}
