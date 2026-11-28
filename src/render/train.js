// Regional 4413: 3 carruagens + cabine, em corte (tejadilho e parede do lado da câmara desaparecem quando estás dentro).
// Coordenadas locais (ver src/data/train.js). O grupo move-se no mundo; as portas do lado da plataforma correm.
import * as THREE from 'three';
import { Builder, T, V } from './builder.js';
import { cloneMat } from './ps1.js';
import { hash2 } from '../logic/rng.js';

const k3 = (k) => [k, k, k];
const shade = (y0, h, min = 0.55) => (p) => k3(min + (1 - min) * Math.min(1, Math.max(0, (p.y - y0) / h)));

export function buildTrain(M, TR) {
  const group = new THREE.Group();
  const b = new Builder();
  const W2 = TR.width / 2, TOP = 2.9, WIN0 = 1.05, WIN1 = 2.05, DOORH = 2.3, Y0 = -0.3;
  const out = { group, doors: [], lights: [], seats: [], anchors: {}, cut: { roof: [], near: [], alpha: { roof: 1, near: 1 } } };
  const paintOpt = (y0) => ({ tile: [2, 3.2], uvOff: [0, (y0 - Y0) / 3.2], col: shade(Y0, 1.2, 0.6) });
  const wb = (mat, x0, x1, y0, y1, z0, z1, opt = {}) => b.box(mat, x1 - x0, y1 - y0, z1 - z0, { ...opt, m: T((x0 + x1) / 2, y0, (z0 + z1) / 2) });

  // uma parede lateral com janelas e aberturas de porta; side = -1 (plataforma) ou +1 (lado da câmara)
  function sideWall(c, side, doorsHere) {
    const z0 = side < 0 ? -W2 : W2 - 0.08, z1 = z0 + 0.08;
    const g = side > 0 ? { group: 'near' } : {};
    const fm = side < 0 ? { f: M.trainWall } : { k: M.trainWall }; // face interior
    const holes = doorsHere.map((d) => [d - TR.doorW / 2, d + TR.doorW / 2]).sort((a, b2) => a[0] - b2[0]);
    const spans = [];
    let a = c.x0;
    for (const [h0, h1] of holes) { spans.push([a, h0]); a = h1; }
    spans.push([a, c.x1]);
    for (const [s0, s1] of spans) {
      if (s1 - s0 < 0.05) continue;
      wb(M.trainPaint, s0, s1, Y0, WIN0, z0, z1, { ...paintOpt(Y0), ...g, faceMat: fm });
      wb(M.trainPaint, s0, s1, WIN1, TOP, z0, z1, { ...paintOpt(WIN1), ...g, faceMat: fm });
      // janelas e pilares
      const n = Math.max(1, Math.floor((s1 - s0 - 0.5) / 1.9));
      const step = (s1 - s0) / n;
      for (let i = 0; i <= n; i++) {
        const px = s0 + i * step;
        wb(M.trainPaint, Math.max(s0, px - 0.3), Math.min(s1, px + 0.3), WIN0, WIN1, z0, z1, { ...paintOpt(WIN0), ...g, faceMat: fm });
      }
      for (let i = 0; i < n; i++) {
        const xa = s0 + i * step + 0.3, xb = s0 + (i + 1) * step - 0.3;
        if (xb - xa > 0.2) b.quad(M.trainGlass, V(xa, WIN0, side < 0 ? z0 + 0.04 : z1 - 0.04), V(xb - xa, 0, 0), V(0, WIN1 - WIN0, 0), { uv: [0, 0, 1, 1], double: true, ...g });
      }
    }
    for (const [h0, h1] of holes) wb(M.trainPaint, h0, h1, DOORH, TOP, z0, z1, { ...paintOpt(DOORH), ...g, faceMat: fm });
  }
  function doorLeaves(dx, side) {
    const res = [];
    for (const s of [-1, 1]) {
      const lb = new Builder();
      const z = side < 0 ? -W2 - 0.03 : W2 + 0.03;
      lb.box(M.trainPaint, TR.doorW / 2 - 0.02, DOORH - 0.12, 0.05, { m: T(0, 0.12, z), ...paintOpt(0.12) });
      lb.quad(M.trainGlass, V(-0.16, 1.2, z + (side < 0 ? -0.03 : 0.03)), V(0.32, 0, 0), V(0, 0.75, 0), { uv: [0, 0, 1, 1], double: true });
      const m = lb.mesh();
      m.userData.base = dx + (s * TR.doorW) / 4;
      m.userData.s = s;
      m.position.x = m.userData.base;
      group.add(m);
      if (side > 0) m.traverse((o) => { o.userData.static = true; });
      res.push(m);
    }
    return res;
  }

  for (const c of TR.cars) {
    const doorsHere = c.cab ? [] : TR.doors.filter((d) => d > c.x0 && d < c.x1);
    // chão, chassis, rodados
    b.plane(M.trainFloor, c.x0, -W2, c.x1, W2, TR.floor, { tile: 1, seg: 1, col: (p) => k3(0.75 + 0.25 * (1 - Math.abs(p.z) / W2)) });
    wb(M.metalDark, c.x0 + 0.4, c.x1 - 0.4, -0.55, 0.1, -W2 + 0.15, W2 - 0.15, { tile: 1, col: k3(0.5) });
    for (const bx of [c.x0 + 2.4, c.x1 - 2.4]) {
      if (c.cab && bx < c.x0 + 3) continue;
      wb(M.metalDark, bx - 1.2, bx + 1.2, -0.6, -0.2, -1.1, 1.1, { tile: 1, col: k3(0.45) });
      for (const wx of [bx - 0.8, bx + 0.8]) for (const wz of [-0.834, 0.834]) b.cyl(M.metalDark, 0.45, 0.12, { m: T(wx, -0.16, wz - 0.06, 0, Math.PI / 2, 0), seg: 10, col: k3(0.6) });
    }
    sideWall(c, -1, doorsHere);
    sideWall(c, 1, doorsHere);
    // topos com passagem
    for (const [ex, face] of [[c.x0, 'r'], [c.x1 - 0.08, 'l']]) {
      if (c.cab && ex > c.x0) continue;
      const fm = { [face]: M.trainWall };
      wb(M.trainPaint, ex, ex + 0.08, Y0, TOP, -W2, -0.45, { ...paintOpt(Y0), faceMat: fm });
      wb(M.trainPaint, ex, ex + 0.08, Y0, TOP, 0.45, W2, { ...paintOpt(Y0), faceMat: fm, group: 'near' });
      wb(M.trainPaint, ex, ex + 0.08, 2.1, TOP, -0.45, 0.45, { ...paintOpt(2.1), faceMat: fm });
    }
    // tejadilho arqueado
    const rq = (o, eu, ev) => b.quad(M.trainRoof, o, eu, ev, { tile: 1.5, segU: Math.ceil((c.x1 - c.x0) / 2), group: 'roof', col: k3(0.8) });
    rq(V(c.x0, TOP, -W2), V(c.x1 - c.x0, 0, 0), V(0, 0.33, 0.65));
    rq(V(c.x1, TOP, W2), V(c.x0 - c.x1, 0, 0), V(0, 0.33, -0.65));
    rq(V(c.x0, TOP + 0.33, -W2 + 0.65), V(c.x1 - c.x0, 0, 0), V(0, 0, (W2 - 0.65) * 2));
    for (let x = c.x0 + 3; x < c.x1 - 2; x += 5) wb(M.metalDark, x - 0.5, x + 0.5, TOP + 0.33, TOP + 0.5, -0.4, 0.4, { group: 'roof', col: k3(0.6) });
    // portas
    for (const d of doorsHere) {
      out.doors.push({ x: d, leaves: doorLeaves(d, -1) });
      doorLeaves(d, 1);
    }

    if (!c.cab) {
      // bancos 2+2 em compartimentos, sem tapar portas nem WC
      let seatN = 1;
      const free = (x) => !doorsHere.some((d) => Math.abs(x - d) < 1.35) && !(c.wc && x > c.wc[0] - 0.6) && x > c.x0 + 0.9 && x < c.x1 - 0.9;
      let face = 1;
      for (let x = c.x0 + 1.2; x < c.x1 - 0.8; x += 0.95) {
        if (!free(x) || !free(x + 0.5)) { face = 1; continue; }
        for (const zs of [-1, 1]) {
          const za = zs < 0 ? -W2 + 0.12 : 0.55, zb = zs < 0 ? -0.55 : W2 - 0.12;
          const g = '';
          wb(M.trainSeat, x, x + 0.5, 0.12, 0.5, za, zb, { tile: 0.5, group: g, col: shade(0.12, 0.4, 0.7) });
          const bx = face > 0 ? x : x + 0.38;
          wb(M.trainSeat, bx, bx + 0.12, 0.5, 1.2, za, zb, { tile: 0.5, group: g, col: shade(0.5, 0.7, 0.75) });
          wb(M.metalDark, x + 0.05, x + 0.45, 0.12, 0.2, za + 0.05, zb - 0.05, { group: g, col: k3(0.4) });
          for (const sz of [za + (zb - za) * 0.27, za + (zb - za) * 0.73]) out.seats.push({ car: c.id, n: seatN++, x: x + 0.25, z: sz, face });
        }
        face = -face;
      }
      // bagageiros
      for (const zs of [-1, 1]) wb(M.metal, c.x0 + 0.3, c.x1 - 0.3, 2.15, 2.19, zs < 0 ? -W2 + 0.08 : W2 - 0.48, zs < 0 ? -W2 + 0.48 : W2 - 0.08, { tile: 1, group: zs > 0 ? 'near' : 'roof', col: k3(0.7) });
      // tubos de luz no teto e as luzes (lógicas)
      for (const fx of [0.22, 0.5, 0.78]) {
        const lx = c.x0 + (c.x1 - c.x0) * fx;
        wb(M.tube, lx - 0.7, lx + 0.7, 2.82, 2.86, -0.07, 0.07, { group: 'roof' });
        out.lights.push({ car: c.id, lx, ly: 2.6, lz: 0 });
      }
    }
    // carruagem 2: WC, alavanca de emergência, mala esquecida
    if (c.wc) {
      const [w0, w1] = c.wc;
      wb(M.trainWall, w0, w0 + 0.06, 0.12, TOP, -W2, -0.35, { tile: 1 });
      wb(M.trainWall, w0, w0 + 0.06, 2.1, TOP, -0.35, 0.5, { tile: 1 });
      wb(M.trainWall, w0, w1, 0.12, TOP, 0.5, 0.56, { tile: 1, group: 'near' });
      wb(M.plain, w1 - 0.6, w1 - 0.1, 0.12, 0.55, -W2 + 0.12, -W2 + 0.62, { col: [0.85, 0.85, 0.82] }); // sanita
      wb(M.plain, w0 + 0.3, w0 + 0.9, 0.85, 0.95, -W2 + 0.1, -W2 + 0.45, { col: [0.8, 0.8, 0.78] }); // lavatório
      b.vdecal(M.plain, w0 + 0.6, 1.2, -W2 + 0.09, 0.55, 0.65, 0, { col: [0.55, 0.6, 0.58] }); // espelho
      out.anchors.espelho = [w0 + 0.6, 1.5, -W2 + 0.2];
      wb(M.plain, 26.3, 26.5, 1.4, 1.75, -W2 + 0.08, -W2 + 0.16, { col: [0.6, 0.1, 0.08] }); // alavanca
      wb(M.metalDark, 26.25, 26.55, 1.5, 1.55, -W2 + 0.16, -W2 + 0.3, { col: k3(0.5) });
      out.anchors.alavanca = [26.4, 1.55, -W2 + 0.2];
      wb(M.woodRaw, 22.0, 22.75, 2.19, 2.52, -W2 + 0.1, -W2 + 0.45, { tile: 0.5, group: 'roof', col: [0.7, 0.5, 0.35] }); // mala
      out.anchors.mala = [22.4, 2.3, -W2 + 0.3];
    }
    // carruagem 1: mapa da linha
    if (c.id === 1) {
      b.vdecal(M.lineMap, 46, 1.45, -W2 + 0.09, 1.8, 0.45);
      out.anchors.mapa = [46, 1.65, -W2 + 0.2];
    }
    // cabine
    if (c.cab) {
      const nx = c.x1;
      // frente com para-brisas, faróis, rolo de destino e gancho do farol
      wb(M.trainPaint, nx - 0.1, nx, Y0, 1.15, -W2, W2, { ...paintOpt(Y0), faceMat: { l: M.trainWall } });
      wb(M.trainPaint, nx - 0.1, nx, 2.35, TOP, -W2, W2, { ...paintOpt(2.35), faceMat: { l: M.trainWall } });
      wb(M.trainPaint, nx - 0.1, nx, 1.15, 2.35, -W2, -1.0, { ...paintOpt(1.15) });
      wb(M.trainPaint, nx - 0.1, nx, 1.15, 2.35, 1.0, W2, { ...paintOpt(1.15), group: 'near' });
      b.quad(M.trainGlass, V(nx - 0.05, 1.15, 1.0), V(0, 0, -2.0), V(0, 1.2, 0), { uv: [0, 0, 1, 1], double: true });
      wb(M.metalDark, nx - 0.05, nx + 0.05, 2.45, 2.8, -0.7, 0.7, {}); // caixa do rolo de destino
      b.quad(M.plain, V(nx + 0.06, 2.5, 0.6), V(0, 0, -1.2), V(0, 0.25, 0), { uv: [0, 0, 1, 1], col: [0.1, 0.1, 0.11] });
      out.anchors.rolo = [nx - 0.3, 2.6, 0];
      for (const hz of [-0.9, 0.9]) wb(M.tube, nx, nx + 0.04, 0.35, 0.55, hz - 0.12, hz + 0.12, {}); // faróis
      wb(M.metalDark, nx, nx + 0.2, 0.85, 0.95, -0.05, 0.05, {}); // gancho do farol
      wb(M.metalDark, nx + 0.15, nx + 0.2, 0.95, 1.15, -0.05, 0.05, {});
      out.anchors.gancho = [nx - 0.3, 1.2, 0];
      // consola, lugar do maquinista, manípulo, rádio, suporte do horário, apito
      wb(M.metalDark, nx - 1.0, nx - 0.1, 0.12, 1.05, -W2 + 0.1, W2 - 0.1, { tile: 1, col: k3(0.7) });
      wb(M.metal, nx - 0.9, nx - 0.15, 1.05, 1.1, -1.1, 1.1, { tile: 0.5, col: k3(0.8) });
      for (let i = 0; i < 6; i++) b.cyl(M.plain, 0.05, 0.02, { m: T(nx - 0.5, 1.1, -0.9 + i * 0.3), seg: 8, col: [0.85, 0.85, 0.8] }); // mostradores
      wb(M.trainSeat, nx - 1.9, nx - 1.4, 0.12, 0.55, -0.85, -0.25, { tile: 0.5 }); // lugar vazio
      wb(M.trainSeat, nx - 1.95, nx - 1.85, 0.55, 1.3, -0.85, -0.25, { tile: 0.5 });
      out.anchors.lugar = [nx - 1.6, 0.8, -0.55];
      out.anchors.manipulo = [nx - 0.55, 1.25, -0.55];
      wb(M.metalDark, nx - 0.7, nx - 0.3, 1.1, 1.3, 0.55, 0.95, { col: [0.5, 0.55, 0.5] }); // rádio
      out.anchors.radio = [nx - 0.5, 1.25, 0.75];
      wb(M.woodRaw, nx - 1.3, nx - 0.9, 1.3, 1.65, W2 - 0.12, W2 - 0.08, { group: 'near' }); // suporte do horário
      out.anchors.suporte = [nx - 1.1, 1.5, W2 - 0.3];
      wb(M.plain, nx - 1.2, nx - 1.18, 2.2, TOP, -0.02, 0.02, { col: k3(0.2) }); // cordão do apito
      out.anchors.apito = [nx - 1.2, 2.3, 0];
      out.anchors.vidro = [nx - 0.15, 1.7, 0];
      // suporte da lanterna (parede da plataforma)
      wb(M.metalDark, 57.4, 57.7, 1.3, 1.36, -W2 + 0.08, -W2 + 0.3, {});
      out.anchors.lanterna = [57.55, 1.6, -W2 + 0.25];
      out.lights.push({ car: 0, lx: 58.3, ly: 2.6, lz: 0 });
      wb(M.tube, 57.6, 59.0, 2.82, 2.86, -0.07, 0.07, { group: 'roof' });
    }
  }
  // passagens entre carruagens (foles) e porta da cabine
  for (let i = 0; i < TR.cars.length - 1; i++) {
    const a = TR.cars[i].x1, c = TR.cars[i + 1].x0;
    wb(M.metalDark, a, c, 0.12, 2.2, -0.55, -0.5, { col: k3(0.35) });
    wb(M.metalDark, a, c, 0.12, 2.2, 0.5, 0.55, { col: k3(0.35), group: 'near' });
    wb(M.trainFloor, a, c, 0.1, 0.12, -0.5, 0.5, {});
  }
  const cab = TR.cars.find((c) => c.cab);
  const dl = new Builder();
  dl.box(M.door, 0.06, 2.0, 0.9, { m: T(0, 0.12, 0), faceUv: { l: [0, 0, 1, 1], r: [0, 0, 1, 1] } });
  out.cabDoor = dl.mesh();
  out.cabDoor.position.set(cab.x0 - 0.12, 0, 0);
  group.add(out.cabDoor);
  out.anchors.portaCabine = [cab.x0 - 0.3, 1.2, 0];
  // farolins vermelhos na traseira
  for (const hz of [-0.9, 0.9]) wb(M.plain, -0.04, 0, 0.4, 0.55, hz - 0.1, hz + 0.1, { col: [0.9, 0.1, 0.06] });

  const meshes = b.build(group);
  for (const m of meshes) {
    const g = m.userData.group;
    if (g === 'roof' || g === 'near') { m.material = cloneMat(m.material); out.cut[g].push(m.material); }
  }
  // portas fixas do lado da câmara também desaparecem com a parede
  group.traverse((o) => {
    if (o.isMesh && o.userData.static) { o.material = cloneMat(o.material); out.cut.near.push(o.material); }
  });
  out.length = cab.x1;
  return out;
}

