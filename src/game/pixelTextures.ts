import * as THREE from 'three';

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizePbrMap(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  maxAniso: number,
  isColor: boolean,
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = isColor ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.max(1, Math.min(8, maxAniso));
  tex.needsUpdate = true;
  return tex;
}

function finalizeCrispCutout(canvas: HTMLCanvasElement): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.generateMipmaps = true;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

function hash(x: number, y: number, seed = 13): number {
  const n = Math.sin(x * 127.1 + y * 311.7 + seed * 74.7) * 43758.5453123;
  return n - Math.floor(n);
}

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function tint(hex: string, factor: number): string {
  const [r, g, b] = hexToRgb(hex);
  const clamp = (v: number) => Math.max(0, Math.min(255, Math.round(v)));
  return `rgb(${clamp(r * factor)}, ${clamp(g * factor)}, ${clamp(b * factor)})`;
}

// Smooth organic value-noise clouds painted onto canvas (eliminates boxy pixel artifacts!)
function paintOrganicGrain(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  count: number,
  minR: number,
  maxR: number,
  alphaLight: number,
  alphaDark: number,
  seed: number,
): void {
  for (let i = 0; i < count; i++) {
    const cx = hash(i, 1, seed) * w;
    const cy = hash(i, 2, seed + 3) * h;
    const r = minR + hash(i, 3, seed + 7) * (maxR - minR);
    const isLight = hash(i, 4, seed + 11) > 0.5;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
    const a = isLight ? alphaLight : alphaDark;
    grad.addColorStop(0, isLight ? `rgba(255,255,255,${a})` : `rgba(0,0,0,${a})`);
    grad.addColorStop(1, isLight ? 'rgba(255,255,255,0)' : 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// High-resolution 512×512 realistic cut-stone flagstone PBR + deep bump map
export function createFloorPbrMaps(
  baseHex: string,
  altHex: string,
  accentHex: string,
  repeat: number,
  maxAniso: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  // Dark organic mortar bed
  ctx.fillStyle = tint(altHex, 0.58);
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#1c1c1c';
  bctx.fillRect(0, 0, size, size);

  const rows = 4;
  const cols = 2;
  const tileH = size / rows;
  const tileW = size / cols;

  for (let r = 0; r < rows; r++) {
    const off = r % 2 === 0 ? 0 : tileW / 2;
    for (let k = -1; k < cols + 1; k++) {
      const tx = k * tileW + off;
      const ty = r * tileH;
      const pad = 5;
      const rw = tileW - pad * 2;
      const rh = tileH - pad * 2;
      const n = hash(k + 5, r + 3, 19);

      // Soft stone color variation gradient per slab
      const g = ctx.createLinearGradient(tx + pad, ty + pad, tx + pad + rw, ty + pad + rh);
      g.addColorStop(0, n > 0.6 ? tint(baseHex, 1.12) : tint(baseHex, 1.02));
      g.addColorStop(0.55, n > 0.35 ? baseHex : tint(altHex, 1.06));
      g.addColorStop(1, tint(altHex, 0.88));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.roundRect(tx + pad, ty + pad, rw, rh, 8);
      ctx.fill();

      // Subtle bevel edge highlight & contact occlusion
      ctx.strokeStyle = 'rgba(255,255,255,0.12)';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Matching bump slab with chamfered rim
      const bg = bctx.createLinearGradient(tx + pad, ty + pad, tx + pad + rw, ty + pad + rh);
      bg.addColorStop(0, '#dadada');
      bg.addColorStop(1, '#b8b8b8');
      bctx.fillStyle = bg;
      bctx.beginPath();
      bctx.roundRect(tx + pad, ty + pad, rw, rh, 8);
      bctx.fill();
    }
  }

  // Natural granite speckles, veins & patina across whole slab atlas
  paintOrganicGrain(ctx, size, size, 320, 8, 42, 0.055, 0.065, 29);
  paintOrganicGrain(bctx, size, size, 260, 6, 30, 0.09, 0.09, 37);

  // Fine mineral veins
  for (let i = 0; i < 18; i++) {
    ctx.strokeStyle = i % 3 === 0 ? 'rgba(255,255,255,0.06)' : 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 1.2 + hash(i, 7, 51) * 1.4;
    ctx.beginPath();
    let vx = hash(i, 2, 61) * size;
    let vy = hash(i, 4, 67) * size;
    ctx.moveTo(vx, vy);
    for (let s = 0; s < 5; s++) {
      vx += (hash(i + s, 9, 71) - 0.5) * 60;
      vy += (hash(i + s, 11, 73) - 0.5) * 40;
      ctx.lineTo(vx, vy);
    }
    ctx.stroke();
  }

  // Very subtle architectural accent inlay
  ctx.strokeStyle = accentHex;
  ctx.globalAlpha = 0.08;
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, size - 4, size - 4);
  ctx.globalAlpha = 1;

  return {
    map: finalizePbrMap(c, repeat, repeat, maxAniso, true),
    bumpMap: finalizePbrMap(bc, repeat, repeat, maxAniso, false),
  };
}

// High-resolution 512×512 realistic lime plaster + lacquered timber + carved granite plinth
export function createWallPbrMaps(
  wallHex: string,
  trimHex: string,
  maxAniso: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  const g = ctx.createLinearGradient(0, 0, 0, size);
  g.addColorStop(0, tint(wallHex, 1.04));
  g.addColorStop(0.65, wallHex);
  g.addColorStop(1, tint(wallHex, 0.86));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);

  bctx.fillStyle = '#a6a6a6';
  bctx.fillRect(0, 0, size, size);

  // Soft trowel-applied lime plaster variation
  paintOrganicGrain(ctx, size, size, 280, 14, 62, 0.045, 0.045, 17);
  paintOrganicGrain(bctx, size, size, 240, 10, 44, 0.075, 0.075, 23);

  // Subtle vertical weathering streaks
  for (let i = 0; i < 32; i++) {
    const x = hash(i, 5, 31) * size;
    const wg = ctx.createLinearGradient(x, 0, x, 140);
    wg.addColorStop(0, 'rgba(0,0,0,0.08)');
    wg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = wg;
    ctx.fillRect(x, 0, 6 + hash(i, 8, 37) * 18, 140);
  }

  // Carved granite stone base plinth
  const plinthY = 368;
  ctx.fillStyle = tint(wallHex, 0.56);
  ctx.fillRect(0, plinthY, size, size - plinthY);
  bctx.fillStyle = '#dbdbdb';
  bctx.fillRect(0, plinthY, size, size - plinthY);
  for (let x = 0; x < size; x += 128) {
    const sg = ctx.createLinearGradient(x, plinthY, x + 128, size);
    sg.addColorStop(0, 'rgba(255,255,255,0.07)');
    sg.addColorStop(1, 'rgba(0,0,0,0.14)');
    ctx.fillStyle = sg;
    ctx.fillRect(x + 3, plinthY + 3, 122, size - plinthY - 6);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.fillRect(x, plinthY, 4, size - plinthY);
    bctx.fillStyle = '#2d2d2d';
    bctx.fillRect(x, plinthY, 4, size - plinthY);
  }

  // Lacquered timber beams with subtle sheen gradient
  const drawBeam = (x: number, y: number, w: number, h: number) => {
    const tg = ctx.createLinearGradient(x, y, x + (h > w ? w : 0), y + (w >= h ? h : 0));
    tg.addColorStop(0, tint(trimHex, 1.18));
    tg.addColorStop(0.5, trimHex);
    tg.addColorStop(1, tint(trimHex, 0.72));
    ctx.fillStyle = tg;
    ctx.fillRect(x, y, w, h);
    bctx.fillStyle = '#f2f2f2';
    bctx.fillRect(x, y, w, h);
  };
  drawBeam(0, 0, size, 34);
  drawBeam(0, plinthY - 18, size, 22);
  drawBeam(0, 0, 26, size);
  drawBeam(size - 26, 0, 26, size);
  drawBeam(size / 2 - 12, 0, 24, plinthY);

  return {
    map: finalizePbrMap(c, 1, 1, maxAniso, true),
    bumpMap: finalizePbrMap(bc, 1, 1, maxAniso, false),
  };
}

// High-resolution 256×256 glazed ceramic curved roof tiles
export function createGlazedRoofMaps(
  roofHex: string,
  maxAniso: number,
): { map: THREE.CanvasTexture; bumpMap: THREE.CanvasTexture } {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  const [bc, bctx] = makeCanvas(size, size);

  ctx.fillStyle = tint(roofHex, 0.68);
  ctx.fillRect(0, 0, size, size);
  bctx.fillStyle = '#202020';
  bctx.fillRect(0, 0, size, size);

  const ribW = 24;
  for (let x = 0; x < size; x += ribW) {
    const g = ctx.createLinearGradient(x, 0, x + ribW, 0);
    g.addColorStop(0, tint(roofHex, 0.55));
    g.addColorStop(0.32, tint(roofHex, 1.38));
    g.addColorStop(0.52, tint(roofHex, 1.52));
    g.addColorStop(0.85, tint(roofHex, 0.68));
    g.addColorStop(1, tint(roofHex, 0.45));
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, ribW - 1, size);

    const bg = bctx.createLinearGradient(x, 0, x + ribW, 0);
    bg.addColorStop(0, '#1e1e1e');
    bg.addColorStop(0.5, '#f8f8f8');
    bg.addColorStop(1, '#1e1e1e');
    bctx.fillStyle = bg;
    bctx.fillRect(x, 0, ribW - 1, size);
  }

  // Overlapping tile row lip shadows
  for (let y = 0; y < size; y += 36) {
    const sg = ctx.createLinearGradient(0, y, 0, y + 10);
    sg.addColorStop(0, 'rgba(0,0,0,0.42)');
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.fillRect(0, y, size, 10);
    bctx.fillStyle = '#181818';
    bctx.fillRect(0, y, size, 3);
  }

  return {
    map: finalizePbrMap(c, 3, 2, maxAniso, true),
    bumpMap: finalizePbrMap(bc, 3, 2, maxAniso, false),
  };
}

