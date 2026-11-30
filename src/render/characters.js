// Montagem das personagens (P3): Nuno e Custódio (GLB com rig, UAL convertida), almas e Inês provisória (personagens
// CC0 da Quaternius com a UAL convertida para o esqueleto delas). Poses pelas animações, não à mão.
import * as THREE from 'three';
import { Builder, T, V } from './builder.js';
import { quadMesh } from './station.js';
import { Actor, PALETTES } from './actors.js';
import { ps1Mat } from './ps1.js';

export function makeShadow(M, size = 0.8) {
  const b = new Builder();
  b.decal(M.shadow, 0, 0, 0, size, size);
  const m = b.mesh();
  m.renderOrder = 1;
  return m;
}

// Jornal amarrotado colado à cara (A06): folha com volume, dobrada à volta da cabeça (a 180°), com vincos e ondas
// de papel molhado, mais escura (tinta e humidade); centrada na frente da cabeça, em metros.
let matJornalCara = null;
function newspaperFace(M) {
  if (!matJornalCara) matJornalCara = ps1Mat({ map: M.newspaper.uniforms.uMap.value, color: 0x9a9184, wrap: 0.6, side: THREE.DoubleSide });
  const nu = 10, nv = 12, R = 0.12, H = 0.32, pos = [], uv = [], idx = [];
  let sd = 11; const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
  const vinco = Array.from({ length: (nu + 1) * (nv + 1) }, () => (rnd() - 0.5) * 0.02);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = (i / nu - 0.5) * Math.PI * 1.05, v = j / nv;
    const r = R + 0.012 + vinco[j * (nu + 1) + i] + 0.008 * Math.sin(i * 1.7 + j * 2.3); // vincos e ondas
    const encolhe = 1 - 0.18 * Math.abs(v - 0.5) * 2; // aperta em cima e em baixo (a cabeça é mais estreita)
    pos.push(Math.sin(a) * r * encolhe, (v - 0.45) * H, Math.cos(a) * r * encolhe - 0.02);
    uv.push(i / nu * 0.8 + 0.1, v * 0.9 + 0.05);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; idx.push(k, k + 1, k + nu + 1, k + 1, k + nu + 2, k + nu + 1); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(pos.length).fill(1), 3));
  g.setIndex(idx); g.computeVertexNormals();
  return new THREE.Mesh(g, matJornalCara);
}

export function makeNuno(lib, M, isqueiroGlb = null) {
  const a = new Actor(lib, 'nuno', PALETTES.nuno, 1.78);
  // isqueiro e chama na mão que o levanta (a da animação "Isqueiro"); o isqueiro é o modelo CC0 se houver
  const mao = a.maoDe('Isqueiro'), nm = mao ? mao.name : 'RightHand';
  let lighter;
  if (isqueiroGlb) {
    lighter = isqueiroGlb.clone(true);
    lighter.traverse((o) => { if (o.isMesh) { o.material = ps1Mat({ map: o.material.map, wet: 0.6, rim: [0.1, 0.12, 0.12] }); o.material.vertexColors = false; } });
  } else { const lb = new Builder(); lb.box(M.key, 0.035, 0.055, 0.016, { m: T(0, 0, 0) }); lighter = lb.mesh(); }
  const flame = quadMesh(M.flame, 0.1, 0.17, 0.5, 0);
  const wrist = a.boneLocal(nm);
  a.attach(lighter, nm, wrist.clone().add(new THREE.Vector3(0, 0.02, 0.05)));
  a.attach(flame, nm, wrist.clone().add(new THREE.Vector3(0, 0.1, 0.06)));
  lighter.visible = flame.visible = false;
  a.lighter = lighter; a.flame = flame;
  return a;
}

// corpo de cada alma (souls.js: modelo) e a paleta da roupa
const CORPO = { woman: 'almaM', business: 'almaH', adventurer: 'almaV', casual: 'almaH' };
export function makeSoul(lib, M, kind = 'business') {
  const a = new Actor(lib, CORPO[kind] || 'almaH', kind === 'woman' ? PALETTES.almaW : PALETTES.alma, kind === 'woman' ? 1.64 : 1.74);
  const head = a.boneLocal('Head');
  a.attach(newspaperFace(M), 'Head', head.clone().add(new THREE.Vector3(0, 0.08, 0.02)));
  a.play('ZumbiAndar', 0);
  a.frozen = true; // só avança aos solavancos (ver story.js)
  return a;
}

