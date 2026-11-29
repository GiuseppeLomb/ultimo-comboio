// Textura de ruído azul (blue noise) 64×64 pelo método void-and-cluster (Ulichney, 1993), para o dither do passe final:
//   node tools/pipeline/ruido_azul.mjs   → assets/texturas/ruido_azul.png (cinzentos 0–255, cada valor ~16 vezes)
// Ruído azul não tem grelha nem baixas frequências: ao contrário do Bayer, não se vê padrão.
import { createCanvas } from '@napi-rs/canvas';
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const N = 64, NN = N * N, SIG = 1.5;
const K = new Float64Array(NN); // gaussiana toroidal centrada em (0,0)
for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
  const dx = Math.min(x, N - x), dy = Math.min(y, N - y);
  K[y * N + x] = Math.exp(-(dx * dx + dy * dy) / (2 * SIG * SIG));
}
function energia(bits) {
  const E = new Float64Array(NN);
  for (let i = 0; i < NN; i++) if (bits[i]) somar(E, i, 1);
  return E;
}
function somar(E, i, s) {
  const ix = i % N, iy = (i / N) | 0;
  for (let y = 0; y < N; y++) { const ky = ((y - iy + N) % N) * N; for (let x = 0; x < N; x++) E[y * N + x] += s * K[ky + ((x - ix + N) % N)]; }
}
const maior = (E, bits, v) => { let b = -1, m = -Infinity; for (let i = 0; i < NN; i++) if (bits[i] === v && E[i] > m) { m = E[i]; b = i; } return b; };
const menor = (E, bits, v) => { let b = -1, m = Infinity; for (let i = 0; i < NN; i++) if (bits[i] === v && E[i] < m) { m = E[i]; b = i; } return b; };

// padrão inicial: 10% de pontos ao acaso (semente fixa), depois equilibrado
let seed = 1983;
const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
const ini = new Uint8Array(NN);
for (let k = 0; k < NN / 10;) { const i = (rnd() * NN) | 0; if (!ini[i]) { ini[i] = 1; k++; } }
let E = energia(ini);
for (;;) {
  const c = maior(E, ini, 1); ini[c] = 0; somar(E, c, -1);
  const v = menor(E, ini, 0);
  if (v === c) { ini[c] = 1; somar(E, c, 1); break; }
  ini[v] = 1; somar(E, v, 1);
}
const rank = new Int32Array(NN);
const ones = ini.reduce((s, b) => s + b, 0);
// fase 1: tirar o aglomerado mais apertado, com posições decrescentes
let bits = ini.slice(); E = energia(bits);
for (let r = ones - 1; r >= 0; r--) { const c = maior(E, bits, 1); bits[c] = 0; somar(E, c, -1); rank[c] = r; }
// fases 2 e 3: preencher o maior vazio, com posições crescentes
bits = ini.slice(); E = energia(bits);
for (let r = ones; r < NN; r++) { const v = menor(E, bits, 0); bits[v] = 1; somar(E, v, 1); rank[v] = r; }

const c = createCanvas(N, N), g = c.getContext('2d'), d = g.createImageData(N, N);
for (let i = 0; i < NN; i++) { const v = Math.floor((rank[i] * 256) / NN); d.data.set([v, v, v, 255], i * 4); }
g.putImageData(d, 0, 0);
const out = join(dirname(fileURLToPath(import.meta.url)), '..', '..', 'assets', 'texturas', 'ruido_azul.png');
writeFileSync(out, c.toBuffer('image/png'));
console.log('ruído azul', N + '×' + N, '→', out);
