import type { TextRun } from './postText';
import type { AnonymousIdentity } from './anonymousIdentity';
import type { Outfit } from './town';

// The wishing pool collects activity wishes and routes them to the responsible department.
// The Feishu push is a front-end simulation: `push` keeps the card meta that would be sent.
export type WishCategoryId = 'sports' | 'study' | 'maker' | 'volunteer' | 'club' | 'career' | 'mind' | 'misc';
export type WishCategory = { id: WishCategoryId; name: string; symbol: string; color: string; department: string; contact: string; hint: string };

export const wishCategories: WishCategory[] = [
  { id: 'sports', name: '文体活动', symbol: '⚽', color: '#e0806c', department: '文体活动部', contact: '文体部老师', hint: '球赛、运动会、歌舞展演' },
  { id: 'study', name: '学习交流', symbol: '📚', color: '#6f9fe8', department: '学业发展中心', contact: '学业指导老师', hint: '讲座、读书会、考研互助' },
  { id: 'maker', name: '创客实践', symbol: '🛠', color: '#e2a43c', department: '创新创业学院', contact: '创客空间负责老师', hint: '工作坊、小发明、竞赛组队' },
  { id: 'volunteer', name: '志愿公益', symbol: '♡', color: '#5fae85', department: '志愿者协会', contact: '志愿服务指导老师', hint: '校园服务、公益行动' },
  { id: 'club', name: '社团联谊', symbol: '🎪', color: '#b58ae0', department: '社团联合会', contact: '社团指导老师', hint: '联合活动、招新、嘉年华' },
  { id: 'career', name: '就业实践', symbol: '🧭', color: '#4fb3c4', department: '就业指导中心', contact: '就业指导老师', hint: '企业参访、实习分享、简历门诊' },
  { id: 'mind', name: '心灵放松', symbol: '🌿', color: '#e293b4', department: '心理健康教育中心', contact: '心理老师', hint: '解压活动、正念、轻音乐' },
  { id: 'misc', name: '其他愿望', symbol: '✦', color: '#98a1ae', department: '学工办公室', contact: '学工办老师', hint: '暂时归不到上面的好点子' },
];
export const wishCategoryOf = (id: WishCategoryId) => wishCategories.find(category => category.id === id) ?? wishCategories[wishCategories.length - 1];

export type ExpectWhenId = 'week' | 'month' | 'term' | 'anytime';
export const expectWhens: { id: ExpectWhenId; name: string }[] = [
  { id: 'week', name: '本周就想' },
  { id: 'month', name: '一个月内' },
  { id: 'term', name: '这学期就好' },
  { id: 'anytime', name: '什么时候都行' },
];
export const expectWhenOf = (id: ExpectWhenId) => expectWhens.find(item => item.id === id) ?? expectWhens[3];

export type WishStatus = 'proposed' | 'pushed' | 'processing' | 'fulfilled';
export const wishStatusMeta: Record<WishStatus, { name: string; note: string }> = {
  proposed: { name: '活动心愿', note: '已记在活动岛' },
  pushed: { name: '已推送', note: '愿望已通过飞书机器人送给负责老师' },
  processing: { name: '筹划中', note: '老师已经收到，正在想办法' },
  fulfilled: { name: '已点亮', note: '愿望实现，泡泡点亮啦' },
};

export type WishComment = { textRuns?: TextRun[]; id: string; text: string; author: string; avatar?: Outfit; customAvatar?: string; anonymousIdentity?: AnonymousIdentity; time?: string };
export type WishFulfillment = { summary: string; activity: string; when: string; by: string; images?: string[] };
export type Wish = {
  textRuns?: TextRun[];
  id: string;
  category: WishCategoryId;
  title: string;
  detail: string;
  expect: ExpectWhenId;
  author: string;
  avatar?: Outfit;
  customAvatar?: string;
  anonymousIdentity?: AnonymousIdentity;
  createdAt: number;
  time: string;
  status: WishStatus;
  push?: { department: string; contact: string; sentAt: string };
  plusOnes: number;
  plusByMe?: boolean;
  comments: WishComment[];
  fulfillment?: WishFulfillment;
};