// Custódio no banco da plataforma (A04): deitado de lado, virado para a plataforma, com o braço de cima caído e a
// chave na mão; os jornais são uma malha de tecido simulada no Blender sobre esta pose (jornais_custodio.glb), presa
// ao corpo. O banco: S.bench ao longo de X, assento a 0,46 m, costas em −Z.
export function bancoPlataforma(S) {
  const BN = S.bench;
  return { seatY: 0.46, x0: BN.x0, x1: BN.x1, z0: -3.95, z1: -3.39, cz: -3.62 };
}
// V1: deitado no banco da plataforma (de novo a cada volta)
export function deitarNoBanco(a, S) {
  a.pose('DeitadoLado', 0);
  deitar(a.root, null, bancoPlataforma(S), -1);
  a.touch();
}
export function makeHomeless(lib, M, S, jornaisGlb = null) {
  const a = new Actor(lib, 'custodio', PALETTES.custodio, 1.74);
  a.pose('DeitadoLado', 0);
  a.frozen = true;
  deitar(a.root, null, bancoPlataforma(S), -1);
  // chave na mão de baixo (a que cai do banco)
  a.root.updateMatrixWorld(true);
  const wl = a.bones.LeftHand.getWorldPosition(new THREE.Vector3()), wr = a.bones.RightHand.getWorldPosition(new THREE.Vector3());
  const hand = wl.y < wr.y ? 'LeftHand' : 'RightHand';
  const kb = new Builder();
  kb.box(M.key, 0.09, 0.016, 0.018, { m: T(0, 0, 0) });
  kb.box(M.key, 0.016, 0.016, 0.07, { m: T(0, 0, 0.04) });
  kb.cyl(M.key, 0.024, 0.03, { m: T(0, -0.01, 0.08), seg: 3 });
  const key = kb.mesh();
  a.attach(key, hand, a.root.worldToLocal((hand === 'LeftHand' ? wl : wr).clone()).add(new THREE.Vector3(0, -0.04, 0.02)));
  a.key = key;
  // jornais em tecido, no referencial da personagem (só na pose deitada)
  const papers = new THREE.Group();
  if (jornaisGlb) {
    const j = jornaisGlb.clone(true);
    j.traverse((o) => { if (o.isMesh) { o.material = M.newspaper; o.frustumCulled = false; } });
    papers.add(j);
  }
  a.root.add(papers);
  return { a, papers };
}

// Deitado ao comprido no assento (a pose já está ao longo de X), assente pelo corpo, com a anca a meio do assento
function deitar(o, _b, B, cabeca = -1) {
  o.rotation.set(0, cabeca < 0 ? 0 : Math.PI, 0);
  o.position.set(0, B.seatY + 0.5, 0);
  o.updateMatrixWorld(true);
  const bx = new THREE.Box3().setFromObject(o, true);
  o.position.x += (B.x0 + B.x1) / 2 - (bx.min.x + bx.max.x) / 2;
  const hips = new THREE.Vector3().setFromMatrixPosition(o.getObjectByName('Hips').matrixWorld);
  o.position.z += B.cz - hips.z;
  const low = baixoNoAssento(o, B, 0.6, 0.6);
  if (low < Infinity) o.position.y += B.seatY + 0.01 - low;
}
function baixoNoAssento(o, B, baixo, cima) {
  const v = new THREE.Vector3();
  let low = Infinity;
  o.updateMatrixWorld(true);
  o.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 2) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
      if (v.x > B.x0 + 0.05 && v.x < B.x1 - 0.05 && v.z > B.z0 + 0.12 && v.z < B.z1 - 0.02 && v.y > B.seatY - baixo && v.y < B.seatY + cima) low = Math.min(low, v.y);
    }
  });
  return low;
}

// Roda um osso à volta de um eixo do corpo (no referencial do personagem, não no do osso).
const _pq = new THREE.Quaternion(), _rq = new THREE.Quaternion(), _qa = new THREE.Quaternion();
function rotBody(a, name, axis, angle) {
  const bone = a.bones[name];
  if (!bone) return;
  a.root.updateMatrixWorld(true);
  bone.parent.getWorldQuaternion(_pq);
  a.root.getWorldQuaternion(_rq);
  _qa.setFromAxisAngle(axis.clone().applyQuaternion(_rq), angle);
  bone.quaternion.premultiply(_pq.clone().invert().multiply(_qa).multiply(_pq));
}
const AX = new THREE.Vector3(1, 0, 0);

