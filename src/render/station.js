// Apeadeiro de Santa Luzia: geometria estática fundida por material + peças dinâmicas (candeeiros, relógio).
import * as THREE from 'three';
import { Builder, T, V } from './builder.js';
import { cloneMat } from './ps1.js';
import { rng, hash2 } from '../logic/rng.js';
import { sequencia, grelha } from '../logic/variacao.js';
import { CARTAZ_UV } from './estacao.js';

const k3 = (k) => [k, k, k];
const vary = (p, amt, s = 1) => 1 - amt + amt * hash2(Math.round(p.x * 3) + s * 1000, Math.round(p.z * 3) + Math.round(p.y * 3) * 77);
const colAO = (y0, h, min = 0.5, amt = 0.12) => (p) => {
  const t = Math.min(1, Math.max(0, (p.y - y0) / h));
  return k3((min + (1 - min) * Math.sqrt(t)) * vary(p, amt));
};
const colVar = (amt = 0.2, mul = 1) => (p) => k3(mul * vary(p, amt));

// caixa por limites
function wbox(b, mat, x0, x1, y0, y1, z0, z1, opt = {}) {
  b.box(mat, x1 - x0, y1 - y0, z1 - z0, { ...opt, m: T((x0 + x1) / 2, y0, (z0 + z1) / 2) });
}

export function quadMesh(mat, w, h, ox = 0.5, oy = 0.5) {
  const b = new Builder();
  b.quad(mat, V(-w * ox, -h * oy, 0), V(w, 0, 0), V(0, h, 0), { uv: [0, 0, 1, 1] });
  return b.mesh();
}

