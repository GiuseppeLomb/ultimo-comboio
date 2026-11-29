// Monta as 33 imagens do IMAGENS.md a partir de fotografias CC0/PDM (Openverse) + texto e desenho por script,
// e aplica o filtro do jogo. Uso: node tools/montagens.mjs [id ...]   (sem ids: todas)
// As fontes escolhidas estão em ESCOLHA (etiqueta da busca → índice do resultado). Créditos: CREDITOS_IMAGENS.md.
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { filtro, cover } from './filtro_imagens.mjs';

const R = fileURLToPath(new URL('../', import.meta.url)).split('\\').join('/');
const OUT = R + 'assets/imagens/';
const FON = OUT + '_fontes/';
GlobalFonts.registerFromPath(R + 'fonts/SpecialElite-Regular.ttf', 'Elite');
GlobalFonts.registerFromPath(R + 'fonts/PermanentMarker-Regular.ttf', 'Marker');
GlobalFonts.registerFromPath(R + 'fonts/NothingYouCouldDo.ttf', 'Mao');
GlobalFonts.registerFromPath(R + 'fonts/VT323-Regular.ttf', 'VT');

// etiqueta → índice escolhido (ver tools/folhas.mjs)
export const ESCOLHA = JSON.parse(readFileSync(R + 'tools/escolha.json', 'utf8'));
const usadas = new Map(); // id → [etiquetas]
let atual = '';

async function foto(nome) {
  const e = ESCOLHA[nome];
  if (e === undefined) throw new Error('sem escolha para ' + nome);
  const tag = typeof e === 'object' ? e.tag : nome, n = typeof e === 'object' ? e.n : e;
  const pre = `${tag}_${n}.`;
  let f = readdirSync(FON).find((x) => x.startsWith(pre));
  if (!f) { execFileSync('node', [R + 'tools/openverse.mjs', 'obter', tag, String(n)], { stdio: 'ignore' }); f = readdirSync(FON).find((x) => x.startsWith(pre)); }
  if (!usadas.has(atual)) usadas.set(atual, new Set());
  usadas.get(atual).add(`${tag}_${n}`);
  return loadImage(FON + f);
}

// desfoque barato: reduz e volta a ampliar (o filtro 'blur' do canvas não existe nesta biblioteca)
async function fotoBorrada(nome, k = 8) {
  const im = await foto(nome);
  const w = Math.max(8, Math.round(im.width / k)), h = Math.max(8, Math.round(im.height / k));
  const a = createCanvas(w, h); a.getContext('2d').drawImage(im, 0, 0, w, h);
  const b = createCanvas(im.width, im.height); const bg = b.getContext('2d'); bg.imageSmoothingEnabled = true; bg.drawImage(a, 0, 0, im.width, im.height);
  return b;
}

// imagens do Higgsfield guardadas em assets/imagens (fontes de montagem)
const locais = new Map();
async function local(nome) {
  if (!locais.has(nome)) locais.set(nome, await loadImage(OUT + nome));
  return locais.get(nome);
}
// recorta um fundo liso: enche a partir das margens só o que é parecido com o fundo (a cara, cercada de cabelo e boné, fica)
function semFundo(im, tol = 52) {
  const w = im.width, h = im.height;
  const c = createCanvas(w, h), g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  const d = g.getImageData(0, 0, w, h), p = d.data;
  const bg = new Uint8Array(w * h);
  const ref = (k) => [p[k * 4], p[k * 4 + 1], p[k * 4 + 2]];
  const fila = [];
  for (let x = 0; x < w; x++) { fila.push(x, (h - 1) * w + x); }
  for (let y = 0; y < h; y++) { fila.push(y * w, y * w + w - 1); }
  const seeds = fila.map((k) => ref(k));
  const perto = (k, c0) => Math.hypot(p[k * 4] - c0[0], p[k * 4 + 1] - c0[1], p[k * 4 + 2] - c0[2]) < tol;
  const cor = new Array(w * h);
  for (let n = 0; n < fila.length; n++) { const k = fila[n]; if (bg[k]) continue; bg[k] = 1; cor[k] = seeds[n]; }
  // só as margens da metade de cima (o fundo); em baixo está a farda até à margem
  let q = fila.filter((k) => Math.floor(k / w) < h * 0.75 && bg[k]);
  while (q.length) {
    const nq = [];
    for (const k of q) {
      const x = k % w, y = (k / w) | 0, c0 = cor[k];
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const xx = x + dx, yy = y + dy;
        if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
        const kk = yy * w + xx;
        if (bg[kk] === 2 || !perto(kk, c0)) continue;
        bg[kk] = 2; cor[kk] = c0; nq.push(kk);
      }
    }
    q = nq;
  }
  // margens de baixo que não são fundo (farda) voltam a contar como figura
  for (let k = 0; k < w * h; k++) if (bg[k] === 1 && Math.floor(k / w) >= h * 0.75) bg[k] = 0;
  // máscara com borda suave (reduz e amplia)
  const m = createCanvas(w, h), mg = m.getContext('2d');
  const md = mg.createImageData(w, h);
  for (let k = 0; k < w * h; k++) { md.data[k * 4 + 3] = bg[k] ? 0 : 255; }
  mg.putImageData(md, 0, 0);
  const sm = createCanvas(Math.ceil(w / 6), Math.ceil(h / 6)); sm.getContext('2d').drawImage(m, 0, 0, sm.width, sm.height);
  g.globalCompositeOperation = 'destination-in';
  g.drawImage(sm, 0, 0, w, h);
  return c;
}
// retrato em vinheta oval suave (como as fotografias antigas): sem recortar a figura
function vinheta(im, cx = 0.5, cy = 0.52, rx = 0.42, ry = 0.5) {
  const w = im.width, h = im.height, c = createCanvas(w, h), g = c.getContext('2d');
  g.drawImage(im, 0, 0);
  g.globalCompositeOperation = 'destination-in';
  g.save(); g.translate(w * cx, h * cy); g.scale(rx * w, ry * h);
  const gr = g.createRadialGradient(0, 0, 0.62, 0, 0, 1);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(-1, -1, 2, 2); g.restore();
  return c;
}
// recorta uma célula de uma imagem (sx, sy, sw, sh) para um retângulo de destino, a cobrir
function celula(g, im, sx, sy, sw, sh, x, y, w, h) {
  const s0 = Math.max(w / sw, h / sh), cw = w / s0, ch = h / s0;
  g.drawImage(im, sx + (sw - cw) / 2, sy + (sh - ch) * 0.3, cw, ch, x, y, w, h);
}