// Sentado (A02): a animação "Sentado" da UAL (pernas e braços a sério, mãos no colo), parada; cabeça caída opcional.
// Devolve, no referencial da personagem: hip = altura das nádegas (o vértice mais baixo junto à anca) e dx, dz = onde
// fica a anca (para a pôr por cima do assento). Para assento à altura S: raiz em S − hip e recuada (dx, dz).
export function sitPose(a, headDrop = 0) {
  const pos = a.root.position.clone(), rot = a.root.rotation.y, par = a.root.parent;
  a.root.position.set(0, 0, 0); a.root.rotation.set(0, 0, 0);
  if (par) par.updateMatrixWorld(true);
  a.pose('Sentado', 0.6);
  if (headDrop) { rotBody(a, 'neck', AX, headDrop * 0.5); rotBody(a, 'Head', AX, headDrop * 0.6); }
  a.root.updateMatrixWorld(true);
  const inv = a.root.matrixWorld.clone().invert();
  const hips = a.bones.Hips.getWorldPosition(new THREE.Vector3()).applyMatrix4(inv);
  let low = hips.y;
  const v = new THREE.Vector3();
  a.model.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 2) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld).applyMatrix4(inv);
      // só à volta das nádegas (até 16 cm abaixo da anca): a bainha dos casacos compridos pende mais abaixo
      if (Math.abs(v.x - hips.x) < 0.18 && v.z > hips.z - 0.2 && v.z < hips.z + 0.15 && v.y < hips.y && v.y > hips.y - 0.16) low = Math.min(low, v.y);
    }
  });
  a.root.position.copy(pos); a.root.rotation.y = rot;
  a.touch();
  return { hip: low, dx: hips.x, dz: hips.z };
}
// recorte por caixa nos materiais de uma personagem (em mundo): o casaco comprido que pende por baixo do assento fica
// escondido dentro do banco, como se estivesse sentado em cima dele; sem argumentos, desliga
export function recorte(a, min = null, max = null) {
  a.model.traverse((o) => {
    if (!o.isMesh) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m.uniforms || !m.uniforms.uCaixaMin) continue;
      if (min) { m.uniforms.uCaixaMin.value.copy(min); m.uniforms.uCaixaMax.value.copy(max); }
      else { m.uniforms.uCaixaMin.value.setScalar(1e9); m.uniforms.uCaixaMax.value.setScalar(1e9); }
    }
  });
}
// raiz de quem se senta no assento (sx, sy, sz) virado para o ângulo ry: a anca fica por cima do assento
// (chao: a raiz não desce abaixo dele; para quem a animação pede um assento mais alto, os pés ficam no chão)
export function sitAt(a, sp, sx, sy, sz, ry, chao = -Infinity) {
  const c = Math.cos(ry), s = Math.sin(ry);
  a.root.position.set(sx - (c * sp.dx + s * sp.dz), Math.max(chao, sy - sp.hip), sz - (-s * sp.dx + c * sp.dz));
  a.root.rotation.y = ry;
}

// Em pé, parado (A08): o balançar de zombie da UAL2, ombros caídos, ou o parado; cabeça caída opcional.
export function standPose(a, headDrop = 0, clip = 'Balancar') {
  a.pose(a.actions[clip] ? clip : 'Idle', 0.4);
  if (headDrop) rotBody(a, 'Head', AX, headDrop);
  a.touch();
}

// Inês: o modelo dela (gerado no Higgsfield, ines_rig.glb), que carrega depois do título; até lá (nunca visível antes
// da V3) o corpo CC0 da Quaternius. Parada fica com medo (braços cruzados, ombros encolhidos).
export function makeInes(lib, M) {
  const a = new Actor(lib, lib.protos.ines ? 'ines' : 'almaM', PALETTES.ines, 1.65);
  a.parado = 'Medo';
  return a;
}

// Lanterna de serviço (caixa de metal, vidro aceso, asa) com brilho; origem na base.
export function makeLantern(M) {
  const g = new THREE.Group();
  const b = new Builder();
  b.box(M.lanternBody, 0.17, 0.03, 0.17, { m: T(0, 0, 0) });
  b.box(M.lanternBody, 0.15, 0.03, 0.15, { m: T(0, 0.25, 0) });
  for (const [x, z] of [[-0.07, -0.07], [0.07, -0.07], [-0.07, 0.07], [0.07, 0.07]]) b.box(M.lanternBody, 0.02, 0.22, 0.02, { m: T(x, 0.03, z) });
  b.box(M.lanternBody, 0.02, 0.09, 0.02, { m: T(0, 0.28, 0) });
  b.box(M.lanternBody, 0.12, 0.02, 0.02, { m: T(0, 0.36, 0) });
  const body = b.mesh();
  g.add(body);
  const gl = new Builder();
  gl.box(M.lanternGlass, 0.12, 0.2, 0.12, { m: T(0, 0.035, 0) });
  g.add(gl.mesh());
  const glow = quadMesh(M.glowWarm, 1.1, 1.1);
  glow.position.y = 0.15;
  g.add(glow);
  g.userData.glow = glow;
  return g;
}

export function newspaperFaceMesh(M) { return newspaperFace(M); }
