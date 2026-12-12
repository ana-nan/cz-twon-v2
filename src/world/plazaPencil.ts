import { drawPlazaJoints } from './plazaJoints';

/** Broken pencil marks on the existing paving, in 1671 × 941 artwork coordinates.
 * The two paintings differ a little in perspective, especially at the right stairs. */
export function drawPlazaPencil(ctx: CanvasRenderingContext2D, night: boolean): void {
  drawPlazaJoints(ctx, night);
  ctx.save();
  const chalk = night ? '#ffe4a58a' : '#fffdf0cf';
  const umber = night ? '#34203796' : '#88493185';

  // Each short stroke narrows to a point at both ends. The control point
  // follows the local curve of the stone rather than an idealised ellipse.
  function mark(color: string, width: number, x: number, y: number, cx: number, cy: number, endX: number, endY: number) {
    const pressure = width / Math.hypot(endX - x, endY - y);
    const dx = (y - endY) * pressure, dy = (endX - x) * pressure;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.quadraticCurveTo(cx + dx, cy + dy, endX, endY);
    ctx.quadraticCurveTo(cx - dx, cy - dy, x, y);
    ctx.fill();
  }

  // Small runs of parallel strokes sit inside the shadow at a riser's foot.
  function hatch(x: number, y: number, slope: number, lengths: number[]) {
    for (const length of lengths) {
      mark(umber, 1.15, x, y, x + length * .43, y - length * .45, x + length, y - length);
      const gap = 3 + length * .22;
      x += gap;
      y += slope * gap;
    }
  }

  // Western steps, catching light on just a few edges.
  ctx.save();
  if (night) ctx.translate(0, 6.5);
  mark(chalk, 1.85, 414, 502, 437, 497, 461, 492);
  mark(chalk, 1.25, 467, 491.5, 472, 490, 481, 488.5);
  mark(umber, 1.45, 491, 489.5, 528, 482.5, 562, 480);
  mark(umber, 1.9, 450, 555, 480, 548, 519, 539);
  hatch(463, 552, -.27, [4, 7, 9, 7, 8, 4, 3]);
  mark(chalk, 2.1, 432, 590, 453, 577, 484, 566);
  mark(chalk, 1.25, 486, 565, 493, 562, 505, 559);
  mark(chalk, 1.6, 577, 542, 620, 533, 659, 529.5);
  mark(umber, 1.5, 657, 552, 677, 549, 708, 548);
  hatch(681, 549, -.07, [3, 6, 5, 3]);
  ctx.restore();

  // Back and eastern steps.
  ctx.save();
  if (night) ctx.translate(0, 9);
  mark(chalk, 1.5, 701, 463, 734, 460, 753, 461);
  mark(umber, 1.25, 771, 461, 796, 459, 828, 460);
  mark(chalk, 1.9, 944, 461, 988, 461, 1023, 465);
  mark(umber, 1.65, 1105, 475.5, 1130, 476, 1166, 483);
  hatch(1136, 498, .14, [5, 9, 8, 6, 5]);
  mark(chalk, 1.7, 1151, 514, 1167, 517, 1191, 523);
  mark(chalk, 1.15, 1196, 524.5, 1201, 524.5, 1209, 528);
  mark(umber, 1.6, 1209, 531, 1242, 539, 1262, 549);
  mark(chalk, 2.1, 1174, 561.5, 1192, 567, 1218, 580);
  mark(chalk, 1.55, 1223, 582, 1235, 588, 1242, 594);
  hatch(1186, 595, .47, [4, 6, 11, 9, 10, 7, 5, 4]);
  ctx.restore();

  // Thin catches on the circular inlay and the joints in the approach.
  ctx.save();
  if (night) ctx.translate(-1, 5);
  mark(chalk, 1.5, 689, 616, 723, 603, 779, 600);
  mark(chalk, 1.6, 605, 683, 608, 704, 661, 725);
  mark(umber, 1.25, 676, 744, 700, 750, 727, 753);
  mark(chalk, 1.8, 737, 746, 760, 750, 786, 751);
  mark(umber, 1.35, 871, 759.5, 904, 759, 935, 753.5);
  mark(chalk, 1.75, 991, 733, 1025, 722, 1042, 705);
  mark(umber, 1.4, 579, 794, 616, 805, 666, 816);
  mark(chalk, 2, 937, 823, 986, 821, 1022, 812);
  ctx.restore();

  if (night) ctx.translate(0, 8);
  mark(umber, 1.7, 651, 868, 686, 871, 718, 871);
  mark(chalk, 2.2, 728, 870, 782, 873, 814, 872);
  mark(umber, 1.45, 913, 873, 930, 873, 968, 870);
  mark(chalk, 2, 847, 903, 886, 903, 946, 900);
  mark(umber, 1.6, 692, 923, 699, 911, 703, 900);
  hatch(1046, 914, -.12, [4, 8, 9, 11, 8, 5]);
  ctx.restore();
}
