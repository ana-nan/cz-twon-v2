import { isSharedPostId, publicPost } from './sharedPost';
import type { Post } from './town';

const endpoint = import.meta.env.BASE_URL + 'api/shared-posts';

export function postHref(id:string) {
  return new URL('?' + new URLSearchParams({post:id}),window.location.href).href;
}

// Resolve only links to this app. Never fetch an arbitrary pasted URL.
export function linkedPostId(value:string):string|undefined {
  const raw=value.trim();
  if (!raw || raw.startsWith('#')) return;
  try {
    const here=new URL(window.location.href);
    const url=new URL(raw,here);
    const normalizePath=(path:string)=>path.replace(/\/index\.html$/, '/');
    if (url.origin!==here.origin || url.username || url.password ||
        normalizePath(url.pathname)!==normalizePath(here.pathname)) return;
    const ids=url.searchParams.getAll('post');
    if (ids.length===1 && ids[0]) return ids[0];
  } catch { /* The user may still be typing. */ }
}

// Share just the public content of the requested post, never the browser's feed.
export async function publishSharedPost(post: Post): Promise<void> {
  const snapshot = publicPost(post);
  if (!snapshot) throw new Error('这条动态暂时无法转发。');
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(snapshot),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')
      || (await response.json()).id !== post.id) {
    throw new Error('转发服务暂时不可用，请稍后重试。');
  }
}

export async function fetchSharedPost(id: string, signal?: AbortSignal): Promise<Post | undefined> {
  if (!isSharedPostId(id)) return;
  const response = await fetch(endpoint + '/' + id, { signal, cache: 'no-store' });
  if (response.status === 404) return;
  if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) {
    throw new Error('暂时无法读取分享的动态。');
  }
  const post = publicPost(await response.json());
  return post?.id === id ? post : undefined;
}