function lanternaApagada(g, x, y, h) {
  const w = h * 0.55;
  g.save(); g.translate(x, y);
  g.fillStyle = 'rgba(0,0,0,0.4)'; g.beginPath(); g.ellipse(0, 0, w * 0.6, h * 0.06, 0, 0, 7); g.fill();
  g.fillStyle = '#1a1c1b'; g.fillRect(-w / 2, -h * 0.78, w, h * 0.78);           // corpo
  g.fillStyle = '#262a28'; g.fillRect(-w / 2 - 6, -h * 0.84, w + 12, h * 0.08);  // tampa
  g.beginPath(); g.moveTo(-w * 0.3, -h * 0.84); g.lineTo(0, -h * 0.98); g.lineTo(w * 0.3, -h * 0.84); g.fill(); // chaminé
  g.strokeStyle = '#2c302e'; g.lineWidth = h * 0.035; g.beginPath(); g.arc(0, -h * 0.98, w * 0.38, Math.PI, 0); g.stroke(); // asa
  g.fillStyle = '#3a3f3c'; g.beginPath(); g.arc(0, -h * 0.42, w * 0.32, 0, 7); g.fill();  // aro da lente
  g.fillStyle = '#101211'; g.beginPath(); g.arc(0, -h * 0.42, w * 0.25, 0, 7); g.fill();  // lente apagada
  g.fillStyle = 'rgba(200,210,205,0.25)'; g.beginPath(); g.arc(-w * 0.08, -h * 0.47, w * 0.07, 0, 7); g.fill(); // reflexo
  g.fillStyle = 'rgba(255,255,255,0.08)'; g.fillRect(-w / 2, -h * 0.78, w * 0.12, h * 0.78);
  g.restore();
}

// ---------- ajudantes ----------
let seed = 7;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
function txt(g, s, x, y, { font = 'Elite', size = 40, color = '#111', align = 'center', rot = 0, alpha = 1, stroke = 0, shadow = null, maxW = 0, lh = 1.2 } = {}) {
  g.save();
  g.translate(x, y); g.rotate(rot); g.globalAlpha = alpha;
  g.font = `${size}px ${font}`; g.textAlign = align; g.textBaseline = 'middle';
  const lines = [];
  if (maxW) {
    for (const para of s.split('\n')) {
      let line = '';
      for (const w of para.split(' ')) {
        const t = line ? line + ' ' + w : w;
        if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t;
      }
      lines.push(line);
    }
  } else lines.push(...s.split('\n'));
  lines.forEach((l, i) => {
    const yy = (i - (lines.length - 1) / 2) * size * lh;
    if (shadow) { g.fillStyle = shadow; g.fillText(l, 2, yy + 2); }
    if (stroke) { g.lineWidth = stroke; g.strokeStyle = color; g.strokeText(l, 0, yy); }
    g.fillStyle = color; g.fillText(l, 0, yy);
  });
  g.restore();
}
// papel envelhecido procedimental
function papel(g, x, y, w, h, { tone = [214, 202, 172], rot = 0, dirt = 0.5 } = {}) {
  g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot); g.translate(-w / 2, -h / 2);
  g.fillStyle = `rgb(${tone.join(',')})`; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 260 * dirt; i++) {
    const k = rnd();
    g.fillStyle = `rgba(${k < 0.5 ? '90,70,40' : '255,250,235'},${0.025 + rnd() * 0.05})`;
    const s = 4 + rnd() * 40;
    g.beginPath(); g.ellipse(rnd() * w, rnd() * h, s, s * (0.4 + rnd()), rnd() * 3, 0, 7); g.fill();
  }
  const gr = g.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.2, w / 2, h / 2, Math.max(w, h) * 0.7);
  gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(70,45,15,0.45)');
  g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.restore();
}
function linhasTexto(g, x, y, w, h, { gap = 14, color = 'rgba(30,25,20,0.55)', size = 10 } = {}) {
  g.fillStyle = color;
  for (let yy = y; yy < y + h; yy += gap) {
    let xx = x;
    while (xx < x + w) { const l = 8 + rnd() * 40; g.fillRect(xx, yy, Math.min(l, x + w - xx), size * 0.35); xx += l + 5 + rnd() * 4; }
  }
}
// fotografia de jornal em meio-tom
function meioTom(g, im, x, y, w, h, cell = 6) {
  const c = createCanvas(Math.ceil(w / cell), Math.ceil(h / cell));
  const cg = c.getContext('2d');
  cover(cg, im, c.width, c.height);
  const d = cg.getImageData(0, 0, c.width, c.height).data;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.fillStyle = '#d8ccb0'; g.fillRect(x, y, w, h);
  g.fillStyle = '#1c1812';
  for (let j = 0; j < c.height; j++)
    for (let i = 0; i < c.width; i++) {
      const k = (j * c.width + i) * 4;
      const L = (d[k] * 0.3 + d[k + 1] * 0.59 + d[k + 2] * 0.11) / 255;
      const r = (1 - L) * cell * 0.62;
      if (r > 0.3) { g.beginPath(); g.arc(x + i * cell + cell / 2, y + j * cell + cell / 2, r, 0, 7); g.fill(); }
    }
  g.restore();
}
// riscos à faca: linha clara com sombra
function risco(g, pts, { w = 3, cor = 'rgba(235,220,190,0.9)', sombra = 'rgba(20,12,5,0.8)' } = {}) {
  for (const [c, off, lw] of [[sombra, 2, w + 1], [cor, 0, w]]) {
    g.strokeStyle = c; g.lineWidth = lw; g.lineCap = 'round'; g.lineJoin = 'round';
    g.beginPath();
    pts.forEach(([x, y], i) => { const jx = x + off + (rnd() - 0.5) * 2, jy = y + off + (rnd() - 0.5) * 2; i ? g.lineTo(jx, jy) : g.moveTo(jx, jy); });
    g.stroke();
  }
}
function circulo(cx, cy, r, n = 64) { return Array.from({ length: n + 1 }, (_, i) => [cx + Math.cos((i / n) * 6.283) * r * (1 + (rnd() - 0.5) * 0.03), cy + Math.sin((i / n) * 6.283) * r * (1 + (rnd() - 0.5) * 0.03)]); }
function estrela(cx, cy, r) { return Array.from({ length: 6 }, (_, i) => { const a = -Math.PI / 2 + i * (Math.PI * 4) / 5; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; }); }
// rosto/vulto em silhueta (enquanto não há caras do Higgsfield)
function silhueta(g, x, y, w, h, cor = '#16130f') {
  g.fillStyle = cor;
  g.beginPath(); g.ellipse(x + w / 2, y + h * 0.36, w * 0.22, h * 0.26, 0, 0, 7); g.fill();
  g.beginPath(); g.moveTo(x + w * 0.06, y + h); g.quadraticCurveTo(x + w * 0.12, y + h * 0.62, x + w / 2, y + h * 0.6); g.quadraticCurveTo(x + w * 0.88, y + h * 0.62, x + w * 0.94, y + h); g.fill();
}
function vulto(g, x, y, h, cor = 'rgba(5,8,7,0.9)') { // figura de pé, sem cara
  g.fillStyle = cor;
  g.beginPath(); g.ellipse(x, y - h * 0.9, h * 0.07, h * 0.09, 0, 0, 7); g.fill();
  g.beginPath(); g.moveTo(x - h * 0.13, y); g.lineTo(x - h * 0.15, y - h * 0.55); g.quadraticCurveTo(x, y - h * 0.86, x + h * 0.15, y - h * 0.55); g.lineTo(x + h * 0.13, y); g.fill();
}
function giz(g, pts, { w = 7, cor = [232, 232, 222] } = {}) {
  for (let k = 0; k < 3; k++) {
    g.strokeStyle = `rgba(${cor.join(',')},${0.35 + rnd() * 0.3})`; g.lineWidth = w * (0.6 + rnd() * 0.6); g.lineCap = 'round';
    g.beginPath();
    pts.forEach(([x, y], i) => { const jx = x + (rnd() - 0.5) * 4, jy = y + (rnd() - 0.5) * 4; i ? g.lineTo(jx, jy) : g.moveTo(jx, jy); });
    g.stroke();
  }
  // poeira
  for (const [x, y] of pts) for (let i = 0; i < 6; i++) { g.fillStyle = `rgba(${cor.join(',')},${rnd() * 0.4})`; g.fillRect(x + (rnd() - 0.5) * 18, y + (rnd() - 0.5) * 18, 2, 2); }
}
function linhasVarrimento(g, x, y, w, h, a = 0.35) { g.fillStyle = `rgba(0,0,0,${a})`; for (let yy = y; yy < y + h; yy += 4) g.fillRect(x, yy, w, 2); }
function estatica(g, x, y, w, h, a = 0.6) { for (let i = 0; i < w * h / 30; i++) { const v = rnd() * 255; g.fillStyle = `rgba(${v},${v},${v},${a})`; g.fillRect(x + rnd() * w, y + rnd() * h, 3, 2); } }
function sangue(g, x, y, s) { g.fillStyle = 'rgba(80,10,8,0.85)'; for (let i = 0; i < 7; i++) { g.beginPath(); g.ellipse(x + (rnd() - 0.5) * s, y + (rnd() - 0.5) * s * 0.6, s * (0.08 + rnd() * 0.12), s * (0.05 + rnd() * 0.1), rnd() * 3, 0, 7); g.fill(); } }
function dedada(g, x, y, s) { g.strokeStyle = 'rgba(90,12,8,0.8)'; g.lineWidth = 2; for (let r = s * 0.15; r < s; r += 4) { g.beginPath(); g.ellipse(x, y, r * 0.7, r, 0.3, 0, 7); g.stroke(); } }

