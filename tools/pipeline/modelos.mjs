// Otimiza os modelos do jogo: assets/modelos/fontes/<nome>.glb → assets/modelos/<nome>.glb
//   node tools/pipeline/modelos.mjs            (todos)
//   node tools/pipeline/modelos.mjs woman      (só um)
// glTF-Transform (MIT) + meshoptimizer (MIT): dedup, prune, resample, weld, reorder, quantize e compressão meshopt
// (o jogo descodifica com three/addons/libs/meshopt_decoder.module.js).
// Texturas: KTX2 com o `ktx` (ou `toktx`) do KTX-Software, se estiver instalado; sem ele ficam como estão e avisa.
// Os modelos que vêm do Blender passam antes por tools/pipeline/blender_limpar.py.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression, KHRTextureBasisu } from '@gltf-transform/extensions';
import { dedup, prune, resample, weld, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { readdirSync, statSync, existsSync, mkdtempSync, writeFileSync, readFileSync, rmSync, mkdirSync } from 'node:fs';
import { unzipSync } from 'fflate';
import { execFileSync } from 'node:child_process';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const R = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(R, 'assets', 'modelos', 'fontes'), OUT = join(R, 'assets', 'modelos');

// procura o KTX-Software: no PATH ou na pasta de instalação do Windows
export function findKtx() {
  const dirs = (process.env.PATH || '').split(process.platform === 'win32' ? ';' : ':');
  dirs.push('C:/Program Files/KTX-Software/bin');
  for (const d of dirs) for (const n of ['ktx', 'toktx']) for (const e of ['', '.exe']) {
    const f = join(d, n + e);
    if (d && existsSync(f)) return { bin: f, novo: n === 'ktx' };
  }
  return null;
}

// Universal Animation Library (CC0, gratuita): em cache em tools/pipeline/_cache/ (fora do git); descarrega e extrai
// do zip do OpenGameArt se faltar. Devolve o caminho de uma configuração para blender_animar.py.
async function animConfig(lista, proprios = {}, opcoes = {}) {
  const A = JSON.parse(readFileSync(join(R, 'tools', 'pipeline', 'animacoes.json'), 'utf8'));
  const cache = join(R, 'tools', 'pipeline', '_cache');
  mkdirSync(cache, { recursive: true });
  const fontes = {};
  for (const [k, f] of Object.entries(A.fontes)) {
    const dst = join(cache, k + '.glb');
    if (!existsSync(dst)) {
      console.log('  a descarregar', f.url);
      const r = await fetch(f.url);
      if (!r.ok) throw new Error(f.url + ' ' + r.status);
      const z = unzipSync(new Uint8Array(await r.arrayBuffer()), { filter: (e) => e.name === f.ficheiro });
      if (!z[f.ficheiro]) throw new Error('sem ' + f.ficheiro);
      writeFileSync(dst, z[f.ficheiro]);
    }
    fontes[k] = dst;
  }
  const p = join(tmpdir(), 'uc-animacoes.json');
  // só as animações que a personagem usa ("clips" em modelos.json), para não pesar
  // clipsProprios (modelos.json): versões só desta personagem (ex.: a Inês corre direita, com os braços fora da mochila)
  const todos = { ...A.clips, ...proprios };
  const clips = lista ? Object.fromEntries(Object.entries(todos).filter(([k]) => lista.includes(k))) : todos;
  writeFileSync(p, JSON.stringify({ fontes, clips, opcoes }));
  return p;
}

// Blender: no PATH ou a versão mais recente em C:/Program Files/Blender Foundation
export function findBlender() {
  for (const d of (process.env.PATH || '').split(process.platform === 'win32' ? ';' : ':')) for (const e of ['', '.exe']) { const f = join(d, 'blender' + e); if (d && existsSync(f)) return f; }
  const base = 'C:/Program Files/Blender Foundation';
  if (!existsSync(base)) return null;
  const v = readdirSync(base).filter((n) => /^Blender/.test(n)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true })).pop();
  return v && existsSync(join(base, v, 'blender.exe')) ? join(base, v, 'blender.exe') : null;
}

// texturas de cor em ETC1S (pequenas, para o que fica longe); com `uastc: true` em modelos.json (personagens e
// objetos principais) em UASTC com RDO e Zstandard (mais fiéis: no computador passam a BC7, no telemóvel a ASTC).
// Normais e máscaras sempre em UASTC. Antes: reduzidas para `maxtex` px (MAXTEX por omissão) no lado maior
// (múltiplos de 4) e passadas a PNG RGBA (o ktx não lê todos os formatos de entrada).
export const MAXTEX = 1024;
async function texturasKtx2(doc, ktx, cfg = {}) {
  const texs = doc.getRoot().listTextures().filter((t) => t.getMimeType() !== 'image/ktx2');
  if (!texs.length) return 0;
  if (!ktx) { console.warn('  aviso: há texturas mas o KTX-Software não está instalado; ficam em', texs.map((t) => t.getMimeType()).join(', ')); return 0; }
  const tmp = mkdtempSync(join(tmpdir(), 'uc-ktx-'));
  const linearTex = new Set();
  for (const m of doc.getRoot().listMaterials()) for (const x of [m.getNormalTexture(), m.getMetallicRoughnessTexture(), m.getOcclusionTexture()]) if (x) linearTex.add(x);
  let i = 0;
  for (const t of texs) {
    const a = join(tmp, `t${i}.png`), b = join(tmp, `t${i}.ktx2`); i++;
    const im = await loadImage(Buffer.from(t.getImage()));
    const k = Math.min(1, (cfg.maxtex || MAXTEX) / Math.max(im.width, im.height));
    const w = Math.max(4, Math.round((im.width * k) / 4) * 4), h = Math.max(4, Math.round((im.height * k) / 4) * 4);
    const c = createCanvas(w, h); c.getContext('2d').drawImage(im, 0, 0, w, h);
    writeFileSync(a, await c.encode('png'));
    const linear = linearTex.has(t), uastc = linear || !!cfg.uastc;
    const args = ktx.novo
      ? ['create', '--format', linear ? 'R8G8B8A8_UNORM' : 'R8G8B8A8_SRGB', '--assign-tf', linear ? 'linear' : 'srgb', '--assign-primaries', 'bt709',
        '--generate-mipmap', '--encode', uastc ? 'uastc' : 'basis-lz',
        ...(uastc ? ['--uastc-quality', '2', ...(linear ? [] : ['--uastc-rdo', '--uastc-rdo-l', '3.0']), '--zstd', '18'] : []), a, b]
      : ['--t2', '--genmipmap', uastc ? '--uastc' : '--bcmp', ...(uastc ? ['--zcmp', '18'] : []), '--assign_oetf', linear ? 'linear' : 'srgb', b, a];
    execFileSync(ktx.bin, args, { stdio: 'pipe' });
    console.log(`  textura ${im.width}x${im.height} → ${w}x${h} KTX2 ${uastc ? 'UASTC' : 'ETC1S'}: ${(readFileSync(b).length / 1024).toFixed(0)} KB`);
    t.setImage(readFileSync(b)).setMimeType('image/ktx2');
  }
  doc.createExtension(KHRTextureBasisu).setRequired(true);
  rmSync(tmp, { recursive: true, force: true });
  return texs.length;
}