export function buildStation(scene, M, S) {
  const b = new Builder();
  const R = rng(1998);
  const P = S.platform, TR = S.track, BD = S.building;
  const out = { lamps: [], dyn: {} };

  // ---------- terreno ----------
  b.plane(M.grass, -210, -85, 210, P.z1, -0.02, { tile: 3, seg: 2.5, col: colVar(0.35, 0.9) });
  b.plane(M.gravel, -210, P.z1, 210, 7.4, TR.bed, { tile: 1.5, seg: 1.5, col: (p) => k3(vary(p, 0.25) * (Math.abs(p.z - TR.z) < 1.4 ? 0.95 : 0.8)) });
  b.quad(M.gravel, V(210, TR.bed, 7.4), V(-420, 0, 0), V(0, 0.35, 0.8), { tile: 1.5, segU: 120, col: colVar(0.3, 0.7) });
  b.plane(M.grass, -210, 8.2, 210, 45, -0.6, { tile: 3, seg: 2.5, col: colVar(0.35, 0.8) });
  // taludes nos topos da plataforma
  for (const [xa, xb] of [[-210, P.x0], [P.x1, 210]]) {
    b.quad(M.grass, V(xa, TR.bed, 2.2), V(xb - xa, 0, 0), V(0, -0.02 - TR.bed, -1.0), { tile: 2, segU: Math.ceil((xb - xa) / 2), col: colAO(TR.bed, 0.9, 0.4) });
  }
  b.tri(M.grass, V(P.x0, TR.bed, P.z1), V(P.x0, -0.02, P.z1), V(P.x0, TR.bed, 2.2), { col: k3(0.5) });
  b.tri(M.grass, V(P.x1, -0.02, P.z1), V(P.x1, TR.bed, P.z1), V(P.x1, TR.bed, 2.2), { col: k3(0.5) });

  // ---------- plataforma ----------
  b.plane(M.concrete, P.x0, P.z0, P.x1, P.z1 - P.coping, 0, {
    tile: 2, seg: 0.5,
    col: (p) => k3(vary(p, 0.22) * (0.62 + 0.38 * Math.min(1, (p.z - P.z0) / 1.2)) * (Math.abs(p.x) > 15 ? 0.8 : 1)),
  });
  b.quad(M.coping, V(P.x0, 0, P.z1), V(P.x1 - P.x0, 0, 0), V(0, 0, -P.coping), { uv: [0, 0, P.x1 - P.x0, 1], segU: 32, col: colVar(0.25) });
  // P5 (B12): juntas de dilatação a cada 2 m e uma fissura por laje, com a variante escolhida pela regra dos vizinhos
  // (src/logic/variacao.js: nenhuma laje igual à do lado); a variante 4 é sem fissura
  for (let x = P.x0 + 2; x < P.x1; x += 2) b.decal(M.plain, x, 0.004, (P.z0 + P.z1 - P.coping) / 2, 0.025, P.z1 - P.coping - P.z0, 0, { col: k3(0.16) });
  if (M.fissuras) {
    const nx = Math.round((P.x1 - P.x0) / 2), lajes = grelha(nx, 2, 5, 47);
    lajes.forEach((fila, j) => fila.forEach((v, i) => {
      if (v === 4) return;
      const x = P.x0 + 1 + i * 2, z = P.z0 + 1.3 + j * 2.1 + (hash2(i, j) - 0.5) * 0.6;
      b.decal(M.fissuras, x, 0.005 + (i + j) * 0.0001, z, 1.6, 1.6, hash2(i * 7, j) * 6.28, { uv: [(v & 1) * 0.5, (v >> 1) * 0.5, (v & 1) * 0.5 + 0.5, (v >> 1) * 0.5 + 0.5] });
    }));
  }
  b.quad(M.platFace, V(P.x0, TR.bed, P.z1), V(P.x1 - P.x0, 0, 0), V(0, -TR.bed, 0), { tile: [2, 0.95], segU: 16, col: colAO(TR.bed, 0.95, 0.4) });

  // ---------- via (bitola ibérica, 1668 mm) ----------
  const RT = TR.bed + 0.18; // topo das travessas = base do carril
  // balastro com volume: banqueta elevada + taludes
  const BZ0 = TR.z - 1.75, BZ1 = TR.z + 1.75;
  b.quad(M.gravel, V(TR.x0, TR.bed + 0.1, BZ1), V(TR.x1 - TR.x0, 0, 0), V(0, 0, BZ0 - BZ1), { tile: 1.2, segU: 200, segV: 3, col: colVar(0.3, 1.0) });
  b.quad(M.gravel, V(TR.x0, TR.bed - 0.02, BZ1 + 0.45), V(TR.x1 - TR.x0, 0, 0), V(0, 0.12, -0.45), { tile: 1.2, segU: 200, col: colVar(0.3, 0.8) });
  b.quad(M.gravel, V(TR.x1, TR.bed - 0.02, BZ0 - 0.45), V(TR.x0 - TR.x1, 0, 0), V(0, 0.12, 0.45), { tile: 1.2, segU: 200, col: colVar(0.3, 0.75) });
  // travessas: betão (a maioria) e madeira velha misturadas, com fixações
  for (let x = TR.x0; x <= TR.x1; x += 0.6) {
    const h = hash2(Math.round(x * 10), 3), j = (h - 0.5) * 0.05;
    const wood = h > 0.72 || Math.abs(x) > 40;
    if (wood) {
      b.box(M.sleeper, 2.6, 0.08, 0.24, { m: T(x, TR.bed + 0.1, TR.z + j, Math.PI / 2 + j * 0.4), uvBox: true, skip: 'b', col: colVar(0.3, 0.85) });
      for (const rz of [-1, 1]) b.box(M.metalDark, 0.2, 0.015, 0.34, { m: T(x, RT - 0.01, TR.z + (rz * TR.gauge) / 2), col: k3(0.7) });
    } else {
      b.tbox(M.sleeperC, 0.26, 2.6, 0.22, 2.56, 0.08, { m: T(x, TR.bed + 0.1, TR.z + j, j * 0.4), skip: 'b', col: colVar(0.2, 1) });
      if (Math.abs(x) < 34) for (const rz of [-1, 1]) for (const sd of [-1, 1]) b.box(M.metalDark, 0.05, 0.04, 0.07, { m: T(x, RT - 0.01, TR.z + (rz * TR.gauge) / 2 + sd * 0.09), col: [0.75, 0.6, 0.45] });
    }
  }
  // pedras soltas por cima do balastro
  const RR = rng(4413);
  for (let i = 0; i < 900; i++) {
    const x = -34 + RR() * 68, z = BZ0 - 0.2 + RR() * (BZ1 - BZ0 + 0.4), s = 0.04 + RR() * 0.07, k = 0.55 + RR() * 0.6;
    b.box(M.plain, s, s * 0.7, s * (0.8 + RR() * 0.5), { m: T(x, TR.bed + 0.1 - s * 0.2, z, RR() * 3, (RR() - 0.5) * 0.8, (RR() - 0.5) * 0.8), skip: 'b', col: RR() < 0.15 ? [k * 0.42, k * 0.3, k * 0.22] : [k * 0.33, k * 0.32, k * 0.3] });
  }
  // carris com perfil (patim, alma, boleto), juntas a cada 18 m com talas e parafusos
  for (const sgn of [-1, 1]) {
    const z = TR.z + (sgn * TR.gauge) / 2;
    for (let x0 = TR.x0; x0 < TR.x1; x0 += 18) {
      const L = 17.99, cx = x0 + L / 2;
      b.box(M.rail, L, 0.015, 0.14, { m: T(cx, RT, z), tile: [1, 0.15], seg: 2, skip: 'b' });
      b.box(M.rail, L, 0.1, 0.018, { m: T(cx, RT + 0.015, z), tile: [1, 0.1], seg: 2, skip: 'tb' });
      b.box(M.rail, L, 0.045, 0.072, { m: T(cx, RT + 0.115, z), tile: [1, 0.15], seg: 2, skip: 'b', faceMat: { t: M.railTop } });
      if (Math.abs(x0) < 45) {
        for (const sd of [-1, 1]) {
          b.box(M.metalDark, 0.6, 0.075, 0.014, { m: T(x0, RT + 0.025, z + sd * 0.016), col: [0.8, 0.55, 0.4] });
          for (const bx of [-0.22, -0.08, 0.08, 0.22]) b.cyl(M.metalDark, 0.014, 0.025, { m: T(x0 + bx, RT + 0.062, z + sd * 0.023, 0, (Math.PI / 2) * sd), seg: 6, col: k3(0.6) });
        }
        for (let r = 0; r < 3; r++) b.decal(M.stain, x0 + (RR() - 0.5) * 6, TR.bed + 0.105 + r * 0.0005, z + (RR() - 0.5) * 0.5, 1.2 + RR() * 2, 0.3 + RR() * 0.3, RR() * 0.2, { col: [0.7, 0.36, 0.18] });
      }
    }
  }
  // caixa de agulha e alavanca de manobra (poente)
  b.box(M.metal, 0.62, 0.34, 0.42, { m: T(-24, TR.bed + 0.1, TR.z + 1.75), tile: 0.5, col: k3(0.9) });
  b.box(M.metalDark, 0.04, 0.04, 0.9, { m: T(-24, TR.bed + 0.24, TR.z + 1.15) });
  b.box(M.wood, 0.5, 0.25, 0.35, { m: T(-25.4, TR.bed + 0.1, TR.z + 2.3), tile: 0.5 });
  b.cyl(M.metalDark, 0.025, 1.1, { m: T(-25.4, TR.bed + 0.35, TR.z + 2.3, 0, 0.5, 0), seg: 5 });
  b.box(M.plain, 0.18, 0.16, 0.16, { m: T(-25.4, TR.bed + 0.35, TR.z + 2.0), col: [0.85, 0.85, 0.82] });
  // marco quilométrico
  b.box(M.kmPost, 0.18, 0.65, 0.14, { m: T(13.6, TR.bed + 0.05, TR.z + 2.55, -0.05), faceUv: { f: [0, 0, 1, 1] }, col: k3(0.95), group: 'x:marco' });

  // ---------- muro do fundo e grades ----------
  const W = S.wall;
  wbox(b, M.wallLow, W.x0, W.x1, 0, W.h, -4.3, -4.0, { tile: [2, 2], seg: 1, skip: 'b', col: colAO(0, 1.4, 0.55) });
  wbox(b, M.concrete, W.x0 - 0.04, W.x1 + 0.04, W.h, W.h + 0.08, -4.34, -3.96, { tile: 2, col: k3(0.8) });
  const wz = -3.993;
  b.vdecal(M.graf4, -5.3, 0.95, wz, 1.7, 0.42);
  b.vdecal(M.graf5, -2.05, 0.97, wz, 1.5, 0.38);
  b.vdecal(M.tags, 1.4, 0.3, wz, 0.9, 0.45);
  b.vdecal(M.tags, -6.4, 1.1, wz, 0.7, 0.35);
  // cartazes dos anos 80 (estacao.js), gastos e sobrepostos
  const cartaz = (k, x, y, z, w, ry = 0, opt = {}) => b.vdecal(M.cartazes, x, y, z, w, w * 1.44, ry, { ...opt, uv: CARTAZ_UV[k] });
  cartaz(0, 0.6, 0.78, wz + 0.002, 0.5);
  cartaz(5, -4.0, 0.95, wz + 0.002, 0.48);
  cartaz(7, 1.32, 0.86, wz + 0.003, 0.46, 0.04);
  cartaz(2, -6.62, 0.8, wz + 0.002, 0.42);
  b.vdecal(M.stain, -0.6, 0.0, wz + 0.001, 0.9, 0.7, 0, { col: k3(0.6) });
  const railing = (x0, x1) => {
    for (let x = x0; x <= x1 + 0.01; x += 1.5) b.box(M.metal, 0.05, 1.1, 0.05, { m: T(x, 0, -4.12), tile: 0.5 });
    for (const y of [0.5, 1.05]) b.box(M.metal, x1 - x0, 0.05, 0.04, { m: T((x0 + x1) / 2, y, -4.12), tile: [1, 0.2], seg: 3 });
  };
  railing(P.x0, W.x0);
  railing(BD.x1, P.x1);

  // ---------- bilheteira ----------
  const t = BD.t, fz0 = BD.z1 - t, fz1 = BD.z1, h = BD.h;
  const wInt = (side) => ({ [side]: M.wallInt });
  const wo = (y0) => ({ tile: [3, 3], seg: 1, uvOff: [0, y0 / 3], col: colAO(0, 1.0, 0.6, 0.1) });
  const [d0, d1] = BD.door, [w0, w1] = BD.win;
  const fac = { group: 'facade' };
  wbox(b, M.wallExt, BD.x0, d0, 0, h, fz0, fz1, { ...wo(0), ...fac, faceMat: wInt('k') });
  wbox(b, M.wallExt, d0, d1, 2.25, h, fz0, fz1, { ...wo(2.25), ...fac, faceMat: wInt('k') });
  wbox(b, M.wallExt, d1, w0, 0, h, fz0, fz1, { ...wo(0), ...fac, faceMat: wInt('k') });
  wbox(b, M.wallExt, w0, w1, 0, 1.0, fz0, fz1, { ...wo(0), ...fac, faceMat: wInt('k') });
  wbox(b, M.wallExt, w0, w1, 2.0, h, fz0, fz1, { ...wo(2.0), ...fac, faceMat: wInt('k') });
  wbox(b, M.wallExt, w1, BD.x1, 0, h, fz0, fz1, { ...wo(0), ...fac, faceMat: wInt('k') });
  wbox(b, M.wallExt, BD.x0, BD.x0 + t, 0, h, BD.z0, fz0, { ...wo(0), ...fac, faceMat: wInt('r') });
  wbox(b, M.wallExt, BD.x1 - t, BD.x1, 0, h, BD.z0, fz0, { ...wo(0), ...fac, faceMat: wInt('l') });
  wbox(b, M.wallExt, BD.x0 + t, BD.x1 - t, 0, h, BD.z0, BD.z0 + t, { ...wo(0), faceMat: wInt('f') });
  // azulejo (rodapé alto) na fachada
  for (const [xa, xb] of [[BD.x0, d0], [d1, w0], [w0, w1], [w1, BD.x1]]) {
    const top = xa === w0 ? 1.0 : 1.1;
    wbox(b, M.azulejo, xa, xb, 0, top, fz1, fz1 + 0.02, { tile: [1.12, 0.56], uvOff: [xa / 1.12, 0], skip: 'bk', ...fac, col: colAO(0, 0.5, 0.65, 0.08) });
    wbox(b, M.metal, xa, xb, top, top + 0.05, fz1, fz1 + 0.035, { tile: 1, ...fac });
  }
  b.vdecal(M.azPanel, (w0 + w1) / 2, 2.15, fz1 + 0.005, 1.6, 0.4, 0, fac);
  // P5: tinta a cair, sujidade, humidade e manchas por cima da fotografia (estacao.js; mais podre na V4)
  if (M.fachada) b.vdecal(M.fachada, (BD.x0 + BD.x1) / 2, 0, fz1 + 0.025, BD.x1 - BD.x0, h, 0, fac);
  // janela da bilheteira com grade
  b.quad(M.glassLit, V(w0, 1.0, fz0 + 0.1), V(w1 - w0, 0, 0), V(0, 1.0, 0), { uv: [0, 0, 1, 1], ...fac });
  b.quad(M.bars, V(w0, 1.0, fz1 + 0.015), V(w1 - w0, 0, 0), V(0, 1.0, 0), { uv: [0, 0, 2, 1], ...fac });
  wbox(b, M.concrete, w0 - 0.08, w1 + 0.08, 0.96, 1.02, fz1, fz1 + 0.12, { tile: 1, ...fac });
  // porta aberta para dentro
  b.box(M.door, 1.05, 2.2, 0.05, { m: T(d0 - 0.09, 0, fz0 - 0.52, 1.75), faceUv: { f: [0, 0, 1, 1], k: [0, 0, 1, 1] }, col: k3(0.85) });
  wbox(b, M.metalDark, d0 - 0.06, d0, 0, 2.3, fz1, fz1 + 0.04, fac);
  wbox(b, M.metalDark, d1, d1 + 0.06, 0, 2.3, fz1, fz1 + 0.04, fac);
  wbox(b, M.metalDark, d0 - 0.06, d1 + 0.06, 2.25, 2.31, fz1, fz1 + 0.04, fac);
  wbox(b, M.concrete, d0 - 0.1, d1 + 0.1, 0, 0.05, fz1 - 0.2, fz1 + 0.25, { tile: 1, col: k3(0.8) });
  // horário e cartaz na fachada
  wbox(b, M.wood, 8.15, 9.15, 1.2, 2.1, fz1, fz1 + 0.04, { tile: 1, ...fac });
  b.vdecal(M.horario, 8.65, 1.25, fz1 + 0.045, 0.9, 0.8, 0, fac);
  cartaz(4, 5.35, 1.08, fz1 + 0.03, 0.44, 0, fac);
  cartaz(3, 3.38, 1.24, fz1 + 0.03, 0.38, 0, fac);
  b.vdecal(M.tags, 3.35, 0.35, fz1 + 0.025, 0.5, 0.3, 0, fac);
  // caleira, tubo, candeeiro de parede
  // P5: alpendre de telha sobre a frente da bilheteira, com tabeira e caleira; as mãos-francesas são modelos
  // (estacao.js). Corta-se com o telhado quando tapa o Nuno (main.js, corte do edifício).
  const az0 = BD.x0 - 0.25, az1 = BD.x1 + 0.25, aZ = fz1 + 1.3;
  b.quad(M.roof, V(az1, 2.98, fz1), V(az0 - az1, 0, 0), V(0, -0.28, aZ - fz1), { tile: 1, seg: 0.8, group: 'roof', double: true, col: colVar(0.2, 0.72) });
  wbox(b, M.wood, az0, az1, 2.56, 2.72, aZ - 0.05, aZ, { tile: 1, group: 'roof', col: k3(0.55) });
  wbox(b, M.metalDark, az0, az1, 2.62, 2.72, aZ, aZ + 0.1, { tile: 1, group: 'roof' });
  out.alpendre = { x0: az0, x1: az1, z: aZ };
  b.cyl(M.metalDark, 0.05, 2.95, { m: T(BD.x1 + 0.1, 0, fz1 + 0.18), seg: 5, group: 'facade' });
  // telhado de duas águas
  const ex0 = BD.x0 - 0.2, ex1 = BD.x1 + 0.2, ez1 = BD.z1 + 0.2, ez0 = BD.z0 - 0.2, rz = (BD.z0 + BD.z1) / 2;
  const roofCol = (p) => k3(vary(p, 0.2) * (0.55 + 0.45 * Math.min(1, (p.y - h) / 0.6)));
  b.quad(M.roof, V(ex0, h, ez1), V(ex1 - ex0, 0, 0), V(0, BD.ridge - h, rz - ez1), { tile: 1, seg: 0.8, group: 'roof', col: roofCol });
  b.quad(M.roof, V(ex1, h, ez0), V(ex0 - ex1, 0, 0), V(0, BD.ridge - h, rz - ez0), { tile: 1, seg: 0.8, group: 'roof', col: roofCol });
  wbox(b, M.roof, ex0, ex1, BD.ridge - 0.06, BD.ridge + 0.08, rz - 0.12, rz + 0.12, { tile: 1, group: 'roof', col: k3(0.7) });
  b.tri(M.wallExt, V(BD.x0, h, BD.z0), V(BD.x0, h, BD.z1), V(BD.x0, BD.ridge, rz), { uv: [[0, 0.95], [1.5, 0.95], [0.75, 1.4]], group: 'roof', col: k3(0.8) });
  b.tri(M.wallExt, V(BD.x1, h, BD.z1), V(BD.x1, h, BD.z0), V(BD.x1, BD.ridge, rz), { uv: [[0, 0.95], [1.5, 0.95], [0.75, 1.4]], group: 'roof', col: k3(0.8) });
  // chaminé
  wbox(b, M.wallExt, 8.2, 8.7, 3.3, 4.6, -7.4, -6.9, { tile: [3, 3], group: 'roof', col: colAO(3.3, 1.0, 0.6) });

  // ---------- interior ----------
  b.plane(M.floorTile, BD.x0 + t, BD.z0 + t, BD.x1 - t, fz0, 0.012, { tile: 1.2, seg: 0.6, col: (p) => k3(vary(p, 0.2) * (p.x < 3.5 || p.z < -8.0 ? 0.6 : 0.9)) });
  wbox(b, M.woodRaw, 5.6, 9.3, 0, 1.0, -5.0, fz0, { tile: 1, col: colAO(0, 0.8, 0.5) });
  wbox(b, M.wood, 5.55, 9.3, 1.0, 1.05, -5.05, fz0, { tile: 1 });
  wbox(b, M.woodRaw, 8.3, 8.8, 0.6, 0.85, -5.02, -5.0, { tile: 0.5, col: k3(0.7) }); // gaveta
  wbox(b, M.key, 8.5, 8.6, 0.7, 0.74, -5.05, -5.02);
  // (as peças com grupo 'x:…' são trocadas pelos modelos de assets/modelos/estacao/, estacao.js)
  const gx = (n) => ({ group: 'x:' + n });
  wbox(b, M.metalDark, 6.25, 6.5, 1.05, 1.12, -4.75, -4.5, { col: k3(0.5), ...gx('telefone') }); // telefone
  wbox(b, M.metalDark, 6.22, 6.53, 1.12, 1.17, -4.7, -4.62, { col: k3(0.4), ...gx('telefone') });
  wbox(b, M.metalDark, 8.55, 9.3, 0, 0.95, -8.3, -7.55, { tile: 0.8, col: colAO(0, 0.6, 0.6), ...gx('cofre') }); // cofre
  b.cyl(M.metal, 0.07, 0.03, { m: T(8.92, 0.55, -7.55, 0, Math.PI / 2), seg: 8, ...gx('cofre') });
  wbox(b, M.woodRaw, 5.3, 7.1, 0.72, 0.78, -8.3, -7.45, { tile: 1, ...gx('secretaria') }); // secretária
  for (const [x, z] of [[5.35, -8.25], [7.05, -8.25], [5.35, -7.5], [7.05, -7.5]]) wbox(b, M.woodRaw, x - 0.03, x + 0.03, 0, 0.72, z - 0.03, z + 0.03, gx('secretaria'));
  wbox(b, M.metalDark, 5.6, 6.0, 0.78, 0.9, -8.2, -7.9, { col: k3(0.6), ...gx('secretaria') });
  // televisor de tubo em cima da secretária
  b.box(M.tvBody, 0.5, 0.42, 0.42, { m: T(6.62, 0.78, -7.92), tile: 0.5, col: k3(0.8), ...gx('tv') });
  b.box(M.tvBody, 0.34, 0.3, 0.12, { m: T(6.62, 0.84, -8.18), tile: 0.5, col: k3(0.6), ...gx('tv') });
  b.vdecal(M.tvScreen, 6.6, 0.84, -7.705, 0.36, 0.28, 0, gx('tv'));
  wbox(b, M.metalDark, 6.78, 6.82, 0.86, 0.88, -7.71, -7.7, { col: [0.8, 0.2, 0.15], ...gx('tv') });
  b.decal(M.paper, 6.5, 0.785, -7.8, 0.3, 0.22, 0.3, gx('secretaria'));
  b.decal(M.paper, 6.7, 0.79, -7.7, 0.25, 0.2, -0.5, gx('secretaria'));
  wbox(b, M.woodRaw, 6.0, 6.4, 0.44, 0.48, -7.15, -6.75, gx('cadeira')); // cadeira
  wbox(b, M.woodRaw, 6.0, 6.4, 0.48, 0.95, -7.17, -7.12, gx('cadeira'));
  for (const [x, z] of [[6.03, -7.12], [6.37, -7.12], [6.03, -6.78], [6.37, -6.78]]) wbox(b, M.woodRaw, x - 0.02, x + 0.02, 0, 0.44, z - 0.02, z + 0.02, gx('cadeira'));
  wbox(b, M.metal, 3.2, 3.8, 0, 1.3, -8.3, -7.65, { tile: 0.7, col: colAO(0, 0.7, 0.6), ...gx('arquivo') }); // arquivo
  for (const y of [0.35, 0.75, 1.1]) wbox(b, M.metalDark, 3.35, 3.65, y, y + 0.04, -7.65, -7.63, gx('arquivo'));
  wbox(b, M.wood, 3.2, 3.62, 0.42, 0.47, -7.0, -5.3, { tile: 1 }); // banco interior
  wbox(b, M.woodRaw, 3.2, 3.25, 0.47, 0.95, -7.0, -5.3, { tile: 1 });
  b.vdecal(M.calendar, 4.6, 1.4, BD.z0 + t + 0.005, 0.42, 0.63);
  cartaz(6, 7.8, 1.3, BD.z0 + t + 0.005, 0.46);
  cartaz(1, 8.95, 1.15, BD.z0 + t + 0.006, 0.4);
  b.decal(M.paper, 4.6, 0.02, -5.6, 0.3, 0.3, 1.1);
  b.decal(M.stain, 7.5, 0.016, -6.3, 1.0, 0.8, 0.4, { col: k3(0.7) });
  wbox(b, M.plain, 6.29, 6.31, 2.75, h, -6.31, -6.29, { col: k3(0.1) }); // fio
  const bulb = new Builder();
  const bulbMat = cloneMat(M.lampOn);
  bulbMat.uniforms.uEmissive.value.setHex(0xffc070);
  bulb.box(bulbMat, 0.1, 0.12, 0.1, { m: T(6.3, 2.63, -6.3) });
  const bulbMesh = bulb.mesh();
  scene.add(bulbMesh);
  out.interiorBulb = bulbMat;

  // ---------- banco, sinal-saimão ----------
  const BN = S.bench;
  for (const x of [BN.x0 + 0.15, BN.x1 - 0.15]) {
    wbox(b, M.metalDark, x - 0.03, x + 0.03, 0, 0.45, -3.95, -3.4, { col: k3(0.7) });
    wbox(b, M.metalDark, x - 0.03, x + 0.03, 0.45, 0.98, -3.95, -3.88, { col: k3(0.7) });
    wbox(b, M.metalDark, x - 0.04, x + 0.04, 0.62, 0.66, -3.88, -3.4);
  }
  for (let i = 0; i < 4; i++) wbox(b, M.wood, BN.x0, BN.x1, 0.42, 0.46, -3.9 + i * 0.13, -3.8 + i * 0.13, { tile: [1, 0.1], col: colVar(0.2) });
  for (let i = 0; i < 3; i++) wbox(b, M.wood, BN.x0, BN.x1, 0.55 + i * 0.14, 0.65 + i * 0.14, -3.93, -3.89, { tile: [1, 0.1], col: colVar(0.2) });
  b.vdecal(M.sigil, -0.95, 0.555, -3.887, 0.24, 0.24);

  // ---------- caixote do lixo ----------
  const BI = S.bin;
  b.cyl(M.metal, 0.25, 0.78, { m: T(BI.x, 0, BI.z), seg: 8, tile: 0.8, top: false, col: colAO(0, 0.6, 0.6) });
  b.cyl(M.metalDark, 0.27, 0.05, { m: T(BI.x, 0.78, BI.z), seg: 8, top: false });
  b.cyl(M.plain, 0.23, 0.01, { m: T(BI.x, 0.7, BI.z), seg: 8, col: k3(0.08) });
  b.decal(M.paper, BI.x + 0.05, 0.75, BI.z, 0.2, 0.18, 0.6, { double: true });
  b.decal(M.newspaper, BI.x - 0.04, 0.77, BI.z + 0.05, 0.25, 0.2, 2.2, { double: true });

  // ---------- letreiro SANTA LUZIA ----------
  const SG = S.sign;
  for (const x of [SG.x - 1.35, SG.x + 1.35]) b.cyl(M.metalDark, 0.05, 2.5, { m: T(x, 0, SG.z), seg: 5, tile: 1 });
  b.box(M.metalDark, 3.0, 0.6, 0.05, { m: T(SG.x, 1.82, SG.z + 0.06), faceMat: { f: M.signSantaLuzia }, faceUv: { f: [0, 0, 1, 1] } });

  // ---------- poça ----------
  const PD = S.puddle;
  b.decal(M.puddle, PD.x, 0.006, PD.z, 1.7, 0.85, 0.15);

  // ---------- carrinho de bagagem ----------
  const TL = S.trolley;
  const tm = (x, y, z) => T(TL.x + x, y, TL.z + z, 0.08);
  b.box(M.woodRaw, 1.6, 0.06, 1.05, { m: tm(0, 0.42, 0), tile: 1 });
  b.box(M.metalDark, 1.64, 0.08, 1.1, { m: tm(0, 0.34, 0), tile: 1, skip: 'tb' });
  for (const [x, z] of [[-0.6, -0.5], [0.6, -0.5], [-0.6, 0.5], [0.6, 0.5]]) b.cyl(M.metalDark, 0.16, 0.06, { m: T(TL.x + x, 0.16, TL.z + z, 0.08, 0, Math.PI / 2), seg: 7 });
  b.box(M.metalDark, 0.04, 0.6, 1.0, { m: tm(-0.82, 0.42, 0) });
  b.box(M.woodRaw, 0.6, 0.4, 0.45, { m: tm(-0.25, 0.48, -0.2), tile: 0.5 });
  b.box(M.woodRaw, 0.45, 0.3, 0.4, { m: tm(0.35, 0.48, 0.15, 0.3), tile: 0.5 });

  // ---------- sinal mecânico (semáforo) ao fundo ----------
  const SN = S.signal;
  b.box(M.metalDark, 0.14, SN.y + 0.9 - TR.bed, 0.14, { m: T(SN.x, TR.bed, SN.z), tile: 0.5 });
  for (let y = TR.bed + 0.4; y < SN.y - 0.2; y += 0.35) b.box(M.metalDark, 0.3, 0.025, 0.025, { m: T(SN.x, y, SN.z + 0.12) });
  b.box(M.metalDark, 0.05, SN.y - TR.bed, 0.05, { m: T(SN.x - 0.15, TR.bed, SN.z + 0.12) });
  b.box(M.metalDark, 0.05, SN.y - TR.bed, 0.05, { m: T(SN.x + 0.15, TR.bed, SN.z + 0.12) });
  b.box(M.semArm, 1.15, 0.16, 0.035, { m: T(SN.x - 0.62, SN.y + 0.45, SN.z + 0.1), faceUv: { f: [0, 0, 1, 1], k: [0, 0, 1, 1] } });
  b.box(M.metalDark, 0.34, 0.26, 0.04, { m: T(SN.x + 0.05, SN.y - 0.12, SN.z + 0.1) });
  b.box(M.metalDark, 0.22, 0.22, 0.2, { m: T(SN.x + 0.05, SN.y - 0.1, SN.z - 0.1) });
  b.cyl(M.metalDark, 0.08, 0.12, { m: T(SN.x, SN.y + 0.9, SN.z), seg: 6, r1: 0.02 });

  // ---------- postes telegráficos, vedação, árvores ----------
  // (do lado da câmara: somem com o Nuno dentro do comboio, B07)
  const lc = { group: 'ladoCamara' };
  for (let x = -60; x <= 60; x += 15) {
    b.cyl(M.bark, 0.11, 7, { m: T(x, -0.6, 10.5, 0, (hash2(x, 1) - 0.5) * 0.05), seg: 5, r1: 0.08, ...lc });
    b.box(M.woodRaw, 1.5, 0.1, 0.1, { m: T(x, 6.3, 10.5), ...lc });
  }
  for (const dz of [-0.6, 0, 0.6]) b.box(M.plain, 120, 0.02, 0.02, { m: T(0, 6.42, 10.5 + dz), col: k3(0.15), ...lc });
  for (let x = -60; x <= 60; x += 2.5) b.box(M.woodRaw, 0.08, 1.1, 0.08, { m: T(x, -0.6, 8.8, hash2(x * 10, 2)), col: colVar(0.3, 0.8), group: 'x:vedacao' });
  for (const y of [0.3, 0.8]) b.box(M.plain, 120, 0.015, 0.015, { m: T(0, -0.6 + y, 8.8), col: k3(0.25), group: 'x:vedacao' });
  S.trees.forEach(([x, z], i) => {
    const r = rng(i * 17 + 5);
    const y0 = z > 7 ? -0.6 : -0.02;
    const hT = 3.2 + r() * 2.5;
    const lean = (r() - 0.5) * 0.2;
    b.tbox(M.bark, 0.36, 0.36, 0.16, 0.16, hT, { m: T(x, y0, z, r() * 3, lean, 0), skip: 'b', group: 'x:arvores' });
    const nb = 5 + Math.floor(r() * 4);
    for (let k = 0; k < nb; k++) {
      const y = y0 + hT * (0.45 + r() * 0.5), a = r() * 6.28, L = 1.2 + r() * 1.8;
      b.tbox(M.bark, 0.1, 0.1, 0.03, 0.03, L, { m: T(x, y, z, a, 0.5 + r() * 0.6, 0), skip: 'b', group: 'x:arvores' });
    }
  });

  // ---------- estrada de terra ----------
  const road = S.road, RW = S.roadWidth;
  const pts = [];
  for (let i = 0; i < road.length - 1; i++) {
    const [ax, az] = road[i], [bx, bz] = road[i + 1];
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5);
    for (let k = 0; k < n; k++) pts.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
  }
  pts.push(road[road.length - 1]);
  let vAcc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i], p1 = pts[i + 1];
    const dir = (j) => {
      const a = pts[Math.max(0, j - 1)], c = pts[Math.min(pts.length - 1, j + 1)];
      const dx = c[0] - a[0], dz = c[1] - a[1], L = Math.hypot(dx, dz);
      return [-dz / L, dx / L];
    };
    const n0 = dir(i), n1 = dir(i + 1);
    const L = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const hw = RW / 2;
    b.quad4(M.dirt,
      V(p0[0] - n0[0] * hw, 0.004, p0[1] - n0[1] * hw), V(p0[0] + n0[0] * hw, 0.004, p0[1] + n0[1] * hw),
      V(p1[0] + n1[0] * hw, 0.004, p1[1] + n1[1] * hw), V(p1[0] - n1[0] * hw, 0.004, p1[1] - n1[1] * hw),
      { uv: [0, vAcc / 3, 1, (vAcc + L) / 3], segU: 3, col: colVar(0.25, 0.9) });
    vAcc += L;
  }
  // placa de estrada no início da corrida (vista no primeiro plano da abertura)
  {
    const sx = -18.6, sz = -65.6, ry = -2.2;
    b.cyl(M.metalDark, 0.04, 2.1, { m: T(sx, -0.02, sz), seg: 5 });
    b.box(M.metalDark, 1.9, 0.62, 0.03, { m: T(sx + Math.sin(ry) * 0.06, 1.45, sz + Math.cos(ry) * 0.06, ry) /* à frente do poste */, faceMat: { f: M.roadSign }, faceUv: { f: [0, 0, 1, 1] } });
    b.box(M.wallLow, 0.2, 0.45, 0.14, { m: T(-17.3, -0.02, -68.2, 0.4), tile: 0.5 }); // marco da estrada
  }
  b.decal(M.puddle, -21.6, 0.01, -4.9, 1.2, 0.6, 0.7);
  b.decal(M.puddle, -26.2, 0.01, -12.8, 0.9, 0.5, 1.2);
  // marco à beira da estrada
  b.box(M.wallLow, 0.25, 0.5, 0.15, { m: T(-21.0, 0, -7.4, 0.6), tile: 0.5 });

  // ---------- ervas, folhas, papéis, beatas, manchas ----------
  // erva seca de novembro: quatro variantes num atlas (estacao.js), nunca a mesma duas vezes seguidas
  const ervaV = sequencia(256, 4, 11);
  let ervaI = 0;
  const tuft = (x, y, z, s = 1) => {
    const a = R() * 3, q = ervaV[ervaI++ % ervaV.length], u0 = (q & 1) * 0.5, v0 = (q >> 1) * 0.5, hq = q === 3 ? 0.32 : 0.44;
    for (const da of [0, Math.PI / 2]) {
      const ca = Math.cos(a + da) * 0.22 * s, sa = Math.sin(a + da) * 0.22 * s;
      b.quad(M.weeds, V(x - ca, y, z - sa), V(ca * 2, 0, sa * 2), V(0, hq * s, 0), { uv: [u0, v0, u0 + 0.5, v0 + 0.5], col: colVar(0.25) });
    }
  };
  for (let i = 0; i < 26; i++) tuft(W.x0 + R() * (W.x1 - W.x0), 0, -3.97, 0.6 + R() * 0.6);
  for (let i = 0; i < 20; i++) tuft(P.x0 + R() * 32, TR.bed, P.z1 + 0.15 + R() * 0.2, 0.8 + R() * 0.7);
  for (let i = 0; i < 34; i++) tuft(-50 + R() * 100, TR.bed, TR.z + (R() - 0.5) * 4.6, 0.5 + R() * 0.6);
  for (let i = 0; i < 18; i++) tuft(P.x0 + R() * 32, 0, P.z1 - 0.48 + R() * 0.05, 0.4 + R() * 0.4);
  for (let i = 0; i < 30; i++) {
    const k = Math.floor(R() * (pts.length - 1)), side = R() < 0.5 ? -1 : 1;
    const p = pts[k], q = pts[k + 1];
    const dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
    tuft(p[0] + (-dz / L) * side * (RW / 2 + 0.1), 0, p[1] + (dx / L) * side * (RW / 2 + 0.1), 0.8 + R() * 0.8);
  }
  for (let i = 0; i < 40; i++) b.decal(M.leaf, P.x0 + R() * 34 - 2, 0.007 + i * 0.0001, P.z0 + R() * 5, 0.14, 0.14, R() * 6);
  for (let i = 0; i < 10; i++) b.decal(M.paper, P.x0 + R() * 32, 0.008 + i * 0.0001, P.z0 + 0.3 + R() * 4.5, 0.22, 0.2, R() * 6);
  b.decal(M.newspaper, 2.2, 0.01, -2.6, 0.5, 0.4, 0.9);
  b.decal(M.newspaper, -2.6, 0.012, -2.67, 0.52, 0.4, 2.7); // o jornal de 1983 (objects.js 'jornal'): fica no chão em todas as voltas (C04)
  for (let i = 0; i < 14; i++) b.decal(M.stain, P.x0 + R() * 32, 0.005 + i * 0.0001, P.z0 + 0.4 + R() * 4.4, 0.6 + R() * 1.2, 0.5 + R() * 0.8, R() * 6, { col: k3(0.5) });
  for (let i = 0; i < 34; i++) {
    const near = i < 20;
    const x = near ? -4 + R() * 5.5 : P.x0 + R() * 32;
    const z = near ? -3.2 + R() * 1.5 : P.z0 + 0.3 + R() * 4.6;
    const a = R() * 6;
    b.box(M.plain, 0.075, 0.018, 0.018, { m: T(x, 0, z, a), col: [0.78, 0.76, 0.7] });
    b.box(M.plain, 0.02, 0.019, 0.019, { m: T(x + Math.cos(a) * 0.045, 0, z - Math.sin(a) * 0.045, a), col: [0.6, 0.34, 0.16] });
  }
  b.cyl(M.metal, 0.033, 0.1, { m: T(-6.2, 0.035, -2.9, 0.7, 0, Math.PI / 2), seg: 6, col: [1.3, 0.6, 0.5] });

  // ---------- fundir ----------
  const meshes = b.build(scene);
  out.cut = {
    box: new THREE.Box3(V(BD.x0 - 0.3, 0, BD.z0 - 0.3), V(BD.x1 + 0.3, BD.ridge + 0.4, BD.z1 + 0.3)),
    interior: [BD.x0, BD.z0, BD.x1, BD.z1],
    roof: [], facade: [], alpha: { roof: 1, facade: 1 },
  };
  out.troca = {}; out.ladoCamara = [];
  for (const m of meshes) {
    const g = m.userData.group;
    if (g === 'roof' || g === 'facade') { m.material = cloneMat(m.material); out.cut[g].push(m.material); }
    else if (g && g.startsWith('x:')) (out.troca[g.slice(2)] ||= []).push(m);
    else if (g === 'ladoCamara') out.ladoCamara.push(m);
  }
  // B01: corte por planos (como no comboio), sem transparência pontilhada. Fachada e paredes do lado: cortam-se acima de
  // uma altura que desce até 1,05 m; telhado e alpendre: corte em z que desliza do beiral até à parede (ou tudo, dentro)
  const mk = () => ({ uClip: { value: new THREE.Vector4(1e9, 0, 1e9, 0) }, uClipX: { value: new THREE.Vector2(BD.x0 - 0.5, BD.x1 + 0.5) } });
  out.cut.clipFac = mk(); out.cut.clipRoof = mk();
  out.cut.ligar = (mat, g) => { const C = g === 'roof' ? out.cut.clipRoof : out.cut.clipFac; mat.uniforms.uClip = C.uClip; mat.uniforms.uClipX = C.uClipX; };
  out.cut.alpendre = new THREE.Box3(V(out.alpendre.x0, 2.4, BD.z1 - 0.05), V(out.alpendre.x1, 3.1, out.alpendre.z + 0.1));
  out.cut.alpendreZ = out.alpendre.z;
  out.cut.k = 0; out.cut.zR = out.alpendre.z + 0.05;

  // ---------- candeeiros (dinâmicos) ----------
  for (const L of S.lamps) {
    const lb = new Builder();
    lb.box(M.concrete, 0.26, 0.3, 0.26, { m: T(L.x, 0, L.z), tile: 0.5 });
    lb.cyl(M.metal, 0.07, S.lampHeight - 0.05, { m: T(L.x, 0.3, L.z), seg: 6, tile: 0.5, r1: 0.05 });
    lb.build(scene);
    // armadura acesa (de cima vê-se o vidro difusor)
    const mat = cloneMat(M.lampOn);
    const hb = new Builder();
    hb.box(mat, 0.36, 0.08, 0.18, { m: T(L.x, S.lampHeight - 0.02, L.z) });
    const head = hb.mesh();
    scene.add(head);
    const glowMat = cloneMat(M.glow);
    const glow = quadMesh(glowMat, 2.2, 2.2);
    glow.position.set(L.x, S.lampHeight - 0.1, L.z);
    scene.add(glow);
    out.lamps.push({ def: L, mat, glow, glowMat });
  }
  // brilho do sinal vermelho
  const sg = quadMesh(M.glowRed, 1.4, 1.4);
  sg.position.set(SN.x, SN.y, SN.z + 0.15);
  scene.add(sg);
  out.signalGlow = sg;
  const lens = new Builder();
  lens.box(M.lampOn, 0.12, 0.12, 0.02, { m: T(SN.x, SN.y - 0.06, SN.z + 0.1) });
  const lensMesh = lens.mesh();
  lensMesh.material = cloneMat(M.lampOn);
  lensMesh.material.uniforms.uEmissive.value.setHex(0xff2010);
  scene.add(lensMesh);

  // ---------- candeeiro de estrada (poste de madeira, luz de sódio) ----------
  const RL = S.roadLamp;
  const rb = new Builder();
  rb.cyl(M.bark, 0.1, RL.y + 0.5, { m: T(RL.x - 1.1, 0, RL.z, 0, 0, 0.03), seg: 5, r1: 0.08 });
  rb.box(M.metalDark, 1.2, 0.05, 0.05, { m: T(RL.x - 0.5, RL.y + 0.15, RL.z) });
  rb.build(scene);
  const rlMat = cloneMat(M.lampOn);
  const rh = new Builder();
  rh.box(rlMat, 0.34, 0.08, 0.18, { m: T(RL.x, RL.y, RL.z) });
  scene.add(rh.mesh());
  const rlGlowMat = cloneMat(M.glow);
  const rlGlow = quadMesh(rlGlowMat, 2.4, 2.4);
  rlGlow.position.set(RL.x, RL.y - 0.1, RL.z);
  scene.add(rlGlow);
  out.roadLamp = { mat: rlMat, glow: rlGlow, glowMat: rlGlowMat };

  // ---------- relógio (ponteiros móveis) ----------
  const cb2 = new Builder();
  cb2.box(M.metalDark, 0.56, 0.56, 0.06, { m: T(5.5, 2.17, fz1 + 0.02), group: 'facade' });
  cb2.vdecal(M.clock, 5.5, 2.19, fz1 + 0.055, 0.52, 0.52);
  cb2.build(scene).forEach((m) => { m.material = cloneMat(m.material); out.cut.facade.push(m.material); });
  const handMat = cloneMat(M.plain);
  handMat.uniforms.uColor.value.setHex(0x151515);
  out.cut.facade.push(handMat);
  const mkHand = (len, w) => {
    const hb2 = new Builder();
    hb2.quad(handMat, V(-w / 2, -0.02, 0), V(w, 0, 0), V(0, len, 0), { uv: [0, 0, 1, 1] });
    const m = hb2.mesh();
    m.position.set(5.5, 2.45, fz1 + 0.06);
    scene.add(m);
    return m;
  };
  out.clock = { hour: mkHand(0.13, 0.035), minute: mkHand(0.2, 0.025) };
  for (const m of out.cut.roof) out.cut.ligar(m, 'roof');
  for (const m of out.cut.facade) out.cut.ligar(m, 'facade');
  return out;
}