function colar(g, im, x, y, w, h, rot = 0, feather = 0.25) {
  const c = createCanvas(Math.ceil(w), Math.ceil(h));
  const cg = c.getContext('2d');
  cover(cg, im, w, h);
  cg.globalCompositeOperation = 'destination-in';
  const gr = cg.createRadialGradient(w / 2, h / 2, Math.min(w, h) * (0.5 - feather), w / 2, h / 2, Math.min(w, h) * 0.5);
  gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  cg.fillStyle = gr; cg.fillRect(0, 0, w, h);
  g.save(); g.translate(x + w / 2, y + h / 2); g.rotate(rot); g.drawImage(c, -w / 2, -h / 2); g.restore();
}
function caixaFosforos(g, x, y, rot) {
  g.save(); g.translate(x, y); g.rotate(rot);
  g.fillStyle = '#1c1a16'; g.fillRect(-92, -58, 184, 116);
  g.fillStyle = '#c8b37a'; g.fillRect(-88, -54, 176, 108);
  g.fillStyle = '#8a2a20'; g.fillRect(-88, -54, 176, 30);
  txt(g, 'FÓSFOROS', 0, -39, { size: 22, color: '#f0e6cc' });
  txt(g, 'de segurança', 0, 0, { size: 18, color: '#2a2218' });
  g.fillStyle = '#4a3a2a'; g.fillRect(-88, 36, 176, 14);
  g.restore();
}

