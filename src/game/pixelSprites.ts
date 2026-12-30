import { FIGHTERS } from './fighters';
import { FighterId } from './types';

// Crisp stylized anime pixel-art portrait generator supporting all 15 wuxia fighters!
class PortraitBuffer {
  private readonly w = 48;
  private readonly h = 48;
  public readonly canvas: HTMLCanvasElement;
  public readonly ctx: CanvasRenderingContext2D;

  constructor() {
    this.canvas = document.createElement('canvas');
    this.canvas.width = this.w;
    this.canvas.height = this.h;
    this.ctx = this.canvas.getContext('2d', { willReadFrequently: true })!;
    this.ctx.imageSmoothingEnabled = false;
  }

  public clear(): void {
    this.ctx.clearRect(0, 0, this.w, this.h);
  }

  public px(x: number, y: number, color: string): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 0 || ix >= this.w || iy < 0 || iy >= this.h) return;
    this.ctx.fillStyle = color;
    this.ctx.fillRect(ix, iy, 1, 1);
  }

  public rect(x: number, y: number, w: number, h: number, color: string): void {
    this.ctx.fillStyle = color;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  public ellipse(cx: number, cy: number, rx: number, ry: number, color: string): void {
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    this.ctx.fillStyle = color;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        if (x < 0 || x >= this.w || y < 0 || y >= this.h) continue;
        const dx = (x + 0.5 - cx) / Math.max(0.5, rx);
        const dy = (y + 0.5 - cy) / Math.max(0.5, ry);
        if (dx * dx + dy * dy <= 1.0) this.ctx.fillRect(x, y, 1, 1);
      }
    }
  }

  public line(x0: number, y0: number, x1: number, y1: number, color: string, thickness = 1): void {
    const steps = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 1.4));
    this.ctx.fillStyle = color;
    const half = Math.floor(thickness / 2);
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const px = Math.round(x0 + (x1 - x0) * t);
      const py = Math.round(y0 + (y1 - y0) * t);
      this.ctx.fillRect(px - half, py - half, thickness, thickness);
    }
  }

  public applyOutline(inkHex: string): void {
    const img = this.ctx.getImageData(0, 0, this.w, this.h);
    const src = new Uint8ClampedArray(img.data);
    const d = img.data;
    const r = parseInt(inkHex.slice(1, 3), 16);
    const g = parseInt(inkHex.slice(3, 5), 16);
    const b = parseInt(inkHex.slice(5, 7), 16);
    const has = (x: number, y: number) =>
      x >= 0 && x < this.w && y >= 0 && y < this.h && src[(y * this.w + x) * 4 + 3] > 200;

    for (let y = 1; y < this.h - 1; y++) {
      for (let x = 1; x < this.w - 1; x++) {
        const i = (y * this.w + x) * 4;
        if (src[i + 3] > 20) continue;
        if (has(x - 1, y) || has(x + 1, y) || has(x, y - 1) || has(x, y + 1)) {
          d[i] = r;
          d[i + 1] = g;
          d[i + 2] = b;
          d[i + 3] = 255;
        }
      }
    }
    this.ctx.putImageData(img, 0, 0);
  }
}

const portraitCache = new Map<FighterId, string>();