// High-resolution 256×256 realistic reinforced timber crate texture
export function createCrateTexture(woodHex: string, accentHex: string, maxAniso = 4): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = woodHex;
  ctx.fillRect(0, 0, size, size);

  // Realistic horizontal wood planks with grain streaks
  for (let y = 0; y < size; y += 32) {
    const plankG = ctx.createLinearGradient(0, y, 0, y + 32);
    const f = 0.9 + hash(y, 1, 5) * 0.2;
    plankG.addColorStop(0, tint(woodHex, f * 1.08));
    plankG.addColorStop(0.5, tint(woodHex, f));
    plankG.addColorStop(1, tint(woodHex, f * 0.78));
    ctx.fillStyle = plankG;
    ctx.fillRect(0, y, size, 31);
    ctx.fillStyle = 'rgba(0,0,0,0.32)';
    ctx.fillRect(0, y + 31, size, 1.5);
  }
  paintOrganicGrain(ctx, size, size, 160, 10, 48, 0.04, 0.06, 9);

  // Heavy chamfered timber frame & cross brace
  ctx.strokeStyle = tint(woodHex, 0.56);
  ctx.lineWidth = 22;
  ctx.strokeRect(11, 11, size - 22, size - 22);
  ctx.lineWidth = 18;
  ctx.beginPath();
  ctx.moveTo(22, 22);
  ctx.lineTo(size - 22, size - 22);
  ctx.stroke();

  // Metallic brass/iron corner brackets with rivets
  ctx.fillStyle = accentHex;
  [
    [0, 0],
    [size - 34, 0],
    [0, size - 34],
    [size - 34, size - 34],
  ].forEach(([bx, by]) => {
    ctx.fillRect(bx, by, 34, 34);
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(bx + 17, by + 17, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = accentHex;
  });

  return finalizePbrMap(c, 1, 1, maxAniso, true);
}

