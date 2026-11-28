// Filtro das imagens do jogo (IMAGENS.md): pretos esmagados, paleta verde-azulada do shader, uma única luz âmbar,
// posterização (~6 níveis) com dithering Bayer 4x4, grão de película, vinheta leve e mediana 3 px (ar de pintura).
//   node tools/filtro_imagens.mjs entrada.jpg saida.png [largura altura]
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';

// paleta: do quase preto ao verde-água claro (igual ao ambiente do jogo e às referências)
const PAL = [
  [0.0, [4, 9, 8]],
  [0.18, [10, 26, 24]],
  [0.38, [22, 54, 50]],
  [0.58, [52, 96, 88]],
  [0.78, [110, 156, 142]],
  [1.0, [206, 230, 214]],
];
const AMBAR = [[0, [40, 18, 4]], [0.5, [176, 92, 24]], [1, [255, 196, 110]]];
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

function ramp(stops, t) {
  t = Math.min(1, Math.max(0, t));
  for (let i = 1; i < stops.length; i++) {
    if (t <= stops[i][0]) {
      const [t0, c0] = stops[i - 1], [t1, c1] = stops[i];
      const k = (t - t0) / (t1 - t0);
      return [c0[0] + (c1[0] - c0[0]) * k, c0[1] + (c1[1] - c0[1]) * k, c0[2] + (c1[2] - c0[2]) * k];
    }
  }
  return stops[stops.length - 1][1];
}

function median3(src, w, h) {
  const out = new Uint8ClampedArray(src.length);
  const v = new Array(9);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      for (let c = 0; c < 3; c++) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++)
          for (let dx = -1; dx <= 1; dx++) {
            const xx = Math.min(w - 1, Math.max(0, x + dx)), yy = Math.min(h - 1, Math.max(0, y + dy));
            v[n++] = src[(yy * w + xx) * 4 + c];
          }
        v.sort((a, b) => a - b);
        out[(y * w + x) * 4 + c] = v[4];
        out[(y * w + x) * 4 + 3] = 255;
      }
  return out;
}

// Aplica o filtro a um contexto 2D (no sítio). opts: { levels, grain, vignette, black, gamma, warm, seed }
export function filtro(g, w, h, opts = {}) {
  const levels = opts.levels ?? 6, grain = opts.grain ?? 0.05, vig = opts.vignette ?? 0.32;
  const black = opts.black ?? 0.12, gamma = opts.gamma ?? 1.15, warmK = opts.warm ?? 1;
  let seed = opts.seed ?? 1998;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const id = g.getImageData(0, 0, w, h);
  const src = median3(id.data, w, h);
  const d = id.data;
  const hist = new Uint32Array(256);
  for (let k = 0; k < src.length; k += 4) hist[Math.round(src[k] * 0.299 + src[k + 1] * 0.587 + src[k + 2] * 0.114)]++;
  const pct = (p) => { let acc = 0; const n = w * h * p; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= n) return v / 255; } return 1; };
  const lo = opts.auto === false ? 0 : pct(0.01), hi = opts.auto === false ? 1 : Math.max(lo + 0.2, pct(0.995));
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const r = src[i] / 255, gg = src[i + 1] / 255, b = src[i + 2] / 255;
      const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b), sat = mx > 0 ? (mx - mn) / mx : 0;
      let hue = 0;
      if (mx !== mn) {
        if (mx === r) hue = ((gg - b) / (mx - mn)) % 6; else if (mx === gg) hue = (b - r) / (mx - mn) + 2; else hue = (r - gg) / (mx - mn) + 4;
        hue = (hue * 60 + 360) % 360;
      }
      // luz quente: laranja/âmbar saturado
      let warm = 0;
      if (hue > 15 && hue < 55 && sat > 0.45 && mx > 0.62) warm = Math.min(1, (sat - 0.45) / 0.2) * Math.min(1, (mx - 0.62) / 0.2) * warmK;
      let L = (0.299 * r + 0.587 * gg + 0.114 * b - lo) / (hi - lo);
      L = Math.pow(Math.max(0, (L - black) / (1 - black)), gamma);
      // vinheta e grão antes da posterização (o dithering espalha-os)
      const dx = x / w - 0.5, dy = y / h - 0.5;
      L *= 1 - vig * (dx * dx + dy * dy) * 2.2;
      L += (rnd() - 0.5) * 2 * grain;
      const t = BAYER[(y & 3) * 4 + (x & 3)] / 16;
      const q = Math.min(levels - 1, Math.max(0, Math.floor(L * (levels - 1) + t))) / (levels - 1);
      const base = ramp(PAL, q);
      const am = ramp(AMBAR, q);
      d[i] = base[0] + (am[0] - base[0]) * warm;
      d[i + 1] = base[1] + (am[1] - base[1]) * warm;
      d[i + 2] = base[2] + (am[2] - base[2]) * warm;
      d[i + 3] = 255;
    }
  g.putImageData(id, 0, 0);
}

// Desenha a imagem a cobrir a moldura (como object-fit: cover), com foco opcional (fx, fy em 0..1).
export function cover(g, im, w, h, fx = 0.5, fy = 0.5, zoom = 1) {
  const s = Math.max(w / im.width, h / im.height) * zoom;
  const dw = im.width * s, dh = im.height * s;
  g.drawImage(im, (w - dw) * fx, (h - dh) * fy, dw, dh);
}

if (process.argv[1] && process.argv[1].endsWith('filtro_imagens.mjs')) {
  const [inp, out, W = 1600, H = 900] = process.argv.slice(2);
  const im = await loadImage(inp);
  const c = createCanvas(+W, +H);
  const g = c.getContext('2d');
  cover(g, im, +W, +H);
  filtro(g, +W, +H);
  writeFileSync(out, c.toBuffer('image/png'));
  console.log(out);
}