export function getFighterPortraitUrl(fighterId: FighterId): string {
  const cached = portraitCache.get(fighterId);
  if (cached) return cached;

  const spec = FIGHTERS[fighterId];
  const pal = spec.palette;
  const pb = new PortraitBuffer();
  pb.clear();

  const hx = 24;
  const hy = 23;

  // Back hair silhouette
  pb.ellipse(hx, hy + 2, 13, 12, pal.hairShadow);

  // Shoulders & layered wuxia collar
  pb.ellipse(hx, 44, 15, 11, pal.outfitShadow);
  pb.ellipse(hx, 43, 14, 10, pal.outfitMain);
  pb.rect(hx - 12, 34, 24, 5, pal.accent);
  pb.line(hx - 6, 34, hx + 2, 46, pal.outfitLight, 3);
  pb.line(hx + 6, 34, hx - 1, 46, pal.accentLight, 2);
  pb.rect(hx - 3, 39, 6, 9, pal.sash);

  // Neck
  pb.rect(hx - 3, 31, 6, 6, pal.skinShadow);

  // Cute anime face
  pb.ellipse(hx, hy, 10.5, 9.5, pal.skinShadow);
  pb.ellipse(hx, hy - 0.6, 9.8, 8.8, pal.skin);

  // Soft cheek blush
  pb.rect(hx - 7, hy + 3, 3, 1, pal.blush);
  pb.rect(hx + 5, hy + 3, 3, 1, pal.blush);

  // Expressive anime eyes
  const drawEye = (ex: number) => {
    pb.rect(ex, hy - 1, 4, 5, '#fff9f5');
    pb.rect(ex + 1, hy - 1, 3, 5, pal.eye);
    pb.rect(ex + 1, hy + 1, 2, 2, pal.ink);
    pb.px(ex + 1, hy - 1, '#ffffff');
    pb.rect(ex, hy - 2, 4, 1, pal.ink);
  };
  drawEye(hx - 7);
  drawEye(hx + 3);

  // Confident mouth
  pb.rect(hx - 1, hy + 5, 3, 1, '#c46a72');

  // Hair crown + highlight band + bangs
  pb.ellipse(hx, hy - 6, 11.5, 6.5, pal.hair);
  pb.rect(hx - 6, hy - 9, 12, 2, pal.hairLight);
  pb.line(hx - 8, hy - 4, hx - 8, hy + 5, pal.hair, 3);
  pb.line(hx + 8, hy - 4, hx + 8, hy + 5, pal.hair, 3);
  pb.line(hx - 4, hy - 6, hx - 2, hy - 1, pal.hair, 2);
  pb.line(hx + 2, hy - 6, hx + 4, hy - 1, pal.hair, 2);

  // Signature headgear per fighter archetype (all 15!)
  switch (spec.headgear) {
    case 'sakuraPin':
      pb.rect(hx - 10, hy - 7, 5, 5, '#ff8fb1');
      pb.rect(hx - 9, hy - 6, 3, 3, '#fff0f5');
      pb.px(hx - 8, hy - 5, '#e8b854');
      break;
    case 'headband':
      pb.rect(hx - 10, hy - 6, 20, 2, pal.accent);
      pb.rect(hx - 2, hy - 7, 4, 4, pal.accentLight);
      pb.line(hx - 3, hy - 10, hx - 7, hy - 15, pal.hair, 3);
      pb.line(hx + 3, hy - 10, hx + 6, hy - 15, pal.hair, 3);
      break;
    case 'twinBuns':
      pb.ellipse(hx - 10, hy - 10, 4.5, 4, pal.hair);
      pb.ellipse(hx + 10, hy - 10, 4.5, 4, pal.hair);
      pb.line(hx - 14, hy - 9, hx + 14, hy - 9, '#f0c455', 1);
      pb.rect(hx - 15, hy - 8, 2, 5, pal.accentLight);
      pb.rect(hx + 13, hy - 8, 2, 5, pal.accentLight);
      break;
    case 'foxMask':
      pb.ellipse(hx + 5, hy - 11, 6, 4.5, '#fff6ef');
      pb.line(hx + 1, hy - 13, hx + 2, hy - 18, '#fff6ef', 2);
      pb.line(hx + 9, hy - 13, hx + 8, hy - 18, '#fff6ef', 2);
      pb.px(hx + 2, hy - 16, pal.accent);
      pb.px(hx + 8, hy - 16, pal.accent);
      pb.line(hx + 2, hy - 11, hx + 4, hy - 10, pal.accent, 1);
      pb.line(hx + 6, hy - 11, hx + 8, hy - 10, pal.accent, 1);
      break;
    case 'roninHat':
    case 'bambooHat':
      pb.ellipse(hx, hy - 8, 17, 4.5, spec.headgear === 'bambooHat' ? '#9c7c48' : '#2a2238');
      pb.ellipse(hx, hy - 11, 9, 4, spec.headgear === 'bambooHat' ? '#c29f61' : '#3d3354');
      pb.rect(hx - 11, hy - 8, 22, 1, pal.accentLight);
      break;
    case 'horns':
      pb.line(hx - 6, hy - 9, hx - 12, hy - 17, '#e8d7bd', 3);
      pb.line(hx + 6, hy - 9, hx + 12, hy - 17, '#e8d7bd', 3);
      pb.rect(hx - 10, hy - 6, 20, 2, pal.accent);
      break;
    case 'sunCrown':
      pb.rect(hx - 9, hy - 10, 18, 3, '#f2b838');
      pb.line(hx, hy - 11, hx, hy - 18, '#ffe685', 2);
      pb.line(hx - 6, hy - 10, hx - 9, hy - 16, '#f2b838', 2);
      pb.line(hx + 6, hy - 10, hx + 9, hy - 16, '#f2b838', 2);
      break;
    case 'thunderCrown':
      pb.rect(hx - 10, hy - 9, 20, 3, '#4aa8ff');
      pb.line(hx - 6, hy - 10, hx - 8, hy - 17, '#b3dbff', 2);
      pb.line(hx + 6, hy - 10, hx + 8, hy - 17, '#b3dbff', 2);
      pb.rect(hx - 2, hy - 13, 4, 5, '#ffe078');
      break;
    case 'featherClip':
      pb.line(hx - 7, hy - 9, hx - 15, hy - 16, pal.accentLight, 3);
      pb.line(hx - 8, hy - 8, hx - 14, hy - 11, pal.accent, 2);
      break;
    case 'moonVeil':
      pb.ellipse(hx, hy - 11, 5, 5, '#fff4b8');
      pb.ellipse(hx + 2, hy - 12, 4, 4, '#243a54');
      pb.rect(hx - 11, hy - 7, 22, 2, pal.accentLight);
      break;
    case 'talismanCap':
      pb.rect(hx - 8, hy - 12, 16, 6, '#30161e');
      pb.rect(hx - 2, hy - 10, 4, 9, '#f0b84b');
      pb.px(hx, hy - 8, '#cc2936');
      pb.px(hx, hy - 5, '#cc2936');
      break;
    case 'starHalo':
      pb.line(hx - 12, hy - 12, hx + 12, hy - 12, '#ffe685', 2);
      pb.rect(hx - 2, hy - 16, 4, 4, '#ffffff');
      pb.px(hx - 12, hy - 14, '#c475ff');
      pb.px(hx + 11, hy - 14, '#c475ff');
      break;
    case 'tigerHelm':
      pb.rect(hx - 11, hy - 11, 22, 6, '#dce4e8');
      pb.rect(hx - 12, hy - 14, 4, 4, '#dce4e8');
      pb.rect(hx + 8, hy - 14, 4, 4, '#dce4e8');
      pb.rect(hx - 3, hy - 10, 6, 3, pal.accent);
      break;
    case 'ironBand':
      pb.rect(hx - 11, hy - 7, 22, 3, '#52baa9');
      pb.rect(hx - 3, hy - 8, 6, 5, '#e6b850');
      break;
  }

  pb.applyOutline(pal.ink);

  // Composite onto crisp 96×96 portrait card with subtle radial aura backdrop
  const out = document.createElement('canvas');
  out.width = 96;
  out.height = 96;
  const ctx = out.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;

  const grad = ctx.createLinearGradient(0, 0, 0, 96);
  grad.addColorStop(0, '#23192b');
  grad.addColorStop(1, pal.aura);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 96, 96);

  // Subtle decorative diamond & sakura sparks
  ctx.fillStyle = 'rgba(255, 245, 248, 0.28)';
  ctx.fillRect(10, 14, 4, 4);
  ctx.fillRect(78, 22, 4, 4);
  ctx.fillRect(16, 70, 3, 3);
  ctx.fillRect(76, 64, 3, 3);

  ctx.drawImage(pb.canvas, 0, 0, 48, 48, 0, 0, 96, 96);

  const url = out.toDataURL('image/png');
  portraitCache.set(fighterId, url);
  return url;
}
