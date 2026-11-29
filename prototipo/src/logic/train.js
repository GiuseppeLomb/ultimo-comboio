// Movimento do comboio ligado à volta (JS puro): posição x no mundo, velocidade, portas, túnel e luzes.
import { LOOP } from './run.js';

const ease = (t) => t * t * (3 - 2 * t);

// Estado do comboio para o instante atual da tentativa.
export function trainState(run, T) {
  const s = run.stage, t = run.t;
  const st = { x: T.dockX, speed: 0, visibleAtStation: true, doorsOpen: false, travel: false, inTunnel: false, stopped: true, lightsOn: true, travelT: 0 };
  if (s === 'espera') { st.x = T.dockX - T.approach * 3; st.visibleAtStation = false; return st; }
  if (s === 'chegada') {
    const k = Math.min(1, t / LOOP.arrive);
    st.x = T.dockX - T.approach * (1 - ease(k) ** 0.6);
    st.speed = (1 - k) * 12;
    st.stopped = k >= 1;
    return st;
  }
  if (s === 'portas') { st.doorsOpen = t > 1.5 && t < LOOP.doors - 2; return st; }
  if (s === 'partida') {
    const k = Math.min(1, t / LOOP.depart);
    st.x = T.dockX + T.approach * k * k;
    st.speed = k * 14;
    st.stopped = false;
    return st;
  }
  // viagem: o comboio está na zona de viagem; a paisagem é que passa
  st.visibleAtStation = false;
  st.travel = true;
  st.x = T.travelX;
  st.travelT = t;
  const tu = T.tunnel;
  const stops = run.loop === tu.stopLoop;
  st.inTunnel = t >= tu.start && t < tu.start + tu.len + (stops ? tu.stopFor : 0);
  const stopped = stops && t >= tu.stopAt && t < tu.stopAt + tu.stopFor;
  st.stopped = stopped;
  // desacelera ao parar e volta a acelerar
  let v = T.speed;
  if (stops && t >= tu.stopAt - 4 && t < tu.stopAt) v *= (tu.stopAt - t) / 4;
  if (stopped) v = 0;
  if (stops && t >= tu.stopAt + tu.stopFor && t < tu.stopAt + tu.stopFor + 5) v *= (t - tu.stopAt - tu.stopFor) / 5;
  st.speed = v;
  st.lightsOn = !stopped;
  return st;
}

// Distância percorrida na viagem até ao instante t (para a paisagem que passa), integrando a velocidade.
export function travelled(run, T, t) {
  let d = 0;
  const r = { ...run, stage: 'viagem' };
  for (let k = 0; k < t; k += 0.25) { r.t = k; d += trainState(r, T).speed * 0.25; }
  return d;
}

// Portas: devolve a porta (x local) junto ao ponto local (lx, lz) ou -1.
export function doorAt(T, lx, lz, r = 0.7) {
  for (const dx of T.doors) if (Math.abs(lx - dx) < r && lz < -T.width / 2 + 0.9) return dx;
  return -1;
}
// Uma porta só serve se ficar ao lado da plataforma (x mundo dentro da plataforma).
export function doorUsable(T, dx, px0, px1) {
  const wx = T.dockX + dx;
  return wx - T.doorW / 2 > px0 + 0.2 && wx + T.doorW / 2 < px1 - 0.2;
}

// Grelha do interior (coordenadas locais). locked: a porta da cabine fechada.
// tunnel: as portas da plataforma abertas para o túnel (paragem da V3) e o passeio de cascalho do lado de fora.
export function trainNavDef(T, locked = true, tunnel = false) {
  const W2 = T.width / 2 - 0.12, walk = [], block = [];
  if (tunnel) {
    walk.push({ rect: [-8, -3.0, T.cars[T.cars.length - 1].x1 + 8, -T.width / 2 - 0.3] });
    for (const dx of T.doors) walk.push({ rect: [dx - 0.5, -T.width / 2 - 0.45, dx + 0.5, -W2 + 0.05] });
  }
  for (const c of T.cars) {
    if (c.cab) walk.push({ rect: [c.x0 + 0.1, -W2, c.x1 - 0.3, W2] });
    else {
      walk.push({ rect: [c.x0 + 0.1, -0.5, c.x1 - 0.1, 0.5] }); // corredor
      for (const dx of T.doors) if (dx > c.x0 && dx < c.x1) walk.push({ rect: [dx - 0.8, -W2, dx + 0.8, W2] }); // vestíbulos
      if (c.wc) walk.push({ rect: [c.wc[0], -W2, c.wc[1], 0.5] });
    }
  }
  // passagens entre carruagens
  for (let i = 0; i < T.cars.length - 1; i++) walk.push({ rect: [T.cars[i].x1 - 0.2, -0.45, T.cars[i + 1].x0 + 0.2, 0.45] });
  if (locked) { const cab = T.cars.find((c) => c.cab); block.push({ rect: [cab.x0 - 0.5, -1, cab.x0 + 0.15, 1] }); }
  return { bounds: tunnel ? [-9, -3.3, T.cars[T.cars.length - 1].x1 + 9, 2] : [-1, -2, T.cars[T.cars.length - 1].x1 + 1, 2], cell: 0.2, walk, block };
}

// Plano da chegada e da partida: peso 0..1 da câmara larga e o episódio (para se poder saltar).
// Chegada: abre em 2,5 s, segura até as portas abrirem, volta em 2,5 s.
// Partida: abre enquanto as portas fecham (ele arranca depressa), segura 2,5 s e volta.
// Com "reduzir movimento" corta direto (0 ou 1).
export function arrivalShot(run, reduce = false) {
  const s = run.stage, t = run.t;
  const sm = (x) => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
  if (s === 'chegada') return { ep: run.loop + 'c', k: reduce ? 1 : sm(t / 2.5) };
  if (s === 'portas' && t < 4.5) return { ep: run.loop + 'c', k: reduce ? (t < 3 ? 1 : 0) : 1 - sm((t - 2) / 2.5) };
  const D = LOOP.doors;
  if (s === 'portas' && t >= D - 4.5) return { ep: run.loop + 'p', k: reduce ? (t >= D - 3 ? 1 : 0) : sm((t - (D - 4.5)) / 2.5) };
  if (s === 'partida') return { ep: run.loop + 'p', k: reduce ? (t < 2.8 ? 1 : 0) : 1 - sm((t - 2.5) / 2.5) };
  return { ep: null, k: 0 };
}

// Enquadramento: distância e deslocamento do alvo (ao longo da vista) para caberem no ecrã a cabeça do Nuno (em cima)
// e um ponto Q do comboio (em baixo). p = inclinação, f = metade do campo vertical (rad), s = coordenada ao longo da vista.
export function frameSolve({ p, f, d0, dMax, sN, sQ, sDef, yHead = 1, yQ = 0, top = 0.07, bottom = 0.09 }) {
  const a = p - f + top, b = p + f - bottom;
  const ta = Math.tan(a), tb = Math.tan(b), sp = Math.sin(p), cp = Math.cos(p);
  const need = (sN - sQ + yHead / ta - yQ / tb) / (sp * (1 / ta - 1 / tb));
  const d = Math.min(dMax, Math.max(d0, need));
  const lo = sN - ((d * sp - yHead) / ta - d * cp);
  const hi = sQ - ((d * sp - yQ) / tb - d * cp);
  const sA = lo <= hi ? Math.min(hi, Math.max(lo, sDef)) : (lo + hi) / 2;
  return { d, shift: sA - sDef };
}
