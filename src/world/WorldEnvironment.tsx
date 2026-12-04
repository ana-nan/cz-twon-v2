import { memo, useEffect, useRef, useState, type RefObject } from 'react';
import { ClassicPondBank, composeDaylight, pondBankImage } from './classicDaylight';
import { asset } from '../data/town';
import type { WorldRuntimeInput } from './types';
import { createMaterialMap, worldMaterials as scene } from './materials';
import { createMaterialRenderer } from './materialRenderer';
import type { OriginalSceneAssetSet } from './originalSceneAssets';
import './world-environment.css';

const loadImage = (path: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error('Scene asset unavailable'));
  image.src = asset(path);
});

type Props = { night: boolean; runtime: RefObject<WorldRuntimeInput>; registeredCutouts?: boolean; layeredScene?: OriginalSceneAssetSet };

export const WorldEnvironment = memo(function WorldEnvironment({ night, runtime, registeredCutouts = false, layeredScene }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [contextVersion, setContextVersion] = useState(0);

  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    let alive = true, frame = 0, previous = 0;
    let renderer: ReturnType<typeof createMaterialRenderer> | undefined;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    setReady(false);
    runtime.current.isWater = undefined;

    const draw = (now: number) => {
      if (!alive || document.hidden || !renderer) return;
      if (!previous || now - previous >= 15) {
        renderer.frame(previous ? Math.min((now - previous) / 1000, .08) : 0, runtime.current, reduced.matches);
        previous = now;
      }
      frame = requestAnimationFrame(draw);
    };
    const resume = () => {
      cancelAnimationFrame(frame);
      previous = 0;
      if (!document.hidden && renderer) frame = requestAnimationFrame(draw);
    };
    const contextLost = (event: Event) => {
      event.preventDefault();
      cancelAnimationFrame(frame);
      setReady(false);
    };
    const contextRestored = () => setContextVersion(version => version + 1);
    element.addEventListener('webglcontextlost', contextLost);
    element.addEventListener('webglcontextrestored', contextRestored);
    document.addEventListener('visibilitychange', resume);

    Promise.all([loadImage(scene.day), loadImage(scene.night), loadImage(pondBankImage),
      ...(layeredScene ? [loadImage(layeredScene.backgrounds.day), loadImage(layeredScene.backgrounds.night)] : [])
    ]).then(([base, nightImage, bank, dayBacking, nightBacking]) => {
      if (!alive) return;
      const dayImage = composeDaylight(base, bank);
      const materials = createMaterialMap(dayImage);
      // Original-pixel cutouts must stay registered with their backing artwork.
      // Keep water and sky alive without warping tree silhouettes underneath them.
      if (registeredCutouts) for (let i = 0; i < materials.pixels.data.length; i += 4) {
        materials.pixels.data[i + 1] = 0;
        materials.pixels.data[i + 2] = 0;
      }
      runtime.current.isWater = materials.isWater;
      renderer = createMaterialRenderer(element, dayBacking ?? dayImage, nightBacking ?? nightImage, materials.pixels, !registeredCutouts, !!layeredScene);
      renderer.frame(0, runtime.current, reduced.matches);
      setReady(true);
      resume();
    }).catch(error => {
      // The original day/night artwork is also the graceful WebGL fallback.
      if (alive) console.warn('Living world uses its still-art fallback:', error);
    });

    return () => {
      alive = false;
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', resume);
      element.removeEventListener('webglcontextlost', contextLost);
      element.removeEventListener('webglcontextrestored', contextRestored);
      renderer?.dispose();
      runtime.current.isWater = undefined;
    };
  }, [runtime, contextVersion, registeredCutouts, layeredScene]);

  return (
    <div className={`world-environment environment-classic ${night ? 'environment-night' : ''}`} data-separated-art={!!layeredScene} aria-label="创智龙广场">
      {!ready && <>
        <img className="world-still" src={asset(layeredScene?.backgrounds.day ?? scene.day)} alt="" draggable={false}/>
        {!layeredScene && <ClassicPondBank/>}
        <img className="world-still world-still-night" src={asset(layeredScene?.backgrounds.night ?? scene.night)} alt="" draggable={false}/>
      </>}
      <canvas ref={canvas} className={`world-materials ${ready ? 'is-ready' : ''}`} width={1600} height={900} aria-hidden="true"/>
    </div>
  );
});
