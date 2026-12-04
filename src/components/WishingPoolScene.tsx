import { getPlace, type Place } from '../data/town';
import { SceneWordmark } from './SceneWordmark';
import './activity-pool.css';

export function WishingPoolScene({ onVisit }: { onVisit: (place: Place) => void }) {
  const place = getPlace('wish');
  return <button type="button" className="activity-pool" aria-label="活动许愿池：许个活动愿望"
    style={{ left: place.position.x, top: place.position.y, width: place.width, height: place.height }}
    onClick={() => onVisit(place)}>
    <span className="pool-sign"><SceneWordmark text="许愿池"/></span>
  </button>;
}
