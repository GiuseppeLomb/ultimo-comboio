// Cena de teste do produto (PLANO_PRODUTO.md, antes de P3–P5): banco do Custódio, 10 m de plataforma, candeeiro,
// Nuno e Custódio, com o look L3. V1: o Custódio deitado no banco debaixo dos jornais. V4: de pé na beira, a balançar,
// com poças e sangue. teste/cena.html?v=1|4&cam=alvo|perto|jogo. Expõe window.__cena (validação das poses).
import * as THREE from 'three';
import { createRenderer, ps1Mat, U } from '../render/ps1.js';
import { makeTextures } from '../render/textures.js';
import { makeMaterials } from '../render/materials.js';
import { gltfLoader } from '../render/loaders.js';
import { CONFIG } from '../data/config.js';
import { STATION } from '../data/station.js';
import { medirBanco, deitar, validar } from '../render/poses.js';

const q = new URLSearchParams(location.search);
const V = +(q.get('v') || 1) >= 4 ? 4 : 1, CAM = q.get('cam') || 'alvo';
document.querySelectorAll('#info a').forEach((a) => { const u = new URLSearchParams(a.search); if (!u.has('cam')) u.set('cam', CAM); else u.set('v', V); a.search = u; });

// ---------- renderizador e luz do mundo (como no jogo, look L3) ----------
const W = CONFIG.world;
CONFIG.internalPixels = 960 * 540;
U.uFogHK.value.set(...CONFIG.l3.fogHK); U.uWetK.value = CONFIG.l3.wet;
U.uAmbient.value.set(...W.ambient); U.uMoonDir.value.set(...W.moonDir).normalize(); U.uMoonCol.value.set(...W.moon);
U.uFogColor.value.set(...W.fog); U.uFogNear.value = 5; U.uFogFar.value = 24;
const R = createRenderer(document.getElementById('view'), CONFIG);
const scene = new THREE.Scene();
scene.background = new THREE.Color(...W.fog);
const camera = new THREE.PerspectiveCamera(CONFIG.cam.fov, 16 / 9, 0.2, 120);
const fit = () => R.resize(camera);
addEventListener('resize', fit); fit();

await document.fonts.load('16px VT323').catch(() => {});
const T = makeTextures();
// texturas fotográficas CC0 (como em main.js)
await Promise.all(['concrete', 'wallExt', 'gravel', 'wood', 'roof'].map((k) => new Promise((res) => {
  const im = new Image();
  im.onload = () => { const t = T[k]; t.image = im; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; res(); };
  im.onerror = res; im.src = '../assets/texturas/' + k + '.webp';
})));
const M = makeMaterials(T);

// ---------- geometria simples (com cor por vértice branca, que o shader PS1 espera) ----------
const branco = (g) => { g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
const uvs = (g, su, sv) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * su, a.getY(i) * sv); return g; };
function plano(mat, w, d, x, y, z, { tile = 2, rx = -Math.PI / 2, ry = 0 } = {}) {
  // subdividido a cada 0,5 m: a luz do shader é por vértice (Gouraud), como na geometria do jogo
  const m = new THREE.Mesh(branco(uvs(new THREE.PlaneGeometry(w, d, Math.ceil(w / 0.5), Math.ceil(d / 0.5)), w / tile, d / tile)), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, 0); scene.add(m); return m;
}
function caixa(mat, w, h, d, x, y, z, tile = 1) {
  const m = new THREE.Mesh(branco(uvs(new THREE.BoxGeometry(w, h, d), Math.max(w, d) / tile, h / tile)), mat);
  m.position.set(x, y + h / 2, z); scene.add(m); return m;
}
// plataforma: 10 m de comprido (x −5..5), do muro (z −2.4) à borda (z 1.4); via à frente, 0,9 m abaixo
const Z0 = -2.4, Z1 = 1.4, HB = 0.9;
plano(M.concrete, 10, Z1 - Z0 - 0.4, 0, 0, (Z0 + Z1 - 0.4) / 2);
plano(M.coping, 10, 0.4, 0, 0.004, Z1 - 0.2, { tile: 1 });
plano(M.platFace, 10, HB, 0, -HB / 2, Z1, { rx: 0, tile: 1 });
plano(M.gravel, 12, 4, 0, -HB, Z1 + 2, { tile: 1.5 });
for (let x = -5.5; x <= 5.5; x += 0.65) caixa(M.sleeper, 0.22, 0.12, 2.4, x, -HB, Z1 + 1.9, 0.5);
for (const z of [Z1 + 1.2, Z1 + 2.6]) caixa(M.rail, 12, 0.14, 0.07, 0, -HB + 0.12, z, 1);
// muro com o painel de azulejo do apeadeiro
plano(M.wallExt, 10, 3.4, 0, 1.7, Z0, { rx: 0, tile: 2.5 });
plano(M.azPanel, 1.6, 0.4, -2.6, 2.1, Z0 + 0.01, { rx: 0, tile: 1.6 });

