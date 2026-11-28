// Isqueiro: gás em segundos por volta; fósforos acrescentam tempo.
export function createLighter(gas = 90) {
  return { gas, max: gas, on: false };
}
export function toggleLighter(l) {
  if (l.on) l.on = false;
  else if (l.gas > 0) l.on = true;
  return l.on;
}
export function updateLighter(l, dt, infinite = false) {
  if (!l.on || infinite) return;
  l.gas = Math.max(0, l.gas - dt);
  if (l.gas <= 0) l.on = false;
}
export function addGas(l, s) {
  l.gas += s;
  l.max = Math.max(l.max, l.gas);
}
