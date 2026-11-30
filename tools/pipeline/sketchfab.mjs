// Modelos do Sketchfab pela API (só CC0 e CC-BY): confirma a licença na API pública, regista autor e link em
// assets/modelos/fontes/sketchfab/creditos.json e descarrega o glTF com o token de quem corre o script.
//   node tools/pipeline/sketchfab.mjs --token <ficheiro com o token> nome=uid [nome=uid ...]
// O token lê-se do ficheiro indicado (fora do repositório) e só vai no cabeçalho do pedido de download: nunca é
// escrito em ficheiros, registos nem mensagens. Os ficheiros descarregados ficam em assets/modelos/fontes/sketchfab/
// (fora do git: voltam a descarregar-se com este script); os reduzidos pelo modelos.mjs vão para assets/modelos/.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { unzipSync } from 'fflate';
import { readFileSync, writeFileSync, mkdirSync, mkdtempSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const R = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const OUT = join(R, 'assets', 'modelos', 'fontes', 'sketchfab');
const CRED = join(OUT, 'creditos.json');
const ACEITES = new Set(['cc0', 'by']);

const args = process.argv.slice(2), it = args.indexOf('--token');
if (it < 0) { console.error('falta --token <ficheiro>'); process.exit(1); }
const tokenFile = args.splice(it, 2)[1];
const token = readFileSync(tokenFile, 'utf8').trim();
mkdirSync(OUT, { recursive: true });
const cred = existsSync(CRED) ? JSON.parse(readFileSync(CRED, 'utf8')) : {};
const UA = { 'User-Agent': 'ultimo-comboio-pipeline' };

for (const par of args) {
  const [nome, uid] = par.split('=');
  try {
    // 1) licença e autor, pela API pública (sem token)
    const info = await (await fetch(`https://api.sketchfab.com/v3/models/${uid}`, { headers: UA })).json();
    const lic = info.license && info.license.slug;
    if (!ACEITES.has(lic)) { console.log(`${nome}: RECUSADO, licença "${info.license ? info.license.label : '?'}"`); continue; }
    if (!info.isDownloadable) { console.log(`${nome}: não descarregável`); continue; }
    cred[nome] = { nome: info.name, autor: info.user && info.user.displayName, perfil: info.user && info.user.profileUrl,
      link: `https://sketchfab.com/3d-models/${uid}`, licenca: info.license.label, triangulos: info.faceCount };
    // 2) ligação de download (com o token, só no cabeçalho)
    // (a API limita os pedidos: no 429 espera o que ela pede, ou 90 s, e tenta outra vez)
    let r;
    for (let k = 0; k < 6; k++) {
      r = await fetch(`https://api.sketchfab.com/v3/models/${uid}/download`, { headers: { ...UA, Authorization: 'Token ' + token } });
      if (r.status !== 429) break;
      const s = Math.max(30, +(r.headers.get('retry-after') || 90));
      console.log(`${nome}: limite de pedidos, espera ${s} s`);
      await new Promise((ok) => setTimeout(ok, s * 1000));
    }
    if (r.status === 401 || r.status === 403) { console.log(`${nome}: a API recusou o token (${r.status})`); process.exitCode = 2; break; }
    if (!r.ok) { console.log(`${nome}: download falhou (${r.status})`); continue; }
    const d = await r.json();
    const dst = join(OUT, nome + '.glb');
    const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
    if (d.glb && d.glb.url) {
      writeFileSync(dst, Buffer.from(await (await fetch(d.glb.url)).arrayBuffer()));
    } else if (d.gltf && d.gltf.url) {
      // zip com scene.gltf, .bin e texturas, aberto numa pasta temporária vazia e passado a .glb
      const tmp = mkdtempSync(join(tmpdir(), 'uc-sf-'));
      const z = unzipSync(new Uint8Array(await (await fetch(d.gltf.url)).arrayBuffer()));
      let principal = null;
      for (const [f, b] of Object.entries(z)) {
        if (f.endsWith('/')) continue;
        const p = join(tmp, f); mkdirSync(dirname(p), { recursive: true }); writeFileSync(p, b);
        if (/\.gltf$/i.test(f) && (!principal || f.length < principal.length)) principal = p;
      }
      if (!principal) { console.log(`${nome}: zip sem .gltf`); rmSync(tmp, { recursive: true, force: true }); continue; }
      await io.write(dst, await io.read(principal));
      rmSync(tmp, { recursive: true, force: true });
    } else { console.log(`${nome}: sem glTF na resposta`); continue; }
    console.log(`${nome}: ${info.name} (${cred[nome].autor}, ${info.license.label}), ${info.faceCount} triângulos → ${(readFileSync(dst).length / 1e6).toFixed(1)} MB`);
  } catch (e) {
    console.log(`${nome}: erro ${e.message}`);
  }
  writeFileSync(CRED, JSON.stringify(cred, null, 1) + '\n');
  await new Promise((ok) => setTimeout(ok, 8000)); // folga entre modelos
}
writeFileSync(CRED, JSON.stringify(cred, null, 1) + '\n');
