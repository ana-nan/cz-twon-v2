import { Fragment, memo, type CSSProperties } from 'react';
import { asset } from '../data/town';
import type { OriginalSceneAssetSet } from './originalSceneAssets';
import { paperFilterId } from './paperCutoutStyle';
import { drawScenePencil, needsPencil } from './scenePencil';
import './original-scene-layers.css';

/** Independent transparent cutouts, registered in the original coordinate system.
 * Their hidden backing has been removed from WorldEnvironment. */
export const OriginalSceneLayers = memo(function OriginalSceneLayers({ night, scene }: {
  night: boolean; scene?: OriginalSceneAssetSet;
}) {
  if (!scene) return null;
  const sx = 1600 / scene.source.width, sy = 900 / scene.source.height;
  return <>
    <canvas className="scene-pencil" aria-hidden="true" width={scene.source.width} height={scene.source.height}
      style={{ left: 0, top: 0, width: 1600, height: 900, zIndex: 1 }}
      ref={canvas => { if (canvas) drawScenePencil(canvas, night); }}/>
    {scene.scenes[night ? 'night' : 'day'].map(item => {
      const src = asset(item.src);
      const bounds = { left: item.x * sx, top: item.y * sy, width: item.width * sx, height: item.height * sy, zIndex: item.z };
      return <Fragment key={item.id}>
        <img src={src} alt="" draggable={false} aria-hidden="true"
          className={`original-scene-cutout${night ? ' is-night-cutout' : ''}`}
          data-original-entity={item.id} data-source-art="original-pixels-v2"
          width={item.width} height={item.height}
          style={{ ...bounds, '--cutout-paper': `url(#${paperFilterId(item.id, night)})` } as CSSProperties}/>
        {needsPencil(item.id) &&
          <canvas className="scene-pencil" aria-hidden="true" width={item.width} height={item.height}
            style={{ ...bounds, maskImage: `url("${src}")` }}
            ref={canvas => { if (canvas) drawScenePencil(canvas, night, item); }}/>}
      </Fragment>;
    })}
  </>;
});
