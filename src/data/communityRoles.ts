export const admins = {
  moderator: { title:'内容管理员', description:'精选评论、删除评论和帖子', icon:'chat' },
  editor: { title:'运营管理员', description:'管理首页轮播、发起活动', icon:'poster' },
  admin: { title:'高级管理员', description:'内容、运营、禁言与场次管理', icon:'settings' },
} as const;
export type LocalRole = 'resident'|'anonymous'|keyof typeof admins;
export function permissions(role:LocalRole) {
  return {
    moderate: role==='moderator'||role==='admin',
    mute: role==='admin',
    banners: role==='editor'||role==='admin',
    activity: role!=='anonymous',
  };
}