// ---------- as montagens ----------
const W = 1600, H = 900;
const M = {
  async img_jornal_1983(g) {
    g.save(); cover(g, await fotoBorrada('jornal', 10), W, H); g.restore();
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, W, H);
    papel(g, 230, 40, 1140, 860, { rot: -0.03 });
    g.save(); g.translate(800, 470); g.rotate(-0.03); g.translate(-800, -470);
    txt(g, 'O ECO DA SERRA', 800, 115, { size: 88, color: '#1a1712' });
    g.fillStyle = '#1a1712'; g.fillRect(280, 160, 1040, 4); g.fillRect(280, 205, 1040, 2);
    txt(g, '15 de novembro de 1983 · Ano XLI · N.º 9 412 · 5$00', 800, 184, { size: 24 });
    txt(g, 'DESCARRILAMENTO EM SANTA LUZIA:\nSEIS MORTOS', 800, 300, { size: 56, color: '#120f0b', lh: 1.1, shadow: 'rgba(0,0,0,0.25)' });
    meioTom(g, await foto('acidente'), 300, 400, 620, 400, 7);
    txt(g, 'O Regional 4413 fora da linha na Curva da Senhora.', 610, 828, { size: 20 });
    linhasTexto(g, 950, 410, 360, 420);
    g.restore();
  },
  async img_banco_sinal_saimao(g) {
    cover(g, await foto('banco'), W, H, 0.5, 0.45, 2.2);
    const cx = 760, cy = 420, r = 230;
    risco(g, circulo(cx, cy, r), { w: 4 });
    risco(g, estrela(cx, cy, r * 0.96), { w: 4 });
    txt(g, 'C.Q.', 1150, 640, { font: 'Marker', size: 120, color: 'rgba(235,220,190,0.85)', rot: -0.08, shadow: 'rgba(20,12,5,0.7)' });
  },
  async img_grafito_signo(g) {
    cover(g, await foto('parede'), W, H, 0.3, 0.5);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, W, H);
    txt(g, 'DENTRO DO SIGNO\nNINGUÉM TE TOCA', 760, 360, { font: 'Marker', size: 120, color: 'rgba(18,16,14,0.9)', rot: -0.04, lh: 1.05 });
    g.strokeStyle = 'rgba(18,16,14,0.85)'; g.lineWidth = 9; g.lineJoin = 'round';
    g.beginPath(); estrela(1280, 690, 120).forEach(([x, y], i) => (i ? g.lineTo(x + (rnd() - 0.5) * 12, y + (rnd() - 0.5) * 12) : g.moveTo(x, y))); g.stroke();
  },
  async img_grafito_cara(g) {
    cover(g, await foto('parede'), W, H, 0.8, 0.4, 1.25);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, W, H);
    txt(g, 'NÃO OLHES PARA A CARA\nDE QUEM DORME', 640, 250, { font: 'Marker', size: 84, color: 'rgba(20,18,16,0.9)', rot: 0.03 });
    risco(g, circulo(1180, 560, 170, 48).map(([x, y]) => [x, 560 + (y - 560) * 1.3]), { w: 5, cor: 'rgba(230,226,214,0.85)' });
  },
  async img_relogio_2359(g) {
    const rel = await foto('relogio');
    g.fillStyle = '#2a2620'; g.fillRect(0, 0, W, H);
    const s = H / rel.height, cx = 800, cy = 450, r = 300;
    g.drawImage(rel, cx - (rel.width * s) / 2, 0, rel.width * s, H);
    g.fillStyle = 'rgba(232,224,200,0.96)'; g.beginPath(); g.arc(cx, cy, r * 0.62, 0, 7); g.fill();
    g.strokeStyle = '#141210';
    const hand = (a, l, w) => { g.lineWidth = w; g.beginPath(); g.moveTo(cx - Math.sin(a) * r * 0.1, cy + Math.cos(a) * r * 0.1); g.lineTo(cx + Math.sin(a) * r * l, cy - Math.cos(a) * r * l); g.stroke(); };
    hand(((11 + 59 / 60) / 12) * 6.283, 0.5, 18); hand((59 / 60) * 6.283, 0.78, 10);
    g.fillStyle = '#141210'; g.beginPath(); g.arc(cx, cy, 16, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 2; // vidro rachado
    for (let k = 0; k < 9; k++) { let x = cx + 90, y = cy - 120, a = rnd() * 6.283; g.beginPath(); g.moveTo(x, y); for (let s = 0; s < 6; s++) { a += (rnd() - 0.5) * 0.8; x += Math.cos(a) * 45; y += Math.sin(a) * 45; g.lineTo(x, y); } g.stroke(); }
  },
  async img_horario(g) {
    cover(g, await foto('papel'), W, H);
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, 0, W, H);
    papel(g, 300, 60, 1000, 780, { tone: [222, 220, 206], dirt: 0.7 });
    g.fillStyle = '#1d2c55'; g.fillRect(300, 60, 1000, 110);
    txt(g, 'HORÁRIO', 800, 117, { size: 72, color: '#e8e6dc' });
    txt(g, 'Regional 4413', 800, 300, { size: 80 });
    txt(g, '23:59', 800, 430, { size: 150 });
    txt(g, 'Destino:', 620, 600, { size: 64 });
    g.fillStyle = '#111'; g.fillRect(780, 630, 380, 5);
    for (const [x, y] of [[330, 90], [1270, 820], [1260, 100], [340, 810]]) { g.fillStyle = 'rgba(30,60,40,0.55)'; for (let i = 0; i < 40; i++) { g.beginPath(); g.arc(x + (rnd() - 0.5) * 120, y + (rnd() - 0.5) * 100, 4 + rnd() * 22, 0, 7); g.fill(); } }
  },
  async img_pagina_caixote(g) {
    cover(g, await foto('caixote'), W, H);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, 0, W, H);
    papel(g, 420, 190, 820, 560, { tone: [220, 214, 196], rot: 0.07 });
    g.save(); g.translate(830, 470); g.rotate(0.07);
    g.strokeStyle = 'rgba(70,90,140,0.5)'; g.lineWidth = 2; for (let y = -230; y < 260; y += 38) { g.beginPath(); g.moveTo(-390, y); g.lineTo(390, y); g.stroke(); }
    g.restore();
    txt(g, 'A luz vai à frente,\nnão na mão.', 830, 470, { font: 'Mao', size: 92, color: '#1b1a24', rot: 0.07, lh: 1.25 });
  },
  async img_poca_reflexo(g) {
    // chão da plataforma (betão) com uma poça que reflete o candeeiro e o letreiro SANTA LUZIA invertido
    cover(g, await foto('parede'), W, H, 0.5, 0.5, 1.4);
    g.fillStyle = 'rgba(20,24,22,0.45)'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(0,0,0,0.25)'; for (let y = 120; y < H; y += 190) g.fillRect(0, y, W, 5); // juntas das lajes
    // o que a água reflete (de pernas para o ar)
    const rc = createCanvas(W, H), r = rc.getContext('2d');
    const sky = r.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#0b0f10'); sky.addColorStop(1, '#1c2624'); r.fillStyle = sky; r.fillRect(0, 0, W, H);
    r.fillStyle = '#060808'; r.fillRect(1010, 0, 22, 640); // poste
    const glow = r.createRadialGradient(1020, 650, 5, 1020, 650, 260); glow.addColorStop(0, 'rgba(235,245,230,1)'); glow.addColorStop(0.15, 'rgba(190,215,200,0.7)'); glow.addColorStop(1, 'rgba(190,215,200,0)');
    r.fillStyle = glow; r.fillRect(700, 380, 640, 520);
    r.fillStyle = '#f4f8f0'; r.fillRect(975, 640, 90, 22); // armadura acesa
    r.fillStyle = '#060808'; r.fillRect(380, 330, 14, 220); r.fillRect(706, 330, 14, 220); // postes do letreiro
    r.save(); r.translate(550, 560); r.scale(1, -1);
    r.fillStyle = '#1c2e60'; r.fillRect(-200, 0, 400, 110); r.strokeStyle = '#d8d8d0'; r.lineWidth = 7; r.strokeRect(-196, 4, 392, 102);
    txt(r, 'SANTA LUZIA', 0, 56, { font: 'Elite', size: 74, color: '#e8e8e0' });
    r.restore();
    // forma da poça e ondulação suave
    const pc = createCanvas(W, H), p = pc.getContext('2d');
    p.beginPath();
    for (let i = 0; i <= 120; i++) {
      const a = (i / 120) * Math.PI * 2, rr = 1 + 0.12 * Math.sin(3 * a + 0.7) + 0.06 * Math.sin(5 * a + 2.1) + 0.03 * Math.sin(11 * a);
      const x = 800 + Math.cos(a) * 640 * rr, y = 585 + Math.sin(a) * 255 * rr;
      i ? p.lineTo(x, y) : p.moveTo(x, y);
    }
    p.closePath(); p.fillStyle = '#fff'; p.fill();
    const oc = createCanvas(W, H), o = oc.getContext('2d');
    for (let y = 0; y < H; y += 2) o.drawImage(rc, 0, y, W, 2, Math.sin(y * 0.045) * 4, y, W, 2);
    p.globalCompositeOperation = 'source-in';
    p.drawImage(oc, 0, 0);
    g.drawImage(pc, 0, 0);
    g.strokeStyle = 'rgba(200,210,205,0.18)'; g.lineWidth = 2;
    for (const [cx, cy, rr] of [[700, 600, 40], [700, 600, 80], [1180, 520, 30]]) { g.beginPath(); g.ellipse(cx, cy, rr * 2, rr * 0.6, 0, 0, 7); g.stroke(); }
  },
  async img_gaveta(g) {
    // gaveta aberta vista de cima: fundo de madeira, paredes da gaveta em perspetiva, tudo lá dentro
    g.fillStyle = '#0d0b09'; g.fillRect(0, 0, W, H);
    const x0 = 230, y0 = 90, x1 = 1370, y1 = 820, t = 70;
    g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip(); cover(g, await foto('madeira'), W, H, 0, 0.5, 2.4); g.restore();
    const lado = (pts, c) => { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.fill(); };
    lado([[x0 - t, y0 - t], [x1 + t, y0 - t], [x1, y0], [x0, y0]], '#3a2a1c');
    lado([[x0 - t, y1 + t], [x1 + t, y1 + t], [x1, y1], [x0, y1]], '#5a4430');
    lado([[x0 - t, y0 - t], [x0, y0], [x0, y1], [x0 - t, y1 + t]], '#2a1e14');
    lado([[x1 + t, y0 - t], [x1, y0], [x1, y1], [x1 + t, y1 + t]], '#4a3826');
    const sombra = (fnDraw) => { g.save(); g.translate(10, 12); g.globalAlpha = 0.45; g.fillStyle = '#000'; fnDraw(true); g.restore(); fnDraw(false); };
    // bilhetes CP 4413
    for (let i = 0; i < 4; i++) sombra((sh) => { g.save(); g.translate(520 + i * 150, 300 + (i % 2) * 60); g.rotate(-0.25 + i * 0.18); if (sh) g.fillRect(-100, -55, 200, 110); else { papel(g, -100, -55, 200, 110, { tone: [206, 196, 166], dirt: 0.2 }); txt(g, 'CP', -60, -22, { size: 30, color: '#6a2018' }); txt(g, 'REGIONAL 4413', 0, 10, { size: 22 }); txt(g, 'SANTA LUZIA', 0, 36, { size: 20, color: '#333' }); } g.restore(); });
    // giz
    sombra((sh) => { g.save(); g.translate(560, 620); g.rotate(0.2); g.fillStyle = sh ? '#000' : '#ecebe3'; g.beginPath(); g.roundRect(-160, -18, 320, 36, 14); g.fill(); if (!sh) { g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(-160, 6, 320, 10); } g.restore(); });
    // chave quadrada (latão)
    sombra((sh) => {
      g.save(); g.translate(1050, 580); g.rotate(-0.5);
      g.fillStyle = sh ? '#000' : '#b08a3a'; g.strokeStyle = g.fillStyle; g.lineWidth = 22;
      g.beginPath(); g.arc(-170, 0, 55, 0, 7); g.stroke();
      g.fillRect(-115, -14, 230, 28); g.fillRect(100, -38, 70, 76);
      if (!sh) { g.fillStyle = 'rgba(255,240,200,0.35)'; g.fillRect(-115, -14, 230, 7); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(118, -20, 34, 40); }
      g.restore();
    });
  },
  async img_calendario_1983(g) {
    cover(g, await foto('parede_ferrugem'), W, H, 0.5, 0.5, 1.2);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, W, H);
    papel(g, 430, 50, 740, 820, { tone: [222, 214, 192] });
    g.fillStyle = '#8a2a20'; g.fillRect(430, 50, 740, 130);
    txt(g, '1983', 800, 115, { size: 84, color: '#f0e8d8' });
    txt(g, 'NOVEMBRO', 800, 225, { size: 56 });
    const dias = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
    dias.forEach((d, i) => txt(g, d, 500 + i * 100, 300, { size: 36, color: i === 6 ? '#8a2a20' : '#222' }));
    for (let n = 1; n <= 30; n++) { const c = (n + 0) % 7, r = Math.floor((n + 0) / 7); txt(g, String(n), 500 + c * 100, 380 + r * 95, { size: 46, color: c === 6 ? '#8a2a20' : '#222' }); }
    const n = 14, c = n % 7, r = Math.floor(n / 7), x = 500 + c * 100, y = 380 + r * 95;
    g.strokeStyle = 'rgba(170,20,15,0.9)'; g.lineWidth = 7;
    for (let k = 0; k < 9; k++) { g.beginPath(); g.moveTo(x - 50 + rnd() * 10, y - 40 + rnd() * 10); g.lineTo(x + 45 - rnd() * 10, y + 40 - rnd() * 10); g.stroke(); g.beginPath(); g.moveTo(x + 45, y - 40); g.lineTo(x - 45, y + 40); g.stroke(); }
    g.fillStyle = 'rgba(10,8,6,0.9)'; g.beginPath(); g.moveTo(x - 20, y - 15); g.lineTo(x + 25, y - 5); g.lineTo(x + 10, y + 25); g.lineTo(x - 25, y + 15); g.fill(); // rasgado
  },
  async img_cofre(g) {
    g.fillStyle = '#0c0d0c'; g.fillRect(0, 0, W, H);
    const c = semFundo(await foto('cofre_mostrador'), 62);
    const ch = 860, cw = ch * c.width / c.height;
    g.drawImage(c, 800 - cw / 2, 20, cw, ch);
    txt(g, 'ELA ABRE COM O DIA\nEM QUE EU MORRI', 790, 560, { font: 'Marker', size: 40, color: 'rgba(230,222,200,0.9)', rot: -0.04, shadow: 'rgba(10,6,2,0.85)' });
  },
  async img_livro_servico(g) {
    cover(g, await foto('livro'), W, H);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, 0, W, H);
    papel(g, 840, 90, 620, 740, { tone: [214, 204, 176] });
    for (let i = 0; i < 2; i++) { g.fillStyle = '#c8bb98'; g.beginPath(); g.moveTo(800 + i * 18, 100); for (let y = 100; y < 830; y += 30) g.lineTo(800 + i * 18 + 10 + rnd() * 22, y); g.lineTo(800 + i * 18, 830); g.fill(); }
    g.strokeStyle = 'rgba(70,90,140,0.45)'; g.lineWidth = 2; for (let y = 160; y < 820; y += 46) { g.beginPath(); g.moveTo(870, y); g.lineTo(1440, y); g.stroke(); }
    txt(g, 'Perdoem-me.\nNão aguento mais\nconduzir.', 1150, 420, { font: 'Mao', size: 74, color: '#18161f', lh: 1.35 });
  },
  async img_fotografia_custodio(g) {
    g.fillStyle = '#0c0b09'; g.fillRect(0, 0, W, H);
    papel(g, 330, 70, 940, 760, { tone: [230, 224, 206], rot: -0.04, dirt: 0.3 });
    g.save(); g.translate(800, 450); g.rotate(-0.04);
    const loco = await foto('locomotiva');
    g.save(); g.beginPath(); g.rect(-420, -330, 840, 600); g.clip();
    g.save(); g.translate(-420, -330); cover(g, loco, 840, 600, 0.5, 0.6); g.restore();
    const ab = vinheta(await local('face_custodio_novo.png'), 0.5, 0.5, 0.46, 0.58);
    const hh = 560, ww = hh * ab.width / ab.height;
    g.drawImage(ab, -ww / 2 + 40, 270 - hh, ww, hh);
    g.fillStyle = 'rgba(160,120,60,0.22)'; g.fillRect(-420, -330, 840, 600);
    g.restore();
    g.restore();
  },
  async img_cartao_maquinista(g) {
    cover(g, await foto('papel'), W, H);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, 0, W, H);
    papel(g, 250, 170, 1100, 600, { tone: [216, 212, 196], rot: 0.02, dirt: 0.6 });
    g.save(); g.translate(800, 470); g.rotate(0.02);
    g.fillStyle = '#26324a'; g.fillRect(-550, -300, 1100, 90);
    txt(g, 'CARTÃO DE IDENTIFICAÇÃO · PESSOAL DE TRACÇÃO', 0, -255, { size: 34, color: '#e8e4d8' });
    g.save(); g.beginPath(); g.rect(-500, -170, 300, 380); g.clip(); g.save(); g.translate(-500, -170); cover(g, await local('face_custodio_novo.png'), 300, 380, 0.5, 0.25); g.restore(); g.restore();
    g.strokeStyle = 'rgba(30,26,20,0.8)'; g.lineWidth = 4; g.strokeRect(-500, -170, 300, 380);
    txt(g, 'Custódio Queirós', 170, -90, { size: 62 });
    txt(g, 'Maquinista de 1.ª', 170, 10, { size: 50 });
    txt(g, 'Escala: Regional 4413', 170, 100, { size: 46 });
    g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(-550, -300, 1100, 120); // plástico
    g.restore();
  },
  async img_telefone(g) {
    const t = await foto('telefone');
    cover(g, t, W, H);
    const tb = await fotoBorrada('telefone', 14); g.save(); g.globalAlpha = 0.4; g.translate(28, -14); cover(g, tb, W, H); g.restore();
    for (let i = 0; i < 400; i++) { g.fillStyle = `rgba(230,230,220,${rnd() * 0.25})`; g.fillRect(rnd() * W, rnd() * H, 2, 2); }
  },
  async img_tv_1(g) { await tv(g, async (sg, w, h) => { cover(sg, await foto('acidente'), w, h); }, 'DESCARRILAMENTO EM SANTA LUZIA'); },
  async img_tv_2(g) { await tv(g, async (sg, w, h) => { cover(sg, await foto('plataforma'), w, h); const f = await foto('fita'); sg.globalAlpha = 0.85; sg.drawImage(f, 0, h * 0.55, w, h * 0.25); sg.globalAlpha = 1; }, 'HOMEM ENCONTRADO MORTO EM SANTA LUZIA'); },
  async img_tv_3(g) {
    await tv(g, async (sg, w, h) => {
      sg.fillStyle = '#222'; sg.fillRect(0, 0, w, h);
      sg.save(); sg.translate(w * 0.32, h * 0.06); cover(sg, await local('face_nuno.png'), w * 0.36, h * 0.66, 0.5, 0.25); sg.restore();
      estatica(sg, 0, 0, w, h, 0.45);
    }, 'DESAPARECIDO: NUNO FERREIRA, 24 ANOS');
  },
  async img_jornal_lista(g) {
    g.save(); cover(g, await fotoBorrada('jornal', 10), W, H, 0.5, 0.5, 1.3); g.restore();
    g.fillStyle = 'rgba(0,0,0,0.4)'; g.fillRect(0, 0, W, H);
    papel(g, 150, 60, 1300, 790, { rot: 0.015 });
    txt(g, 'AS VÍTIMAS DA CURVA DA SENHORA', 800, 140, { size: 60 });
    const nomes = ['Maria do Céu Lopes', 'Joaquim Ventura', 'Rita Ventura', 'Padre Armindo Sá', 'Fernando Gil', 'Laura Pinto'];
    const vit = await local('vitimas_1983.png');
    nomes.forEach((n, i) => {
      const x = 230 + (i % 3) * 400, y = 210 + Math.floor(i / 3) * 310;
      const cx = i % 3, cy = Math.floor(i / 3);
      celula(g, vit, 46 + cx * 318, 16 + cy * 330, 278, 300, x, y, 200, 240);
      g.strokeStyle = 'rgba(30,26,20,0.7)'; g.lineWidth = 3; g.strokeRect(x, y, 200, 240);
      txt(g, n, x + 100 + 90, y + 270, { size: 30 });
      txt(g, `lugar ${[4, 9, 10, 13, 15, 21][i]}`, x + 300, y + 120, { size: 26, color: '#444' });
    });
  },
  async img_espelho_wc(g) {
    cover(g, await fotoBorrada('espelho', 18), W, H);
    g.fillStyle = 'rgba(0,0,0,0.55)'; g.fillRect(0, 0, W, H);
    // espelho: moldura de metal, vidro embaciado
    const x = 360, y = 70, w = 880, h = 760;
    g.fillStyle = '#4a4e4c'; g.fillRect(x - 24, y - 24, w + 48, h + 48);
    g.fillStyle = '#9aa29e'; g.fillRect(x, y, w, h);
    for (let i = 0; i < 1600; i++) { g.fillStyle = `rgba(255,255,255,${rnd() * 0.08})`; g.beginPath(); g.arc(x + rnd() * w, y + rnd() * h, 2 + rnd() * 10, 0, 7); g.fill(); }
    // a cara em falta: mancha escura e desfocada dentro do espelho, por baixo da frase
    const fc = createCanvas(64, 80), fg = fc.getContext('2d');
    const rg = fg.createRadialGradient(32, 36, 4, 32, 40, 34); rg.addColorStop(0, 'rgba(20,20,20,0.85)'); rg.addColorStop(1, 'rgba(20,20,20,0)');
    fg.fillStyle = rg; fg.fillRect(0, 0, 64, 80);
    g.drawImage(fc, x + w / 2 - 170, y + 380, 340, 420);
    // a frase escrita no vapor, inteira, na parte de cima
    txt(g, 'QUEM RECUSA\nPERDE O ROSTO', x + w / 2, y + 190, { font: 'Mao', size: 108, color: 'rgba(28,34,32,0.92)', rot: -0.04, lh: 1.15 });
    for (let i = 0; i < 12; i++) { g.fillStyle = 'rgba(28,34,32,0.45)'; g.fillRect(x + 150 + rnd() * 560, y + 300, 3, 30 + rnd() * 90); }
  },
  async img_mala(g) {
    cover(g, await foto('mala'), W, H);
    for (let i = 0; i < 5; i++) caixaFosforos(g, 520 + i * 150, 560 + (i % 2) * 60, -0.35 + i * 0.2);
  },
  async img_mapa_linha(g) {
    cover(g, await foto('placa'), W, H);
    g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(30,40,50,0.85)'; g.fillRect(100, 330, 1400, 240);
    g.strokeStyle = '#d8d6cc'; g.lineWidth = 8; g.beginPath(); g.moveTo(270, 470); g.lineTo(1420, 470); g.stroke();
    [[270, 'SANTA LUZIA'], [560, '▒▒▒▒▒▒▒▒'], [980, 'CURVA DA SENHORA'], [1420, 'VILA FRIA']].forEach(([x, n]) => { g.fillStyle = '#d8d6cc'; g.beginPath(); g.arc(x, 470, 18, 0, 7); g.fill(); txt(g, n, x, 400, { size: 40, color: '#e6e4da' }); });
    g.strokeStyle = 'rgba(200,190,170,0.9)'; g.lineWidth = 3; for (let k = 0; k < 40; k++) { g.beginPath(); g.moveTo(450 + rnd() * 220, 380 + rnd() * 40); g.lineTo(450 + rnd() * 220, 380 + rnd() * 40); g.stroke(); } // nome raspado
  },
  async img_mapa_decalque(g) {
    g.fillStyle = '#16181a'; g.fillRect(0, 0, W, H);
    papel(g, 120, 160, 1360, 580, { tone: [196, 192, 180], dirt: 0.4 });
    g.fillStyle = 'rgba(40,40,44,0.75)'; for (let i = 0; i < 2600; i++) g.fillRect(140 + rnd() * 1320, 180 + rnd() * 540, 6 + rnd() * 26, 2 + rnd() * 3);
    txt(g, 'ALVORADA', 800, 450, { font: 'Marker', size: 210, color: 'rgba(225,224,215,0.95)' });
  },
  async img_lanterna(g) {
    cover(g, await foto('lanterna'), W, H);
    const j = await fotoBorrada('jornal', 10);
    for (let i = 0; i < 5; i++) { g.save(); g.translate(700 + rnd() * 200, 330 + i * 70); g.rotate((rnd() - 0.5) * 0.6); g.globalAlpha = 0.85; g.drawImage(j, rnd() * j.width * 0.5, rnd() * j.height * 0.5, j.width * 0.3, j.height * 0.06, -140, -18, 280, 36); g.restore(); }
    for (let i = 0; i < 4; i++) dedada(g, 650 + rnd() * 300, 380 + rnd() * 300, 30 + rnd() * 20);
  },
  async img_gancho_farol(g) {
    // em frente: a via no nevoeiro; em grande plano: o farol da locomotiva no seu suporte de ferro
    cover(g, await foto('via_nevoeiro'), W, H, 0.5, 0.65);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, W, H);
    // frente da locomotiva (chapa com rebites) em baixo
    g.save(); g.beginPath(); g.moveTo(0, 640); g.quadraticCurveTo(800, 560, W, 640); g.lineTo(W, H); g.lineTo(0, H); g.clip();
    cover(g, await foto('placa'), W, H, 0.5, 0.8); g.fillStyle = 'rgba(10,12,12,0.55)'; g.fillRect(0, 0, W, H); g.restore();
    for (let x = 40; x < W; x += 70) { g.fillStyle = 'rgba(200,200,190,0.35)'; g.beginPath(); g.arc(x, 650 + Math.abs(x - 800) * 0.0 + (x - 800) ** 2 * 0.00006, 7, 0, 7); g.fill(); }
    // suporte/gancho de ferro, grosso, preso à chapa
    g.fillStyle = '#121414'; g.strokeStyle = '#121414'; g.lineCap = 'round';
    g.fillRect(1020, 560, 70, 140);
    g.lineWidth = 46; g.beginPath(); g.moveTo(1055, 560); g.lineTo(1055, 300); g.quadraticCurveTo(1055, 220, 990, 220); g.lineTo(965, 220); g.lineTo(965, 245); g.stroke();
    g.strokeStyle = 'rgba(170,150,120,0.35)'; g.lineWidth = 8; g.beginPath(); g.moveTo(1040, 560); g.lineTo(1040, 330); g.stroke();
    for (const yy of [590, 670]) { g.fillStyle = 'rgba(200,200,190,0.5)'; g.beginPath(); g.arc(1055, yy, 9, 0, 7); g.fill(); }
    // farol antigo pendurado no gancho pela asa
    const fa = semFundo(await foto('farol'), 40);
    const fh = 470, fw = fh * fa.width / fa.height;
    g.drawImage(fa, 965 - fw / 2, 262, fw, fh);
    g.strokeStyle = '#121414'; g.lineWidth = 16; g.beginPath(); g.arc(965, 262, 26, Math.PI, 0); g.stroke(); // asa no gancho
  },
  async img_rolo_destino(g) {
    // caixa do rolo de destino na frente do comboio: chapa, vidro, tela escura com letras brancas
    cover(g, await foto('placa'), W, H);
    g.fillStyle = 'rgba(8,10,10,0.65)'; g.fillRect(0, 0, W, H);
    const x = 170, y = 250, w = 1260, h = 400;
    g.fillStyle = '#0a0b0b'; g.fillRect(x - 30, y - 30, w + 60, h + 60);
    g.fillStyle = '#141616'; g.fillRect(x, y, w, h);
    // tela a rolar: destinos anteriores meio escondidos em cima e em baixo
    txt(g, 'VILA FRIA', 800, y + 22, { font: 'Elite', size: 120, color: 'rgba(235,235,228,0.9)' });
    txt(g, 'SANTA LUZIA', 800, y + h + 6, { font: 'Elite', size: 120, color: 'rgba(235,235,228,0.9)' });
    g.fillStyle = '#141616'; g.fillRect(x, y + 70, w, h - 120);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(x, y + 68, w, 6); g.fillRect(x, y + h - 54, w, 6); // emendas da tela
    // as 8 casas em branco
    for (let i = 0; i < 8; i++) { const cx = x + 70 + i * 140; g.strokeStyle = 'rgba(235,235,228,0.85)'; g.lineWidth = 5; g.strokeRect(cx, y + 120, 110, 150); g.fillStyle = 'rgba(235,235,228,0.85)'; g.fillRect(cx + 15, y + 250, 80, 6); }
    // vidro: reflexo e pó
    const gr = g.createLinearGradient(x, y, x + w, y + h); gr.addColorStop(0, 'rgba(255,255,255,0.12)'); gr.addColorStop(0.4, 'rgba(255,255,255,0)'); gr.addColorStop(1, 'rgba(255,255,255,0.06)');
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(220,220,210,${rnd() * 0.2})`; g.fillRect(x + rnd() * w, y + rnd() * h, 2, 2); }
  },
  async img_tunel_portas(g) {
    cover(g, await foto('tunel'), W, H);
    g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(0, 0, W, H);
    for (let i = 0; i < 6; i++) vulto(g, 520 + i * 110 + rnd() * 30, 700 - rnd() * 40, 300 + rnd() * 60);
    g.fillStyle = '#0a0c0b'; g.fillRect(0, 0, 330, H); g.fillRect(1270, 0, 330, H); g.fillRect(0, 0, W, 70);
    g.fillStyle = 'rgba(120,130,120,0.35)'; g.fillRect(318, 70, 12, H); g.fillRect(1270, 70, 12, H);
  },
  async img_sinal_giz(g) {
    cover(g, await foto('balastro'), W, H);
    g.fillStyle = 'rgba(0,0,0,0.2)'; g.fillRect(0, 0, W, H);
    const cx = 800, cy = 450, r = 300;
    giz(g, circulo(cx, cy, r, 90)); giz(g, estrela(cx, cy, r * 0.97));
    // pó de giz espalhado nas travessas
    for (let i = 0; i < 2600; i++) { const a = rnd() * 6.283, d = r * (0.2 + rnd() * 0.95); g.fillStyle = `rgba(235,235,225,${rnd() * 0.35})`; g.fillRect(cx + Math.cos(a) * d, cy + Math.sin(a) * d, 2, 2); }
    return { warm: 0 };
  },
  // img_morte: imagem do Higgsfield, usada tal como está (não se monta)
  async img_final_maquinista(g) {
    cover(g, await foto('via_nevoeiro'), W, H, 0.5, 0.6);
    vulto(g, 1020, 560, 62, 'rgba(10,10,10,0.9)');
    g.fillStyle = '#080908'; g.fillRect(0, 0, W, 120); g.fillRect(0, 760, W, 140); g.fillRect(0, 0, 150, H); g.fillRect(1450, 0, 150, H); g.fillRect(770, 120, 60, 640); // moldura da cabine
    g.fillStyle = 'rgba(160,170,160,0.25)'; g.fillRect(150, 118, 620, 6); g.fillRect(830, 118, 620, 6);
    colar(g, await foto('lanterna'), 180, 380, 420, 520, 0.05, 0.22);
  },
  async img_final_fora(g) {
    cover(g, await foto('tunel_figura'), W, H);
  },
  async img_final_alvorada_2(g) {
    cover(g, await foto('banco_nevoeiro'), W, H, 0.5, 0.5);
    // amanhecer: luz quente baixa no horizonte, por trás do nevoeiro
    const gr = g.createRadialGradient(1180, 300, 10, 1180, 300, 760);
    gr.addColorStop(0, 'rgba(255,176,86,0.95)'); gr.addColorStop(0.18, 'rgba(250,160,80,0.7)'); gr.addColorStop(0.5, 'rgba(240,150,80,0.25)'); gr.addColorStop(1, 'rgba(240,150,80,0)');
    g.fillStyle = gr; g.fillRect(0, 0, W, 560);
    g.fillStyle = 'rgba(255,190,110,0.35)'; g.fillRect(0, 292, W, 16); // reflexo na água
    // a lanterna apagada em cima do banco (sobre o encosto)
    lanternaApagada(g, 1040, 474, 190);
  },
  async img_titulo(g) {
    cover(g, await foto('titulo_noite'), W, H, 0.5, 0.55);
    return { black: 0.04, gamma: 0.82 }; // legível em ecrãs com pouco brilho
  },
};

async function tv(g, ecra, rotulo) {
  cover(g, await foto('tv'), W, H);
  const s = ESCOLHA.tv_ecra || { x: 520, y: 260, w: 560, h: 400 };
  const c = createCanvas(s.w, s.h);
  const cg = c.getContext('2d');
  const gg = g;
  await ecra(cg, s.w, s.h);
  cg.fillStyle = 'rgba(0,0,0,0.6)'; cg.fillRect(0, s.h * 0.78, s.w, s.h * 0.16);
  let z = Math.round(s.h * 0.09); cg.font = `${z}px VT`;
  while (z > 8 && cg.measureText(rotulo).width > s.w * 0.92) { z -= 1; cg.font = `${z}px VT`; } // a legenda cabe sempre no ecrã
  txt(cg, rotulo, s.w / 2, s.h * 0.86, { font: 'VT', size: z, color: '#f2f0e0' });
  linhasVarrimento(cg, 0, 0, s.w, s.h);
  const vg = cg.createRadialGradient(s.w / 2, s.h / 2, s.w * 0.2, s.w / 2, s.h / 2, s.w * 0.7);
  vg.addColorStop(0, 'rgba(255,255,255,0.08)'); vg.addColorStop(1, 'rgba(0,0,0,0.6)');
  cg.fillStyle = vg; cg.fillRect(0, 0, s.w, s.h);
  gg.save(); gg.beginPath(); gg.roundRect(s.x, s.y, s.w, s.h, 30); gg.clip(); gg.drawImage(c, s.x, s.y); gg.restore();
}

// ---------- executar ----------
const pedidos = process.argv.slice(2);
// imagens geradas no Higgsfield (referencias.json) substituem montagens: nunca se refazem por cima
const GERADAS = new Set(JSON.parse(readFileSync(OUT + 'referencias.json', 'utf8')).imagens.map((i) => i.nome.replace(/\.png$/, '')));
const ids = pedidos.length ? pedidos : Object.keys(M);
for (const id of ids) {
  if (!M[id]) { console.log('desconhecido:', id); continue; }
  if (GERADAS.has(id)) { console.log('gerada no Higgsfield, não se refaz:', id); continue; }
  atual = id; seed = [...id].reduce((a, c) => a + c.charCodeAt(0) * 31, 7);
  const c = createCanvas(W, H);
  let g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, W, H);
  try {
    const opt = (await M[id](g)) || {};
    filtro(g, W, H, { seed, ...opt });
    writeFileSync(OUT + id + '.png', c.toBuffer('image/png'));
    console.log('ok', id);
  } catch (e) { console.log('ERRO', id, e.message); }
}
// créditos das fotografias usadas
const cred = existsSync(OUT + 'usadas.json') ? JSON.parse(readFileSync(OUT + 'usadas.json', 'utf8')) : {};
for (const [id, tags] of usadas) cred[id] = [...tags];
writeFileSync(OUT + 'usadas.json', JSON.stringify(cred, null, 1));
