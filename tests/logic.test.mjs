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

// ---------- fase 2: voltas, fósforos, interações, caderno ----------
import { newRun, tick, watch, LOOP, spendMatch, addItem, hasItem, combine } from '../src/logic/run.js';
import { newMeta, addClue, learn, seePhrase, addEnding, serialize, deserialize } from '../src/logic/meta.js';
import { viewObject, doAction, useItemOn } from '../src/logic/interact.js';
import { OBJECTS } from '../src/data/objects.js';
import { PHRASES } from '../src/data/notebook.js';

const step = (run, secs) => { const ev = []; for (let t = 0; t < secs; t += 0.5) ev.push(...tick(run, 0.5)); return ev; };

test('voltas: espera, chegada, 45 s de portas, partida, viagem e nova volta com 4 fósforos', () => {
  const r = newRun();
  assert.equal(r.loop, 1); assert.equal(r.stage, 'espera');
  const ev = step(r, LOOP.wait + LOOP.arrive + 1);
  assert.ok(ev.some((e) => e.type === 'chegada'));
  assert.ok(ev.some((e) => e.type === 'portas_abrem'));
  assert.equal(watch(r).slice(0, 2), '23');
  spendMatch(r); spendMatch(r);
  const ev2 = step(r, LOOP.doors + LOOP.depart + LOOP.travel + 1);
  assert.ok(ev2.some((e) => e.type === 'volta' && e.loop === 2));
  assert.equal(r.loop, 2);
  assert.equal(r.matches, 4);
  assert.equal(watch(r), '23:59');
});

test('fim da V6 dá o final O Maquinista', () => {
  const r = newRun();
  const per = LOOP.arrive + LOOP.doors + LOOP.depart + LOOP.travel;
  const ev = step(r, LOOP.wait + per * 6 + 2);
  assert.equal(r.ended, 'maquinista');
  assert.ok(ev.some((e) => e.type === 'fim_v6'));
  assert.equal(r.loop, 6);
});

test('fósforos: sem fósforos não há ações fortes; examinar é grátis', () => {
  const r = newRun();
  const ab = OBJECTS.find((o) => o.id === 'abilio');
  assert.equal(viewObject(ab, r).actions.length, 1);
  r.matches = 0;
  assert.equal(doAction(ab, 'chave', r).reason, 'sem_fosforos');
  assert.ok(!hasItem(r, 'chave_triangular'));
  r.matches = 4;
  assert.ok(doAction(ab, 'chave', r).ok);
  assert.ok(hasItem(r, 'chave_triangular'));
  assert.equal(r.matches, 3);
  assert.equal(viewObject(ab, r).actions.length, 0, 'a ação só se faz uma vez');
  assert.match(viewObject(ab, r).text, /aberta/);
});

test('cofre: código errado gasta o fósforo; 1411 abre e deixa levar livro e fotografia', () => {
  const r = newRun();
  const c = OBJECTS.find((o) => o.id === 'cofre');
  assert.deepEqual(viewObject(c, r).actions.map((a) => a.id), ['abrir']);
  assert.equal(doAction(c, 'abrir', r, '1983').failed, true);
  assert.equal(r.matches, 3);
  assert.ok(!r.flags.cofre_aberto);
  assert.ok(doAction(c, 'abrir', r, '1411').ok);
  assert.ok(r.flags.cofre_aberto);
  assert.deepEqual(viewObject(c, r).actions.map((a) => a.id), ['livro', 'foto']);
  doAction(c, 'livro', r); 
  assert.equal(r.matches, 1);
  assert.ok(hasItem(r, 'livro_servico'));
  doAction(c, 'foto', r);
  assert.equal(r.matches, 0);
  assert.match(viewObject(c, r).text, /vazio/);
});

test('usar item onde não serve não gasta fósforos', () => {
  const r = newRun(); addItem(r, 'giz');
  const res = useItemOn('giz', OBJECTS[0], r, []);
  assert.equal(res.reason, 'nao_serve');
  assert.equal(r.matches, 4);
  assert.equal(combine(r, 'giz', 'chave_quadrada', []), null);
});

test('caderno: frase vista a cinzento ganha sentido com o facto; gravação ida e volta', () => {
  const m = newMeta();
  assert.ok(seePhrase(m, 'signo'));
  assert.deepEqual(learn(m, [], PHRASES), []);
  assert.deepEqual(learn(m, ['sinal_saimao'], PHRASES), ['signo']);
  assert.ok(m.phrases.signo.meaning);
  addClue(m, 'banco', { img: 'img_banco_sinal_saimao', text: 'x', loop: 1 });
  addEnding(m, 3); addEnding(m, 3);
  const m2 = deserialize(serialize(m));
  assert.deepEqual(m2.endings, [3]);
  assert.ok(m2.phrases.signo.meaning);
  assert.ok(m2.clues.banco);
  assert.equal(deserialize('lixo').v, 1);
});

test('morte: nova tentativa repõe tudo menos o caderno', () => {
  const m = newMeta(); seePhrase(m, 'cofre');
  let r = newRun(); addItem(r, 'giz'); r.flags.cofre_aberto = true; r.matches = 1; step(r, 60);
  r = newRun();
  assert.equal(r.loop, 1); assert.equal(r.inv.length, 0); assert.equal(r.matches, 4); assert.ok(!r.flags.cofre_aberto);
  assert.ok(m.phrases.cofre);
});

