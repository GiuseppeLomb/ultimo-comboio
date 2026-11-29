// Fase 7: cada final alcançável pelo caminho do GUIÃO (§10), bloqueios, reinício, fósforos e pistas.
// Só lógica pura e os dados reais do jogo; o "cola" do main.js/story.js (efeitos) é reproduzida aqui em poucas linhas.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { newRun, tick, LOOP } from '../src/logic/run.js';
import { viewObject, doAction, useItemOn } from '../src/logic/interact.js';
import { takeLantern, dropLantern, giveLantern, tickLantern, hangLanternOk, alvoradaReady, NAMES } from '../src/logic/story.js';
import { trainState } from '../src/logic/train.js';
import { checkSaimao } from '../src/logic/saimao.js';
import { newMeta, addEnding, learn, serialize, deserialize } from '../src/logic/meta.js';
import { OBJECTS } from '../src/data/objects.js';
import { TRAIN_OBJECTS, TRAIN_USES, INES } from '../src/data/train_objects.js';
import { SOULS, soulView } from '../src/data/souls.js';
import { PHRASES, ENDINGS } from '../src/data/notebook.js';
import { TRAIN } from '../src/data/train.js';

const ALL = new Set(['custodio_sentado', 'custodio_de_pe', 'relogio_para_tras', 'telefone_toca', 'estacao_apodrece', 'horario_alvorada']);
const S = (id) => OBJECTS.find((o) => o.id === id);
const Tr = (id) => TRAIN_OBJECTS.find((o) => o.id === id);
const INES_OBJ = { id: 'ines', actions: INES.actions };

// avança o relógio da tentativa até à volta n (chegada) ou até uma etapa/tempo
function toLoop(r, n) { while (r.loop < n && !r.ended) tick(r, 1); }
function toStage(r, stage, t = 0) { let g = 0; while (!(r.stage === stage && r.t >= t) && g++ < 2000) tick(r, 0.5); }
const ctxOf = (r, extra = {}) => ({ ready: ALL, cond: (c) => (c === 'tunelParado' ? r.loop === 3 && trainState(r, TRAIN).stopped && trainState(r, TRAIN).inTunnel : false), ...extra });
// efeitos (o que src/game/story.js faz)
function effect(name, r, facts) {
  if (name === 'lanterna_pegar') takeLantern(r);
  if (name === 'lanterna_pousar') dropLantern(r);
  if (name === 'troca') giveLantern(r);
  if (name === 'lanterna_gancho') { if (hangLanternOk(r, facts)) { if (r.lantern) dropLantern(r); r.flags.lanterna_gancho = true; } else if (!r.lantern) takeLantern(r); }
  if (name === 'apito') return alvoradaReady(r, facts) ? 4 : 0;
  return 0;
}
const act = (o, id, r, input, facts = {}, extra = {}) => {
  const res = doAction(o, id, r, input, { ...ctxOf(r, extra), facts });
  assert.ok(res.ok, `${o.id}.${id}: ${res.reason || ''}`);
  return { res, end: res.effect && !res.failed ? effect(res.effect, r, facts) : 0 };
};
const finalOf = (r, secs) => { const ev = tickLantern(r, secs); const f = ev.find((e) => e.type === 'final'); return f ? f.ending : 0; };
const starStrokes = () => {
  const c = []; for (let a = 0; a <= Math.PI * 2.05; a += 0.12) c.push({ x: 120 + Math.cos(a) * 80, y: 120 + Math.sin(a) * 80 });
  const s = []; for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + (i * 4 * Math.PI) / 5; const p = { x: 120 + Math.cos(a) * 60, y: 120 + Math.sin(a) * 60 }; if (s.length) { const q = s[s.length - 1]; for (let k = 1; k <= 6; k++) s.push({ x: q.x + ((p.x - q.x) * k) / 6, y: q.y + ((p.y - q.y) * k) / 6 }); } else s.push(p); }
  return [c, s];
};
// chave triangular (V1) e cabine aberta (V2): passos comuns aos finais 1, 2 e 4
function keyAndCab(r) {
  act(S('custodio'), 'chave', r);
  assert.ok(r.inv.includes('chave_triangular') && r.flags.roubou_chave);
  toLoop(r, 2);
  const u = useItemOn('chave_triangular', Tr('porta_cabine'), r, TRAIN_USES, ctxOf(r));
  assert.ok(u.ok && r.flags.cabine_aberta);
}

