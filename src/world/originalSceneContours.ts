import { originalPropContours } from './originalPropContours';
import { originalFoliageContours } from './originalFoliageContours';
import { originalArchitectureContours } from './originalArchitectureContours';
import { originalInfrastructureContours } from './originalInfrastructureContours';
import { originalRemainingFoliageContours } from './originalRemainingFoliageContours';
import { originalRearInfrastructureContours } from './originalRearInfrastructureContours';
import { originalSkyContours } from './originalSkyContours';

/** All coordinates are original artwork pixels, not independent placements. */
export const originalSceneSize = { width: 1671, height: 941 };
export type OriginalSceneContour = {
  id: string; path: string; nightPath?: string; z: number;
  dayHidden?: boolean; nightHidden?: boolean;
  excludePath?: string; nightExcludePath?: string;
  excludePaths?: string[]; nightExcludePaths?: string[];
};
export const originalSceneContours: OriginalSceneContour[] = [
  ...originalSkyContours,
  ...originalArchitectureContours,
  ...originalPropContours,
  ...originalFoliageContours,
  ...originalInfrastructureContours,
  ...originalRemainingFoliageContours,
  ...originalRearInfrastructureContours,
];
