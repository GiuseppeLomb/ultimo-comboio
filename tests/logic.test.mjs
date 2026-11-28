// node --test tests/   (lógica pura, sem browser)
import test from 'node:test';
import assert from 'node:assert/strict';
import { STATION } from '../src/data/station.js';
import { CONFIG } from '../src/data/config.js';
import { buildNav, findPath, walkable, moveWithCollision } from '../src/logic/nav.js';
import { createLighter, toggleLighter, updateLighter, addGas } from '../src/logic/lighter.js';
import { lightAt, lampFlicker } from '../src/logic/lights.js';
import { createSoul, updateSoul } from '../src/logic/souls.js';
import { createPlayer, updatePlayer, setPath } from '../src/logic/player.js';
import { rng } from '../src/logic/rng.js';

const grid = buildNav(STATION.nav, CONFIG.player.radius);

test('rng é determinístico', () => {
  const a = rng(7), b = rng(7);
  for (let i = 0; i < 10; i++) assert.equal(a(), b());
});

test('navegação: plataforma andável, via e paredes bloqueadas', () => {
  assert.ok(walkable(grid, 0, -1.5));
  assert.ok(walkable(grid, STATION.spawn.x, STATION.spawn.z));
  assert.ok(!walkable(grid, 0, 4.2), 'linha');
  assert.ok(!walkable(grid, -2.0, -3.6), 'banco');
  assert.ok(walkable(grid, 6.5, -6.2), 'interior da bilheteira');
});

test('A*: da estrada ao interior da bilheteira, passando pela porta', () => {
  const p = findPath(grid, -24, -8, 6.5, -6.2);
  assert.ok(p && p.length > 1);
  const last = p[p.length - 1];
  assert.ok(Math.hypot(last.x - 6.5, last.z + 6.2) < 0.3);
});

test('colisão: não se atravessa a parede da bilheteira', () => {
  const r = moveWithCollision(grid, 6.5, -3.0, 0, -3);
  assert.ok(r.z > -4.0);
});

test('jogador segue o caminho e chega', () => {
  const pl = createPlayer(-10, -1);
  setPath(pl, findPath(grid, -10, -1, 2, -2));
  for (let i = 0; i < 600 && pl.path; i++) updatePlayer(pl, { x: 0, z: 0 }, grid, CONFIG.player, 1 / 60);
  assert.ok(Math.hypot(pl.x - 2, pl.z + 2) < 0.2);
});

test('isqueiro: gasta 90 s, apaga-se e não reacende sem gás; fósforos dão mais', () => {
  const l = createLighter(90);
  assert.ok(toggleLighter(l));
  for (let i = 0; i < 95; i++) updateLighter(l, 1);
  assert.equal(l.on, false);
  assert.equal(l.gas, 0);
  assert.equal(toggleLighter(l), false);
  addGas(l, CONFIG.lighter.match);
  assert.equal(l.gas, 30);
  assert.ok(toggleLighter(l));
});

test('candeeiro sem falhas nunca apaga; com falhas apaga às vezes', () => {
  let minOk = 1, off = 0;
  for (let t = 0; t < 120; t += 0.05) {
    minOk = Math.min(minOk, lampFlicker(2, 0, t));
    if (lampFlicker(3, 0.33, t) < 0.1) off++;
  }
  assert.ok(minOk > 0.9);
  assert.ok(off > 10);
});

function soulCtx(lights, active = true) {
  return { grid: buildNav(STATION.nav, 0.2), player: { x: 0, z: -1.5 }, lights, cfg: CONFIG.soul, rng: rng(1), active };
}

test('alma no escuro aproxima-se e acaba por tocar', () => {
  const s = createSoul(0, 6, -1.5);
  const ctx = soulCtx([]);
  let res = null;
  for (let i = 0; i < 60 * 30 && !res; i++) res = updateSoul(s, ctx, 1 / 60);
  assert.equal(res, 'touch');
});

test('alma dentro da luz do isqueiro fica imóvel', () => {
  const s = createSoul(0, 1.2, -1.5);
  const lighter = { x: 0, y: 1.1, z: -1.5, range: CONFIG.lighter.range, intensity: CONFIG.lighter.intensity, k: 1 };
  assert.ok(lightAt([lighter], s.x, 1, s.z) > CONFIG.soul.litThreshold);
  const ctx = soulCtx([lighter]);
  for (let i = 0; i < 600; i++) assert.equal(updateSoul(s, ctx, 1 / 60), null);
  assert.equal(s.x, 1.2);
  assert.equal(s.steps, 0);
});

test('alma pára à beira da luz e não chega ao jogador iluminado', () => {
  const s = createSoul(0, 7, -1.5);
  const lighter = { x: 0, y: 1.1, z: -1.5, range: CONFIG.lighter.range, intensity: CONFIG.lighter.intensity, k: 1 };
  const ctx = soulCtx([lighter]);
  let res = null;
  for (let i = 0; i < 60 * 30; i++) res = updateSoul(s, ctx, 1 / 60) || res;
  assert.equal(res, null);
  assert.ok(Math.hypot(s.x, s.z + 1.5) > CONFIG.soul.touch);
  assert.ok(s.lit);
});

test('almas desligadas não se mexem', () => {
  const s = createSoul(0, 6, -1.5);
  const ctx = soulCtx([], false);
  for (let i = 0; i < 300; i++) updateSoul(s, ctx, 1 / 60);
  assert.equal(s.steps, 0);
});
