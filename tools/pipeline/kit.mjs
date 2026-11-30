// Kit de peças simples (PLANO_PRODUTO.md, ASSETS_LISTA.md): bagageiro, rolo de destino, apito, gancho e suporte da
// lanterna (comboio), mão-francesa e marco quilométrico (estação). Modeladas no Blender por blender_kit.py, com
// chanfros e texturas fotográficas CC0 (ambientCG: metal e tinta; madeira e estuque do jogo), e reduzidas pelo
// modelos.mjs como os outros modelos.
//   node tools/pipeline/kit.mjs
// Antes: as texturas em cache (node tools/pipeline/texturas.mjs) e as imagens próprias (tela do rolo, número do marco).
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findBlender } from './modelos.mjs';

const R = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const CACHE = join(R, 'tools', 'pipeline', '_cache', 'acg');
mkdirSync(CACHE, { recursive: true });

// tela do rolo de destino: nomes de estações em letras pretas sobre lona branca amarelada, com a atual ao centro
{
  const c = createCanvas(1024, 256), g = c.getContext('2d');
  g.fillStyle = '#d9d2b8'; g.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 3000; i++) { g.fillStyle = `rgba(${90 + Math.random() * 60},${80 + Math.random() * 50},50,${Math.random() * 0.12})`; g.fillRect(Math.random() * 1024, Math.random() * 256, 1 + Math.random() * 6, 1); }
  g.fillStyle = '#16140f'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = 'bold 120px Arial, sans-serif'; g.fillText('SANTA LUZIA', 512, 128);
  g.font = 'bold 56px Arial, sans-serif'; g.globalAlpha = 0.5; g.fillText('VILA FRIA', 512, 18); g.fillText('C. SENHORA', 512, 246); g.globalAlpha = 1;
  g.fillStyle = 'rgba(60,40,20,0.25)'; g.fillRect(0, 0, 1024, 10); g.fillRect(0, 246, 1024, 10);
  writeFileSync(join(CACHE, 'tela_rolo.png'), await c.encode('png'));
}
// número do marco quilométrico: "47" pintado a preto, gasto, numa faixa
{
  const c = createCanvas(512, 512), g = c.getContext('2d');
  g.clearRect(0, 0, 512, 512);
  g.fillStyle = '#151412'; g.font = 'bold 230px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText('47', 256, 270);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(0,0,0,${Math.random()})`; g.fillRect(Math.random() * 512, Math.random() * 512, 1 + Math.random() * 7, 1 + Math.random() * 5); }
  writeFileSync(join(CACHE, 'numero_marco.png'), await c.encode('png'));
}
// as fotografias: metal e tinta (ambientCG, em cache pelo texturas.mjs) e madeira e estuque (do jogo, WebP → PNG)
for (const [n, f] of [['wood', 'wood.webp'], ['wallExt', 'wallExt.webp'], ['concrete', 'concrete.webp']]) {
  const im = await loadImage(join(R, 'assets', 'texturas', f));
  const c = createCanvas(im.width, im.height); c.getContext('2d').drawImage(im, 0, 0);
  writeFileSync(join(CACHE, n + '.png'), await c.encode('png'));
}
for (const f of ['Metal046B.jpg', 'PaintedMetal006.jpg']) if (!existsSync(join(CACHE, f))) throw new Error('falta ' + f + ' (corre node tools/pipeline/texturas.mjs trainPaint trainRoof)');

const blender = findBlender();
if (!blender) throw new Error('Blender não encontrado');
const out = execFileSync(blender, ['-b', '--factory-startup', '-P', join(R, 'tools', 'pipeline', 'blender_kit.py'), '--', CACHE, join(R, 'assets', 'modelos', 'fontes')], { encoding: 'utf8', maxBuffer: 64 << 20 });
for (const l of out.split('\n')) if (/^KIT/.test(l)) console.log(l);
