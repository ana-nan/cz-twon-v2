import { asset } from '../data/town';

// The newer illustration extends the shore around the pond. Blend only that bank.
export const pondBankImage = 'plaza-island-pool-day.jpg';
const bank = { x: .278, y: .373, rx: .107, ry: .067, solid: .70 };
const bankMask = `radial-gradient(ellipse ${bank.rx * 100}% ${bank.ry * 100}% at ${bank.x * 100}% ${bank.y * 100}%, black ${bank.solid * 100}%, transparent 100%)`;

export function ClassicPondBank() {
  return <img src={asset(pondBankImage)} alt="" draggable={false}
    style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', maskImage: bankMask }}/>;
}

export function composeDaylight(base: HTMLImageElement, pond: HTMLImageElement) {
  const canvas = document.createElement('canvas');
  canvas.width = base.naturalWidth;
  canvas.height = base.naturalHeight;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Daylight compositing is unavailable');
  const { width, height } = canvas;
  ctx.drawImage(pond, 0, 0, width, height);
  ctx.save();
  ctx.translate(width * bank.x, height * bank.y);
  ctx.scale(width * bank.rx, height * bank.ry);
  const edge = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  edge.addColorStop(bank.solid, 'black');
  edge.addColorStop(1, 'transparent');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = edge;
  ctx.fillRect(-1 / bank.rx, -1 / bank.ry, 2 / bank.rx, 2 / bank.ry);
  ctx.restore();
  ctx.globalCompositeOperation = 'destination-over';
  ctx.drawImage(base, 0, 0);
  return canvas;
}
