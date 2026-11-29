import { hash2 } from './rng.js';

// Mesma atenuação que o shader (por vértice): (1 - d/alcance)^2.
export function atten(d, range) {
  const a = 1 - d / range;
  return a > 0 ? a * a : 0;
}

// Luz total num ponto. Cada luz: {x,y,z,range,intensity,k}; k = multiplicador atual (0 = apagada).
export function lightAt(lights, x, y, z) {
  let s = 0;
  for (const l of lights) {
    if (!(l.k > 0)) continue;
    s += l.intensity * l.k * atten(Math.hypot(l.x - x, l.y - y, l.z - z), l.range);
  }
  return s;
}

// Cintilação determinística de um candeeiro. fault 0..1 = frequência de falhas.
export function lampFlicker(id, fault, t) {
  const W = 1.3;
  const w = Math.floor(t / W);
  const h = hash2(w, id * 31 + 7);
  let k = 1;
  if (h < fault) {
    const local = t / W - w;
    const stutter = hash2(Math.floor(t * 17), id * 13 + 3) > 0.45 ? 1 : 0.04;
    k = local < 0.4 || h > fault * 0.55 ? stutter : 0;
  }
  return k * (0.95 + 0.05 * Math.sin(t * 94 + id * 1.7));
}