async function main() {
  await MeshoptEncoder.ready; await MeshoptDecoder.ready;
  const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
  const ktx = findKtx();
  console.log(ktx ? 'KTX-Software: ' + ktx.bin : 'KTX-Software: não encontrado (texturas sem KTX2)');
  const only = process.argv.slice(2);
  const CFG = JSON.parse(readFileSync(join(R, 'tools', 'pipeline', 'modelos.json'), 'utf8'));
  // fontes: assets/modelos/fontes/*.glb e assets/modelos/fontes/sketchfab/*.glb (descarregados por sketchfab.mjs)
  const SF = join(SRC, 'sketchfab');
  const lista = [...readdirSync(SRC).filter((n) => n.endsWith('.glb')).map((f) => [f, SRC]), ...(existsSync(SF) ? readdirSync(SF).filter((n) => n.endsWith('.glb')).map((f) => [f, SF]) : [])];
  for (const [f, dir] of lista) {
    const nome = f.replace(/\.glb$/, '');
    if (only.length && !only.includes(nome)) continue;
    const cfg = CFG[nome] || {};
    if (dir === SF && !CFG[nome]) continue; // do Sketchfab só os que têm opções em modelos.json
    let src = join(dir, f);
    // 1) limpeza no Blender (escala, frente, origem, redução), se o modelo tiver opções em modelos.json
    if (cfg.blender) {
      const blender = findBlender();
      if (!blender) throw new Error('Blender não encontrado (PATH ou C:/Program Files/Blender Foundation)');
      const tmp = join(tmpdir(), `uc-${nome}-limpo.glb`);
      const extra = cfg.animar ? ['--animar', await animConfig(cfg.clips, cfg.clipsProprios, cfg.animarOpcoes)] : [];
      const out = execFileSync(blender, ['-b', '--factory-startup', '-P', join(R, 'tools', 'pipeline', 'blender_limpar.py'), '--', src, tmp, ...cfg.blender, ...extra], { encoding: 'utf8', maxBuffer: 64 << 20 });
      for (const l of out.split('\n')) if (/^(RESUMO|FRENTE|BANCO|ALTURA|RELIGAR|ALINHAR|MOCHILA|BRACOS|PERNAS|FORA|ANIMAR|EIXO|RODAR|CORTE|NORMAIS|QUATERNIUS)/.test(l)) console.log('  ' + l.replace(/ \S+ -> \S+:/, ':'));
      src = tmp;
      // jornais em tecido sobre a personagem deitada (blender_jornais.py), gravados como fonte de outro modelo
      if (cfg.jornais) {
        const o2 = execFileSync(blender, ['-b', '--factory-startup', '-P', join(R, 'tools', 'pipeline', 'blender_jornais.py'), '--', tmp, join(SRC, cfg.jornais.saida + '.glb'), cfg.jornais.pose], { encoding: 'utf8', maxBuffer: 64 << 20 });
        for (const l of o2.split('\n')) if (/^JORNAIS/.test(l)) console.log('  ' + l);
      }
    }
    const doc = await io.read(src);
    // 2) só a textura de cor (o shader do jogo não usa normais nem metal/rugosidade)
    if (cfg.soCor) for (const m of doc.getRoot().listMaterials()) { m.setNormalTexture(null); m.setMetallicRoughnessTexture(null); m.setOcclusionTexture(null); m.setEmissiveTexture(null); }
    await doc.transform(dedup(), prune(), resample(), weld(), reorder({ encoder: MeshoptEncoder }), quantize());
    const nk = await texturasKtx2(doc, ktx, cfg);
    doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.FILTER });
    // pasta: os do comboio vão para assets/modelos/comboio/ (carregam depois do título, fora do arranque)
    const destino = cfg.pasta ? join(OUT, cfg.pasta) : OUT;
    mkdirSync(destino, { recursive: true });
    await io.write(join(destino, f), doc);
    const a = statSync(join(dir, f)).size, b = statSync(join(destino, f)).size;
    console.log(`${nome}: ${(a / 1024).toFixed(0)} KB → ${(b / 1024).toFixed(0)} KB${nk ? `, ${nk} texturas KTX2` : ''}`);
  }
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
