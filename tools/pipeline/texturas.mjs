// Texturas fotográficas CC0 (ambientCG) para o look L3: descarrega o zip 1K-JPG, guarda só a cor,
// reduz e escurece um pouco, e grava assets/texturas/<chave>.webp (o jogo troca as texturas geradas por estas).
//   node tools/pipeline/texturas.mjs            (todas)
// fflate (MIT) para abrir o zip; @napi-rs/canvas (MIT) para reduzir e gravar WebP.
import { unzipSync } from 'fflate';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const R = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(R, 'assets', 'texturas');
// chave do jogo (src/render/textures.js) → material da ambientCG, tamanho e brilho
export const TEXTURAS = {
  concrete: { id: 'Concrete036', px: 512, k: 0.85 }, // plataforma
  wallExt: { id: 'Plaster007', px: 512, k: 0.7 }, // paredes exteriores, estuque a cair
  gravel: { id: 'Gravel043', px: 256, k: 0.8 }, // balastro
  wood: { id: 'Planks039', px: 256, k: 0.8 }, // banco e madeira
  roof: { id: 'RoofingTiles012A', px: 512, k: 0.75 }, // telha
};

async function main() {
  mkdirSync(OUT, { recursive: true });
  const fontes = {}, only = process.argv.slice(2);
  for (const [key, t] of Object.entries(TEXTURAS)) {
    if (only.length && !only.includes(key)) { fontes[key] = { ...t, fonte: `https://ambientcg.com/view?id=${t.id}`, licenca: 'CC0' }; continue; }
    const url = `https://ambientcg.com/get?file=${t.id}_1K-JPG.zip`;
    const r = await fetch(url);
    if (!r.ok) throw new Error(url + ' ' + r.status);
    const files = unzipSync(new Uint8Array(await r.arrayBuffer()), { filter: (f) => /_Color\.jpg$/i.test(f.name) });
    const name = Object.keys(files)[0];
    if (!name) throw new Error('sem _Color.jpg em ' + t.id);
    const im = await loadImage(Buffer.from(files[name]));
    const c = createCanvas(t.px, t.px), g = c.getContext('2d');
    g.drawImage(im, 0, 0, t.px, t.px);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${Math.round(255 * t.k)},${Math.round(255 * t.k)},${Math.round(255 * t.k)})`; g.fillRect(0, 0, t.px, t.px);
    const buf = await c.encode('webp', 82);
    writeFileSync(join(OUT, key + '.webp'), buf);
    fontes[key] = { ...t, fonte: `https://ambientcg.com/view?id=${t.id}`, licenca: 'CC0' };
    console.log(`${key}: ${t.id} → ${t.px}px, ${(buf.length / 1024).toFixed(0)} KB`);
  }
  writeFileSync(join(OUT, 'fontes.json'), JSON.stringify(fontes, null, 1) + '\n');
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
