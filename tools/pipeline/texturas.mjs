// Texturas fotográficas CC0 (ambientCG e Poly Haven) para o look L3: descarrega a 1K, guarda só a cor,
// reduz e escurece um pouco, e grava assets/texturas/<chave>.webp (o jogo troca as texturas geradas por estas).
// Com `altura`, grava também o mapa de altura em <chave>_altura.webp (o relevo das telhas, feito em geometria).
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
  concrete: { id: 'Concrete036', px: 1024, k: 0.85 }, // plataforma
  wallExt: { id: 'Plaster007', px: 1024, k: 0.7 }, // paredes exteriores, estuque a cair
  gravel: { id: 'Gravel043', px: 512, k: 0.8 }, // balastro
  wood: { id: 'Planks039', px: 512, k: 0.8 }, // banco e madeira
  roof: { ph: 'roof_09', px: 1024, k: 0.8, altura: 256 }, // telha de barro velha (fotografia da Poly Haven, 4 m por repetição)
};

async function main() {
  mkdirSync(OUT, { recursive: true });
  const fontes = {}, only = process.argv.slice(2);
  for (const [key, t] of Object.entries(TEXTURAS)) {
    const fonte = t.ph ? `https://polyhaven.com/a/${t.ph}` : `https://ambientcg.com/view?id=${t.id}`;
    if (only.length && !only.includes(key)) { fontes[key] = { ...t, fonte, licenca: 'CC0' }; continue; }
    let im;
    if (t.ph) {
      // Poly Haven: a lista de ficheiros diz onde estão a cor (Diffuse) e a altura (Displacement) a 1K
      const f = await (await fetch(`https://api.polyhaven.com/files/${t.ph}`, { headers: { 'User-Agent': 'ultimo-comboio-pipeline' } })).json();
      im = await loadImage(Buffer.from(await (await fetch(f.Diffuse['1k'].jpg.url)).arrayBuffer()));
      if (t.altura) {
        const ia = await loadImage(Buffer.from(await (await fetch(f.Displacement['1k'].jpg.url)).arrayBuffer()));
        const ca = createCanvas(t.altura, t.altura); ca.getContext('2d').drawImage(ia, 0, 0, t.altura, t.altura);
        writeFileSync(join(OUT, key + '_altura.webp'), await ca.encode('webp', 90));
      }
    } else {
      const url = `https://ambientcg.com/get?file=${t.id}_1K-JPG.zip`;
      const r = await fetch(url);
      if (!r.ok) throw new Error(url + ' ' + r.status);
      const files = unzipSync(new Uint8Array(await r.arrayBuffer()), { filter: (f) => /_Color\.jpg$/i.test(f.name) });
      const name = Object.keys(files)[0];
      if (!name) throw new Error('sem _Color.jpg em ' + t.id);
      im = await loadImage(Buffer.from(files[name]));
    }
    const c = createCanvas(t.px, t.px), g = c.getContext('2d');
    g.drawImage(im, 0, 0, t.px, t.px);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${Math.round(255 * t.k)},${Math.round(255 * t.k)},${Math.round(255 * t.k)})`; g.fillRect(0, 0, t.px, t.px);
    const buf = await c.encode('webp', 82);
    writeFileSync(join(OUT, key + '.webp'), buf);
    fontes[key] = { ...t, fonte, licenca: 'CC0' };
    console.log(`${key}: ${t.id || t.ph} → ${t.px}px, ${(buf.length / 1024).toFixed(0)} KB${t.altura ? ' + altura' : ''}`);
  }
  writeFileSync(join(OUT, 'fontes.json'), JSON.stringify(fontes, null, 1) + '\n');
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