test('final 1 "O Maquinista": chave, cabine, lanterna na mão ao terceiro apito', () => {
  const r = newRun();
  keyAndCab(r);
  const lant = Tr('lanterna');
  assert.ok(r.loop >= lant.loops[0] && r.flags[lant.needFlag], 'a lanterna existe a partir da V2 com a cabine aberta');
  act(lant, 'pegar', r);
  assert.equal(finalOf(r, 59), 0);
  assert.equal(finalOf(r, 2), 1);
});

test('final 1 também no fim da V6, sem sair', () => {
  const r = newRun();
  const ev = [];
  for (let i = 0; i < 2000 && !r.ended; i++) ev.push(...tick(r, 1));
  assert.equal(r.ended, 'maquinista');
  assert.ok(ev.some((e) => e.type === 'fim_v6'));
});

test('final 2 "A Troca": a partir da V3, lanterna na mão e "Segura isto um segundo." à Inês', () => {
  const r = newRun();
  keyAndCab(r);
  act(Tr('lanterna'), 'pegar', r);
  // na V2 ainda não há troca (a Inês só aparece na V3)
  assert.ok(!viewObject(INES_OBJ, r, ctxOf(r)).actions.some((a) => a.id === 'segura'));
  dropLantern(r);
  toLoop(r, 3);
  act(Tr('lanterna'), 'pegar', r);
  assert.ok(viewObject(INES_OBJ, r, ctxOf(r)).actions.some((a) => a.id === 'segura'));
  act(INES_OBJ, 'segura', r);
  assert.ok(r.flags.ines_lanterna && !r.flags.lanterna_na_mao);
  assert.equal(finalOf(r, 61), 2);
});

test('final 3 "Fora da Linha": giz e chave quadrada, alavanca no túnel parado da V3, signo no chão', () => {
  const r = newRun();
  act(S('gaveta'), 'giz', r);
  act(S('gaveta'), 'chave', r);
  assert.ok(r.inv.includes('giz') && r.inv.includes('chave_quadrada'));
  toLoop(r, 3);
  // fora da paragem a alavanca não faz nada (e não gasta)
  toStage(r, 'viagem', 10);
  const m0 = r.matches;
  const no = useItemOn('chave_quadrada', Tr('alavanca'), r, TRAIN_USES, ctxOf(r));
  assert.ok(no.free && r.matches === m0 && !r.flags.portas_tunel);
  // na paragem do túnel abre as portas
  toStage(r, 'viagem', TRAIN.tunnel.stopAt + 1);
  const ts = trainState(r, TRAIN);
  assert.ok(ts.stopped && ts.inTunnel && !ts.lightsOn);
  const yes = useItemOn('chave_quadrada', Tr('alavanca'), r, TRAIN_USES, ctxOf(r));
  assert.ok(yes.ok && yes.effect === 'abrir_tunel' && r.flags.portas_tunel);
  // desenhar o signo (círculo e estrela) com o giz
  const chao = Tr('chao_tunel');
  const { res } = act(chao, 'desenhar', r);
  assert.equal(res.effect, 'saimao');
  assert.ok(checkSaimao(starStrokes()).ok);
  r.flags.saimao = true;
  // o comboio volta a andar ao fim de 60 s: quem fica dentro do signo sai da linha
  toStage(r, 'viagem', TRAIN.tunnel.stopAt + TRAIN.tunnel.stopFor + 1);
  assert.ok(!trainState(r, TRAIN).stopped && r.flags.saimao);
});

