// Grelha de navegação: 1 = andável, 0 = bloqueado. A* com 8 vizinhos e alisamento.

export function createGrid(minX, minZ, maxX, maxZ, cell = 0.25) {
  const w = Math.ceil((maxX - minX) / cell);
  const h = Math.ceil((maxZ - minZ) / cell);
  return { minX, minZ, cell, w, h, data: new Uint8Array(w * h) };
}

export function cellOf(g, x, z) {
  return [Math.floor((x - g.minX) / g.cell), Math.floor((z - g.minZ) / g.cell)];
}
export function cellCenter(g, i, j) {
  return { x: g.minX + (i + 0.5) * g.cell, z: g.minZ + (j + 0.5) * g.cell };
}
export function walkableCell(g, i, j) {
  return i >= 0 && j >= 0 && i < g.w && j < g.h && g.data[j * g.w + i] === 1;
}
export function walkable(g, x, z) {
  const [i, j] = cellOf(g, x, z);
  return walkableCell(g, i, j);
}

function segDist(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const L = dx * dx + dz * dz;
  let t = L > 0 ? ((px - ax) * dx + (pz - az) * dz) / L : 0;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (ax + t * dx), pz - (az + t * dz));
}
function inPoly(x, z, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, zi] = pts[i], [xj, zj] = pts[j];
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

// Forma: {rect:[x0,z0,x1,z1]} | {circle:[x,z,r]} | {path:[[x,z]...], width} | {poly:[[x,z]...]}
export function shapeTest(s) {
  if (s.rect) {
    const [x0, z0, x1, z1] = s.rect;
    return { bb: [x0, z0, x1, z1], hit: (x, z) => x >= x0 && x <= x1 && z >= z0 && z <= z1 };
  }
  if (s.circle) {
    const [cx, cz, r] = s.circle;
    return { bb: [cx - r, cz - r, cx + r, cz + r], hit: (x, z) => Math.hypot(x - cx, z - cz) <= r };
  }
  if (s.path) {
    const p = s.path, hw = s.width / 2;
    const xs = p.map((q) => q[0]), zs = p.map((q) => q[1]);
    return {
      bb: [Math.min(...xs) - hw, Math.min(...zs) - hw, Math.max(...xs) + hw, Math.max(...zs) + hw],
      hit: (x, z) => {
        for (let i = 0; i < p.length - 1; i++) if (segDist(x, z, p[i][0], p[i][1], p[i + 1][0], p[i + 1][1]) <= hw) return true;
        return false;
      },
    };
  }
  if (s.poly) {
    const xs = s.poly.map((q) => q[0]), zs = s.poly.map((q) => q[1]);
    return { bb: [Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs)], hit: (x, z) => inPoly(x, z, s.poly) };
  }
  throw new Error('forma desconhecida');
}

export function paintShape(g, s, v) {
  const { bb, hit } = shapeTest(s);
  const [i0, j0] = cellOf(g, bb[0], bb[1]);
  const [i1, j1] = cellOf(g, bb[2], bb[3]);
  for (let j = Math.max(0, j0); j <= Math.min(g.h - 1, j1); j++)
    for (let i = Math.max(0, i0); i <= Math.min(g.w - 1, i1); i++) {
      const c = cellCenter(g, i, j);
      if (hit(c.x, c.z)) g.data[j * g.w + i] = v;
    }
}

// Constrói a grelha a partir dos dados: andáveis primeiro, bloqueios depois, e encolhe pelo raio.
export function buildNav(def, radius) {
  const [minX, minZ, maxX, maxZ] = def.bounds;
  const g = createGrid(minX, minZ, maxX, maxZ, def.cell || 0.25);
  for (const s of def.walk) paintShape(g, s, 1);
  for (const s of def.block) paintShape(g, s, 0);
  return radius > 0 ? erode(g, radius) : g;
}

export function erode(g, r) {
  const out = { ...g, data: new Uint8Array(g.data) };
  const k = Math.ceil(r / g.cell);
  const lim = r + g.cell * 0.5;
  for (let j = 0; j < g.h; j++)
    for (let i = 0; i < g.w; i++) {
      if (g.data[j * g.w + i] !== 1) continue;
      let ok = true;
      for (let dj = -k; dj <= k && ok; dj++)
        for (let di = -k; di <= k; di++) {
          if (Math.hypot(di, dj) * g.cell > lim) continue;
          if (!walkableCell(g, i + di, j + dj)) { ok = false; break; }
        }
      if (!ok) out.data[j * g.w + i] = 0;
    }
  return out;
}

