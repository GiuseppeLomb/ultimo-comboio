// Texturas geradas por código no arranque (32x32, 64x64, poucas maiores), paleta curta, 15 bits.
import * as THREE from 'three';
import { rng, hash2 } from '../logic/rng.js';

const FONT = 'VT323';

function lattice(i, j, p, s) { return hash2((((i % p) + p) % p) + s * 977, (((j % p) + p) % p) + s * 131); }
function vn(x, y, p, s) {
  const i = Math.floor(x), j = Math.floor(y), fx = x - i, fy = y - j;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const a = lattice(i, j, p, s), b = lattice(i + 1, j, p, s), c = lattice(i, j + 1, p, s), d = lattice(i + 1, j + 1, p, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// fbm periódico (encaixa no tamanho da textura)
function fbm(x, y, size, s, oct = 4, base = 4) {
  let sum = 0, amp = 0.5, tot = 0;
  for (let o = 0; o < oct; o++) {
    const p = base << o;
    sum += amp * vn((x / size) * p, (y / size) * p, p, s + o * 7);
    tot += amp; amp *= 0.5;
  }
  return sum / tot;
}
const H = (x, y, s) => hash2(x * 73 + y * 9301, s);
const clamp = (v) => Math.max(0, Math.min(255, v));

function finish(c, o) {
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  const mip = o.mip ?? !o.alpha;
  t.minFilter = mip ? THREE.NearestMipmapNearestFilter : THREE.NearestFilter;
  t.generateMipmaps = mip;
  t.wrapS = t.wrapT = o.clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}

// gen(w,h, fn(x,y)->[r,g,b,a], after(g,w,h,R), opts{alpha, soft, clamp, mip, seed})
function gen(w, h, fn, after, o = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingEnabled = false;
  if (fn) {
    const id = g.createImageData(w, h), d = id.data;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const r = fn(x, y), k = (y * w + x) * 4;
        d[k] = clamp(r[0]); d[k + 1] = clamp(r[1]); d[k + 2] = clamp(r[2]); d[k + 3] = r[3] ?? 255;
      }
    g.putImageData(id, 0, 0);
  }
  if (after) after(g, w, h, rng(o.seed ?? (w * 31 + h)));
  // 15 bits: 5 bits por canal; alfa binário nos recortes
  const id = g.getImageData(0, 0, w, h), d = id.data;
  for (let k = 0; k < d.length; k += 4) {
    d[k] = Math.round(d[k] / 8.226) * 8.226; d[k + 1] = Math.round(d[k + 1] / 8.226) * 8.226; d[k + 2] = Math.round(d[k + 2] / 8.226) * 8.226;
    if (o.alpha && !o.soft) d[k + 3] = d[k + 3] > 110 ? 255 : 0;
  }
  g.putImageData(id, 0, 0);
  return finish(c, o);
}

function px(g, x, y, col) { g.fillStyle = col; g.fillRect(x | 0, y | 0, 1, 1); }
function walk(g, R, n, len, col, w, h) {
  for (let i = 0; i < n; i++) {
    let x = R() * w, y = R() * h, a = R() * 6.28;
    for (let k = 0; k < len; k++) {
      px(g, ((x % w) + w) % w, ((y % h) + h) % h, col);
      a += (R() - 0.5) * 1.2; x += Math.cos(a); y += Math.sin(a);
    }
  }
}
function blobs(g, R, n, rmin, rmax, cols, w, h) {
  for (let i = 0; i < n; i++) {
    const x = R() * w, y = R() * h, r = rmin + R() * (rmax - rmin);
    g.fillStyle = cols[Math.floor(R() * cols.length)];
    g.beginPath(); g.ellipse(x, y, r, r * (0.6 + R() * 0.5), R() * 3, 0, 7); g.fill();
  }
}
function text(g, s, x, y, size, col, align = 'center') {
  g.font = `${size}px ${FONT}`; g.textAlign = align; g.textBaseline = 'middle'; g.fillStyle = col;
  g.fillText(s, x, y);
}
// como text(), mas reduz o tamanho até a frase caber em maxW píxeis
function fit(g, s, x, y, size, maxW, col, align = 'center') {
  let z = size; g.font = `${z}px ${FONT}`;
  while (z > 6 && g.measureText(s).width > maxW) { z -= 1; g.font = `${z}px ${FONT}`; }
  text(g, s, x, y, z, col, align); return z;
}
function spray(g, R, lines, col, size, w, h) {
  const lh = h / (lines.length + 0.4);
  lines.forEach((s, i) => {
    const y = lh * (i + 0.75);
    for (let k = 0; k < 2; k++) text(g, s, w / 2 + (R() - 0.5) * 1.2, y + (R() - 0.5) * 1.2, size, col);
    g.font = `${size}px ${FONT}`;
    const tw = g.measureText(s).width;
    for (let d = 0; d < 6; d++) {
      const x = w / 2 - tw / 2 + R() * tw, l = 2 + R() * 6;
      g.fillStyle = col; g.fillRect(x | 0, (y + size * 0.3) | 0, 1, l | 0);
    }
  });
}
function paperLines(g, R, x0, y0, x1, y1, col, gap = 2) {
  g.fillStyle = col;
  for (let y = y0; y < y1; y += gap) {
    let x = x0;
    while (x < x1) { const l = 2 + Math.floor(R() * 6); g.fillRect(x, y, Math.min(l, x1 - x), 1); x += l + 1; }
  }
}
function torn(g, R, w, h, depth = 3) {
  g.globalCompositeOperation = 'destination-out';
  for (let x = 0; x < w; x++) {
    g.fillRect(x, 0, 1, Math.floor(R() * depth));
    g.fillRect(x, h - Math.floor(R() * depth), 1, depth);
  }
  for (let y = 0; y < h; y++) {
    g.fillRect(0, y, Math.floor(R() * depth), 1);
    g.fillRect(w - Math.floor(R() * depth), y, depth, 1);
  }
  g.globalCompositeOperation = 'source-over';
}

export function makeTextures() {
  const T = {};

  // ----- chão e via -----
  T.concrete = gen(64, 64, (x, y) => {
    const n = fbm(x, y, 64, 11), s = fbm(x, y, 64, 12, 3, 2);
    let v = 72 + n * 46 - (s > 0.6 ? (s - 0.6) * 120 : 0);
    if (H(x, y, 5) > 0.985) v -= 30;
    if (x % 32 === 0 || y % 32 === 0) v -= 24;
    return [v * 0.97, v, v * 0.93];
  }, (g, w, h, R) => {
    walk(g, R, 1, 22, 'rgba(40,42,40,0.7)', w, h);
    blobs(g, R, 7, 0.6, 1.4, ['#2a2a28', '#3a3936'], w, h);
  }, { seed: 3 });

  T.coping = gen(32, 32, (x, y) => {
    const n = fbm(x, y, 32, 21);
    let v = 104 + n * 40;
    const stripe = y >= 12 && y <= 21 && n > 0.32;
    return stripe ? [150 + n * 40, 124 + n * 30, 34] : [v, v * 0.98, v * 0.9];
  });

  T.platFace = gen(64, 32, (x, y) => {
    const n = fbm(x, y, 64, 31, 4, 4);
    let v = 58 + n * 40 - (H(x, 0, 9) > 0.6 ? y * 0.9 : 0) * 0.6;
    if (x % 32 === 0) v -= 20;
    return [v, v * 1.02, v * 0.95];
  });

  T.gravel = gen(64, 64, (x, y) => {
    const v = 40 + fbm(x, y, 64, 41) * 26;
    return [v, v * 0.95, v * 0.88];
  }, (g, w, h, R) => {
    for (let i = 0; i < 520; i++) {
      const x = Math.floor(R() * w), y = Math.floor(R() * h), s = 1 + Math.floor(R() * 2.5);
      const k = 60 + R() * 70, rust = R() < 0.2;
      g.fillStyle = rust ? `rgb(${k * 0.9},${k * 0.6},${k * 0.4})` : `rgb(${k},${k * 0.97},${k * 0.92})`;
      g.fillRect(x, y, s, s);
      g.fillStyle = `rgba(230,230,220,0.25)`; g.fillRect(x, y, 1, 1);
    }
  }, { seed: 5 });

  T.sleeper = gen(32, 32, (x, y) => {
    const n = fbm(x * 0.25, y * 2, 32, 51, 3, 2);
    const v = 34 + n * 30 + (H(x, y, 3) > 0.95 ? 12 : 0);
    return [v * 1.1, v * 0.85, v * 0.6];
  }, (g) => { g.fillStyle = '#2b2c2e'; g.fillRect(12, 6, 8, 20); g.fillStyle = '#5a4030'; g.fillRect(14, 8, 2, 2); g.fillRect(16, 22, 2, 2); });

  T.rail = gen(32, 16, (x, y) => {
    const n = fbm(x, y, 32, 61, 3, 2);
    const v = 70 + n * 50;
    return [v * 1.15, v * 0.62, v * 0.38];
  });
  T.railTop = gen(16, 16, (x, y) => { const v = 130 + fbm(x, y, 16, 62, 2, 2) * 50; return [v, v, v * 1.05]; });

  T.grass = gen(64, 64, (x, y) => {
    const n = fbm(x, y, 64, 71), m = fbm(x, y, 64, 72, 2, 2);
    const v = 40 + n * 40;
    return [v * (0.9 + m * 0.4), v * 1.12, v * 0.62];
  }, (g, w, h, R) => {
    for (let i = 0; i < 260; i++) {
      const x = R() * w, y = R() * h, k = 50 + R() * 50;
      g.fillStyle = `rgb(${k * 0.95},${k},${k * 0.5})`; g.fillRect(x | 0, y | 0, 1, 2 + (R() * 2) | 0);
    }
  }, { seed: 7 });

  T.dirt = gen(64, 64, (x, y) => {
    const n = fbm(x, y, 64, 81);
    let v = 74 + n * 44;
    const ru = Math.min(Math.abs(x - 19), Math.abs(x - 45));
    if (ru < 4) v -= (4 - ru) * 5;
    let gr = x < 5 || x > 58 ? 1 : 0;
    return gr ? [v * 0.6, v * 0.75, v * 0.4] : [v, v * 0.82, v * 0.6];
  }, (g, w, h, R) => {
    for (let i = 0; i < 90; i++) { const k = 80 + R() * 60; g.fillStyle = `rgb(${k},${k * 0.9},${k * 0.8})`; g.fillRect((R() * w) | 0, (R() * h) | 0, 1, 1); }
    blobs(g, R, 4, 1.5, 4, ['#251e17'], w, h);
  }, { seed: 8 });

  // ----- paredes -----
  T.wallExt = gen(128, 128, (x, y) => {
    const n = fbm(x, y, 128, 91, 5, 4), s = fbm(x, y * 0.25, 128, 92, 3, 4);
    let v = 150 + n * 40 - Math.max(0, s - 0.45) * 120 * (1 - y / 128);
    if (y > 105) { const o = 0.85 + n * 0.3; return [168 * o, 118 * o, 52 * o]; }
    if (y > 102) v -= 30;
    return [v * 1.0, v * 0.97, v * 0.86];
  }, (g, w, h, R) => { blobs(g, R, 6, 2, 6, ['rgba(120,112,95,0.9)', 'rgba(90,86,74,0.8)'], w, 100); }, { seed: 9 });

  T.wallLow = gen(64, 64, (x, y) => {
    const n = fbm(x, y, 64, 93, 4, 4), s = fbm(x, y * 0.3, 64, 94, 3, 4);
    let v = 128 + n * 40 - Math.max(0, s - 0.4) * 110;
    if (y > 51) { const o = 0.8 + n * 0.3; return [150 * o, 104 * o, 46 * o]; }
    return [v, v * 0.97, v * 0.86];
  });

  T.wallInt = gen(64, 64, (x, y) => {
    const n = fbm(x, y, 64, 95, 4, 4);
    if (y > 42) { const o = 0.8 + n * 0.3; return [58 * o, 84 * o, 68 * o]; }
    if (y > 40) return [40, 50, 44];
    const v = 140 + n * 30;
    return [v * 0.95, v * 1.03, v * 0.88];
  });

  // azulejo: 8x4 azulejos de 16 px (14 cm cada)
  T.azulejo = gen(128, 64, (x, y) => {
    const tx = Math.floor(x / 16), ty = Math.floor(y / 16), lx = x % 16, ly = y % 16;
    if (lx === 0 || ly === 0) return [120, 120, 112];
    if ((tx === 5 && ty === 1) || (tx === 2 && ty === 3)) return [70 + H(x, y, 1) * 20, 68, 62];
    const cx = lx - 8, cy = ly - 8, r = Math.hypot(cx, cy);
    const corner = Math.min(Math.hypot(lx, ly), Math.hypot(16 - lx, ly), Math.hypot(lx, 16 - ly), Math.hypot(16 - lx, 16 - ly));
    const blue = (r > 3 && r < 4.6) || (Math.abs(cx) + Math.abs(cy) < 2.2) || (corner > 5 && corner < 6.5);
    const dirt = fbm(x, y, 128, 96, 3, 4) * 40;
    return blue ? [44 + dirt * 0.4, 72 + dirt * 0.4, 150 - dirt * 0.4] : [206 - dirt, 206 - dirt, 194 - dirt];
  }, (g, w, h, R) => walk(g, R, 3, 14, 'rgba(70,70,64,0.9)', w, h), { seed: 10 });

  T.azPanel = gen(128, 32, (x, y) => {
    const lx = x % 16, ly = y % 16;
    if (lx === 0 || ly === 0) return [130, 130, 122];
    const b = x < 3 || x > 124 || y < 3 || y > 28;
    const dirt = fbm(x, y, 128, 97, 3, 4) * 36;
    return b ? [50, 76, 150] : [210 - dirt, 208 - dirt, 196 - dirt];
  }, (g) => { fit(g, 'SANTA LUZIA', 64, 17, 26, 116, '#2c4a9a'); });

  T.roof = gen(64, 64, (x, y) => {
    const u = (x % 16) / 16, row = y % 16;
    const curve = Math.sin(u * Math.PI);
    const n = fbm(x, y, 64, 101, 3, 4);
    let k = 0.45 + curve * 0.5 + n * 0.25;
    if (row < 2) k *= 0.45;
    const moss = fbm(x, y, 64, 102, 3, 4) > 0.7 && H(x, y, 9) > 0.35;
    return moss ? [70 * k, 78 * k, 50 * k] : [124 * k, 64 * k, 46 * k];
  });

  T.door = gen(32, 64, (x, y) => {
    const n = fbm(x, y, 32, 111, 3, 2);
    const panel = (x > 4 && x < 27 && ((y > 5 && y < 28) || (y > 34 && y < 59)));
    const edge = panel && (x === 5 || x === 26 || y === 6 || y === 27 || y === 35 || y === 58);
    const chip = n > 0.7;
    let c = chip ? [96, 72, 48] : [44, 74, 58];
    const k = edge ? 0.6 : panel ? 0.9 : 1;
    return [c[0] * k * (0.8 + n * 0.4), c[1] * k * (0.8 + n * 0.4), c[2] * k * (0.8 + n * 0.4)];
  }, (g) => { g.fillStyle = '#b09040'; g.fillRect(24, 31, 2, 3); });

  T.glass = gen(32, 32, (x, y) => {
    const fr = x < 2 || x > 29 || y < 2 || y > 29 || x === 15 || x === 16;
    if (fr) return [52, 72, 58];
    const refl = Math.abs(x - y - 6) < 3 ? 22 : 0;
    const v = 16 + fbm(x, y, 32, 121, 2, 2) * 14 + refl;
    return [v * 0.9, v, v * 1.15];
  });

  T.bars = gen(32, 32, (x, y) => (x % 6 < 2 || y < 2 || y > 29 ? [40, 42, 44, 255] : [0, 0, 0, 0]), null, { alpha: true });

  T.metal = gen(32, 32, (x, y) => {
    const n = fbm(x, y, 32, 131, 3, 4);
    if (n > 0.66) return [92, 52, 30];
    const v = 0.85 + n * 0.3;
    return [42 * v, 66 * v, 52 * v];
  });
  T.metalDark = gen(32, 32, (x, y) => {
    const n = fbm(x, y, 32, 132, 3, 4);
    if (n > 0.68) return [84, 48, 28];
    const v = 36 + n * 22;
    return [v, v, v * 1.05];
  });

  T.wood = gen(32, 32, (x, y) => {
    const n = fbm(x * 3, y * 0.4, 32, 141, 3, 2);
    const plank = y % 8 === 0;
    const paint = fbm(x, y, 32, 142, 3, 4) < 0.55;
    const k = (plank ? 0.5 : 1) * (0.8 + n * 0.4);
    return paint ? [48 * k, 76 * k, 56 * k] : [112 * k, 84 * k, 56 * k];
  });
  T.woodRaw = gen(32, 32, (x, y) => {
    const n = fbm(x * 3, y * 0.4, 32, 143, 3, 2);
    const k = (y % 10 === 0 ? 0.55 : 1) * (0.75 + n * 0.45);
    return [92 * k, 70 * k, 48 * k];
  });

  T.bark = gen(32, 32, (x, y) => { const n = fbm(x * 2, y * 0.3, 32, 151, 3, 2); const v = 28 + n * 30; return [v, v * 0.92, v * 0.85]; });

  T.floorTile = gen(64, 64, (x, y) => {
    const tx = Math.floor(x / 16), ty = Math.floor(y / 16), lx = x % 16, ly = y % 16;
    const n = fbm(x, y, 64, 161, 3, 4);
    if (lx === 0 || ly === 0) return [50, 46, 42];
    const d = Math.abs(lx - 8) + Math.abs(ly - 8);
    const inner = d < 6;
    const base = (tx + ty) % 2 ? [128, 56, 42] : [164, 140, 104];
    const c = inner ? [70, 70, 66] : base;
    const k = 0.75 + n * 0.35;
    return [c[0] * k, c[1] * k, c[2] * k];
  });

  // ----- papéis, cartazes, grafitos (recortes com alfa) -----
  T.newspaper = gen(64, 64, (x, y) => { const v = 150 + fbm(x, y, 64, 171, 3, 4) * 50; return [v, v * 0.96, v * 0.84]; }, (g, w, h, R) => {
    g.fillStyle = '#2a2a28'; g.fillRect(4, 3, 56, 7);
    text(g, 'DIÁRIO', 32, 7, 10, '#cfc8b0');
    g.fillRect(4, 12, 56, 1);
    text(g, 'NOITE NA LINHA', 32, 17, 9, '#222');
    g.fillStyle = '#4a4a46'; g.fillRect(36, 23, 24, 16);
    paperLines(g, R, 4, 23, 33, 61, '#55524a');
    paperLines(g, R, 36, 42, 60, 61, '#55524a');
    walk(g, R, 2, 30, 'rgba(110,100,80,0.6)', w, h);
  }, { seed: 12, mip: false });

  T.posterA = gen(64, 64, (x, y) => { const v = 170 + fbm(x, y, 64, 181, 3, 4) * 40; return [v, v * 0.95, v * 0.78]; }, (g, w, h, R) => {
    text(g, 'DESAPARECIDO', 32, 8, 12, '#1a1a1a');
    g.fillStyle = '#5c5850'; g.fillRect(18, 15, 28, 28);
    g.fillStyle = '#2a2824'; g.fillRect(24, 20, 16, 18); g.fillRect(22, 36, 20, 7);
    g.fillStyle = '#8a8070'; g.fillRect(27, 26, 3, 2); g.fillRect(34, 26, 3, 2);
    paperLines(g, R, 8, 48, 56, 60, '#3a3834');
    torn(g, R, w, h, 4);
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.moveTo(64, 30); g.lineTo(44, 64); g.lineTo(64, 64); g.fill(); g.globalCompositeOperation = 'source-over';
  }, { alpha: true, seed: 13 });

  T.posterB = gen(64, 64, (x, y) => { const n = fbm(x, y, 64, 182, 3, 4); return [150 + n * 50, 60 + n * 30, 40]; }, (g, w, h, R) => {
    text(g, 'ROMARIA', 32, 12, 16, '#e8c860');
    fit(g, 'SANTA LUZIA', 32, 26, 10, 58, '#f0e0b0');
    g.fillStyle = '#e8c860'; g.fillRect(16, 34, 32, 1);
    fit(g, '13 DEZEMBRO', 32, 42, 10, 58, '#f0e0b0');
    text(g, 'BAILE · FOGO', 32, 52, 9, '#e8c860');
    torn(g, R, w, h, 5);
    g.globalCompositeOperation = 'destination-out'; g.fillRect(0, 0, 22, 18); g.globalCompositeOperation = 'source-over';
  }, { alpha: true, seed: 14 });

  T.posterC = gen(64, 48, (x, y) => { const v = 180 + fbm(x, y, 64, 183, 3, 4) * 30; return [v, v, v * 0.92]; }, (g, w, h, R) => {
    g.fillStyle = '#9a2a22'; g.fillRect(0, 0, 64, 12);
    text(g, 'AVISO', 32, 6, 12, '#f0e8e0');
    text(g, 'É PROIBIDO', 32, 20, 10, '#222');
    text(g, 'ATRAVESSAR', 32, 29, 10, '#222');
    text(g, 'A VIA', 32, 38, 10, '#222');
    torn(g, R, w, h, 2);
  }, { alpha: true, seed: 15 });

  T.graf4 = gen(128, 32, null, (g, w, h, R) => spray(g, R, ['Dentro do signo', 'ninguém te toca.'], '#7a1c18', 15, w, h), { alpha: true, seed: 16 });
  T.graf5 = gen(128, 32, null, (g, w, h, R) => spray(g, R, ['Não olhes para a cara', 'de quem dorme.'], '#151515', 14, w, h), { alpha: true, seed: 17 });
  T.tags = gen(64, 32, null, (g, w, h, R) => {
    g.lineWidth = 2;
    for (let i = 0; i < 3; i++) {
      g.strokeStyle = ['#c8c8c0', '#2a3a7a', '#1a1a1a'][i];
      g.beginPath(); let x = 4 + i * 18, y = 10 + R() * 12; g.moveTo(x, y);
      for (let k = 0; k < 7; k++) { x += 2 + R() * 4; y += (R() - 0.5) * 14; g.lineTo(x, Math.max(3, Math.min(29, y))); }
      g.stroke();
    }
    text(g, 'TÓ 97', 46, 26, 10, '#a0a098');
  }, { alpha: true, seed: 18 });
  T.sigil = gen(32, 32, null, (g) => {
    g.strokeStyle = '#c8b898'; g.lineWidth = 1;
    g.beginPath(); g.arc(16, 15, 11, 0, 7); g.stroke();
    g.beginPath();
    for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + i * (Math.PI * 4) / 5; const x = 16 + Math.cos(a) * 10.5, y = 15 + Math.sin(a) * 10.5; i ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    text(g, 'C.Q.', 16, 29, 8, '#c8b898');
  }, { alpha: true });

  T.signSantaLuzia = gen(160, 32, (x, y) => {
    const b = x < 2 || x > 157 || y < 2 || y > 29;
    const rust = fbm(x, y, 160, 191, 4, 4) > 0.68 || (y > 22 && H(x, 0, 4) > 0.8);
    if (rust) return [110, 64, 40];
    return b ? [200, 200, 196] : [26, 44, 96];
  }, (g) => fit(g, 'SANTA LUZIA', 80, 16, 28, 148, '#dcdcd4'));
  // V4: letreiro a apodrecer, com letras caídas (SANT  LUZ A)
  T.signSantaLuziaRot = gen(160, 32, (x, y) => {
    const b = x < 2 || x > 157 || y < 2 || y > 29;
    const rust = fbm(x, y, 160, 193, 4, 4) > 0.55 || (y > 18 && H(x, 0, 5) > 0.6);
    if (rust) return [104, 58, 36];
    return b ? [150, 140, 128] : [22, 36, 70];
  }, (g) => {
    const s = 'SANTA LUZIA', fall = [4, 9];
    let z = 28; g.font = `${z}px ${FONT}`;
    while (z > 6 && g.measureText(s).width > 148) { z -= 1; g.font = `${z}px ${FONT}`; }
    let x = 80 - g.measureText(s).width / 2;
    for (let i = 0; i < s.length; i++) {
      const w = g.measureText(s[i]).width;
      if (fall.includes(i)) { g.fillStyle = 'rgba(70,40,26,0.9)'; g.fillRect(x, 6, w, 20); }
      else if (s[i] !== ' ') text(g, s[i], x, 16 + (i % 3 === 0 ? 1 : 0), z, '#b8b4a6', 'left');
      x += w;
    }
  });

  T.clock = gen(32, 32, null, (g) => {
    g.fillStyle = '#20201e'; g.beginPath(); g.arc(16, 16, 15, 0, 7); g.fill();
    g.fillStyle = '#d0ccb8'; g.beginPath(); g.arc(16, 16, 13, 0, 7); g.fill();
    g.fillStyle = '#20201e';
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; g.fillRect(16 + Math.cos(a) * 11 - 0.5, 16 + Math.sin(a) * 11 - 0.5, i % 3 ? 1 : 2, i % 3 ? 1 : 2); }
  }, { alpha: true });

  T.horario = gen(64, 64, (x, y) => { const v = 190 + fbm(x, y, 64, 201, 3, 4) * 30; return [v, v, v * 0.94]; }, (g, w, h, R) => {
    g.fillStyle = '#1e2e5a'; g.fillRect(0, 0, 64, 10);
    text(g, 'HORÁRIO', 32, 5, 10, '#e8e8e0');
    text(g, 'REGIONAL 4413', 32, 17, 9, '#1a1a1a');
    text(g, '23:59', 32, 26, 12, '#1a1a1a');
    text(g, 'DESTINO', 22, 37, 8, '#1a1a1a');
    g.fillStyle = '#1a1a1a'; g.fillRect(34, 39, 24, 1);
    paperLines(g, R, 6, 46, 58, 60, 'rgba(90,90,90,0.5)', 3);
    blobs(g, R, 3, 2, 5, ['rgba(120,110,80,0.5)'], w, h);
  }, { seed: 19 });

  T.calendar = gen(32, 48, (x, y) => [196, 192, 176], (g) => {
    g.fillStyle = '#8a2a20'; g.fillRect(0, 0, 32, 9);
    text(g, '1983', 16, 4.5, 9, '#f0e8d8');
    text(g, 'NOVEMBRO', 16, 13, 7, '#222');
    g.fillStyle = '#555';
    for (let r = 0; r < 5; r++) for (let c = 0; c < 7; c++) g.fillRect(2 + c * 4, 19 + r * 5, 2, 2);
    g.strokeStyle = '#b01810'; g.beginPath(); g.arc(2 + 0 * 4 + 1, 19 + 2 * 5 + 1, 2.6, 0, 7); g.stroke();
  });

  // V5: no horário, por baixo do branco do destino, muito ténue: ALVORADA
  T.horarioAlv = (() => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 64;
    const g = c.getContext('2d');
    g.drawImage(T.horario.image, 0, 0);
    text(g, 'ALVORADA', 46, 37, 7, 'rgba(70,70,64,0.5)');
    return finish(c, {});
  })();

  T.stain = gen(32, 32, (x, y) => {
    const r = Math.hypot(x - 16, y - 16) / 16, n = fbm(x, y, 32, 211, 3, 4);
    return [20, 20, 18, r + (n - 0.5) * 0.7 < 0.6 ? 255 : 0];
  }, null, { alpha: true });
  T.blood = gen(64, 64, (x, y) => {
    const r = Math.hypot(x - 32, y - 32) / 32, n = fbm(x, y, 64, 221, 4, 4);
    const a = r + (n - 0.5) * 0.9 < 0.45 || (H(x >> 1, y >> 1, 7) > 0.93 && r < 0.9);
    return [70 + n * 40, 8, 8, a ? 255 : 0];
  }, null, { alpha: true });
  T.puddle = gen(64, 32, (x, y) => {
    const r = Math.hypot((x - 32) / 32, (y - 16) / 16), n = fbm(x, y, 64, 231, 3, 4);
    const inside = r + (n - 0.5) * 0.6 < 0.8;
    const rip = Math.sin((x + y * 0.5) * 0.6 + n * 6) > 0.92 ? 30 : 0;
    return [14 + rip, 18 + rip, 22 + rip * 1.2, inside ? 255 : 0];
  }, null, { alpha: true });
  T.paper = gen(16, 16, (x, y) => {
    const inside = x > 1 + H(0, y, 1) * 3 && x < 14 - H(1, y, 1) * 3 && y > 2 && y < 14;
    const v = 150 + H(x, y, 2) * 50;
    return [v, v, v * 0.92, inside ? 255 : 0];
  }, null, { alpha: true });
  T.leaf = gen(16, 16, (x, y) => {
    const d = Math.abs(x - 8) / 5 + Math.abs(y - 8) / 7;
    return [92 + H(x, y, 3) * 30, 56, 24, d < 1 ? 255 : 0];
  }, null, { alpha: true });
  T.weeds = gen(32, 32, null, (g, w, h, R) => {
    for (let i = 0; i < 18; i++) {
      const x = 4 + R() * 24, k = 40 + R() * 40;
      g.strokeStyle = `rgb(${k * 0.8},${k},${k * 0.4})`;
      g.beginPath(); g.moveTo(x, 32); g.quadraticCurveTo(x + (R() - 0.5) * 8, 20, x + (R() - 0.5) * 14, 6 + R() * 16); g.stroke();
    }
  }, { alpha: true, seed: 20 });

  // ----- personagens -----
  T.cloth = gen(32, 32, (x, y) => { const v = 170 + fbm(x, y, 32, 241, 3, 4) * 70 + ((x + y) % 4 === 0 ? -12 : 0); return [v, v, v]; });
  T.skin = gen(16, 16, (x, y) => { const v = 0.9 + H(x, y, 4) * 0.15; return [186 * v, 140 * v, 112 * v]; });
  T.hair = gen(16, 16, (x, y) => { const v = 26 + H(x, y, 5) * 20; return [v, v * 0.85, v * 0.7]; });
  T.faceNuno = gen(16, 16, (x, y) => {
    if (y < 4 || (y < 6 && (x < 3 || x > 12))) return [34, 28, 22];
    const v = 0.92 + H(x, y, 6) * 0.1;
    let c = [186 * v, 140 * v, 112 * v];
    if (y === 7 && (x === 5 || x === 10)) c = [30, 24, 20];
    if (y === 6 && (x >= 4 && x <= 6 || x >= 9 && x <= 11)) c = [60, 44, 34];
    if (y === 11 && x >= 6 && x <= 9) c = [120, 70, 62];
    if (y === 9 && x === 8) c = [150, 104, 84];
    return c;
  });

  // via: travessa de betão, braço do semáforo, marco quilométrico; televisor
  T.sleeperC = gen(32, 32, (x, y) => {
    const n = fbm(x, y, 32, 281, 3, 4);
    let v = 104 + n * 40 - (H(x, y, 21) > 0.94 ? 26 : 0) - (y < 3 || y > 28 ? 18 : 0);
    if (fbm(x, y, 32, 282, 2, 2) > 0.62) return [v * 0.85, v * 0.7, v * 0.55]; // ferrugem escorrida
    return [v, v * 0.99, v * 0.95];
  });
  T.semArm = gen(32, 8, (x, y) => {
    const n = fbm(x, y, 32, 291, 2, 4) * 40;
    if (y === 0 || y === 7) return [40, 40, 40];
    return x > 20 && x < 26 ? [190 - n, 186 - n, 176 - n] : [140 - n, 28, 24];
  });
  T.kmPost = gen(16, 32, (x, y) => { const v = 176 + fbm(x, y, 16, 301, 2, 2) * 40; return [v, v, v * 0.96]; }, (g) => {
    text(g, '48', 8, 10, 10, '#1a1a1a'); text(g, '3', 8, 20, 10, '#1a1a1a');
  });
  T.roadSign = gen(96, 32, (x, y) => {
    const b = x < 2 || x > 93 || y < 2 || y > 29;
    const n = fbm(x, y, 96, 311, 3, 4);
    if (n > 0.7) return [120, 90, 60]; // ferrugem
    return b ? [30, 30, 30] : [196 - n * 30, 196 - n * 30, 188 - n * 30];
  }, (g) => {
    fit(g, 'SANTA LUZIA', 42, 12, 15, 72, '#1a1a1a');
    text(g, 'APEADEIRO  1 km', 42, 24, 8, '#1a1a1a');
    g.fillStyle = '#1a1a1a'; g.fillRect(82, 10, 7, 3); g.beginPath(); g.moveTo(88, 7); g.lineTo(92, 11.5); g.lineTo(88, 16); g.fill();
  });
  T.tvScreen = gen(32, 32, (x, y) => {
    const r = Math.hypot((x - 16) / 16, (y - 16) / 16);
    if (r > 0.98 || x < 1 || x > 30 || y < 1 || y > 30) return [24, 22, 20];
    const refl = Math.abs(x + y - 18) < 3 ? 26 : 0;
    const v = 30 + (1 - r) * 22 + refl;
    return [v * 0.85, v, v * 0.95];
  });

  // comboio: pintura exterior gasta, painéis interiores, tecido dos bancos anos 80, chão de borracha
  T.trainPaint = gen(64, 64, (x, y) => {
    const n = fbm(x, y, 64, 321, 4, 4), streak = fbm(x * 0.2, y, 64, 322, 3, 4);
    const k = 0.78 + n * 0.3 - (streak > 0.55 && y > 20 ? (streak - 0.55) * 0.9 : 0);
    if (y > 40 && y < 47) return [200 * k, 186 * k, 150 * k]; // faixa creme
    if (H(x, y, 23) > 0.985) return [90, 60, 40];
    return y >= 47 ? [150 * k, 52 * k, 34 * k] : [168 * k, 70 * k, 42 * k];
  });
  T.trainWall = gen(32, 32, (x, y) => {
    const n = fbm(x, y, 32, 331, 3, 4);
    const seam = x === 0 || y === 0;
    const v = (seam ? 120 : 176) + n * 30;
    return (x % 8 === 4 && y % 16 === 4) ? [90, 90, 84] : [v, v * 0.96, v * 0.86];
  });
  T.trainSeat = gen(32, 32, (x, y) => {
    const n = fbm(x, y, 32, 341, 3, 4) * 30;
    const d = ((x + y) >> 2) % 4, e = ((x - y + 64) >> 2) % 4;
    const c = d === 0 || e === 0 ? [150, 96, 46] : d === 2 ? [70, 44, 30] : [104, 64, 38];
    return [c[0] - n, c[1] - n * 0.6, c[2] - n * 0.4];
  });
  // V4+: bancos rasgados (espuma amarela à vista)
  T.trainSeatTorn = gen(32, 32, (x, y) => {
    const n = fbm(x, y, 32, 343, 3, 4) * 30;
    const tear = fbm(x, y, 32, 347, 3, 3) > 0.62;
    if (tear) return [168 - n, 150 - n, 88 - n * 0.5];
    const d = ((x + y) >> 2) % 4, e = ((x - y + 64) >> 2) % 4;
    const c = d === 0 || e === 0 ? [120, 76, 38] : d === 2 ? [56, 34, 24] : [84, 50, 30];
    return [c[0] - n, c[1] - n * 0.6, c[2] - n * 0.4];
  });
  T.trainFloor = gen(32, 32, (x, y) => {
    const v = 46 + fbm(x, y, 32, 351, 3, 4) * 20 + ((x % 4 === 0 && y % 4 === 0) ? 14 : 0);
    return [v, v, v * 1.04];
  });
  T.trainGlass = gen(32, 32, (x, y) => {
    const fr = x < 2 || x > 29 || y < 2 || y > 29;
    if (fr) return [60, 62, 60];
    const refl = Math.abs(x - y) < 3 ? 22 : 0;
    const v = 18 + fbm(x, y, 32, 361, 2, 2) * 14 + refl;
    return [v * 0.85, v, v * 1.05];
  });
  // V5: vidros partidos (estrela de rachas)
  T.trainGlassBroken = gen(32, 32, (x, y) => {
    const fr = x < 2 || x > 29 || y < 2 || y > 29;
    if (fr) return [58, 52, 46];
    const a = Math.atan2(y - 12, x - 19), r = Math.hypot(x - 19, y - 12);
    const crack = (Math.abs(Math.sin(a * 5 + 0.7)) < 0.12 && r < 15) || Math.abs(r - 6) < 0.6 || Math.abs(r - 11) < 0.5;
    if (crack) return [120, 128, 124];
    const hole = r < 3.2;
    if (hole) return [4, 5, 5];
    const v = 16 + fbm(x, y, 32, 363, 2, 2) * 12;
    return [v * 0.85, v, v * 1.05];
  });
  T.lineMap = gen(128, 32, (x, y) => (x < 2 || x > 125 || y < 2 || y > 29 ? [180, 180, 170] : [26, 36, 48]), (g) => {
    g.fillStyle = '#d8d6cc'; g.fillRect(10, 18, 108, 2);
    for (const [px, n] of [[10, 'S. LUZIA'], [42, '▒▒▒▒'], [80, 'C. SENHORA'], [118, 'V. FRIA']]) { g.beginPath(); g.arc(px, 19, 2.5, 0, 7); g.fill(); text(g, n, Math.min(Math.max(px, 17), 111), 10, 8, '#e6e4da'); }
  });

  // texturas claras para as personagens (tingidas pela paleta): tecido gasto, pele, cabelo
  T.fabric = gen(64, 64, (x, y) => {
    const n = fbm(x, y, 64, 261, 4, 4), d = fbm(x, y, 64, 262, 3, 2);
    let v = 196 + n * 50 + ((x + y) % 3 === 0 ? -10 : 0) + (x % 16 === 0 ? -26 : 0);
    if (d > 0.6) v -= (d - 0.6) * 260; // sujidade
    if (H(x, y, 17) > 0.992) v += 30;
    return [v, v * 0.98, v * 0.95];
  });
  T.skinHi = gen(32, 32, (x, y) => {
    const n = fbm(x, y, 32, 271, 3, 4);
    let v = 228 + n * 26 - (H(x, y, 18) > 0.96 ? 22 : 0);
    if (fbm(x, y, 32, 272, 2, 2) > 0.66) v -= 30; // manchas
    return [v, v * 0.97, v * 0.95];
  });
  T.hairHi = gen(16, 16, (x, y) => { const v = 170 + H(x, y >> 2, 19) * 80 - (x % 3 === 0 ? 30 : 0); return [v, v, v]; });

  // ----- efeitos -----
  T.fog = gen(64, 64, (x, y) => {
    const n = fbm(x, y, 64, 251, 4, 2);
    const a = Math.max(0, Math.min(1, (n - 0.35) * 2.2));
    return [255, 255, 255, Math.round(a * 15) * 17];
  }, null, { alpha: true, soft: true, mip: true });
  T.glow = gen(32, 32, (x, y) => {
    const r = Math.hypot(x - 15.5, y - 15.5) / 16;
    const v = Math.pow(Math.max(0, 1 - r), 2.2) * 255;
    return [v, v, v];
  }, null, { clamp: true, mip: false });
  T.blob = gen(32, 32, (x, y) => {
    const r = Math.hypot(x - 15.5, y - 15.5) / 16;
    return [0, 0, 0, Math.round(Math.max(0, 1 - r * r) * 8) * 31];
  }, null, { alpha: true, soft: true, clamp: true, mip: false });
  T.cone = gen(16, 32, (x, y) => {
    const v = Math.pow(1 - y / 32, 1.6) * 255 * (0.85 + H(x, y, 8) * 0.15);
    return [v, v, v];
  }, null, { clamp: true, mip: false });
  // feixe dos faróis visto de cima: estreito e forte junto ao farol, largo e fraco ao longe
  T.beam = gen(64, 32, (x, y) => {
    const u = x / 63, w = 0.14 + 0.86 * u, e = Math.abs(y - 15.5) / 16 / w;
    if (e > 1) return [0, 0, 0];
    const v = Math.pow(1 - u, 1.3) * Math.pow(1 - e, 1.4) * 255;
    return [v, v, v];
  }, null, { clamp: true, mip: false });
  T.flame = gen(16, 16, (x, y) => {
    const dx = (x - 7.5) / 4, dy = (y - 10) / 7;
    const r = Math.hypot(dx * (1 + Math.max(0, -dy)), dy);
    if (r > 1) return [0, 0, 0];
    const k = 1 - r;
    return [255 * Math.min(1, k * 2.2), 170 * k + 40 * k * k, 60 * k * k];
  }, null, { clamp: true, mip: false });

  // ---------- P4 (comboio): texturas desenhadas a resolução alta, com filtragem linear e mipmaps ----------
  function alta(w, h, desenha) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const g = c.getContext('2d'); desenha(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
    t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
    return t;
  }
  let sv = 4413; const rv = () => ((sv = (sv * 16807) % 2147483647) / 2147483647);
  // vidro (B02): quatro variantes (uma por quadrante; cada janela usa uma): reflexo suave do céu, sujidade em baixo,
  // gotas e escorridos, borracha à volta
  function vidroBase(g, x0, y0, s, partido) {
    const gr = g.createLinearGradient(0, y0, 0, y0 + s);
    gr.addColorStop(0, '#2c3a3a'); gr.addColorStop(0.55, '#1a2424'); gr.addColorStop(1, '#141a18');
    g.fillStyle = gr; g.fillRect(x0, y0, s, s);
    // reflexo largo e suave, com ângulo e posição diferentes
    g.save(); g.beginPath(); g.rect(x0, y0, s, s); g.clip();
    const a = 0.5 + rv() * 0.6, cx = x0 + s * (0.2 + rv() * 0.6);
    g.translate(cx, y0 + s / 2); g.rotate(a);
    const rf = g.createLinearGradient(-s * 0.25, 0, s * 0.25, 0);
    rf.addColorStop(0, 'rgba(140,170,165,0)'); rf.addColorStop(0.5, `rgba(150,180,175,${0.12 + rv() * 0.12})`); rf.addColorStop(1, 'rgba(140,170,165,0)');
    g.fillStyle = rf; g.fillRect(-s * 0.25, -s, s * 0.5, s * 2);
    g.restore();
    // sujidade em baixo e nos cantos
    const sj = g.createLinearGradient(0, y0 + s * 0.6, 0, y0 + s);
    sj.addColorStop(0, 'rgba(70,60,40,0)'); sj.addColorStop(1, 'rgba(80,68,46,0.55)');
    g.fillStyle = sj; g.fillRect(x0, y0, s, s);
    for (let i = 0; i < 140; i++) { g.fillStyle = `rgba(${90 + rv() * 40},${80 + rv() * 30},${60 + rv() * 20},${rv() * 0.25})`; g.fillRect(x0 + rv() * s, y0 + s * (0.5 + rv() * 0.5), 1 + rv() * 3, 1 + rv() * 2); }
    // gotas pequenas (um ou dois milímetros à escala da janela) e alguns escorridos finos e tortos, muito discretos
    if (!partido) {
      for (let i = 0; i < s * 0.5; i++) {
        const x = x0 + 6 + rv() * (s - 12), y = y0 + 6 + rv() * (s - 12), r = 0.4 + rv() * rv() * 1.4;
        g.fillStyle = `rgba(150,175,170,${0.06 + rv() * 0.1})`; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
        g.fillStyle = `rgba(210,225,220,${0.05 + rv() * 0.08})`; g.fillRect(x - r * 0.4, y - r * 0.5, Math.max(0.5, r * 0.5), Math.max(0.5, r * 0.5));
      }
      g.strokeStyle = 'rgba(160,185,180,0.07)'; g.lineWidth = 0.6;
      for (let i = 0; i < s * 0.03; i++) {
        let x = x0 + 8 + rv() * (s - 16), y = y0 + 6 + rv() * s * 0.5; g.beginPath(); g.moveTo(x, y);
        for (let d = 0, L = s * (0.1 + rv() * 0.35); d < L; d += 4) { x += (rv() - 0.5) * 1.6; y += 4; g.lineTo(x, y); }
        g.stroke();
      }
    }
    // borracha
    g.strokeStyle = '#0c0f0e'; g.lineWidth = 6; g.strokeRect(x0 + 3, y0 + 3, s - 6, s - 6);
  }
  T.trainGlass = alta(512, 512, (g) => { for (let q = 0; q < 4; q++) vidroBase(g, (q & 1) * 256, (q >> 1) * 256, 256, false); });
  // vidros partidos (B03, V5): rachas finas a partir do impacto, anéis, buraco recortado (alfa) e, num quadrante, o
  // vidro que caiu quase todo; sangue num deles
  T.trainGlassBroken = alta(512, 512, (g) => {
    for (let q = 0; q < 4; q++) {
      const x0 = (q & 1) * 256, y0 = (q >> 1) * 256, s = 256;
      vidroBase(g, x0, y0, s, true);
      const ix = x0 + s * (0.3 + rv() * 0.4), iy = y0 + s * (0.25 + rv() * 0.4);
      g.strokeStyle = 'rgba(200,215,210,0.75)'; g.lineWidth = 1;
      for (let k = 0; k < 14; k++) { // rachas radiais aos zigue-zagues
        let a = rv() * 6.283, x = ix, y = iy; g.beginPath(); g.moveTo(x, y);
        const L = s * (0.3 + rv() * 0.6);
        for (let d = 0; d < L; d += 8 + rv() * 10) { a += (rv() - 0.5) * 0.5; x += Math.cos(a) * 10; y += Math.sin(a) * 10; g.lineTo(x, y); }
        g.stroke();
      }
      for (const R of [14 + rv() * 8, 34 + rv() * 14, 60 + rv() * 20]) { // anéis partidos
        g.beginPath();
        for (let a = rv(); a < 6.283; a += 0.35 + rv() * 0.3) { const r = R * (0.85 + rv() * 0.3); g.lineTo(ix + Math.cos(a) * r, iy + Math.sin(a) * r); if (rv() < 0.2) { g.stroke(); g.beginPath(); } }
        g.stroke();
      }
      if (q === 1) { // sangue a escorrer do buraco
        g.fillStyle = 'rgba(110,8,8,0.85)';
        for (let i = 0; i < 9; i++) { const x = ix + (rv() - 0.5) * 40; g.fillRect(x, iy, 2 + rv() * 5, 30 + rv() * 120); }
      }
      // buraco recortado no impacto (q 0 e 2) e o vidro quase todo caído (q 3): alfa a zero
      g.save(); g.globalCompositeOperation = 'destination-out';
      if (q === 3) {
        g.beginPath(); g.moveTo(x0 + 14, y0 + 30); for (let a = 0; a < 6.283; a += 0.5) g.lineTo(x0 + s / 2 + Math.cos(a) * (s * 0.42 - rv() * 30), y0 + s / 2 + Math.sin(a) * (s * 0.42 - rv() * 30)); g.closePath(); g.fill();
      } else if (q !== 1) {
        g.beginPath(); for (let a = 0; a < 6.283; a += 0.4) { const r = 8 + rv() * 18; g.lineTo(ix + Math.cos(a) * r, iy + Math.sin(a) * r); } g.closePath(); g.fill();
      }
      g.restore();
    }
  });
  // números das carruagens (uma linha por carruagem: 3, 2, 1 e cabine), letras creme gastas
  T.trainNumero = alta(256, 256, (g, w) => {
    g.clearRect(0, 0, w, w);
    ['9-4413-3', '9-4413-2', '9-4413-1', '9-4413'].forEach((n, i) => {
      g.fillStyle = 'rgba(214,202,168,0.95)'; g.font = 'bold 34px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
      g.fillText(n, w / 2, i * 64 + 34);
    });
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(0,0,0,${rv()})`; g.fillRect(rv() * w, rv() * w, 1 + rv() * 3, 1 + rv() * 2); }
  });
  // painel da consola (B05): seis manómetros com ponteiros e escalas, interruptores, luzes, rebites e desgaste
  T.painel = alta(512, 160, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#3a4440'); gr.addColorStop(1, '#262c2a');
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${rv() < 0.5 ? 10 : 120},${rv() < 0.5 ? 12 : 110},${rv() < 0.5 ? 10 : 90},${rv() * 0.18})`; g.fillRect(rv() * w, rv() * h, 1 + rv() * 4, 1); }
    const nomes = ['PRESSÃO', 'FREIO', 'VELOC.', 'AMP.', 'ÓLEO', 'TEMP.'];
    nomes.forEach((n, i) => {
      const cx = 44 + i * 84, cy = 62, r = 30;
      g.fillStyle = '#1a1c1a'; g.beginPath(); g.arc(cx, cy, r + 4, 0, 7); g.fill();
      g.fillStyle = '#d8d2bc'; g.beginPath(); g.arc(cx, cy, r, 0, 7); g.fill();
      g.strokeStyle = '#222'; g.lineWidth = 1.2;
      for (let k = 0; k <= 10; k++) { const a = Math.PI * (0.75 + k * 0.15); g.beginPath(); g.moveTo(cx + Math.cos(a) * r * 0.78, cy + Math.sin(a) * r * 0.78); g.lineTo(cx + Math.cos(a) * r * 0.95, cy + Math.sin(a) * r * 0.95); g.stroke(); }
      const a = Math.PI * (0.75 + rv() * 1.5); g.strokeStyle = '#8a1010'; g.lineWidth = 2;
      g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * r * 0.85, cy + Math.sin(a) * r * 0.85); g.stroke();
      g.fillStyle = '#111'; g.beginPath(); g.arc(cx, cy, 3, 0, 7); g.fill();
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.beginPath(); g.arc(cx - 8, cy - 10, r * 0.5, 0, 7); g.fill(); // reflexo do vidro
      g.fillStyle = '#cfc8b0'; g.font = '11px Arial, sans-serif'; g.textAlign = 'center'; g.fillText(n, cx, cy + r + 16);
    });
    for (let i = 0; i < 10; i++) { // interruptores e luzes
      const x = 30 + i * 48, y = 140;
      g.fillStyle = '#111'; g.fillRect(x - 7, y - 9, 14, 18);
      g.fillStyle = '#9a9a90'; g.fillRect(x - 2, y - (i % 3 ? 12 : 2), 4, 10);
      g.fillStyle = i % 4 === 1 ? '#a8401a' : i % 4 === 3 ? '#3a6a3a' : '#3a3a34'; g.beginPath(); g.arc(x + 18, y, 4, 0, 7); g.fill();
    }
    g.fillStyle = '#151816'; for (const x of [6, w - 6]) for (const y of [6, h - 6]) { g.beginPath(); g.arc(x, y, 3, 0, 7); g.fill(); }
  });
  // risco no para-brisas (C01): letras finas e tremidas, várias passagens, como riscadas com uma chave
  T.risco = alta(512, 160, (g, w, h) => {
    g.clearRect(0, 0, w, h);
    const frase = 'Três apitos não são para ti.';
    g.font = 'italic 46px Georgia, serif';
    const fs = Math.floor(46 * Math.min(1, (w - 40) / g.measureText(frase).width)); // cabe sempre na largura
    g.font = `italic ${fs}px Georgia, serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let k = 0; k < 4; k++) {
      g.strokeStyle = `rgba(235,240,236,${0.35 + rv() * 0.3})`; g.lineWidth = 0.8 + rv() * 0.7;
      g.strokeText(frase, w / 2 + (rv() - 0.5) * 3, h / 2 + (rv() - 0.5) * 3);
    }
    g.strokeStyle = 'rgba(235,240,236,0.25)'; g.lineWidth = 0.6;
    for (let i = 0; i < 30; i++) { const x = rv() * w, y = rv() * h; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (rv() - 0.5) * 60, y + (rv() - 0.5) * 12); g.stroke(); }
  });
  T.trainRoof = T.metal.clone(); // L3: passa a ser a fotografia de metal (assets/texturas/comboio/trainRoof.webp)
  T.trainRoof.source = new (THREE.TextureSource || THREE.Source)(T.metal.image); // fonte própria: a fotografia não muda também o metal da estação
  return T;
}
