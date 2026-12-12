import type { OriginalEntityAsset } from './originalSceneAssets';
import { drawPlazaPencil } from './plazaPencil';

// Locations inside the original 1671 × 941 paintings. Keep the light marks in
// small groups and leave the rest of each painted silhouette quiet.
const leaves: Record<string, [number, number][]> = {
  'original-canopy-left': [[21, 62], [88, 21], [169, 26], [53, 189]],
  'original-canopy-right': [[1508, 18], [1572, 86], [1647, 41]],
  'original-island-tree-left': [[84, 231], [126, 206], [115, 254]],
  'original-island-tree': [[364, 214], [402, 201], [428, 247], [372, 270]],
  'original-bank-tree-near': [[1141, 302], [1199, 255], [1223, 305], [1187, 318]],
  'original-bank-tree-middle': [[1317, 244], [1369, 274], [1306, 287]],
  'original-bank-tree-far': [[1407, 220], [1461, 207], [1461, 250]],
  'original-bank-tree-edge': [[1627, 243]],
  'original-rock-islet': [[747, 315]],
  'original-pavilion-shore-flowerbed': [[74, 344], [152, 365], [262, 379]],
  'original-left-lakeside-hedge': [[28, 493], [148, 517]],
  'original-rear-right-rail-flowerbed': [[1148, 415]],
  'original-rear-left-lamp-flowerbed': [[681, 437]],
  'original-left-stool-garden': [[36, 553], [69, 616], [130, 640], [44, 688]],
  'original-left-stool-garden-inner': [[214, 566], [286, 551], [249, 599], [344, 611], [400, 653]],
  'original-stool-front-flowerbed': [[361, 770], [405, 763], [448, 789]],
  'original-right-bench-garden': [[1424, 569], [1403, 608], [1362, 660]],
  'original-right-terrace-flowerbed': [[1055, 838], [1240, 804], [1324, 752], [1348, 780]],
  'original-foreground-left': [[47, 854], [153, 881], [338, 883], [391, 915]],
  'original-foreground-right': [[1313, 911], [1438, 897], [1545, 885], [1611, 816]],
};

type Brush = (d: string, width?: number, opacity?: number) => void;
function foliage(points: [number, number][], chalk: Brush, ink: Brush, ctx: CanvasRenderingContext2D) {
  for (const [x,y] of points) {
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(Math.sin(x*.3+y)*.57);
    const size = (y < 420 ? .76 : 1) + (x % 5) * .048;
    ctx.scale(x%2 ? size : -size, size);
    switch ((x+y) % 4) {
      case 0:
        chalk('M-9 3 Q-4 -6 3 -4 M7 -4 l4 2 M-13 6 l-1 2', 1.65, .66);
        ink('M-6 9 q5 1 11 -5 m-3 6 6 -4', 1.4, .62);
        break;
      case 1:
        chalk('M-2 1 Q0 -6 9 -6 Q5 -1 -2 1 M-5 -1 q0 -4 -4 -5', 1.28, .83);
        ink('M-5 3 l5 4 m1 -3 4 2', 1.12, .72);
        break;
      case 2:
        chalk('M-6 2 l2 -4 M-2 2 l4 -6 M4 1 l2 -3', 1.72, .52);
        ink('M-8 6 q9 4 14 -1', 1.26, .72);
        break;
      default:
        chalk('M-7 3 q6 -8 16 -6 m-10 4 4 -2', 1.48, .68);
        ink('M-4 10 l4 -4 m1 5 6 -7 m-1 7 4 -4', 1.18, .64);
    }
    ctx.restore();
  }
}

