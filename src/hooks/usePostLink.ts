import { useEffect, useState } from 'react';
import { fetchSharedPost } from '../data/postSharing';
import type { Post } from '../data/town';

const unavailable = '这条分享的动态不存在或暂时无法查看。';

export function usePostLink(posts: Post[], importPost: (post:Post) => void, removed:string[]) {
  const [id, setId] = useState(() => new URLSearchParams(window.location.search).get('post'));
  const [error, setError] = useState('');
  const deleted=!!id && removed.includes(id);
  const local = id ? posts.find(post => post.id === id) : undefined;
  const post = local?.category === 'notice' || local?.category === 'voice' ? local : undefined;

  useEffect(() => {
    if (!id || local || deleted) return;
    const request = new AbortController();
    fetchSharedPost(id, request.signal).then(shared => {
      if (request.signal.aborted) return;
      if (shared) importPost(shared);
      else setError(unavailable);
    }).catch(() => {
      if (!request.signal.aborted) setError('无法加载分享的动态，请刷新重试。');
    });
    return () => request.abort();
  }, [id, local, importPost, deleted]);

  function clear() {
    if (id === null) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('post');
    window.history.replaceState(window.history.state, '', url);
    setId(null);
  }

  let message = '';
  if (id !== null && !post) message = !id || local || deleted ? unavailable : error || '正在加载分享的动态…';
  return { active: id !== null, post, message, clear };
}
