// Imagens das interações com o mesmo filtro do 3D: gradação verde-azulada, pretos esmagados,
// cor de 15 bits com dithering Bayer 4x4. As imagens em falta dão um placeholder escuro com o id.
// As imagens vêm em WebP já no tamanho do ecrã (tools/pipeline/imagens.mjs) e o passo de 15 bits
// corre num Worker (imagefx.worker.js); sem Worker com OffscreenCanvas, corre aqui (como no protótipo).
import { GRADE_K } from '../render/ps1.js';
import { displaySize, drawCover, dither15 } from './dither.js';

const cache = new Map();
let manifest = null;
// absolutos: dentro do Worker os caminhos relativos resolvem a partir de src/ui/
const urlsFor = (id) => ['assets/imagens/web/' + id + '.webp', 'assets/imagens/' + id + '.png'].map((u) => new URL(u, document.baseURI).href);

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

// ---------- Worker ----------
let worker = null, seq = 0;
const waiting = new Map();
function getWorker() {
  if (worker !== null) return worker;
  worker = false;
  if (typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined' || typeof createImageBitmap === 'undefined') return worker;
  try {
    worker = new Worker(new URL('./imagefx.worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = (e) => { const w = waiting.get(e.data.n); if (w) { waiting.delete(e.data.n); w(e.data); } };
    worker.onerror = () => { worker = false; for (const w of waiting.values()) w({ ok: false, dead: true }); waiting.clear(); };
  } catch (e) { worker = false; }
  return worker;
}
function viaWorker(id, gore) {
  const w = getWorker();
  if (!w) return Promise.resolve(null);
  return new Promise((res) => { const n = ++seq; waiting.set(n, res); w.postMessage({ n, urls: urlsFor(id), gore }); });
}

function loadImg(src) {
  return new Promise((res) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = () => res(null);
    im.src = src;
  });
}

// no fio principal (sem Worker): o mesmo resultado, mais lento
async function mainThread(id, gore) {
  let im = null;
  for (const u of urlsFor(id)) { im = await loadImg(u); if (im) break; }
  if (!im) return null;
  const [W, H] = displaySize(im.height > im.width);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  drawCover(g, im, W, H, gore);
  const d = g.getImageData(0, 0, W, H);
  dither15(d.data, W, H, gore ? 0.55 : 1);
  g.putImageData(d, 0, 0);
  return c;
}

function placeholder(id) {
  const [W, H] = displaySize(id.startsWith('ret_'));
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d', { willReadFrequently: true });
  const gr = g.createRadialGradient(W / 2, H / 2, 10, W / 2, H / 2, W * 0.7);
  gr.addColorStop(0, '#1d2320'); gr.addColorStop(1, '#050706');
  g.fillStyle = gr; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(120,135,125,0.25)'; g.strokeRect(6.5, 6.5, W - 13, H - 13);
  g.font = '13px VT323, monospace'; g.fillStyle = '#6f7a72'; g.textAlign = 'right'; g.textBaseline = 'bottom';
  g.fillText(id, W - 12, H - 10);
  const d = g.getImageData(0, 0, W, H);
  dither15(d.data, W, H, 1, gradeRGB);
  g.putImageData(d, 0, 0);
  return c;
}

// opts: { gore: 0..1 (gore reduzido: pixeliza e escurece) }. Devolve um canvas (guardado em cache).
export function filteredImage(id, opts = {}) {
  const key = id + '|' + (opts.gore || 0);
  if (!cache.has(key)) cache.set(key, build(id, opts.gore ? 1 : 0).catch(() => placeholder(id)));
  return cache.get(key);
}
async function build(id, gore) {
  if (!manifest) await loadImageManifest();
  if (!manifest.has(id)) return placeholder(id);
  const r = await viaWorker(id, gore);
  if (r && r.ok) {
    const c = document.createElement('canvas'); c.width = r.W; c.height = r.H;
    c.getContext('2d').drawImage(r.bmp, 0, 0); r.bmp.close();
    return c;
  }
  return (await mainThread(id, gore)) || placeholder(id);
}

// Pré-carrega (só os bytes, para a cache do browser) as imagens que podem aparecer em breve, uma de cada vez.
const fetched = new Set();
let queue = [], busy = false;
let aquecido = false;
export function prefetchImages(ids) {
  // D03: a primeira imagem filtrada arranca o Worker (o pico de ~80 ms ao abrir o primeiro objeto); faz-se aqui, em
  // tempo livre, com a primeira imagem da lista (fica em cache, pronta a abrir)
  if (!aquecido && ids.length) { aquecido = true; const idle = window.requestIdleCallback || ((f) => setTimeout(f, 300)); idle(() => filteredImage([...ids][0])); }
  for (const id of ids) if (!fetched.has(id) && (!manifest || manifest.has(id))) { fetched.add(id); queue.push(id); }
  if (!busy) pump();
}
function pump() {
  const id = queue.shift();
  if (!id) { busy = false; return; }
  busy = true;
  const idle = window.requestIdleCallback || ((f) => setTimeout(f, 50));
  idle(() => { fetch(urlsFor(id)[0], { priority: 'low' }).then((r) => r.blob()).catch(() => {}).finally(pump); });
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
