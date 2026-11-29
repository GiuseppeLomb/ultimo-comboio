// Imagens para a web: assets/imagens/<id>.png (mestres, já filtrados) → assets/imagens/web/<id>.webp
// no tamanho em que o jogo as mostra (960×540, ou 640×800 nos retratos), recortadas como no jogo.
//   node tools/pipeline/imagens.mjs              (todas as de existentes.json)
//   node tools/pipeline/imagens.mjs img_tv_1     (só algumas)
// Usa @napi-rs/canvas (MIT). Mostra, por imagem, a diferença depois do passo de 15 bits (o que o jogador vê).
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readFileSync, writeFileSync, mkdirSync, statSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { displaySize, drawCover, dither15 } from '../../src/ui/dither.js';

const R = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const IMG = join(R, 'assets', 'imagens'), WEB = join(IMG, 'web');
export const QUALIDADE = 86;
// impressão digital de cada PNG mestre: o teste avisa se um WebP ficou para trás (ex.: montagem refeita)
export const FONTES = join(WEB, 'fontes.json');
export const sha1 = (f) => createHash('sha1').update(readFileSync(f)).digest('hex').slice(0, 16);

// o que o jogo mostra a partir de uma imagem (sem gore reduzido)
export function finalPixels(im) {
  const [W, H] = displaySize(im.height > im.width);
  const c = createCanvas(W, H), g = c.getContext('2d');
  drawCover(g, im, W, H, 0);
  const d = g.getImageData(0, 0, W, H);
  return { W, H, px: dither15(d.data, W, H, 1) };
}
// diferença média (0–255) e fração de píxeis que mudam mais de um degrau de 15 bits
export function compare(a, b) {
  let s = 0, big = 0;
  for (let i = 0; i < a.length; i += 4) {
    let m = 0;
    for (let k = 0; k < 3; k++) { const d = Math.abs(a[i + k] - b[i + k]); s += d; if (d > m) m = d; }
    if (m > 9) big++;
  }
  const n = a.length / 4;
  return { media: s / (n * 3), grandes: big / n };
}

export async function toWebp(id) {
  const im = await loadImage(readFileSync(join(IMG, id + '.png')));
  const [W, H] = displaySize(im.height > im.width);
  const c = createCanvas(W, H);
  drawCover(c.getContext('2d'), im, W, H, 0);
  const buf = await c.encode('webp', QUALIDADE);
  writeFileSync(join(WEB, id + '.webp'), buf);
  const a = finalPixels(im).px, b = finalPixels(await loadImage(buf)).px;
  return { id, png: statSync(join(IMG, id + '.png')).size, webp: buf.length, ...compare(a, b) };
}

async function main() {
  mkdirSync(WEB, { recursive: true });
  const ids = process.argv.slice(2).length ? process.argv.slice(2) : JSON.parse(readFileSync(join(IMG, 'existentes.json'), 'utf8'));
  const fontes = existsSync(FONTES) ? JSON.parse(readFileSync(FONTES, 'utf8')) : {};
  let tp = 0, tw = 0, pior = null;
  for (const id of ids) {
    const r = await toWebp(id);
    tp += r.png; tw += r.webp; fontes[id] = sha1(join(IMG, id + '.png'));
    if (!pior || r.grandes > pior.grandes) pior = r;
    console.log(`${id}: ${(r.png / 1024).toFixed(0)} KB → ${(r.webp / 1024).toFixed(0)} KB; diferença média ${r.media.toFixed(2)}, píxeis com mais de um degrau ${(r.grandes * 100).toFixed(2)}%`);
  }
  writeFileSync(FONTES, JSON.stringify(Object.fromEntries(Object.entries(fontes).sort()), null, 1) + '\n');
  console.log(`total: ${(tp / 1e6).toFixed(1)} MB → ${(tw / 1e6).toFixed(1)} MB; pior: ${pior.id} (${(pior.grandes * 100).toFixed(2)}%)`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