test('final 4 "Alvorada": seis nomes, fotografia no suporte, lanterna no gancho, ALVORADA, apito — exatamente 4 fósforos', () => {
  const r = newRun(), meta = newMeta();
  act(S('cofre'), 'abrir', r, '1411');
  act(S('cofre'), 'foto', r);
  assert.ok(r.inv.includes('fotografia'));
  toLoop(r, 1);
  keyAndCab(r); // a cabine fica aberta numa volta anterior
  toLoop(r, 5);
  assert.equal(r.matches, LOOP.matches);
  // ler os 6 bilhetes com luz (grátis)
  for (const s of SOULS) learn(meta, soulView(s, 5, true).facts, PHRASES);
  assert.ok(NAMES.every((n) => meta.facts['nome_' + n]));
  const u = useItemOn('fotografia', Tr('suporte'), r, TRAIN_USES, ctxOf(r));
  assert.ok(u.ok && r.flags.foto_suporte);
  act(Tr('gancho'), 'pendurar', r, undefined, meta.facts);
  assert.ok(r.flags.lanterna_gancho && !r.lantern, 'a lanterna fica no gancho, não na mão');
  act(Tr('rolo'), 'escrever', r, 'ALVORADA', meta.facts);
  assert.ok(r.flags.rolo_alvorada);
  const { end } = act(Tr('apito'), 'puxar', r, undefined, meta.facts);
  assert.equal(end, 4);
  assert.equal(r.matches, 0, 'exatamente 4 fósforos');
});

test('bloqueios do secreto: sem nomes a lanterna volta à mão; fora de ordem o apito não abre; na V4 não dá; sem fósforos falha', () => {
  const base = () => { const r = newRun(); r.loop = 5; r.flags.cabine_aberta = true; r.inv.push('fotografia'); return r; };
  const facts = {}; for (const n of NAMES) facts['nome_' + n] = true;
  // sem os seis nomes
  let r = base();
  useItemOn('fotografia', Tr('suporte'), r, TRAIN_USES, ctxOf(r));
  act(Tr('gancho'), 'pendurar', r, undefined, { ...facts, nome_laura: false });
  assert.ok(!r.flags.lanterna_gancho && r.lantern && r.lantern.by === 'nuno', 'a luz volta à mão e a contagem começa');
  // apito antes do rolo
  r = base();
  useItemOn('fotografia', Tr('suporte'), r, TRAIN_USES, ctxOf(r));
  act(Tr('gancho'), 'pendurar', r, undefined, facts);
  assert.equal(act(Tr('apito'), 'puxar', r, undefined, facts).end, 0);
  // V4
  r = base(); r.loop = 4; r.flags.foto_suporte = true;
  assert.ok(!hangLanternOk(r, facts));
  // um fósforo gasto antes nessa volta: o último passo fica sem fósforo
  r = base(); r.matches = 3;
  useItemOn('fotografia', Tr('suporte'), r, TRAIN_USES, ctxOf(r));
  act(Tr('gancho'), 'pendurar', r, undefined, facts);
  act(Tr('rolo'), 'escrever', r, 'ALVORADA', facts);
  const res = doAction(Tr('apito'), 'puxar', r, undefined, { ...ctxOf(r), facts });
  assert.ok(!res.ok && res.reason === 'sem_fosforos');
});

test('bloqueios: lanterna pousada pára os apitos; pegar outra vez recomeça do zero', () => {
  const r = newRun(); r.loop = 3; r.flags.cabine_aberta = true;
  act(Tr('lanterna'), 'pegar', r);
  tickLantern(r, 30);
  act(Tr('lanterna'), 'pousar', r);
  assert.equal(finalOf(r, 100), 0);
  act(Tr('lanterna'), 'pegar', r);
  assert.equal(finalOf(r, 59), 0);
  assert.equal(finalOf(r, 2), 1);
});