// ---------- fase 3: comboio ----------
import { trainState, doorAt, doorUsable, trainNavDef, arrivalShot, frameSolve } from '../src/logic/train.js';
import { TRAIN } from '../src/data/train.js';

test('comboio: longe na espera, chega e pára na Ermida, abre as portas, parte e viaja', () => {
  const r = newRun();
  assert.equal(trainState(r, TRAIN).visibleAtStation, false);
  step(r, LOOP.wait + 1);
  assert.equal(r.stage, 'chegada');
  assert.ok(trainState(r, TRAIN).x < TRAIN.dockX);
  step(r, LOOP.arrive + 3);
  const s = trainState(r, TRAIN);
  assert.equal(r.stage, 'portas'); assert.equal(s.x, TRAIN.dockX); assert.ok(s.doorsOpen); assert.ok(s.stopped);
  step(r, LOOP.doors);
  assert.ok(!trainState(r, TRAIN).doorsOpen);
  step(r, LOOP.depart + 1);
  const v = trainState(r, TRAIN);
  assert.ok(v.travel); assert.ok(v.speed > 0); assert.ok(v.lightsOn);
});

test('túnel: na V3 o comboio pára 60 s com as luzes apagadas; nas outras voltas não pára', () => {
  const r = newRun();
  const tu = TRAIN.tunnel;
  r.stage = 'viagem'; r.loop = 3; r.t = tu.stopAt + 10;
  let s = trainState(r, TRAIN);
  assert.ok(s.inTunnel); assert.ok(s.stopped); assert.equal(s.speed, 0); assert.equal(s.lightsOn, false);
  r.t = tu.stopAt + tu.stopFor + 10;
  assert.ok(trainState(r, TRAIN).speed > 0);
  r.loop = 2; r.t = tu.stopAt + 10;
  s = trainState(r, TRAIN);
  assert.ok(s.speed > 0); assert.ok(s.lightsOn);
});

test('portas: só servem as que ficam ao lado da plataforma; a cabine começa trancada', () => {
  const usable = TRAIN.doors.filter((d) => doorUsable(TRAIN, d, STATION.platform.x0, STATION.platform.x1));
  assert.ok(usable.length >= 3);
  assert.ok(!doorUsable(TRAIN, TRAIN.doors[0], STATION.platform.x0, STATION.platform.x1));
  assert.equal(doorAt(TRAIN, usable[0], -TRAIN.width / 2 + 0.3), usable[0]);
  const locked = buildNav(trainNavDef(TRAIN, true), 0.22), open = buildNav(trainNavDef(TRAIN, false), 0.22);
  const cab = TRAIN.cars.find((c) => c.cab);
  const pl = findPath(locked, 40, 0, cab.x0 + 2, 0);
  assert.ok(!pl || pl[pl.length - 1].x < cab.x0, 'trancada: não se chega à cabine');
  const p = findPath(open, 40, 0, cab.x0 + 2, 0);
  assert.ok(p && Math.abs(p[p.length - 1].x - (cab.x0 + 2)) < 0.3);
});

test('plano da chegada: abre, segura até às portas, volta; corta direto com reduzir movimento; partida idem', () => {
  const r = (stage, t, loop = 2) => ({ stage, t, loop });
  assert.equal(arrivalShot(r('espera', 10)).k, 0);
  assert.ok(arrivalShot(r('chegada', 1)).k > 0 && arrivalShot(r('chegada', 1)).k < 1);
  assert.equal(arrivalShot(r('chegada', 5)).k, 1);
  assert.equal(arrivalShot(r('portas', 1.5)).k, 1);
  assert.equal(arrivalShot(r('portas', 6)).k, 0);
  assert.equal(arrivalShot(r('chegada', 0.1), true).k, 1);
  assert.equal(arrivalShot(r('portas', 3.5), true).k, 0);
  assert.equal(arrivalShot(r('chegada', 1)).ep, arrivalShot(r('portas', 2)).ep);
  assert.notEqual(arrivalShot(r('chegada', 1)).ep, arrivalShot(r('partida', 1)).ep);
  assert.ok(arrivalShot(r('portas', 43)).k > 0.5, 'abre enquanto as portas fecham');
  assert.ok(arrivalShot(r('partida', 1)).k === 1 && arrivalShot(r('viagem', 3)).k === 0);
});

test('enquadramento: com o comboio longe recua até caberem os dois; perto não mexe', () => {
  const deg = Math.PI / 180, base = { p: 58 * deg, f: 17 * deg, d0: 7.4, dMax: 16, yHead: 1, yQ: 2.4 };
  const near = frameSolve({ ...base, sN: 0.5, sQ: 0, sDef: 0.5 });
  assert.equal(near.d, 7.4); assert.equal(near.shift, 0);
  const far = frameSolve({ ...base, sN: 4, sQ: -2.6, sDef: 4 });
  assert.ok(far.d > 7.4 && far.d <= 16 && far.shift < 0);
  // verificação: com d e o deslocamento, a cabeça fica abaixo do topo e Q acima do fundo
  const th = (h, y, d) => Math.atan2(d * Math.sin(base.p) - y, h + d * Math.cos(base.p));
  const sA = 4 + far.shift;
  assert.ok(th(4 - sA, 1, far.d) >= base.p - base.f + 0.07 - 1e-6);
  assert.ok(th(-2.6 - sA, 2.4, far.d) <= base.p + base.f - 0.09 + 1e-6);
});
