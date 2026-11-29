import { bannerCovers, type Banner } from '../data/banners';

export function BannerPoster({ banner }: { banner: Banner }) {
  const coverIndex = bannerCovers.findIndex(cover => cover.src === banner.image);
  return <span className={coverIndex >= 0 ? 'banner-poster illustrated' : 'banner-poster'} data-cover={coverIndex}>
    <span className="banner-copy"><strong>{banner.title || '海报标题'}</strong>{banner.summary && <small>{banner.summary}</small>}</span>
    <img src={banner.image} alt="" draggable={false}/>
  </span>;
}
