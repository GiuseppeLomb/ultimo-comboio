// Texturas fotográficas CC0 (ambientCG e Poly Haven) para o look L3: descarrega a 1K, guarda só a cor,
// reduz e escurece um pouco, e grava assets/texturas/<chave>.webp (o jogo troca as texturas geradas por estas).
// Com `altura`, grava também o mapa de altura em <chave>_altura.webp (o relevo das telhas, feito em geometria).
//   node tools/pipeline/texturas.mjs            (todas)
// fflate (MIT) para abrir o zip; @napi-rs/canvas (MIT) para reduzir e gravar WebP.
import { unzipSync } from 'fflate';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const R = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(R, 'assets', 'texturas');
// chave do jogo (src/render/textures.js) → material da ambientCG, tamanho e brilho
export const TEXTURAS = {
  concrete: { id: 'Concrete036', px: 1024, k: 0.85 }, // plataforma
  wallExt: { id: 'PaintedPlaster016', px: 1024, k: 0.6, tom: [0.96, 0.93, 0.86] }, // fachada: tinta branca a cair sobre o estuque e o tijolo (P5; a sujidade e a humidade vão por cima, estacao.js)
  gravel: { id: 'Gravel043', px: 512, k: 0.8 }, // balastro
  wood: { id: 'Planks039', px: 512, k: 0.8 }, // banco e madeira
  roof: { ph: 'roof_09', px: 1024, k: 0.8, altura: 256 }, // telha de barro velha (fotografia da Poly Haven, 4 m por repetição)
  // comboio (assets/texturas/comboio/, carregam depois do título): a pintura do regional (vermelho com faixa creme)
  // feita sobre tinta fotografada com lascas e ferrugem; tejadilho e peças em metal escuro; chão de borracha; painéis
  // interiores em plástico creme. cache: também a cor a 1K em tools/pipeline/_cache/acg/ (para o kit do Blender)
  trainPaint: { id: 'PaintedMetal006', px: 1024, k: 1, pasta: 'comboio', pintura: true, cache: true },
  trainRoof: { id: 'Metal046B', px: 1024, k: 0.8, pasta: 'comboio', cache: true },
  trainFloor: { id: 'Rubber004', px: 512, k: 0.9, pasta: 'comboio' },
  trainWall: { id: 'Plastic010', px: 512, k: 1, pasta: 'comboio', tom: [0.86, 0.8, 0.66] },
  tunelTijolo: { id: 'Bricks059', px: 512, k: 0.42, pasta: 'comboio', tom: [0.9, 0.82, 0.74] }, // túnel (B10): tijolo velho, escurecido pelo fumo
};

// pintura do regional sobre a tinta fotografada: a ferrugem (laranja e castanho) fica; o resto ganha a cor da faixa
// à sua altura, com o claro e escuro da fotografia. A textura cobre 3,2 m de altura (de y = −0,3 a 2,9, train.js).
function pintar(c) {
  const g = c.getContext('2d'), d = g.getImageData(0, 0, c.width, c.height), p = d.data, H = c.height;
  let soma = 0;
  for (let i = 0; i < p.length; i += 4) soma += p[i] + p[i + 1] + p[i + 2];
  const media = soma / (p.length / 4) / 3;
  const faixa = (y) => (y < 0.45 ? [104, 34, 24] : y < 0.85 ? [150, 46, 30] : y < 1.0 ? [206, 190, 150] : y < 2.1 ? [154, 48, 31] : y < 2.16 ? [206, 190, 150] : [140, 44, 30]);
  for (let i = 0; i < p.length; i += 4) {
    const r = p[i], gg = p[i + 1], b = p[i + 2];
    const ferrugem = r > gg * 1.12 && r > b * 1.3 && r > 60;
    if (ferrugem) { p[i] = r * 0.8; p[i + 1] = gg * 0.7; p[i + 2] = b * 0.6; continue; }
    const y = -0.3 + (1 - Math.floor(i / 4 / c.width) / H) * 3.2; // a textura tem a linha de cima no topo (flipY)
    const L = (r + gg + b) / 3 / media, f = faixa(y);
    for (let k = 0; k < 3; k++) p[i + k] = Math.min(255, f[k] * (0.7 + 0.3 * L));
  }
  g.putImageData(d, 0, 0);
}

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
      if (t.cache) { const cd = join(R, 'tools', 'pipeline', '_cache', 'acg'); mkdirSync(cd, { recursive: true }); writeFileSync(join(cd, t.id + '.jpg'), Buffer.from(files[name])); }
    }
    const c = createCanvas(t.px, t.px), g = c.getContext('2d');
    g.drawImage(im, 0, 0, t.px, t.px);
    if (t.pintura) pintar(c);
    const tom = (t.tom || [1, 1, 1]).map((v) => Math.round(255 * v * t.k));
    g.globalCompositeOperation = 'multiply'; g.fillStyle = `rgb(${tom.join(',')})`; g.fillRect(0, 0, t.px, t.px);
    const buf = await c.encode('webp', 82);
    const dir = t.pasta ? join(OUT, t.pasta) : OUT;
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, key + '.webp'), buf);
    fontes[key] = { ...t, fonte, licenca: 'CC0' };
    console.log(`${key}: ${t.id || t.ph} → ${t.px}px, ${(buf.length / 1024).toFixed(0)} KB${t.altura ? ' + altura' : ''}`);
  }
  writeFileSync(join(OUT, 'fontes.json'), JSON.stringify(fontes, null, 1) + '\n');
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