// ---------- candeeiro de sódio (âmbar), com cone de luz ----------
const LX = 1.3, LZ = -0.6, LH = STATION.lampHeight;
caixa(M.concrete, 0.26, 0.3, 0.26, LX, 0, LZ, 0.5);
const poste = new THREE.Mesh(branco(new THREE.CylinderGeometry(0.05, 0.07, LH, 8)), M.metal); poste.position.set(LX, LH / 2, LZ); scene.add(poste);
const cabeca = new THREE.Mesh(branco(new THREE.BoxGeometry(0.36, 0.08, 0.18)), ps1Mat({ color: 0xffffff, emissive: 0xffa040, unlit: true }));
cabeca.position.set(LX, LH - 0.02, LZ); scene.add(cabeca);
const brilho = new THREE.Mesh(branco(new THREE.PlaneGeometry(2.4, 2.4)), ps1Mat({ map: T.glow, additive: true, unlit: true, color: 0xf07a24 }));
brilho.position.set(LX, LH - 0.1, LZ); scene.add(brilho);
{
  const h = LH - 0.15, g = new THREE.CylinderGeometry(0.14, 1.9, h, 18, 6, true), p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const y = (p.getY(i) + h / 2) / h, k = Math.pow(y, 1.6) * 0.9 + 0.04; col.push(0.3 * k, 0.15 * k, 0.045 * k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const cone = new THREE.Mesh(g, ps1Mat({ additive: true, unlit: true, color: 0xffffff, fogMode: 1 }));
  cone.position.set(LX, h / 2, LZ); scene.add(cone);
}

// ---------- modelos (GLB com geometria meshopt e textura KTX2) ----------
const L = gltfLoader(R.renderer);
const [gBanco, gNuno, gCust] = await Promise.all(['banco_custodio', 'nuno_rig', 'custodio_rig'].map((n) => L.loadAsync('../assets/modelos/' + n + '.glb')));
function ps1(g, wet = 0) {
  g.scene.traverse((o) => {
    if (!o.isMesh) return;
    const m = ps1Mat({ map: o.material.map, wet, wrap: 0.35, rim: [0.05, 0.07, 0.07] });
    m.vertexColors = false; o.material = m; o.frustumCulled = false;
  });
  scene.add(g.scene); return g.scene;
}
const banco = ps1(gBanco, 0.25);
banco.position.set(-1.6, 0, Z0 + 0.75);
const MB = medirBanco(banco);
const nuno = ps1(gNuno), cust = ps1(gCust);
const mixers = [];
function tocar(g, o, nome) { const mx = new THREE.AnimationMixer(o); mx.clipAction(THREE.AnimationClip.findByName(g.animations, nome)).play(); mixers.push(mx); return mx; }
tocar(gNuno, nuno, 'Parado');
const mxC = tocar(gCust, cust, V === 1 ? 'Deitado' : 'Balancar');
mxC.update(0.01);
if (V === 1) {
  deitar(cust, banco, MB, -1);
  // jornais por cima do corpo, um pouco inclinados
  const b = new THREE.Box3().setFromObject(cust, true), rnd = (k) => Math.sin(k * 91.7) * 0.5 + 0.5;
  for (let i = 0; i < 6; i++) {
    const w = 0.55 + rnd(i) * 0.2, j = new THREE.Mesh(branco(new THREE.PlaneGeometry(w, w * 0.75)), M.newspaper);
    j.position.set(b.min.x + 0.3 + (i * (b.max.x - b.min.x - 0.5)) / 5, MB.seatY + 0.4 + i * 0.006, (b.min.z + b.max.z) / 2 + (rnd(i + 7) - 0.5) * 0.12); // por cima do corpo
    j.rotation.set(-Math.PI / 2 + (rnd(i + 3) - 0.5) * 0.35, 0, (rnd(i + 5) - 0.5) * 0.9);
    scene.add(j);
  }
  nuno.position.set(0.3, 0, -0.4); nuno.rotation.y = -1.9;
} else {
  cust.position.set(2.3, 0, Z1 - 0.3); cust.rotation.y = -Math.PI / 2 - 0.35; // na beira, perto do candeeiro, virado para o Nuno
  nuno.position.set(-0.2, 0, -0.2); nuno.rotation.y = 1.25;
  // V4: poças escuras e sangue no chão
  for (const [x, z, s] of [[0.6, 0.4, 1.4], [2.2, -0.9, 1.0], [-2.6, 0.7, 1.2]]) plano(M.puddle, s, s * 0.55, x, 0.006, z, { tile: s });
  for (const [x, z, s] of [[-1.2, -0.9, 1.1], [2.6, 0.9, 0.9]]) plano(M.bloodFloor, s, s * 0.7, x, 0.008, z, { tile: s });
}
// isqueiro aceso na mão do Nuno: chama e luz âmbar pequena
const chama = new THREE.Mesh(branco(new THREE.PlaneGeometry(0.06, 0.1)), M.flame);
scene.add(chama);
const mao = nuno.getObjectByName('RightHand');

// ---------- câmaras ----------
const CAMS = {
  alvo: { pos: [-6.2, 4.6, 3.2], look: [0.8, 0.3, -0.9] },
  perto: { pos: [-1.6, 1.55, 0.75], look: [-1.6, 0.45, -1.7] },
  jogo: { pos: [0, 6.1, 3.6], look: [0, 0.6, -0.8] },
};
const C = CAMS[CAM] || CAMS.alvo;
camera.position.set(...C.pos); camera.lookAt(...C.look);

// ---------- luzes do shader: o candeeiro âmbar e o isqueiro ----------
const AMB = STATION.lampAmber, LIT = CONFIG.lighter;
function luzes(t) {
  U.uLightPos.value[0].set(LX, LH - 0.1, LZ);
  U.uLightCol.value[0].set(...AMB.color.map((c) => c * AMB.intensity));
  U.uLightRange.value[0] = AMB.range;
  const p = new THREE.Vector3().setFromMatrixPosition(mao.matrixWorld);
  const fl = 0.85 + Math.sin(t * 23) * 0.08 + Math.sin(t * 37) * 0.05;
  U.uLightPos.value[1].copy(p).add(new THREE.Vector3(0, 0.12, 0));
  U.uLightCol.value[1].set(...LIT.color.map((c) => c * LIT.intensity * fl));
  U.uLightRange.value[1] = LIT.range;
  U.uLightCount.value = 2;
  chama.position.copy(p).add(new THREE.Vector3(0, 0.12, 0)); chama.quaternion.copy(camera.quaternion);
  brilho.quaternion.copy(camera.quaternion);
}

// ---------- validação das poses (a mesma regra do tools/pipeline/validar_poses.cjs) ----------
scene.updateMatrixWorld(true);
window.__cena = { v: V, cam: CAM, assento: MB.seatY,
  custodio: V === 1 ? validar(cust, { chao: false, banco: MB, maos: false }) : validar(cust, { chao: true }),
  nuno: validar(nuno, { chao: true }) };

const timer = new THREE.Timer();
let frames = 0;
R.renderer.setAnimationLoop(() => {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05), t = timer.getElapsed();
  for (const mx of mixers) mx.update(dt);
  if (V === 1) mxC.setTime(0);
  scene.updateMatrixWorld(true);
  luzes(t);
  R.post.uTime.value = t;
  R.render(scene, camera);
  if (++frames === 20) window.__pronta = true;
});
