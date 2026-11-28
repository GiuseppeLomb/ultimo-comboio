// Personagens low-poly feitas por código, animação procedimental.
import * as THREE from 'three';
import { Builder, T, V } from './builder.js';
import { quadMesh } from './station.js';

const G = () => new THREE.Group();
function part(mat, w, h, d, y0, col, z = 0, x = 0) {
  const b = new Builder();
  b.box(mat, w, h, d, { m: T(x, y0, z), uvBox: true, col });
  return b.mesh();
}
function tpart(mat, w0, d0, w1, d1, h, col) {
  const b = new Builder();
  b.tbox(mat, w0, d0, w1, d1, h, { col });
  return b.mesh();
}

// o: {top, bottom, shoes, skin, hair, face (material|null), coat (bool)}
export function makeHumanoid(M, o) {
  const root = G();
  const hips = G(); hips.position.y = 0.95; root.add(hips);
  hips.add(part(M.cloth, 0.33, 0.2, 0.2, -0.12, o.bottom));
  const torso = G(); torso.position.y = 0.06; hips.add(torso);
  torso.add(tpart(M.cloth, 0.34, 0.21, 0.44, 0.24, 0.52, o.top));
  if (o.coat) torso.add(tpart(M.cloth, 0.38, 0.25, 0.36, 0.24, 0.3, o.top.map((c) => c * 0.85)));
  const neck = G(); neck.position.y = 0.52; torso.add(neck);
  neck.add(part(M.skin, 0.09, 0.07, 0.09, 0, o.skin));
  const head = G(); head.position.y = 0.06; neck.add(head);
  head.add(part(M.skin, 0.2, 0.25, 0.22, 0, o.skin));
  head.add(part(M.hair, 0.22, 0.07, 0.24, 0.21, o.hair));
  head.add(part(M.hair, 0.22, 0.16, 0.06, 0.07, o.hair, -0.1));
  if (o.face) {
    const fb = new Builder();
    fb.quad(o.face, V(-0.1, 0, 0.111), V(0.2, 0, 0), V(0, 0.25, 0), { uv: [0, 0, 1, 1] });
    head.add(fb.mesh());
  }
  const arm = (s) => {
    const sh = G(); sh.position.set(s * 0.255, 0.46, 0); torso.add(sh);
    sh.add(part(M.cloth, 0.11, 0.3, 0.12, -0.3, o.top));
    const el = G(); el.position.y = -0.3; sh.add(el);
    el.add(part(M.cloth, 0.1, 0.26, 0.1, -0.26, o.top));
    const hand = G(); hand.position.y = -0.26; el.add(hand);
    hand.add(part(M.skin, 0.08, 0.1, 0.06, -0.1, o.skin));
    return { sh, el, hand };
  };
  const leg = (s) => {
    const hip = G(); hip.position.set(s * 0.09, -0.04, 0); hips.add(hip);
    hip.add(part(M.cloth, 0.15, 0.45, 0.16, -0.45, o.bottom));
    const knee = G(); knee.position.y = -0.45; hip.add(knee);
    knee.add(part(M.cloth, 0.13, 0.4, 0.14, -0.4, o.bottom));
    const foot = G(); foot.position.y = -0.4; knee.add(foot);
    foot.add(part(M.plain, 0.12, 0.07, 0.26, -0.06, o.shoes, 0.05));
    return { hip, knee, foot };
  };
  return { root, hips, torso, neck, head, armL: arm(1), armR: arm(-1), legL: leg(1), legR: leg(-1) };
}

