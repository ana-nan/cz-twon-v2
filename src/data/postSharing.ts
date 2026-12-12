import { isSharedPostId, publicPost } from './sharedPost';
import type { Post } from './town';

const endpoint = import.meta.env.BASE_URL + 'api/shared-posts';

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
