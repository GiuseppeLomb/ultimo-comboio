import { findPath, moveWithCollision } from './nav.js';
import { lightAt } from './lights.js';

// Alma: só se mexe no escuro, aos solavancos. Dentro de luz fica imóvel.
export function createSoul(id, x, z) {
  return { id, x, z, hx: x, hz: z, facing: 0, timer: 0.6, lit: false, path: null, pi: 0, repath: 0, pose: 0, stepped: false, steps: 0 };
}

export function resetSoul(s) {
  s.x = s.hx; s.z = s.hz; s.path = null; s.timer = 0.6; s.steps = 0; s.stepped = false;
}

// ctx: {grid, player:{x,z}, lights, cfg, rng, active}
export function updateSoul(s, ctx, dt) {
  const { grid, player, lights, cfg, rng, active } = ctx;
  s.stepped = false;
  s.lit = lightAt(lights, s.x, 1.0, s.z) > cfg.litThreshold;
  const dist = Math.hypot(player.x - s.x, player.z - s.z);
  if (!active || s.lit) return null;
  if (dist < cfg.touch) return 'touch';
  s.repath -= dt;
  s.timer -= dt;
  if (s.timer > 0) return null;
  s.timer = rng.range(cfg.stepMin, cfg.stepMax);
  if (!s.path || s.repath <= 0 || s.pi >= s.path.length) {
    s.path = findPath(grid, s.x, s.z, player.x, player.z);
    s.pi = 0;
    s.repath = 0.9;
  }
  if (!s.path) return null;
  let left = rng.range(cfg.stepLen[0], cfg.stepLen[1]);
  const ox = s.x, oz = s.z;
  while (left > 0 && s.pi < s.path.length) {
    const t = s.path[s.pi];
    const dx = t.x - s.x, dz = t.z - s.z;
    const d = Math.hypot(dx, dz);
    if (d <= left) { s.x = t.x; s.z = t.z; left -= d; s.pi++; }
    else {
      const r = moveWithCollision(grid, s.x, s.z, (dx / d) * left, (dz / d) * left);
      s.x = r.x; s.z = r.z; left = 0;
    }
  }
  if (s.x !== ox || s.z !== oz) {
    s.facing = Math.atan2(s.x - ox, s.z - oz);
    s.pose = rng.int(0, 3);
    s.stepped = true;
    s.steps++;
  }
  return Math.hypot(player.x - s.x, player.z - s.z) < cfg.touch ? 'touch' : null;
}