function wood(id: string, night: boolean, chalk: Brush, ink: Brush, ctx: CanvasRenderingContext2D) {
  if (id.startsWith('original-stool-')) {
    const {width:w,height:h} = ctx.canvas;
    ctx.translate(w / 2, h * .235);
    ctx.scale(w / 74, h / 54);
    chalk('M-31 2 Q-29 -5 -14 -6 M-7 -7 Q3 -9 16 -7 M-26 6 Q-11 11 8 9 M-28 17 l.2 8', 1.6);
    ink('M-12 -1 C-8 -5 14 -4 15 0 Q12 3 3 3 M21 -2 Q30 3 19 5 M-20 15 l-6 7 m11 -6 -5 6 m32 -5 6 -5 m0 5 5 -5', 1.1, .69);
  } else if (id === 'original-bench-lower') {
    ctx.translate(0, night ? 6 : 0);
    chalk('M1499 608 Q1517 610 1534 614 M1542 616 Q1593 622 1612 626 M1494 618 l29 4 M1487 649 Q1511 650 1535 655 M1454 655 q59 6 100 15 M1586 659 q-8 -1 -7 6', 1.85);
    ink('M1492 627 Q1528 634 1557 636 M1565 638 l39 6 M1455 666 l76 11 M1470 646 l5 -5 m-1 7 8 -8 m21 -25 7 -4 m-2 5 7 -4 M1577 648 l7 -5 m-1 6 9 -6 m-3 7 7 -5', 1.25);
  } else {
    chalk('M1507 342 l51 5 m7 1 24 2 M1483 373 q32 1 63 5', 1.45);
    ink('M1502 353 l34 3 M1539 357 l54 5 M1488 380 l44 4 m2 0 26 2', 1.15);
  }
}

