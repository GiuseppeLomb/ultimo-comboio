// Imagens das interações com o mesmo filtro do 3D: gradação verde-azulada, pretos esmagados,
// cor de 15 bits com dithering Bayer 4x4. As imagens em falta dão um placeholder escuro com o id.
import { GRADE_K } from '../render/ps1.js';

const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const cache = new Map();
let manifest = null;

// Lista das imagens que existem (assets/imagens/existentes.json), para não pedir ficheiros que faltam.
export async function loadImageManifest() {
  try {
    const r = await fetch('assets/imagens/existentes.json', { cache: 'no-cache' });
    manifest = r.ok ? new Set(await r.json()) : new Set();
  } catch (e) { manifest = new Set(); }
  return manifest;
}

export function gradeRGB(r, g, b) {
  const k = GRADE_K;
  r = Math.max(r - k.crush, 0) / (1 - k.crush); g = Math.max(g - k.crush, 0) / (1 - k.crush); b = Math.max(b - k.crush, 0) / (1 - k.crush);
  r *= k.tint[0]; g *= k.tint[1]; b *= k.tint[2];
  const l = 0.299 * r + 0.587 * g + 0.114 * b, s = (1 - l) * (1 - l);
  r += s * k.shadow[0]; g += s * k.shadow[1]; b += s * k.shadow[2];
  r = (r - 0.5) * k.contrast + 0.5; g = (g - 0.5) * k.contrast + 0.5; b = (b - 0.5) * k.contrast + 0.5;
  const cl = (v, i) => { v = Math.min(1, Math.max(0, v)); return v * (1 - k.lift[i]) + k.lift[i]; };
  return [cl(r, 0), cl(g, 1), cl(b, 2)];
}

function loadImg(src) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}

// opts: { gore: 0..1 (gore reduzido: pixeliza e escurece) }
export async function filteredImage(id, opts = {}) {
  const key = id + '|' + (opts.gore || 0);
  if (cache.has(key)) return cache.get(key);
  if (!manifest) await loadImageManifest();
  const im = manifest.has(id) ? await loadImg('assets/imagens/' + id + '.png') : null;
  // proporção da imagem real (as referências podem vir em 16:9 mesmo sendo retratos); placeholder pelo id
  const portrait = im ? im.height > im.width : id.startsWith('ret_');
  const W = portrait ? 640 : 960, H = portrait ? 800 : 540;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  if (im) {
    const s = Math.max(W / im.width, H / im.height);
    const dw = im.width * s, dh = im.height * s;
    g.imageSmoothingEnabled = true;
    if (opts.gore) {
      const p = 8; // pixelizar
      g.drawImage(im, (W - dw) / 2 / p, (H - dh) / 2 / p, dw / p, dh / p);
      g.imageSmoothingEnabled = false;
      g.drawImage(c, 0, 0, W / p, H / p, 0, 0, W, H);
    } else g.drawImage(im, (W - dw) / 2, (H - dh) / 2, dw, dh);
  } else {
    // placeholder: escuro, com vinheta e o id em letra pequena
    const gr = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W * 0.7);
    gr.addColorStop(0, '#1d2320'); gr.addColorStop(1, '#050706');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    g.strokeStyle = 'rgba(120,135,125,0.25)'; g.strokeRect(6.5, 6.5, W - 13, H - 13);
    g.font = '13px VT323, monospace'; g.fillStyle = '#6f7a72'; g.textAlign = 'right'; g.textBaseline = 'bottom';
    g.fillText(id, W - 12, H - 10);
  }
  const d = g.getImageData(0, 0, W, H), px = d.data;
  const dark = opts.gore ? 0.55 : 1;
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const i = (y * W + x) * 4;
      // as imagens reais já vêm filtradas (tools/filtro_imagens.mjs): só 15 bits + Bayer; o placeholder leva a gradação
      let r = (px[i] / 255) * dark, gg = (px[i + 1] / 255) * dark, b = (px[i + 2] / 255) * dark;
      if (!im) [r, gg, b] = gradeRGB(r, gg, b);
      const t = (BAYER[(y & 3) * 4 + (x & 3)] / 16 - 0.5) / 31;
      px[i] = Math.round(Math.min(1, Math.max(0, r + t)) * 31) * 8.226;
      px[i + 1] = Math.round(Math.min(1, Math.max(0, gg + t)) * 31) * 8.226;
      px[i + 2] = Math.round(Math.min(1, Math.max(0, b + t)) * 31) * 8.226;
    }
  g.putImageData(d, 0, 0);
  cache.set(key, c);
  return c;
}

// Textura de grão para pôr por cima das imagens (animada em CSS).
export function grainDataURL() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  const d = g.createImageData(128, 128);
  for (let i = 0; i < d.data.length; i += 4) {
    const v = Math.random() * 255;
    d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return c.toDataURL();
}
