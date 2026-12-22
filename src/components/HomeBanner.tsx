import { useEffect, useState } from 'react';
import type { Banner } from '../data/banners';
import { BannerPoster } from './BannerPoster';

export function HomeBanner({ banners, onManage }: { onManage?:(id?:string)=>void; banners: Banner[] }) {
  const [selected, setSelected] = useState('');
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  const index = Math.max(0, banners.findIndex(banner => banner.id === selected));
  const current = banners[index];

  useEffect(() => { setSelected(''); }, [banners[0]?.id]);
  useEffect(() => {
    if (banners.length < 2 || hover || focus) return;
    const timer = window.setTimeout(() => setSelected(banners[(index + 1) % banners.length].id), 7000);
    return () => clearTimeout(timer);
  }, [banners, index, hover, focus]);
  if (!current) return onManage
    ? <button type="button" className="banner-empty-entry" onClick={()=>onManage()}>＋ 添加首页轮播</button>
    : null;

  const turn = (step: number) => setSelected(banners[(index + step + banners.length) % banners.length].id);
  return <section className="home-banner" aria-label="创智圈轮播海报"
    onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)}
    onFocus={() => setFocus(true)} onBlur={event => setFocus(event.currentTarget.contains(event.relatedTarget))}>
    <BannerPoster key={current.id} banner={current}/>
    {onManage&&<button type="button" className="banner-edit-entry" onClick={()=>onManage(current.id)}>管理轮播</button>}
    {banners.length > 1 && <div className="banner-turns">
      <button type="button" aria-label="上一张海报" onClick={() => turn(-1)}>‹</button>
      <span>{index + 1} / {banners.length}</span>
      <button type="button" aria-label="下一张海报" onClick={() => turn(1)}>›</button>
    </div>}
  </section>;
}