export function nearestWalkableCell(g, i, j, maxR = 16) {
  if (walkableCell(g, i, j)) return [i, j];
  for (let r = 1; r <= maxR; r++) {
    let best = null, bd = Infinity;
    for (let dj = -r; dj <= r; dj++)
      for (let di = -r; di <= r; di++) {
        if (Math.max(Math.abs(di), Math.abs(dj)) !== r) continue;
        if (walkableCell(g, i + di, j + dj)) {
          const d = di * di + dj * dj;
          if (d < bd) { bd = d; best = [i + di, j + dj]; }
        }
      }
    if (best) return best;
  }
  return null;
}

// Move com deslize nos eixos; sub-passos para não atravessar paredes.
export function moveWithCollision(g, x, z, dx, dz) {
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dz)) / (g.cell * 0.45)));
  const sx = dx / steps, sz = dz / steps;
  for (let k = 0; k < steps; k++) {
    if (walkable(g, x + sx, z)) x += sx;
    if (walkable(g, x, z + sz)) z += sz;
  }
  return { x, z };
}

export function lineOfSight(g, ax, az, bx, bz) {
  const d = Math.hypot(bx - ax, bz - az);
  const n = Math.max(1, Math.ceil(d / (g.cell * 0.4)));
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    if (!walkable(g, ax + (bx - ax) * t, az + (bz - az) * t)) return false;
  }
  return true;
}

// A* (octile). Devolve lista de pontos {x,z} a partir do primeiro passo, ou null.
export function findPath(g, sx, sz, tx, tz) {
  let [si, sj] = cellOf(g, sx, sz);
  let [ti, tj] = cellOf(g, tx, tz);
  const s0 = nearestWalkableCell(g, si, sj, 4);
  const t0 = nearestWalkableCell(g, ti, tj, 24);
  if (!s0 || !t0) return null;
  [si, sj] = s0; [ti, tj] = t0;
  const exactTarget = walkable(g, tx, tz) ? { x: tx, z: tz } : cellCenter(g, ti, tj);
  if (si === ti && sj === tj) return [exactTarget];
  if (lineOfSight(g, sx, sz, exactTarget.x, exactTarget.z)) return [exactTarget];

  const W = g.w, N = g.w * g.h;
  const gs = new Float32Array(N).fill(Infinity);
  const came = new Int32Array(N).fill(-1);
  const closed = new Uint8Array(N);
  const heap = [], hf = [];
  const push = (n, f) => {
    heap.push(n); hf.push(f);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (hf[p] <= hf[i]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]]; [hf[p], hf[i]] = [hf[i], hf[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const ln = heap.pop(), lf = hf.pop();
    if (heap.length) {
      heap[0] = ln; hf[0] = lf;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && hf[l] < hf[m]) m = l;
        if (r < heap.length && hf[r] < hf[m]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]]; [hf[m], hf[i]] = [hf[i], hf[m]];
        i = m;
      }
    }
    return top;
  };
  const h = (i, j) => {
    const dx = Math.abs(i - ti), dy = Math.abs(j - tj);
    return dx + dy + (Math.SQRT2 - 2) * Math.min(dx, dy);
  };
  const start = sj * W + si, goal = tj * W + ti;
  gs[start] = 0;
  push(start, h(si, sj));
  let found = false, iter = 0;
  while (heap.length && iter++ < 60000) {
    const cur = pop();
    if (cur === goal) { found = true; break; }
    if (closed[cur]) continue;
    closed[cur] = 1;
    const ci = cur % W, cj = (cur / W) | 0;
    for (let dj = -1; dj <= 1; dj++)
      for (let di = -1; di <= 1; di++) {
        if (!di && !dj) continue;
        const ni = ci + di, nj = cj + dj;
        if (!walkableCell(g, ni, nj)) continue;
        if (di && dj && (!walkableCell(g, ci + di, cj) || !walkableCell(g, ci, cj + dj))) continue;
        const n = nj * W + ni;
        if (closed[n]) continue;
        const ng = gs[cur] + (di && dj ? Math.SQRT2 : 1);
        if (ng < gs[n]) { gs[n] = ng; came[n] = cur; push(n, ng + h(ni, nj)); }
      }
  }
  if (!found) return null;
  const cells = [];
  for (let n = goal; n !== -1 && n !== start; n = came[n]) cells.push(cellCenter(g, n % W, (n / W) | 0));
  cells.reverse();
  cells[cells.length - 1] = exactTarget;
  // alisamento por linha de vista
  const out = [];
  let ax = sx, az = sz, k = 0;
  while (k < cells.length) {
    let far = k;
    for (let m = cells.length - 1; m > k; m--) if (lineOfSight(g, ax, az, cells[m].x, cells[m].z)) { far = m; break; }
    out.push(cells[far]);
    ax = cells[far].x; az = cells[far].z;
    k = far + 1;
  }
  return out;
}
