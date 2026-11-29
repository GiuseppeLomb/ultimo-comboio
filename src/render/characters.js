// Montagem das personagens a partir dos modelos CC0: Nuno, sem-abrigo (Custódio) e almas.
import * as THREE from 'three';
import { Builder, T, V } from './builder.js';
import { quadMesh } from './station.js';
import { Actor, PALETTES } from './actors.js';

export function makeShadow(M, size = 0.8) {
  const b = new Builder();
  b.decal(M.shadow, 0, 0, 0, size, size);
  const m = b.mesh();
  m.renderOrder = 1;
  return m;
}

// Jornal amarrotado colado à cara (em metros, centrado na frente da cabeça).
function newspaperFace(M) {
  const nb = new Builder();
  nb.quad4(M.newspaper, V(-0.13, -0.13, 0.0), V(0.01, -0.14, 0.04), V(0.02, 0.17, 0.035), V(-0.12, 0.16, -0.005), { uv: [0, 0, 0.55, 1] });
  nb.quad4(M.newspaper, V(0.01, -0.14, 0.04), V(0.14, -0.12, -0.005), V(0.13, 0.16, -0.01), V(0.02, 0.17, 0.035), { uv: [0.55, 0, 1, 1] });
  nb.quad4(M.newspaper, V(0.14, -0.12, -0.005), V(0.12, -0.08, -0.17), V(0.11, 0.13, -0.16), V(0.13, 0.16, -0.01), { uv: [0, 0, 0.4, 0.8] });
  nb.quad4(M.newspaper, V(-0.12, -0.08, -0.16), V(-0.13, -0.13, 0.0), V(-0.12, 0.16, -0.005), V(-0.11, 0.13, -0.15), { uv: [0.6, 0, 1, 0.8] });
  return nb.mesh();
}

export function makeNuno(lib, M) {
  const a = new Actor(lib, 'business', PALETTES.nuno, 1.76);
  // isqueiro prateado e chama na mão direita
  const lb = new Builder();
  lb.box(M.key, 0.035, 0.055, 0.016, { m: T(0, 0, 0) });
  const lighter = lb.mesh();
  const flame = quadMesh(M.flame, 0.1, 0.17, 0.5, 0);
  const wrist = a.boneLocal('WristR');
  a.attach(lighter, 'WristR', wrist.clone().add(new THREE.Vector3(0, -0.06, 0.06)));
  a.attach(flame, 'WristR', wrist.clone().add(new THREE.Vector3(0, -0.02, 0.07)));
  lighter.visible = flame.visible = false;
  a.lighter = lighter; a.flame = flame;
  return a;
}

export function makeSoul(lib, M, kind = 'business') {
  const a = new Actor(lib, kind, kind === 'woman' ? PALETTES.almaW : PALETTES.alma, kind === 'woman' ? 1.66 : 1.74);
  const head = a.boneLocal('Head');
  a.attach(newspaperFace(M), 'Head', head.clone().add(new THREE.Vector3(0, 0.1, 0.13)));
  a.play('Walk', 0);
  a.frozen = true; // só avança aos solavancos (ver main.js)
  return a;
}

