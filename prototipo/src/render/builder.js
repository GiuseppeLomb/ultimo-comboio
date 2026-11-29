// Construtor de malhas estáticas: acumula quads/caixas por material (e grupo) e funde no fim.
// Cores por vértice servem de oclusão/sujidade "pintada", como no PS1.
import * as THREE from 'three';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _n = new THREE.Vector3();

function toRGB(c, p, n) {
  if (typeof c === 'function') return c(p, n);
  if (Array.isArray(c)) return c;
  if (typeof c === 'number') return [((c >> 16) & 255) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];
  return [1, 1, 1];
}

export function T(x = 0, y = 0, z = 0, ry = 0, rx = 0, rz = 0) {
  const m = new THREE.Matrix4();
  m.compose(V(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')), V(1, 1, 1));
  return m;
}

export class Builder {
  constructor() { this.buckets = new Map(); }

  bucket(mat, group = '') {
    const key = mat.uuid + '|' + group;
    let b = this.buckets.get(key);
    if (!b) { b = { mat, group, pos: [], nor: [], uv: [], col: [], idx: [] }; this.buckets.set(key, b); }
    return b;
  }

  // Quad genérico com 4 cantos (p0 p1 p2 p3 no sentido anti-horário visto da frente).
  // opt: uv [u0,v0,u1,v1] | tile (n ou [tu,tv]) ; seg (m) ou segU/segV ; col ; m (Matrix4) ; group ; uvOff [du,dv]
  quad4(mat, p0, p1, p2, p3, opt = {}) {
    if (opt.m) for (const p of [p0, p1, p2, p3]) p.applyMatrix4(opt.m);
    const b = this.bucket(mat, opt.group);
    const lu = p0.distanceTo(p1), lv = p0.distanceTo(p3);
    const segU = opt.segU || (opt.seg ? Math.max(1, Math.ceil(lu / opt.seg)) : 1);
    const segV = opt.segV || (opt.seg ? Math.max(1, Math.ceil(lv / opt.seg)) : 1);
    _a.subVectors(p1, p0); _b.subVectors(p3, p0);
    _n.crossVectors(_a, _b).normalize();
    if (opt.flipN) _n.negate();
    let u0 = 0, v0 = 0, u1 = 1, v1 = 1;
    if (opt.uv) [u0, v0, u1, v1] = opt.uv;
    else {
      const t = opt.tile ?? 1;
      const tu = Array.isArray(t) ? t[0] : t, tv = Array.isArray(t) ? t[1] : t;
      const off = opt.uvOff || [0, 0];
      u0 = off[0]; v0 = off[1]; u1 = off[0] + lu / tu; v1 = off[1] + lv / tv;
    }
    const base = b.pos.length / 3;
    const p = new THREE.Vector3(), q = new THREE.Vector3(), r = new THREE.Vector3();
    for (let j = 0; j <= segV; j++) {
      const s = j / segV;
      for (let i = 0; i <= segU; i++) {
        const t = i / segU;
        q.lerpVectors(p0, p1, t); r.lerpVectors(p3, p2, t);
        p.lerpVectors(q, r, s);
        b.pos.push(p.x, p.y, p.z);
        b.nor.push(_n.x, _n.y, _n.z);
        b.uv.push(u0 + (u1 - u0) * t, v0 + (v1 - v0) * s);
        const c = toRGB(opt.col, p, _n);
        b.col.push(c[0], c[1], c[2]);
      }
    }
    const row = segU + 1;
    for (let j = 0; j < segV; j++)
      for (let i = 0; i < segU; i++) {
        const a = base + j * row + i, bb = a + 1, c = a + row + 1, d = a + row;
        b.idx.push(a, bb, c, a, c, d);
        if (opt.double) b.idx.push(a, c, bb, a, d, c);
      }
    return this;
  }

  quad(mat, o, eu, ev, opt = {}) {
    return this.quad4(mat, o.clone(), o.clone().add(eu), o.clone().add(eu).add(ev), o.clone().add(ev), opt);
  }

  tri(mat, a, b, c, opt = {}) {
    if (opt.m) for (const p of [a, b, c]) p.applyMatrix4(opt.m);
    const bk = this.bucket(mat, opt.group);
    _a.subVectors(b, a); _b.subVectors(c, a);
    _n.crossVectors(_a, _b).normalize();
    const base = bk.pos.length / 3;
    const uvs = opt.uv || [[0, 0], [1, 0], [0.5, 1]];
    [a, b, c].forEach((p, k) => {
      bk.pos.push(p.x, p.y, p.z); bk.nor.push(_n.x, _n.y, _n.z);
      bk.uv.push(uvs[k][0], uvs[k][1]);
      const col = toRGB(opt.col, p, _n); bk.col.push(col[0], col[1], col[2]);
    });
    bk.idx.push(base, base + 1, base + 2);
    return this;
  }

  // Caixa com base em y (local), centrada em x/z. opt: m, tile, seg, col, skip ('b','t','f','k','l','r'), faceMat {t:mat,...}, uvBox (uv 0..1 por face)
  box(mat, w, h, d, opt = {}) {
    const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
    const skip = opt.skip || '';
    const faces = {
      t: [V(x0, h, z1), V(w, 0, 0), V(0, 0, -d)],
      b: [V(x0, 0, z0), V(w, 0, 0), V(0, 0, d)],
      f: [V(x0, 0, z1), V(w, 0, 0), V(0, h, 0)],
      k: [V(x1, 0, z0), V(-w, 0, 0), V(0, h, 0)],
      r: [V(x1, 0, z1), V(0, 0, -d), V(0, h, 0)],
      l: [V(x0, 0, z0), V(0, 0, d), V(0, h, 0)],
    };
    for (const f in faces) {
      if (skip.includes(f)) continue;
      const [o, eu, ev] = faces[f];
      const fm = (opt.faceMat && opt.faceMat[f]) || mat;
      const o2 = { ...opt };
      if (opt.uvBox) o2.uv = [0, 0, 1, 1];
      if (opt.faceUv && opt.faceUv[f]) o2.uv = opt.faceUv[f];
      this.quad(fm, o, eu, ev, o2);
    }
    return this;
  }

  // Caixa afunilada (topo w1 x d1, base w0 x d0), base em y=0.
  tbox(mat, w0, d0, w1, d1, h, opt = {}) {
    const B = [V(-w0 / 2, 0, d0 / 2), V(w0 / 2, 0, d0 / 2), V(w0 / 2, 0, -d0 / 2), V(-w0 / 2, 0, -d0 / 2)];
    const Tt = [V(-w1 / 2, h, d1 / 2), V(w1 / 2, h, d1 / 2), V(w1 / 2, h, -d1 / 2), V(-w1 / 2, h, -d1 / 2)];
    const o = { ...opt, uv: [0, 0, 1, 1] };
    const c = (v) => v.clone();
    this.quad4(mat, c(B[0]), c(B[1]), c(Tt[1]), c(Tt[0]), o); // frente
    this.quad4(mat, c(B[2]), c(B[3]), c(Tt[3]), c(Tt[2]), o); // trás
    this.quad4(mat, c(B[1]), c(B[2]), c(Tt[2]), c(Tt[1]), o); // dir
    this.quad4(mat, c(B[3]), c(B[0]), c(Tt[0]), c(Tt[3]), o); // esq
    this.quad4(mat, c(Tt[0]), c(Tt[1]), c(Tt[2]), c(Tt[3]), o); // topo
    if (!(opt.skip || '').includes('b')) this.quad4(mat, c(B[3]), c(B[2]), c(B[1]), c(B[0]), o);
    return this;
  }

  // Cilindro facetado (base em y=0). opt: m, seg, top, tile, col, r1 (raio no topo)
  cyl(mat, r, h, opt = {}) {
    const n = opt.seg || 6, r1 = opt.r1 ?? r;
    const circ = 2 * Math.PI * r;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
      const p0 = V(Math.sin(a0) * r, 0, Math.cos(a0) * r), p1 = V(Math.sin(a1) * r, 0, Math.cos(a1) * r);
      const p2 = V(Math.sin(a1) * r1, h, Math.cos(a1) * r1), p3 = V(Math.sin(a0) * r1, h, Math.cos(a0) * r1);
      const t = opt.tile ?? 1;
      this.quad4(mat, p0, p1, p2, p3, { ...opt, uv: [(i / n) * circ / t, 0, ((i + 1) / n) * circ / t, h / t], segV: opt.segV || 1 });
    }
    if (opt.top !== false) {
      for (let i = 0; i < n; i++) {
        const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
        this.tri(opt.topMat || mat, V(0, h, 0), V(Math.sin(a0) * r1, h, Math.cos(a0) * r1), V(Math.sin(a1) * r1, h, Math.cos(a1) * r1), { ...opt, uv: [[0.5, 0.5], [0.5 + Math.sin(a0) * 0.5, 0.5 + Math.cos(a0) * 0.5], [0.5 + Math.sin(a1) * 0.5, 0.5 + Math.cos(a1) * 0.5]] });
      }
    }
    return this;
  }

  // Plano horizontal subdividido.
  plane(mat, x0, z0, x1, z1, y, opt = {}) {
    return this.quad(mat, V(x0, y, z1), V(x1 - x0, 0, 0), V(0, 0, -(z1 - z0)), { seg: 1, ...opt, uvOff: opt.uvOff || [x0 / (Array.isArray(opt.tile) ? opt.tile[0] : opt.tile ?? 1), -z1 / (Array.isArray(opt.tile) ? opt.tile[1] : opt.tile ?? 1)] });
  }

  // Decal plano no chão (centro, tamanho, rotação).
  decal(mat, x, y, z, w, d, rot = 0, opt = {}) {
    const m = opt.m || T(x, y, z, rot);
    return this.quad(mat, V(-w / 2, 0, d / 2), V(w, 0, 0), V(0, 0, -d), { uv: [0, 0, 1, 1], ...opt, m });
  }

  // Decal vertical (face +z local).
  vdecal(mat, x, y, z, w, h, ry = 0, opt = {}) {
    const m = opt.m || T(x, y, z, ry);
    return this.quad(mat, V(-w / 2, 0, 0), V(w, 0, 0), V(0, h, 0), { uv: [0, 0, 1, 1], ...opt, m });
  }

  build(parent) {
    const meshes = [];
    for (const b of this.buckets.values()) {
      if (!b.idx.length) continue;
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
      g.setAttribute('color', new THREE.Float32BufferAttribute(b.col, 3));
      g.setIndex(b.idx);
      g.computeBoundingSphere();
      const mesh = new THREE.Mesh(g, b.mat);
      mesh.userData.group = b.group;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      if (parent) parent.add(mesh);
      meshes.push(mesh);
    }
    this.buckets.clear();
    return meshes;
  }

  // Constrói uma única malha (para peças móveis).
  mesh() {
    const ms = this.build();
    if (ms.length === 1) { ms[0].matrixAutoUpdate = true; return ms[0]; }
    const g = new THREE.Group();
    for (const m of ms) { m.matrixAutoUpdate = true; g.add(m); }
    return g;
  }
}

export { V };
