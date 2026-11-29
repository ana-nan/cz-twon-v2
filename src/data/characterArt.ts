import { asset, loadCustomDragon, type Outfit } from './town';

/** Resolve one outfit consistently for the world, wardrobe and player portrait. */
export function characterArt(outfit: Outfit): string {
  if (outfit === 'custom') return loadCustomDragon() ?? asset('characters/player.png');
  return asset(`characters/${outfit}.png`);
}
