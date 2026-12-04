import { memo, type CSSProperties } from 'react';
import { asset } from '../data/town';
import type { OriginalSceneAssetSet } from './originalSceneAssets';
import { paperFilterId } from './paperCutoutStyle';
import './original-scene-layers.css';

/** Independent transparent cutouts, registered in the original coordinate system.
 * Their hidden backing has been removed from WorldEnvironment. */
export const OriginalSceneLayers = memo(function OriginalSceneLayers({ night, scene }: {
  night: boolean; scene?: OriginalSceneAssetSet;
}) {
  if (!scene) return null;
  const sx = 1600 / scene.source.width, sy = 900 / scene.source.height;
  return <>{scene.scenes[night ? 'night' : 'day'].map(item =>
    <img key={item.id} src={asset(item.src)} alt="" draggable={false} aria-hidden="true"
      className={`original-scene-cutout${night ? ' is-night-cutout' : ''}`}
      data-original-entity={item.id} data-source-art="original-pixels-v2"
      width={item.width} height={item.height}
      style={{ left: item.x * sx, top: item.y * sy, width: item.width * sx, height: item.height * sy, zIndex: item.z,
        '--cutout-paper': `url(#${paperFilterId(item.id, night)})` } as CSSProperties}/>
  )}</>;
});