// Custódio deitado de costas no banco, coberto de jornais; um braço de fora, com a chave triangular.
export function makeHomeless(lib, M, S) {
  const a = new Actor(lib, 'business', PALETTES.custodio, 1.72);
  a.pose('Death', 99);
  a.frozen = true;
  a.root.rotation.y = -Math.PI / 2; // cabeça para nascente, braços para a frente e para trás
  a.root.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(a.model, true);
  const c = bb.getCenter(new THREE.Vector3());
  a.root.position.set(S.homeless.x - c.x, 0.47 - bb.min.y, S.homeless.z - c.z + 0.02);
  // chave na mão que fica de fora (a que aponta para a câmara, +z)
  a.root.updateMatrixWorld(true);
  const wl = a.bones['WristL'].getWorldPosition(new THREE.Vector3());
  const wr = a.bones['WristR'].getWorldPosition(new THREE.Vector3());
  const hand = wl.z > wr.z ? 'WristL' : 'WristR';
  const kb = new Builder();
  kb.box(M.key, 0.09, 0.016, 0.018, { m: T(0, 0, 0) });
  kb.box(M.key, 0.016, 0.016, 0.07, { m: T(0, 0, 0.04) });
  kb.cyl(M.key, 0.024, 0.03, { m: T(0, -0.01, 0.08), seg: 3 });
  const key = kb.mesh();
  a.attach(key, hand, a.root.worldToLocal((hand === 'WristL' ? wl : wr).clone()).add(new THREE.Vector3(0, -0.02, 0)));
  a.key = key;
  // jornais por cima (no mundo)
  const jb = new Builder();
  const x = S.homeless.x, z = S.homeless.z;
  const sheet = (dx, y, dz, w, hh, ry, rx, rz) => jb.vdecal(M.newspaper, 0, 0, 0, w, hh, 0, { m: T(x + dx, y, z + dz, ry, rx, rz) });
  sheet(-0.8, 0.62, 0.22, 0.64, 0.5, 0.1, -1.25, 0.05);
  sheet(-0.25, 0.66, 0.2, 0.6, 0.5, -0.15, -1.3, -0.1);
  sheet(0.3, 0.64, 0.2, 0.56, 0.46, 0.2, -1.2, 0.12);
  sheet(0.78, 0.68, 0.1, 0.42, 0.4, -0.3, -0.9, 0.3);
  sheet(-0.45, 0.2, 0.32, 0.58, 0.3, 0.08, -0.15, 0.02);
  jb.decal(M.newspaper, x - 0.6, 0.01, z + 0.95, 0.55, 0.42, 0.5);
  const papers = jb.mesh();
  return { a, papers };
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

// Sentado: coxas para a frente e pernas para baixo, a partir do Idle; devolve a altura da anca acima da raiz.
export function sitPose(a, headDrop = 0) {
  a.pose('Idle', 0.4);
  // os pés são ossos à parte (presos à raiz): guarda o comprimento da canela para os pôr no fim da perna
  a.root.updateMatrixWorld(true);
  const shin = {};
  for (const sd of ['L', 'R']) shin[sd] = a.bones['LowerLeg' + sd].getWorldPosition(new THREE.Vector3()).distanceTo(a.bones['Foot' + sd].getWorldPosition(new THREE.Vector3()));
  for (const sd of ['L', 'R']) rotBody(a, 'UpperLeg' + sd, AX, -Math.PI / 2);
  for (const sd of ['L', 'R']) rotBody(a, 'LowerLeg' + sd, AX, Math.PI / 2);
  a.root.updateMatrixWorld(true);
  for (const sd of ['L', 'R']) {
    const foot = a.bones['Foot' + sd];
    const knee = a.bones['LowerLeg' + sd].getWorldPosition(new THREE.Vector3());
    if (foot) foot.position.copy(foot.parent.worldToLocal(knee.add(new THREE.Vector3(0, -shin[sd], 0.05))));
  }
  if (headDrop) { rotBody(a, 'Neck', AX, headDrop * 0.5); rotBody(a, 'Head', AX, headDrop * 0.6); }
  a.root.updateMatrixWorld(true);
  const hip = a.bones.Hips.getWorldPosition(new THREE.Vector3());
  a.touch();
  return hip.y - a.root.position.y;
}

// Em pé, parado (frame fixo do Idle). Cabeça caída opcional.
export function standPose(a, headDrop = 0) {
  a.pose('Idle', 0.2);
  if (headDrop) rotBody(a, 'Head', AX, headDrop);
  a.touch();
}

export function makeInes(lib, M) {
  const a = new Actor(lib, 'woman', PALETTES.ines, 1.64);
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
