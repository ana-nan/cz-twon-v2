/** Run in a browser: deterministic, original-pixel export of the SVG cut lines.
 * The generated clean plate is ONLY used beneath the cut-out objects.
 * It never changes the visible sky, ground, lake, or original object artwork.
 */
import { originalSceneContours, originalSceneSize } from '../src/world/originalSceneContours';
import { composeDaylight, pondBankImage } from '../src/world/classicDaylight';

const root = '/assets/original-scene/v2/';
const { width: W, height: H } = originalSceneSize;
const load = async (url: string) => {
  const image = new Image(); image.src = url; await image.decode(); return image;
};
function canvas(width = W, height = H) {
  const el = document.createElement('canvas'); el.width = width; el.height = height;
  return { el, ctx: el.getContext('2d', { willReadFrequently: true })! };
}
const png = (el: HTMLCanvasElement) => el.toDataURL('image/png').split(',')[1];
const revision = async (encoded: string) => Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(encoded)))).slice(0, 6).map(byte => byte.toString(16).padStart(2, '0')).join('');

export async function exportOriginalScene() {
  const files: Record<string, string> = {};
  const manifest: { source: typeof originalSceneSize; scenes: Record<string, unknown[]>; backgrounds: Record<string, string>; version: number } = {
    version: 2, source: originalSceneSize, scenes: {}, backgrounds: {},
  };
  const validation: Record<string, unknown> = {};
  const sorted = [...originalSceneContours].sort((a, b) => a.z - b.z);
  for (const mode of ['day', 'night'] as const) {
    const source = mode === 'day'
      ? composeDaylight(await load('/assets/plaza-circle-day.png'), await load(`/assets/${pondBankImage}`))
      : await load('/assets/plaza-island-pool-night.jpg');
    const plate = await load(`${root}clean-plate-complete-${mode}.png`);
    const original = canvas(); original.ctx.drawImage(source, 0, 0, W, H);
    files[`reference-${mode}.png`] = png(original.el);
    const originalPixels = original.ctx.getImageData(0, 0, W, H);
    const union = canvas();
    const entries = [];
    const extracted: { el: HTMLCanvasElement; x: number; y: number }[] = [];
    for (const item of sorted) {
      if (mode === 'day' ? item.dayHidden : item.nightHidden) continue;
      const path = new Path2D(mode === 'night' && item.nightPath ? item.nightPath : item.path);
      const mask = canvas(); mask.ctx.fill(path, 'evenodd');
      const exclusion = mode === 'night' ? item.nightExcludePath ?? item.excludePath : item.excludePath;
      const exclusions = mode === 'night' ? item.nightExcludePaths ?? item.excludePaths : item.excludePaths;
      if (exclusion || exclusions?.length) {
        mask.ctx.globalCompositeOperation = 'destination-out';
        for (const cut of [...(exclusion ? [exclusion] : []), ...(exclusions ?? [])]) {
          // Apply each silhouette separately: an even-odd compound path would
          // cancel overlapping occluders and reintroduce tree/building pixels.
          mask.ctx.fill(new Path2D(cut), 'evenodd');
        }
        mask.ctx.globalCompositeOperation = 'source-over';
      }
      union.ctx.drawImage(mask.el, 0, 0);
      const data = mask.ctx.getImageData(0, 0, W, H).data;
      let left = W, top = H, right = 0, bottom = 0, opaque = 0;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
        if (data[(y * W + x) * 4 + 3]) {
          left = Math.min(left, x); right = Math.max(right, x);
          top = Math.min(top, y); bottom = Math.max(bottom, y); opaque++;
        }
      }
      if (!opaque) throw new Error(`Empty cutout: ${mode}/${item.id}`);
      // Two transparent pixels around each silhouette keep edge filtering safe.
      const x = Math.max(0, left - 2), y = Math.max(0, top - 2);
      const width = Math.min(W - 1, right + 2) - x + 1;
      const height = Math.min(H - 1, bottom + 2) - y + 1;
      const cut = canvas(width, height);
      cut.ctx.drawImage(source, -x, -y, W, H);
      cut.ctx.globalCompositeOperation = 'destination-in';
      cut.ctx.drawImage(mask.el, -x, -y);
      const file = `${mode}/${item.id}.png`;
      files[file] = png(cut.el);
      entries.push({ id: item.id, x, y, width, height, z: item.id.includes('stool') && !item.id.includes('garden') && !item.id.includes('flowerbed') ? 120 : item.z, src: `original-scene/v2/${file}?v=${await revision(files[file])}` });
      extracted.push({ el: cut.el, x, y });
    }

    // Preserve one subpixel registration guard around the alpha boundary. This
    // avoids colored seams from premultiplied-alpha resampling. All fully covered
    // pixels beneath an entity are replaced; the complete original is NOT a base.
    const u = union.ctx.getImageData(0, 0, W, H);
    const interior = canvas(); const inside = interior.ctx.createImageData(W, H);
    let replacedPixels = 0;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      let solid = true;
      for (let dy = -1; dy <= 1 && solid; dy++) for (let dx = -1; dx <= 1; dx++) {
        const nx = Math.max(0, Math.min(W - 1, x + dx));
        const ny = Math.max(0, Math.min(H - 1, y + dy));
        if (u.data[(ny * W + nx) * 4 + 3] !== 255) { solid = false; break; }
      }
      if (solid) { inside.data[(y * W + x) * 4 + 3] = 255; replacedPixels++; }
    }
    interior.ctx.putImageData(inside, 0, 0);
    const backing = canvas(); backing.ctx.drawImage(plate, 0, 0, W, H);
    backing.ctx.globalCompositeOperation = 'destination-in';
    backing.ctx.drawImage(interior.el, 0, 0);
    backing.ctx.globalCompositeOperation = 'destination-over';
    backing.ctx.drawImage(source, 0, 0, W, H);
    files[`background-${mode}.png`] = png(backing.el);
    manifest.backgrounds[mode] = `original-scene/v2/background-${mode}.png?v=${await revision(files[`background-${mode}.png`])}`;
    manifest.scenes[mode] = entries;

    // Numerically verify neutral reassembly against the original, before adding
    // any optional paper-edge styling. Never approve a shifted composition.
    const rebuilt = canvas(); rebuilt.ctx.drawImage(backing.el, 0, 0);
    for (const layer of extracted) rebuilt.ctx.drawImage(layer.el, layer.x, layer.y);
    const actual = rebuilt.ctx.getImageData(0, 0, W, H).data;
    let sum = 0, max = 0, bad = 0;
    for (let i = 0; i < actual.length; i += 4) {
      let delta = 0;
      for (let c = 0; c < 3; c++) { const d = Math.abs(actual[i + c] - originalPixels.data[i + c]); sum += d; delta = Math.max(delta, d); max = Math.max(max, d); }
      if (delta > 4) bad++;
    }
    const meanError = sum / (W * H * 3);
    validation[mode] = { entities: entries.length, replacedPixels, meanChannelError: meanError, maxChannelError: max, pixelsOver4: bad };
    if (meanError > .05 || bad > W * H * .001) throw new Error(`Registration failed: ${mode} ${JSON.stringify(validation[mode])}`);
    files[`reassembled-${mode}.png`] = png(rebuilt.el);

    // Contact sheets make every alpha boundary reviewable away from its source.
    const cellW = 280, cellH = 220, columns = 5;
    const sheet = canvas(cellW * columns, Math.ceil(entries.length / columns) * cellH);
    for (let i = 0; i < entries.length; i++) {
      const entry = entries[i], layer = extracted[i], x = (i % columns) * cellW, y = Math.floor(i / columns) * cellH;
      for (let cy = 0; cy < cellH; cy += 12) for (let cx = 0; cx < cellW; cx += 12) {
        sheet.ctx.fillStyle = ((cx + cy) / 12) % 2 ? '#dce1e5' : '#f5f6f7'; sheet.ctx.fillRect(x + cx, y + cy, 12, 12);
      }
      const fit = Math.min((cellW - 24) / layer.el.width, (cellH - 46) / layer.el.height, 1.8);
      sheet.ctx.drawImage(layer.el, x + (cellW - layer.el.width * fit) / 2, y + 12, layer.el.width * fit, layer.el.height * fit);
      sheet.ctx.fillStyle = '#273247'; sheet.ctx.fillRect(x, y + cellH - 30, cellW, 30);
      sheet.ctx.fillStyle = '#fff'; sheet.ctx.font = '12px sans-serif'; sheet.ctx.fillText(entry.id, x + 8, y + cellH - 11);
    }
    files[`contact-sheet-${mode}.png`] = png(sheet.el);
  }
  return { files, manifest, validation };
}
