import { beijingTime } from './townTime';
import { asset } from './town';

export const bannerCovers = [
  { name: '创客工坊', src: asset('landmarks/innovation-workshop.png') },
  { name: '湖畔凉亭', src: asset('landmarks/heart-gazebo.png') },
  { name: '学习小屋', src: asset('landmarks/learning-house.png') },
];
export type Banner = {
  id: string; title: string; summary: string; image: string;
  target: 'post' | 'url'; link: string; state: 'draft' | 'published' | 'withdrawn';
  starts: string; ends: string;
};

export const initialBanners: Banner[] = [
  { id: 'maker-night', title: '周五创客夜', summary: '带上作品，周五晚七点见', image: bannerCovers[0].src, link: 'post-2' },
  { id: 'weekend-poll', title: '周末去哪玩？', summary: '给下一场活动投一票', image: bannerCovers[1].src, link: 'daily-poll-weekend' },
  { id: 'reading-notes', title: '文献阅读手记', summary: '一份可复用的笔记模板', image: bannerCovers[2].src, link: 'daily-learning' },
].map(banner => ({ ...banner, state: 'published', target: 'post', starts: '', ends: '' }));

export function bannerStatus(banner: Banner, now: number) {
  if (banner.state === 'draft') return '草稿';
  if (banner.state === 'withdrawn') return '已撤下';
  if (banner.ends && beijingTime(banner.ends) <= now) return '已结束';
  if (banner.starts && beijingTime(banner.starts) > now) return '待上线';
  return '展示中';
}
export function isHttps(value: string) {
  try {
    const url = new URL(value);
    return /^https:\/\/[^\s/\\]/i.test(value) && !/[\s\\]/.test(value) && url.protocol === 'https:' && !url.username && !url.password;
  } catch { return false; }
}
