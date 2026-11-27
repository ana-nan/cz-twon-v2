import { bannerCovers, type Banner } from '../data/banners';

export function BannerPoster({ banner }: { banner: Banner }) {
  const illustrated = bannerCovers.some(cover => cover.src === banner.image);
  return <span className={illustrated ? 'banner-poster illustrated' : 'banner-poster'}>
    <span className="banner-copy"><strong>{banner.title || '海报标题'}</strong>{banner.summary && <small>{banner.summary}</small>}</span>
    <img src={banner.image} alt="" draggable={false}/>
  </span>;
}
