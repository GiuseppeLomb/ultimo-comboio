import { moveWithCollision } from './nav.js';

export function createPlayer(x, z, facing = 0) {
  return { x, z, facing, speed: 0, path: null, pathIdx: 0, moving: false, stuck: 0 };
}

export function setPath(p, path) {
  p.path = path && path.length ? path : null;
  p.pathIdx = 0;
  p.stuck = 0;
}

function lerpAngle(a, b, t) {
  let d = ((b - a + Math.PI) % (Math.PI * 2)) - Math.PI;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

// input: {x, z} já em coordenadas do mundo (-1..1), run: bool
export function updatePlayer(p, input, grid, cfg, dt) {
  const spd = input.run ? cfg.run : cfg.speed;
  let vx = 0, vz = 0;
  const m = Math.hypot(input.x, input.z);
  if (m > 0.15) {
    p.path = null;
    const k = Math.min(1, m);
    vx = (input.x / m) * spd * k;
    vz = (input.z / m) * spd * k;
  } else if (p.path) {
    const t = p.path[p.pathIdx];
    const dx = t.x - p.x, dz = t.z - p.z;
    const d = Math.hypot(dx, dz);
    if (d < 0.06) {
      p.pathIdx++;
      if (p.pathIdx >= p.path.length) p.path = null;
    } else {
      const s = Math.min(spd, d / dt);
      vx = (dx / d) * s;
      vz = (dz / d) * s;
    }
  }
  const ox = p.x, oz = p.z;
  if (vx || vz) {
    const r = moveWithCollision(grid, p.x, p.z, vx * dt, vz * dt);
    p.x = r.x; p.z = r.z;
  }
  const moved = Math.hypot(p.x - ox, p.z - oz);
  p.speed = moved / dt;
  p.moving = p.speed > 0.05;
  if (p.path && moved < 0.002) {
    p.stuck += dt;
    if (p.stuck > 0.4) p.path = null;
  } else p.stuck = 0;
  if (p.moving) p.facing = lerpAngle(p.facing, Math.atan2(p.x - ox, p.z - oz), 1 - Math.exp(-14 * dt));
}