export function poseWalk(h, phase, amt, run = 0, t = 0) {
  const s = Math.sin(phase), c = Math.cos(phase);
  const sw = (0.55 + run * 0.3) * amt;
  h.legL.hip.rotation.x = -s * sw;
  h.legR.hip.rotation.x = s * sw;
  h.legL.knee.rotation.x = (0.08 + Math.max(0, -Math.sin(phase + 0.7)) * (0.9 + run * 0.5)) * amt;
  h.legR.knee.rotation.x = (0.08 + Math.max(0, Math.sin(phase + 0.7)) * (0.9 + run * 0.5)) * amt;
  h.legL.foot.rotation.x = -h.legL.knee.rotation.x * 0.3;
  h.legR.foot.rotation.x = -h.legR.knee.rotation.x * 0.3;
  h.armL.sh.rotation.x = s * (0.45 + run * 0.3) * amt;
  h.armR.sh.rotation.x = -s * (0.45 + run * 0.3) * amt;
  h.armL.sh.rotation.z = 0.06; h.armR.sh.rotation.z = -0.06;
  h.armL.el.rotation.x = -(0.25 + run * 0.6) * amt - 0.1;
  h.armR.el.rotation.x = -(0.25 + run * 0.6) * amt - 0.1;
  h.hips.position.y = 0.95 - Math.abs(c) * (0.035 + run * 0.03) * amt;
  h.torso.rotation.y = s * 0.08 * amt;
  h.torso.rotation.x = 0.04 * amt + run * 0.14 + Math.sin(t * 1.7) * 0.012 * (1 - amt);
  h.head.rotation.y = -s * 0.05 * amt;
}

export function makePlayer(M) {
  const h = makeHumanoid(M, {
    top: [0.42, 0.45, 0.36], bottom: [0.3, 0.36, 0.5], shoes: [0.75, 0.74, 0.7],
    skin: [1, 1, 1], hair: [1, 1, 1], face: M.faceNuno, coat: true,
  });
  // isqueiro e chama na mão direita
  const lb = new Builder();
  lb.box(M.metalDark, 0.03, 0.05, 0.015, { m: T(0, -0.13, 0.03), col: [0.7, 0.2, 0.15] });
  const lighter = lb.mesh();
  h.armR.hand.add(lighter);
  const flame = quadMesh(M.flame, 0.1, 0.17, 0.5, 0);
  flame.position.set(0, -0.08, 0.04);
  h.armR.hand.add(flame);
  h.lighter = lighter; h.flame = flame;
  lighter.visible = flame.visible = false;
  return h;
}

export function makeSoul(M) {
  const h = makeHumanoid(M, {
    top: [0.36, 0.32, 0.28], bottom: [0.28, 0.27, 0.26], shoes: [0.2, 0.18, 0.16],
    skin: [0.75, 0.78, 0.74], hair: [0.6, 0.6, 0.6], face: null, coat: true,
  });
  // jornal colado ao rosto
  const nb = new Builder();
  nb.quad4(M.newspaper, V(-0.15, -0.04, 0.12), V(0.02, -0.05, 0.16), V(0.03, 0.31, 0.15), V(-0.14, 0.3, 0.11), { uv: [0, 0, 0.55, 1] });
  nb.quad4(M.newspaper, V(0.02, -0.05, 0.16), V(0.16, -0.03, 0.11), V(0.15, 0.3, 0.1), V(0.03, 0.31, 0.15), { uv: [0.55, 0, 1, 1] });
  nb.quad4(M.newspaper, V(0.16, -0.03, 0.11), V(0.13, 0.0, -0.06), V(0.12, 0.26, -0.05), V(0.15, 0.3, 0.1), { uv: [0, 0, 0.4, 0.8] });
  nb.quad4(M.newspaper, V(-0.14, 0.0, -0.05), V(-0.15, -0.04, 0.12), V(-0.14, 0.3, 0.11), V(-0.13, 0.27, -0.04), { uv: [0.6, 0, 1, 0.8] });
  h.head.add(nb.mesh());
  return h;
}

