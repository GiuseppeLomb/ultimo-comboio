// Teste das mãos e dos pés das animações das personagens (PLANO_PRODUTO.md, P3): em 10 instantes de cada animação,
// mãos não atrás da anca (mais de 30 cm; a correr 35, o balanço natural do braço; não se aplica deitado), pés no chão (entre −6 e +5 cm; sentado até +10) e, sentado e deitado no banco do Custódio,
// nada a atravessar o assento. Usa src/render/poses.js (as mesmas regras da cena de teste).
//   NODE_PATH=<pasta com playwright>/node_modules node tools/pipeline/validar_poses.cjs   (Playwright, Apache 2.0)
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');
const ROOT = path.join(__dirname, '..', '..');
const HTML = `<!doctype html><html><body>
<script type="importmap">{ "imports": { "three": "./vendor/three/three.module.js", "three/addons/": "./vendor/three/addons/" } }</script>
<script type="module">
import * as THREE from 'three';
import { gltfLoader } from './src/render/loaders.js';
import { medirBanco, sentar, deitar, validar } from './src/render/poses.js';
const r = new THREE.WebGLRenderer(), L = gltfLoader(r);
const banco = (await L.loadAsync('assets/modelos/banco_custodio.glb')).scene;
const M = medirBanco(banco), linhas = [];
for (const nome of ['nuno_rig', 'custodio_rig']) {
  const g = await L.loadAsync('assets/modelos/' + nome + '.glb');
  const mx = new THREE.AnimationMixer(g.scene);
  for (const clip of g.animations) {
    mx.stopAllAction(); const a = mx.clipAction(clip); a.play();
    const res = [];
    for (let k = 0; k < 10; k++) {
      mx.setTime((clip.duration * k) / 10);
      if (clip.name === 'Sentado') { sentar(g.scene, banco, M); res.push(validar(g.scene, { chao: true, banco: M, peMax: 0.1 })); }
      else if (clip.name === 'Deitado') { deitar(g.scene, banco, M); res.push(validar(g.scene, { chao: false, banco: M, maos: false })); }
      else { g.scene.position.set(0, 0, 0); g.scene.rotation.set(0, 0, 0); res.push(validar(g.scene, { chao: true, maosMin: clip.name === 'Correr' ? -0.35 : -0.3 })); }
    }
    const pior = (k, f) => res.reduce((m, x) => f(m, x[k]), res[0][k]);
    linhas.push({ personagem: nome.replace('_rig', ''), animacao: clip.name, ok: res.every((x) => x.ok),
      maosAtras: pior('maosAtras', Math.min), peMin: pior('peMin', Math.min), peMax: pior('peMin', Math.max),
      atravessa: res[0].atravessa === undefined ? '-' : pior('atravessa', Math.max) });
  }
}
window.__res = { assento: M.seatY, linhas };
</script></body></html>`;
(async () => {
  const b = await chromium.launch({ channel: 'msedge', args: ['--no-proxy-server'] });
  const p = await b.newPage();
  const erros = [];
  p.on('pageerror', (e) => erros.push(e.message));
  await p.route('http://uc.test/**', (route) => {
    const rel = decodeURIComponent(new URL(route.request().url()).pathname);
    if (rel === '/_validar.html') return route.fulfill({ contentType: 'text/html', body: HTML });
    const f = path.join(ROOT, rel);
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: 'x' });
    route.fulfill({ path: f }).catch(() => route.abort());
  });
  await p.goto('http://uc.test/_validar.html');
  await p.waitForFunction(() => window.__res, null, { timeout: 60000 }).catch(() => {});
  const r = await p.evaluate(() => window.__res);
  await b.close();
  if (!r) { console.log('falhou a carregar:', erros.join(' | ')); process.exit(2); }
  console.log(`assento do banco a ${r.assento.toFixed(2)} m`);
  for (const l of r.linhas) console.log(`${l.ok ? 'OK  ' : 'FALHA'} ${l.personagem.padEnd(9)} ${l.animacao.padEnd(9)} mãos atrás ${(l.maosAtras * 100).toFixed(0).padStart(4)} cm | pés ${(l.peMin * 100).toFixed(0)}..${(l.peMax * 100).toFixed(0)} cm | atravessa o assento: ${l.atravessa}`);
  process.exit(r.linhas.every((l) => l.ok) ? 0 : 1);
})();