const daysAgo = (days: number, label?: string) => ({ createdAt: Date.now() - days * 86400000, time: label ?? (days <= 0 ? '今天' : `${days} 天前`) });

export const initialWishes: Wish[] = [
  { id: 'wish-night-run', category: 'sports', title: '把湖边小路变成周五夜光跑道', detail: '晚上想去湖边跑步，但那段路灯光太暗了。希望周五晚上能亮起地灯，再设一两个饮水点，大家跑起来也更安全。', expect: 'term', author: '阿柚', avatar: 'explorer', ...daysAgo(6, '上周'), status: 'fulfilled', push: { department: '文体活动部', contact: '文体部老师', sentAt: '上周一 09:12' }, plusOnes: 23, plusByMe: true, comments: [
    { id: 'wnr-c1', author: '小满', avatar: 'mushroom', text: '加一！最好再有个集中热身的集合点。', time: '5 天前' },
    { id: 'wnr-c2', author: '程序龙', avatar: 'campus', text: '可以顺便统计打卡圈数，跑满十次换个小徽章。', time: '4 天前' },
  ], fulfillment: { summary: '我们和后勤处一起试运行了湖畔夜光跑道：每周五 18:30–21:00 亮灯，沿线设两个饮水点和一个热身集合点，第一期先跑四周，欢迎大家反馈体验。', activity: '湖畔夜光跑 · 第一期', when: '本月起每周五晚', by: '文体活动部 · 王老师' } },
  { id: 'wish-swap-market', category: 'misc', title: '想要一个周末旧物交换市集', detail: '宿舍里总有读完的书、多出来的小物件，直接扔掉太可惜。想有个固定的小市集，带一件旧物就能来换一段新故事。', expect: 'month', author: '小蓝子', avatar: 'mushroom', ...daysAgo(9, '两周前'), status: 'fulfilled', push: { department: '学工办公室', contact: '学工办老师', sentAt: '两周前 14:40' }, plusOnes: 31, comments: [
    { id: 'wsm-c1', author: '云云', avatar: 'campus', text: '扉页夹一张纸条的玩法也搬过去吧！', time: '8 天前' },
  ], fulfillment: { summary: '首场「小镇旧物市集」已经办起来了：本周六 14:00–16:00 在公告栏旁的小桌，带一件干净的旧物即可参加，扉页夹纸条的玩法也保留。之后视人气每月一场。', activity: '小镇旧物市集 · 首场', when: '本周六下午', by: '学工办 · 李老师' } },
  { id: 'wish-night-study', category: 'study', title: '期末周想要一间通宵自习室', detail: '期末周图书馆闭馆太早，宿舍又容易犯困。希望期末两周能开放一间通宵自习室，哪怕名额少一点也好。', expect: 'term', author: '墨枝', avatar: 'explorer', ...daysAgo(2), status: 'processing', push: { department: '学业发展中心', contact: '学业指导老师', sentAt: '昨天 08:05' }, plusOnes: 47, comments: [
    { id: 'wns-c1', author: '匿名回应', anonymousIdentity: { name: '云朵来客', symbol: '☁', color: '#8fb6e8' }, text: '太需要了，去年期末只能在楼梯间背书。', time: '昨天' },
    { id: 'wns-c2', author: '工仔', avatar: 'campus', text: '建议配上热水和充电插口，别的都好说。', time: '今天' },
  ] },
  { id: 'wish-latte-class', category: 'club', title: '想学做一杯好看的拉花咖啡', detail: '一直觉得拉花很治愈。希望咖啡社或后勤的咖啡站能开一次小工作坊，教教最基础的奶泡和心形拉花。', expect: 'month', author: '奶茶龙', avatar: 'mushroom', ...daysAgo(1), status: 'processing', push: { department: '社团联合会', contact: '社团指导老师', sentAt: '今天 10:21' }, plusOnes: 12, comments: [] },
  { id: 'wish-lawn-concert', category: 'sports', title: '草坪音乐会可以加一个点歌环节', detail: '听说草坪音乐会已经在筹备了！想要一个现场点歌的小箱子，投纸条或扫码都行，让大家的歌单被听见。', expect: 'month', author: '星河', avatar: 'campus', ...daysAgo(0), status: 'pushed', push: { department: '文体活动部', contact: '文体部老师', sentAt: '今天 09:47' }, plusOnes: 8, comments: [
    { id: 'wlc-c1', author: '小满', avatar: 'mushroom', text: '点歌箱可爱！也可以现场抽纸条念祝福。', time: '2 小时前' },
  ] },
  { id: 'wish-ai-workshop', category: 'maker', title: '希望有一场 AI 工具上手工作坊', detail: '想认真学几个能帮上学习和做作品的小工具，最好是从零开始的实操，两小时做完一个小东西那种。', expect: 'month', author: '月光小龙', anonymousIdentity: { name: '月光小龙', symbol: '☾', color: '#b7a7e0' }, ...daysAgo(1), status: 'pushed', push: { department: '创新创业学院', contact: '创客空间负责老师', sentAt: '昨天 16:33' }, plusOnes: 15, comments: [] },
  { id: 'wish-resume-chat', category: 'career', title: '想和企业前辈聊聊求职简历', detail: '快到投简历的季节了，网上模板看了一堆还是心里没底。想要一场小型的简历门诊，前辈帮我圈圈重点就好。', expect: 'month', author: '云云', avatar: 'campus', ...daysAgo(3), status: 'pushed', push: { department: '就业指导中心', contact: '就业指导老师', sentAt: '3 天前 11:20' }, plusOnes: 5, comments: [] },
  { id: 'wish-park-music', category: 'mind', title: '操场傍晚能不能放点轻音乐', detail: '傍晚在操场散步的时候，如果广播放一点轻轻的钢琴或自然声，一天的疲惫好像会散得快一些。', expect: 'anytime', author: '匿名小龙', anonymousIdentity: { name: '匿名小龙', symbol: '♪', color: '#9db4d8' }, ...daysAgo(4), status: 'pushed', push: { department: '心理健康教育中心', contact: '心理老师', sentAt: '4 天前 17:58' }, plusOnes: 6, comments: [] },
  { id: 'wish-boardgame-night', category: 'club', title: '想在广场办一次桌游之夜', detail: '认识新朋友最好的方式就是一起玩桌游！希望社团联速能办一次桌游之夜，简单规则、随到随玩的那种。', expect: 'month', author: '程序龙', avatar: 'campus', ...daysAgo(5), status: 'pushed', push: { department: '社团联合会', contact: '社团指导老师', sentAt: '5 天前 19:04' }, plusOnes: 9, comments: [
    { id: 'wbn-c1', author: '阿柚', avatar: 'explorer', text: '我可以带两盒入门桌游过去！', time: '4 天前' },
  ] },
];

// Demo notices for the header bell: they model what the system would send
// when a teacher fulfills a wish (the wisher and everyone who +1'd get told).
export type WishNotice = { id: string; wishId: string; kind: 'lit-mine' | 'lit-plus' | 'update'; text: string; time: string };
export const initialWishNotices: WishNotice[] = [
  { id: 'notice-lit-run', wishId: 'wish-night-run', kind: 'lit-plus', text: '你 +1 的愿望「把湖边小路变成周五夜光跑道」点亮啦，还愿反馈已送达。', time: '今天 09:30' },
  { id: 'notice-lit-market', wishId: 'wish-swap-market', kind: 'lit-plus', text: '你 +1 的愿望「周末旧物交换市集」实现咯，首场市集就定在本周六。', time: '昨天 15:02' },
];