function scenery(id: string, night: boolean, chalk: Brush, ink: Brush, ctx: CanvasRenderingContext2D) {
  if (leaves[id]) {
    foliage(leaves[id], chalk, ink, ctx);
  } else if (id === 'activity-pavilion') {
    chalk('M176 195 Q193 171 221 164 M237 163 Q218 179 214 202 M259 157 Q299 160 325 192 M164 210 L208 209 M279 211 L339 211 M218 267 l-.8 36 M315 272 l.3 37 M228 341 Q258 344 319 341', 1.9);
    ink('M180 196 Q247 190 322 197 M193 182 Q223 177 237 179 M251 165 l1 31 M276 163 q11 7 19 21 M188 203 l6 -7 m1 7 6 -8 m1 8 4 -6 M288 201 l4 -5 m1 6 5 -6 M269 216 l60 1 M221 289 l-1 35 M324 281 l-1 46', 1.18);
  } else if (id === 'original-wishing-pool') {
    chalk('M384 340 Q411 324 466 324 M484 325 Q531 326 551 343 M386 360 Q409 374 463 375 M484 375 q19 0 34 -4', 1.9);
    ink('M401 368 l17 4 M425 373 q32 5 60 1 M505 378 l6 -4 m1 4 8 -5 m2 3 4 -4', 1.1);
  } else if (id === 'original-cloud-horizon') {
    chalk(night
      ? 'M316 114 q11 -29 37 -24 M383 77 Q397 54 429 59 M442 65 q37 18 26 55 M496 169 q34 -10 47 10 M1358 182 q9 -37 51 -27 M1430 120 q12 -14 40 -11 M1484 112 q23 6 26 25'
      : 'M312 119 Q325 98 350 102 M368 89 Q391 58 425 67 M448 81 q15 15 13 35 M469 132 q14 2 20 16 M1350 148 q27 -26 53 -13 M1420 122 q17 -22 41 -20 M1496 113 q11 6 16 20', 1.85, .65);
    ink(night
      ? 'M346 159 l14 -10 m-6 11 14 -11 m-2 9 7 -6 M469 169 q19 -4 33 9 M1393 166 q21 -15 42 1 M1458 153 l12 -8 m-4 9 9 -6'
      : 'M353 168 l9 -9 m-1 10 13 -12 m-6 12 7 -7 M450 172 q21 -9 27 -4 M1381 155 l11 -8 m-4 9 11 -8 m-2 8 6 -4', 1.16, .68);
  } else if (id === 'original-mountain-ridge') {
    chalk(night
      ? 'M501 208 q23 -14 42 -15 l36 12 M774 237 l33 -11 M1059 217 l79 -25 19 -1 M1243 211 l40 -9'
      : 'M450 222 l65 -22 21 -9 15 5 M778 233 l45 -16 M1077 213 l42 -15 37 -8 40 11 M1568 206 l27 -8 21 4', 1.4, .42);
  } else if (id === 'far-campus-clock-tower') {
    chalk('M939 202 L952 174 M936 208 l.4 14 M954 227 l11 -.6', 1.2);
    ink('M959 176 l8 25 M937 205 l25 .5 M941 236 l3 -4 m1 4 2 -2', 1.2);
  } else if (id.startsWith('original-stepping-stone')) {
    const {width:w,height:h} = ctx.canvas;
    ctx.translate(w*.5,h*.5);
    ctx.scale(w / 100,h / 38);
    chalk(id.endsWith('2') || id.endsWith('4')
      ? 'M-42 2 Q-37 -6 -4 -12 M-27 6 L-17 8 4 5 M13 4 L36 -1'
      : 'M-37 -2 q18 -6 36 -9 m8 -1 11 1 M-40 3 q11 3 25 4', 1.6, .71);
    ink('M-32 7 L-15 10 M-20 14 l5 -4 m1 4 5 -4 m1 3 5 -4', 1.2, .65);
  } else if (id.startsWith('original-front-post')) {
    const x = ctx.canvas.width*.5;
    ctx.translate(x, 24);
    chalk('M-16 -3 Q-13 -15 -4 -16 M-24 26 l28 5', 1.6);
    if (id.endsWith('inner')) {
      ink('M-27 34 l16 3 M-23 41 l5 -4 m0 6 5 -4 M10 35 l17 -7', 1.3, .66);
      chalk('M-8 34 l9 1 M4 41 l-.3 29', 1.3, .78);
    } else {
      ink('M-25 31 l17 3 M9 35 l14 -5 M-21 65 l3 -4 m0 5 6 -7 m-1 5 3 -3', 1.12, .57);
    }
  } else if (id.startsWith('original-rear-lamp')) {
    ctx.translate(ctx.canvas.width*.5,16);
    chalk('M-9 -2 Q-7 -9 -3 -9 M-14 14 l13 2 M-2 20 l-.4 14', 1.5);
    if (id.endsWith('left')) ink('M3 18 l11 -2 M6 24 l6 -5 m-4 8 6 -5', 1.12, .55);
    else ink('M-15 16 l9 1 M-12 28 l3 -3 m1 4 3 -4', 1.16, .54);
  }
}

