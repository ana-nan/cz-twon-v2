import { bannerCovers, type Banner } from '../data/banners';
import './banners.css';

export function BannerPoster({ banner }: { banner: Pick<Banner, 'image' | 'title' | 'summary'> }) {
  const coverIndex = bannerCovers.findIndex(cover => cover.src === banner.image);
  const hasText = !!(banner.title.trim() || banner.summary.trim());
  return <span className={'banner-poster ' + (coverIndex >= 0 ? 'illustrated' : 'banner-picture')} data-cover={coverIndex}>
    {hasText && <span className="banner-copy">
      {banner.title.trim() && <strong>{banner.title}</strong>}
      {banner.summary.trim() && <small>{banner.summary}</small>}
    </span>}
    <img src={banner.image} alt={hasText ? '' : '首页轮播图'} draggable={false}/>
  </span>;
}
