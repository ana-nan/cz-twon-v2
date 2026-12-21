import { editorialBoards } from './editorial';
import { normalizeIdentity } from './anonymousIdentity';
import { POST_LIMIT, readTextRuns } from './postText';
import type { Post } from './town';

const publicAvatars = ['player','mushroom','explorer','campus','kitty','batman','simpson','jojo'];

export function isSharedPostId(value: unknown): value is string {
  return typeof value === 'string' && /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i.test(value);
}

function validImage(src: unknown) {
  const limit = 800 * 1024;
  if (typeof src !== 'string' || src.length > Math.ceil(limit / 3) * 4 + 23) return false;
  const data = /^data:image\/(?:jpeg|png|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(src)?.[1];
  if (!data || data.length % 4) return false;
  const padding = data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0;
  return data.length * 3 / 4 - padding <= limit;
}

// Whitelist the same public fields before sending, saving and displaying a shared post.
export function publicPost(value: unknown): Post | undefined {
  if (!value || typeof value !== 'object') return;
  const post = value as Partial<Post>;
  const { id, category, title, body, images, poll } = post;
  if (!isSharedPostId(id) || (category !== 'notice' && category !== 'voice')) return;
  if (typeof title !== 'string' || !title.trim() || title.length > 60 ||
      typeof body !== 'string' || body.length > POST_LIMIT) return;
  if (images !== undefined && (!Array.isArray(images) || images.length > 3 || !images.every(validImage))) return;
  if (!body.trim() && !images?.length) return;

  const shared: Post = {
    id, category, title, body, images, textRuns: readTextRuns(post.textRuns, body),
    author: '小镇同学', avatar: 'player', time: '来自转发', owned: false, replies: 0, comments: [],
  };
  if (category === 'voice') {
    shared.anonymousIdentity = normalizeIdentity(post.anonymousIdentity ?? { name: post.anonymousName });
    shared.author = shared.anonymousIdentity.name;
  } else {
    if (typeof post.author !== 'string' || !post.author.trim() || post.author.length > 20) return;
    if (post.author.trim() !== '我') shared.author = post.author.trim();
    if (post.avatar && publicAvatars.includes(post.avatar)) shared.avatar = post.avatar;
    shared.editorialBoard = editorialBoards.find(board=>board.id===post.editorialBoard && board.id!=='voice' && board.id!=='heart')?.id;
    shared.noticeType = post.noticeType === 'signal' ? 'signal' : 'poster';
  }
  if (poll !== undefined) {
    if (!poll || typeof poll.question !== 'string' || !poll.question.trim() || poll.question.length > POST_LIMIT ||
        !Array.isArray(poll.options) || poll.options.length < 2 || poll.options.length > 6 ||
        !poll.options.every(item => typeof item?.label === 'string' && item.label.trim() && item.label.length <= 80)) return;
    const options = poll.options.map(({label}) => ({ label: label.trim(), votes: 0 }));
    if (new Set(options.map(item => item.label)).size !== options.length) return;
    shared.poll = { question: poll.question, options };
  }
  return shared;
}