// Crisp painted site callout decal (`A`, `B`, `中`)
export function createSiteDecalTexture(label: string, colorHex: string): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = makeCanvas(size, size);
  ctx.clearRect(0, 0, size, size);

  ctx.strokeStyle = colorHex;
  ctx.globalAlpha = 0.62;
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(256, 256, 220, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 5;
  ctx.setLineDash([26, 18]);
  ctx.beginPath();
  ctx.arc(256, 256, 186, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.globalAlpha = 0.88;
  ctx.fillStyle = colorHex;
  ctx.font = 'bold 210px "Gowun Batang", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 256, 266);

  return finalizeCrispCutout(c);
}

// High-resolution 1024×512 atmospheric painted sky dome with soft wispy clouds & glowing sun/moon
export function createSkyDomeTexture(
  topHex: string,
  midHex: string,
  horizonHex: string,
  sunHex: string,
): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(1024, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, topHex);
  g.addColorStop(0.36, midHex);
  g.addColorStop(0.62, horizonHex);
  g.addColorStop(0.76, tint(horizonHex, 0.88));
  g.addColorStop(1.0, tint(horizonHex, 0.56));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // Layered wispy atmospheric cloud banks
  for (let i = 0; i < 42; i++) {
    const cx = hash(i, 3, 21) * 1024;
    const cy = 96 + hash(i, 7, 11) * 180;
    const rw = 80 + hash(i, 9, 17) * 190;
    const rh = 16 + hash(i, 12, 5) * 32;
    const cg = ctx.createRadialGradient(cx, cy, 4, cx, cy, rw * 0.6);
    cg.addColorStop(0, 'rgba(255, 248, 242, 0.22)');
    cg.addColorStop(0.55, 'rgba(255, 240, 234, 0.08)');
    cg.addColorStop(1, 'rgba(255, 240, 234, 0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, rh / rw);
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(0, 0, rw * 0.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Soft radiant sun/moon disc with atmospheric corona
  const sg = ctx.createRadialGradient(680, 224, 12, 680, 224, 145);
  sg.addColorStop(0, '#ffffff');
  sg.addColorStop(0.18, sunHex);
  sg.addColorStop(0.45, 'rgba(255,220,180,0.22)');
  sg.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sg;
  ctx.fillRect(510, 56, 340, 340);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.needsUpdate = true;
  return tex;
}

export function createLanternTexture(glowHex = '#ffdf9e'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, tint(glowHex, 0.65));
  g.addColorStop(0.28, glowHex);
  g.addColorStop(0.5, '#fffdf2');
  g.addColorStop(0.72, glowHex);
  g.addColorStop(1, tint(glowHex, 0.62));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);

  ctx.strokeStyle = 'rgba(110, 32, 31, 0.55)';
  ctx.lineWidth = 2;
  for (let y = 18; y < 118; y += 20) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(128, y);
    ctx.stroke();
  }
  ctx.fillStyle = '#3b1514';
  ctx.fillRect(0, 0, 128, 12);
  ctx.fillRect(0, 116, 128, 12);
  return finalizeCrispCutout(c);
}

