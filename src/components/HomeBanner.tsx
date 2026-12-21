import { useEffect, useState } from 'react';
import type { Banner } from '../data/banners';
import { BannerPoster } from './BannerPoster';
import './banners.css';

export function HomeBanner({ banners, onOpen, onManage }: { onManage?:()=>void; banners: Banner[]; onOpen: (banner: Banner) => void }) {
  const [selected, setSelected] = useState('');
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const index = Math.max(0, banners.findIndex(banner => banner.id === selected));
  const current = banners[index];

  useEffect(() => {
    if (banners.length < 2 || hover || focus) return;
    const timer = window.setTimeout(() => setSelected(banners[(index + 1) % banners.length].id), 7000);
    return () => clearTimeout(timer);
  }, [banners, index, hover, focus]);
  if (!current) return null;

  const turn = (step: number) => setSelected(banners[(index + step + banners.length) % banners.length].id);
  return <section className="home-banner" aria-label="创智圈轮播海报"
    onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
    onFocus={() => setFocus(true)} onBlur={event => setFocus(event.currentTarget.contains(event.relatedTarget))}>
    <button className="home-banner-open" onClick={() => onOpen(current)} aria-label={'查看海报：' + current.title}>
      <BannerPoster key={current.id} banner={current}/>
    </button>
    {onManage&&<button type="button" className="banner-edit-entry" onClick={onManage}>管理轮播</button>}
    {banners.length > 1 && <div className="banner-turns">
      <button type="button" aria-label="上一张海报" onClick={() => turn(-1)}>‹</button>
      <span>{index + 1} / {banners.length}</span>
      <button type="button" aria-label="下一张海报" onClick={() => turn(1)}>›</button>
    </div>}
  </section>;
}
