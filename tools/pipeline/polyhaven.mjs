// Modelos CC0 da Poly Haven: descarrega o glTF a 1K (com .bin e texturas) e grava assets/modelos/fontes/<id>.glb;
// depois `node tools/pipeline/modelos.mjs <id>` reduz e comprime (opções em modelos.json).
//   node tools/pipeline/polyhaven.mjs metal_trash_can weed_plant_02 ...
//   node tools/pipeline/polyhaven.mjs --pasta assets/candidatos/polyhaven wall_clock ...   (candidatos, fora do git)
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const R = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const UA = { 'User-Agent': 'ultimo-comboio-pipeline' };
const get = async (u) => { const r = await fetch(u, { headers: UA }); if (!r.ok) throw new Error(u + ' ' + r.status); return r; };

const args = process.argv.slice(2), ip = args.indexOf('--pasta');
const PASTA = ip >= 0 ? join(R, args.splice(ip, 2)[1]) : join(R, 'assets', 'modelos', 'fontes');
mkdirSync(PASTA, { recursive: true });
for (const id of args) {
  const files = await (await get('https://api.polyhaven.com/files/' + id)).json();
  const g = files.gltf && (files.gltf['1k'] || files.gltf['2k']);
  if (!g) { console.log(id, 'sem glTF'); continue; }
  const tmp = mkdtempSync(join(tmpdir(), 'uc-ph-'));
  const main = g.gltf;
  writeFileSync(join(tmp, 'm.gltf'), Buffer.from(await (await get(main.url)).arrayBuffer()));
  for (const [rel, f] of Object.entries(main.include || {})) {
    const dst = join(tmp, rel); mkdirSync(dirname(dst), { recursive: true });
    writeFileSync(dst, Buffer.from(await (await get(f.url)).arrayBuffer()));
  }
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
  const doc = await io.read(join(tmp, 'm.gltf'));
  await io.write(join(PASTA, id + '.glb'), doc);
  rmSync(tmp, { recursive: true, force: true });
  console.log(`${id}: ${Object.keys(main.include || {}).length} ficheiros → ${id}.glb (Poly Haven, CC0)`);
}