// Smooth realistic water surface with soft shimmering caustics (no blocky pixels!)
export function createWaterTexture(waterHex: string, maxAniso = 4): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = waterHex;
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 120; i++) {
    const cx = hash(i, 3, 53) * size;
    const cy = hash(i, 7, 59) * size;
    const rw = 18 + hash(i, 11, 61) * 44;
    const rh = 4 + hash(i, 13, 67) * 9;
    const g = ctx.createRadialGradient(cx, cy, 1, cx, cy, rw);
    g.addColorStop(0, i % 3 === 0 ? 'rgba(255,255,255,0.16)' : tint(waterHex, 1.32));
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, rh / rw);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rw, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  return finalizePbrMap(c, 10, 10, maxAniso, true);
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(12, 8, 18, 0.72)');
  grad.addColorStop(0.55, 'rgba(12, 8, 18, 0.34)');
  grad.addColorStop(1, 'rgba(12, 8, 18, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createParticleTexture(kind: 'petal' | 'snow' | 'ember', colorHex: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  ctx.clearRect(0, 0, 64, 64);
  if (kind === 'petal') {
    const g = ctx.createRadialGradient(32, 30, 4, 32, 32, 24);
    g.addColorStop(0, '#fff7fa');
    g.addColorStop(0.55, colorHex);
    g.addColorStop(1, colorHex);
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.ellipse(32, 32, 22, 14, 0.25, 0, Math.PI * 2);
    ctx.fill();
  } else if (kind === 'snow') {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.55, colorHex);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  } else {
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 28);
    g.addColorStop(0, '#fff5cc');
    g.addColorStop(0.45, colorHex);
    g.addColorStop(1, 'rgba(255,80,30,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
  }
  return finalizeCrispCutout(c);
}

export function createBannerTexture(charText: string, bg: string, accent: string): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 320);
  const g = ctx.createLinearGradient(0, 0, 128, 320);
  g.addColorStop(0, tint(bg, 1.15));
  g.addColorStop(1, tint(bg, 0.8));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 320);
  ctx.strokeStyle = accent;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 108, 300);

  ctx.fillStyle = '#fdf6ec';
  ctx.font = 'bold 58px "Gowun Batang", serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  charText.split('').forEach((ch, idx) => {
    ctx.fillText(ch, 64, 96 + idx * 88);
  });

  ctx.fillStyle = accent;
  ctx.fillRect(40, 260, 48, 14);
  return finalizeCrispCutout(c);
}

export function createBarkTexture(maxAniso = 4): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = makeCanvas(size, size);
  ctx.fillStyle = '#4a332e';
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 64; i++) {
    const x = hash(i, 1, 41) * size;
    const w = 3 + hash(i, 2, 43) * 8;
    const g = ctx.createLinearGradient(x, 0, x + w, 0);
    g.addColorStop(0, '#2a1a18');
    g.addColorStop(0.5, i % 3 === 0 ? '#694a40' : '#4a332e');
    g.addColorStop(1, '#261816');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, w, size);
  }
  paintOrganicGrain(ctx, size, size, 120, 6, 26, 0.04, 0.08, 47);
  return finalizePbrMap(c, 1, 2, maxAniso, true);
}
