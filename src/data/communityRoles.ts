import { boardOf, editorialBoards, type EditorialBoard } from './editorial';
import { ownsActivity } from './activity';
import { demoMode } from './demoAccounts';
import type { Post } from './town';

export const guestBoards: EditorialBoard[] = ['learning','poster','culture','ideas'];

export function guestCanRead(post:Post) {
  return post.category==='notice' && guestBoards.includes(boardOf(post));
}

export function visibleBoard(board:string,guest:boolean) {
  return !guest || board==='expert' || guestBoards.some(id=>id===board) ? board : guestBoards[0];
}

export type LocalRole = 'resident'|'anonymous';

export const labels = {
  'post.feature':'精选帖子',
  'post.pin':'置顶帖子',
  'post.delete':'删除帖子',
  'comment.delete':'删除评论',
  'comment.pin':'置顶评论',
  'comment.feature':'精选评论',
  'user.mute':'禁言与解禁',
  'banner.manage':'管理首页轮播',
  'activity.manage':'活动审核、删除与统计',
  'guest.session.local':'管理本机演示场次',
};
export type Grant = keyof typeof labels;
export type BoardGrants = Partial<Record<EditorialBoard, Grant[]>>;
export type GrantSet = {grants:Grant[]; boardGrants:BoardGrants};
const keys = Object.keys(labels) as Grant[];
const contentKeys = keys.filter(key=>key.startsWith('post.') || key.startsWith('comment.'));

export function readGrants(fields?:Partial<Record<Grant,unknown>>):GrantSet {
  const grants = keys.filter(key=>fields?.[key] === true);
  const boardGrants:BoardGrants = {};
  for (const board of editorialBoards) {
    const local = contentKeys.filter(key=>{
      const scope=fields?.[key];
      return Array.isArray(scope) && scope.includes(board.id);
    });
    if (local.length) boardGrants[board.id] = local;
  }
  return {grants,boardGrants};
}

export function demoGrants(boards:EditorialBoard[] | null):GrantSet {
  if (boards === null) return {grants:keys,boardGrants:{}};
  return readGrants(Object.fromEntries(contentKeys.map(key=>[key,boards])));
}

export function permissions(role:LocalRole, assigned:GrantSet, person:Person='student', invited=false) {
  const guest=person==='guest' || invited;
  const {grants,boardGrants}=guest ? readGrants() : assigned;
  const manageActivities=grants.includes('activity.manage');
  function content(post:Post,comment:boolean) {
    const local = post.category==='bottle' ? undefined : boardGrants[boardOf(post)];
    const has=(key:Grant)=>grants.includes(key) || !!local?.includes(key);
    const sortable=post.category==='notice'||post.category==='voice';
    return {
      remove:!comment && post.category==='heart'
        ? !guest && (manageActivities || !!ownsActivity(post,person))
        : has(comment?'comment.delete':'post.delete'),
      pin:comment ? has('comment.pin') : sortable && has('post.pin'),
      feature:comment ? has('comment.feature') : sortable && has('post.feature'),
    };
  }
  return {
    grants,boardGrants,person,guest,content,
    manager:grants.length>0 || Object.keys(boardGrants).length>0,
    mute:grants.includes('user.mute'),
    banners:grants.includes('banner.manage'),
    manageActivities,
    localTalks:grants.includes('guest.session.local'),
    activity:!guest && role==='resident',
  };
}

export const demoPeople = {
  student: ['学生','居民、悄悄龙'],
  teacher: ['老师','居民、悄悄龙'],
  manager: ['管理员老师','居民、悄悄龙，可设置管理范围'],
  guest: ['嘉宾','开放四个创智圈板块和大咖面对面'],
} as const;
export type Person = keyof typeof demoPeople;
export function readPerson():Person {
  if (!demoMode) return 'student';
  try {
    const value=sessionStorage.getItem('town-demo-person');
    if(value && Object.hasOwn(demoPeople,value))return value as Person;
  } catch { /* Browser storage unavailable. */ }
  return 'student';
}