// Poses fixas da alma (aos solavancos: troca instantânea).
export function poseSoul(h, k, t) {
  const P = [
    { hz: 0.45, hx: 0.1, al: 0.05, ar: -0.05, tx: 0.05, er: -0.1 },
    { hz: -0.1, hx: 0.55, al: -0.35, ar: 0.1, tx: 0.15, er: -0.5 },
    { hz: -0.5, hx: -0.25, al: 0.15, ar: -0.4, tx: -0.05, er: -0.2 },
    { hz: 0.2, hx: 0.3, al: -0.7, ar: -0.65, tx: 0.22, er: -0.3 },
  ][k % 4];
  h.neck.rotation.z = P.hz; h.neck.rotation.x = P.hx;
  h.armL.sh.rotation.x = P.al; h.armR.sh.rotation.x = P.ar;
  h.armL.el.rotation.x = P.er; h.armR.el.rotation.x = P.er * 0.7;
  h.torso.rotation.x = P.tx;
  h.hips.position.y = 0.93;
  h.legL.hip.rotation.x = (k % 2 ? -0.25 : 0.2); h.legR.hip.rotation.x = -h.legL.hip.rotation.x;
  h.legL.knee.rotation.x = 0.15; h.legR.knee.rotation.x = 0.3;
}

// Sem-abrigo deitado no banco, coberto de jornais, mão de fora com a chave triangular.
export function makeHomeless(M, S) {
  const h = makeHumanoid(M, {
    top: [0.3, 0.25, 0.2], bottom: [0.3, 0.3, 0.3], shoes: [0.25, 0.2, 0.15],
    skin: [0.85, 0.8, 0.75], hair: [0.75, 0.72, 0.7], face: null, coat: true,
  });
  const r = h.root;
  r.position.set(S.homeless.x - 1.12, 0.66, S.homeless.z + 0.05);
  r.rotation.z = -Math.PI / 2;
  h.legL.hip.rotation.x = -1.25; h.legR.hip.rotation.x = -1.05;
  h.legL.knee.rotation.x = 1.5; h.legR.knee.rotation.x = 1.35;
  h.torso.rotation.x = 0.15;
  h.neck.rotation.x = 0.35;
  h.armL.sh.rotation.x = -1.5; h.armL.el.rotation.x = -1.3;
  h.armR.sh.rotation.set(-0.85, 0, 1.05); h.armR.el.rotation.x = -0.25;
  // chave triangular
  const kb = new Builder();
  kb.box(M.key, 0.09, 0.018, 0.018, { m: T(0, -0.11, 0.0) });
  kb.box(M.key, 0.016, 0.07, 0.016, { m: T(0, -0.18, 0.0) });
  kb.cyl(M.key, 0.024, 0.03, { m: T(0, -0.21, 0), seg: 3 });
  const key = kb.mesh();
  h.armR.hand.add(key);
  h.key = key;
  // jornais por cima
  const jb = new Builder();
  const x = S.homeless.x, z = S.homeless.z;
  const sheet = (dx, y, dz, w, hh, ry, rx, rz) => jb.vdecal(M.newspaper, x + dx, y, z + dz, w, hh, ry, { m: T(x + dx, y, z + dz, ry, rx, rz) });
  sheet(-0.85, 0.72, 0.15, 0.64, 0.5, 0.1, -1.0, 0.05);
  sheet(-0.3, 0.78, 0.12, 0.6, 0.48, -0.15, -1.1, -0.1);
  sheet(0.25, 0.8, 0.1, 0.56, 0.46, 0.2, -0.95, 0.12);
  sheet(0.72, 0.74, 0.12, 0.42, 0.4, -0.3, -0.7, 0.3);
  sheet(-0.45, 0.24, 0.28, 0.58, 0.34, 0.08, -0.15, 0.02);
  jb.decal(M.newspaper, x - 0.6, 0.01, z + 0.95, 0.55, 0.42, 0.5);
  const papers = jb.mesh();
  return { h, papers };
}

export function makeShadow(M, size = 0.8) {
  const b = new Builder();
  b.decal(M.shadow, 0, 0, 0, size, size);
  const m = b.mesh();
  m.renderOrder = 1;
  return m;
}
