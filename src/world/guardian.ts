import type { Point } from '../data/town';

export type GroundEllipse = Point & { rx: number; ry: number };
type GuardianPlacement = {
  anchor: Point;
  size: number;
  footprint: GroundEllipse;
  approach: Point;
  image: string;
  eyes: { x: number; y: number; rx: number; ry: number }[];
  tail: Point;
  core: Point;
};

// Scene-space anchors are the front edge of the plinth, not the image center.
export const guardianPlacement: GuardianPlacement = {
  anchor: { x: 1340, y: 414 }, size: 177,
  footprint: { x: 1335, y: 405, rx: 42, ry: 12 },
  approach: { x: 1280, y: 430 }, image: 'guardian/classic.png',
  eyes: [{ x: 302, y: 425, rx: 30, ry: 53 }, { x: 460, y: 451, rx: 44, ry: 56 }],
  tail: { x: 813, y: 659 }, core: { x: 388, y: 639 },
};