test('reinício: morrer repõe a tentativa (volta, fósforos, inventário, sinais) e guarda o caderno e os finais', () => {
  const meta = newMeta();
  learn(meta, ['data_1411'], PHRASES);
  addEnding(meta, 3);
  const r = newRun();
  act(S('gaveta'), 'giz', r);
  toLoop(r, 3);
  const again = newRun(); // o que game.reset() faz ao morrer
  assert.deepEqual([again.loop, again.matches, again.inv.length, Object.keys(again.flags).length], [1, LOOP.matches, 0, 0]);
  const back = deserialize(serialize(meta));
  assert.ok(back.facts.data_1411 && back.endings.includes(3));
  // "Novo jogo" apaga o caderno e os finais, mas não as definições
  const fresh = Object.assign(back, newMeta(), { settings: back.settings });
  assert.equal(fresh.endings.length, 0);
});

test('fósforos: 4 por volta; tapar a cara do Custódio dá 5 na volta seguinte; a mala dá +2 nessa volta', () => {
  const r = newRun();
  act(S('gaveta'), 'giz', r);
  assert.equal(r.matches, 3);
  toLoop(r, 4);
  assert.equal(r.matches, 4);
  r.flags.viu_rosto = true;
  act(S('custodio'), 'tapar', r, undefined, {}, { lit: true });
  assert.equal(r.matches, 3);
  toLoop(r, 5);
  assert.equal(r.matches, 5, 'Alguém te agradece.');
  act(Tr('mala'), 'abrir', r);
  assert.equal(r.matches, 6);
  toLoop(r, 6);
  assert.equal(r.matches, 4);
});

test('pistas: todos os objetos (estação, comboio, almas, Inês) têm texto em todas as voltas', () => {
  for (const o of [...OBJECTS, ...TRAIN_OBJECTS]) {
    for (let l = 1; l <= 6; l++) {
      const r = { ...newRun(), loop: l };
      for (const lit of [false, true]) {
        const v = viewObject(o, r, { ready: ALL, lit });
        assert.ok(v.text && v.text.length > 8, `${o.id} V${l}${lit ? ' com luz' : ''}`);
      }
    }
  }
  for (const s of SOULS) for (let l = 3; l <= 6; l++) assert.ok(soulView(s, l, true).text && soulView(s, l, false).text);
  for (const k of ['first', 'souls', 'dark', 'lit', 'holding']) assert.ok(INES[k]);
  assert.equal(ENDINGS.length, 4);
});

test('imagens: cada id da lista do GUIÃO (§11) é usado pelo jogo', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const guiao = readFileSync(join(root, 'GUIAO.md'), 'utf8');
  const sec = guiao.slice(guiao.indexOf('## 11.'), guiao.indexOf('## 12.'));
  const ids = [...new Set(sec.match(/`((?:img|ret)_[a-z0-9_]+)`/g).map((s) => s.slice(1, -1)))];
  assert.ok(ids.length > 40);
  let src = '';
  (function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (n.endsWith('.js')) src += readFileSync(p, 'utf8'); } })(join(root, 'src'));
  // retratos das almas: montados a partir do id da alma (ret_alma_<id>)
  const missing = ids.filter((id) => !src.includes(`'${id}'`) && !src.includes(`"${id}"`));
  assert.deepEqual(missing, []);
});

test('imagens: todas as que o jogo pede existem (nenhum ecrã preto com marcador)', () => {
  const root = fileURLToPath(new URL('..', import.meta.url));
  const existe = new Set(JSON.parse(readFileSync(join(root, 'assets/imagens/existentes.json'), 'utf8')));
  let src = '';
  (function walk(d) { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) walk(p); else if (n.endsWith('.js')) src += readFileSync(p, 'utf8'); } })(join(root, 'src'));
  const pedidas = [...new Set([...src.matchAll(/['"]((?:img|ret)_[a-z0-9_]+)['"]/g)].map((m) => m[1]))];
  assert.ok(pedidas.length > 40);
  assert.deepEqual(pedidas.filter((id) => !existe.has(id)), []);
});
