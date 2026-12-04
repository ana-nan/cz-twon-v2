import { useEffect, useState } from 'react';
import { asset } from '../data/town';
import manifest from './originalSceneManifest.generated.json';

export type OriginalEntityAsset = {
  id: string; x: number; y: number; width: number; height: number; z: number; src: string;
};
export type OriginalSceneAssetSet = {
  version: number;
  source: { width: number; height: number };
  backgrounds: { day: string; night: string };
  scenes: { day: OriginalEntityAsset[]; night: OriginalEntityAsset[] };
};
let loaded: OriginalSceneAssetSet | undefined;
let pending: Promise<OriginalSceneAssetSet> | undefined;
function loadScene() {
  return pending ??= Promise.resolve().then(async () => {
    const data: OriginalSceneAssetSet = manifest;
    if (data.version !== 2 || !data.scenes?.day?.length || !data.scenes?.night?.length) throw new Error('Invalid original scene manifest');
    const paths = new Set([data.backgrounds.day, data.backgrounds.night, ...data.scenes.day.map(layer => layer.src), ...data.scenes.night.map(layer => layer.src)]);
    // Decode all entities before replacing the backing: never flash an empty town.
    await Promise.all([...paths].map(async path => {
      const image = new Image(); image.src = asset(path); await image.decode();
    }));
    loaded = data;
    return data;
  }).catch(error => { pending = undefined; throw error; });
}

export function useOriginalSceneAssets() {
  const [scene, setScene] = useState(loaded);
  useEffect(() => {
    let active = true;
    loadScene().then(data => { if (active) setScene(data); }).catch(error => {
      if (active) console.warn('Using original unsplit illustration:', error);
    });
    return () => { active = false; };
  }, []);
  return scene;
}
