import { boardOf, editorialBoards, type EditorialBoard } from './editorial';
import { ownsActivity } from './activity';
import { demoMode } from './demoAccounts';
import type { Post } from './town';

export function visibleBoard(board:string,guest:boolean,canReadVoice=false) {
  if (guest) return 'expert';
  return board==='voice' && !canReadVoice ? 'home' : board;
}

export type LocalRole = 'resident'|'anonymous'|'manager';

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
  'wish.manage':'查看心愿列表',
  'guest.session.host':'管理场次与邀请码',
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
  if (boards === null) return {grants:keys.filter(key=>key!=='guest.session.host'),boardGrants:{}};
  return readGrants(Object.fromEntries(contentKeys.map(key=>[key,boards])));
}

export function permissions(selected:LocalRole, assigned:GrantSet, person:Person='student', anonymousEnabled=false) {
  const guest=person==='guest';
  const canManage=!guest && (assigned.grants.length>0 || Object.keys(assigned.boardGrants).length>0 || (demoMode && person==='manager'));
  const canReadVoice=anonymousEnabled && !guest;
  const canUseAnonymous=canReadVoice && !canManage;
  const manager=canManage && selected==='manager';
  const role:LocalRole=manager?'manager':canUseAnonymous && selected==='anonymous'?'anonymous':'resident';
  // An eligible account only exercises its assigned grants while acting as an administrator.
  const {grants,boardGrants}=manager ? assigned : readGrants();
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
    canManage,manager,role,canUseAnonymous,canReadVoice,
    manageWishes:grants.includes('wish.manage'),
    hostTalks:grants.includes('guest.session.host'),
    mute:grants.includes('user.mute'),
    banners:grants.includes('banner.manage'),
    manageActivities,
    localTalks:grants.includes('guest.session.local'),
    activity:!guest && role!=='anonymous',
  };
}

export const demoPeople = {
  student: ['学生','使用学生的校园身份'],
  teacher: ['老师','使用老师的校园身份'],
  manager: ['管理员老师','在信息墙「我的身份」切换普通居民和管理员'],
  guest: ['嘉宾','使用邀请码进入「大咖面对面」'],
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