// Paisagem da viagem: chão, balastro, carris e travessas que passam; postes; túnel.
export function buildTravel(M, TR, trackZ, bed) {
  const group = new THREE.Group();
  group.position.set(TR.travelX, 0, 0);
  const b = new Builder();
  b.plane(M.grass, -120, -60, 180, 0.6, -0.02, { tile: 3, seg: 4 });
  b.plane(M.grass, -120, trackZ + 3, 180, 60, -0.4, { tile: 3, seg: 4 });
  b.build(group);
  // via que se repete (move-se 0,6 m em ciclo)
  const vb = new Builder();
  vb.plane(M.gravel, -126, 0.6, 186, trackZ + 3, bed + 0.1, { tile: 1.2, seg: 2 });
  for (let x = -126; x <= 186; x += 0.6) vb.box(M.sleeper, 2.6, 0.08, 0.24, { m: T(x, bed + 0.1, trackZ, Math.PI / 2), uvBox: true, skip: 'b', col: k3(0.8 + hash2(Math.round(x * 10), 5) * 0.2) });
  for (const s of [-1, 1]) vb.box(M.rail, 312, 0.16, 0.07, { m: T(30, bed + 0.18, trackZ + (s * 1.668) / 2), tile: [1, 0.16], seg: 3, skip: 'b', faceMat: { t: M.railTop } });
  const via = vb.mesh();
  group.add(via);
  // postes telegráficos (passam)
  const pb = new Builder();
  pb.cyl(M.bark, 0.12, 7, { m: T(0, -0.4, 0), seg: 5, r1: 0.08 });
  pb.box(M.woodRaw, 1.5, 0.1, 0.1, { m: T(0, 6.3, 0) });
  const proto = pb.mesh();
  const poles = [];
  for (let i = 0; i < 6; i++) { const p = proto.clone(); p.position.set(i * 50 - 100, 0, trackZ + 6.5); group.add(p); poles.push(p); }
  // túnel visto de cima: paredes de tijolo dos dois lados (sem abóbada, para se ver o comboio) e chão escuro
  const tb = new Builder();
  const R = 3.3;
  tb.quad(M.wallLow, V(60, bed, trackZ - R), V(-120, 0, 0), V(0, 4.2, 0), { tile: 2, segU: 40, segV: 3, col: shade(bed, 3, 0.35) });
  tb.quad(M.wallLow, V(-60, bed, trackZ + R), V(120, 0, 0), V(0, 4.2, 0), { tile: 2, segU: 40, segV: 3, col: shade(bed, 3, 0.35), group: 'near', flipN: true, double: true });
  for (let x = -60; x <= 60; x += 6) {
    tb.box(M.metalDark, 0.4, 4.4, 0.3, { m: T(x, bed, trackZ - R - 0.1), col: k3(0.4) });
    tb.box(M.metalDark, 0.4, 4.4, 0.3, { m: T(x, bed, trackZ + R + 0.1), col: k3(0.4), group: 'near' });
  }
  tb.plane(M.gravel, -60, trackZ - R, 60, trackZ + R, bed + 0.12, { tile: 1.2, seg: 4, col: k3(0.4) });
  const tunnelMeshes = tb.build();
  const tunnel = new THREE.Group();
  const tunnelNear = [];
  for (const m of tunnelMeshes) { if (m.userData.group === 'near') { m.material = cloneMat(m.material); tunnelNear.push(m.material); } tunnel.add(m); }
  tunnel.visible = false;
  group.add(tunnel);
  return { group, via, poles, tunnel, tunnelNear };
}