// A small, fixed sheet of short dry marks. Reuse it across the painting so the
// tooth of the paper stays still through camera pans and lighting changes.
let tooth: HTMLCanvasElement | undefined;
function paperGrain() {
  if (tooth) return tooth;
  const tile = document.createElement('canvas');
  tile.width = tile.height = 256;
  const c = tile.getContext('2d')!;
  let seed = 731;
  const rand = () => ((seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296);
  c.lineCap = 'round';
  for (let i = 0; i < 26500; i++) {
    const x = rand()*256, y = rand()*256, len = 1 + rand()**4 * 10;
    c.strokeStyle = rand() > .48 ? '#fff3d3' : '#382940';
    c.globalAlpha = .024 + rand() * .07;
    c.lineWidth = .45 + rand()*.8;
    const rise = len * (rand()*.48 + (rand() < .74 ? -.95 : .4));
    c.beginPath();
    // Wrap strokes which cross a tile boundary.
    const stroke = (u: number, v: number) => {
      c.moveTo(u,v);
      c.lineTo(u+len,v+rise);
    };
    stroke(x,y);
    const wrapY = y + rise < 1 ? 256 : y + rise > 255 ? -256 : 0;
    if (wrapY) stroke(x,y+wrapY);
    if (x + len > 255) {
      stroke(x-256, y);
      if (wrapY) stroke(x-256, y+wrapY);
    }
    c.stroke();
  }
  tooth = tile;
  return tile;
}

function lake(chalk: Brush, ink: Brush) {
  chalk('M35 420 q31 2 47 -1 m11 0 9 .3 M197 436 q27 2 54 -.2 m13 1 13 -.4 M615 367 l25 1 9 -2 18 .5 M755 382 l49 -.5 m7 0 12 .6 M843 351 l21 -.6 M919 352 q19 2 51 .2 M961 363 l26 -.4 M862 391 q27 -2 51 0', 1.55, .8);
  chalk('M312 386 q27 8 -4 15 M326 402 l-6 1 M374 415 q-18 0 -17 -7 M414 435 q-17 -4 -5 -8 M447 456 q-10 -5 7 -8 M676 348 q-8 5 21 6 M790 358 q34 1 50 -5 M911 346 q2 2 11 2 M976 346 l-6 1', 1.5);
  ink('M138 418 l25 .2 M221 447 l41 -.3 M619 371 q7 1 23 .3 M807 363 l-47 .5 M920 356 l33 1 M999 348 l19 -.3', 1.3);
}

export function needsPencil(id: string) {
  return !!leaves[id] || id === 'activity-pavilion' || id === 'far-campus-clock-tower'
    || /^original-(cloud-horizon|wishing-pool|mountain-ridge|stepping-stone-|front-post-|rear-lamp-|bench-|stool-)/.test(id);
}

// Each drawing shares its cutout's coordinates and stacking order. These
// canvases are painted only on mount / lighting changes, never per frame.
export function drawScenePencil(canvas: HTMLCanvasElement, night: boolean, item?: OriginalEntityAsset) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  const {x,y,width,height} = item ?? {x:0,y:0,width:canvas.width,height:canvas.height};
  ctx.clearRect(0,0,width,height);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const pencil = (color: string, strength: number): Brush => (d, size = 1.6, opacity = 1) => {
    const path = new Path2D(d);
    ctx.lineWidth = size;
    ctx.strokeStyle = color;
    ctx.globalAlpha = opacity * strength;
    ctx.stroke(path);
    // A broken second pass picks out the pressure points.
    ctx.setLineDash([5.5, 3, 2.5, 5, 9, 2]);
    ctx.lineWidth = size * .65;
    ctx.translate(-.35, -.45);
    ctx.stroke(path);
    ctx.translate(.35, .45);
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
  };
  const sky = item?.id === 'original-cloud-horizon' || item?.id === 'original-mountain-ridge';
  const chalk = sky ? pencil(night ? '#aecffa' : '#ffffff', .56)
    : pencil(night ? '#ffdf98' : '#fff8c4', night ? .63 : .8);
  const ink = sky ? pencil(night ? '#163967' : '#617eb5', .34) : pencil(night ? '#201936' : '#603936', .53);
  if (!item) {
    drawPlazaPencil(ctx,night);
    lake(chalk, ink);
  } else {
    const stool = item.id.startsWith('original-stool-') && !leaves[item.id];
    // Repeated props use local coordinates. Singular features use the full painting.
    if (!stool && !/^original-(stepping-stone-|front-post-|rear-lamp-)/.test(item.id)) ctx.translate(-x,-y);
    const draw = stool || item.id.startsWith('original-bench-') ? wood : scenery;
    draw(item.id,night,chalk,ink,ctx);
  }
  ctx.restore();
  ctx.save();
  ctx.translate(-x,-y);
  ctx.globalAlpha = night ? .53 : .61;
  ctx.fillStyle = ctx.createPattern(paperGrain(), 'repeat')!;
  ctx.fillRect(x,y,width,height);
  ctx.restore();
}
