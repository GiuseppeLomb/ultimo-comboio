// O que muda em cada volta (GUIÃO §5, §6, §9, §10). JS puro e determinístico: o main.js só desenha e toca.
import { LOOP } from './run.js';

export const STORY = {
  whistles: [20, 40, 60], // apitos com a lanterna na mão (o terceiro decide o final)
  outage: { loop: 5, at: 50, len: 20 }, // V5: as luzes do comboio falham 20 s a meio da viagem
  inesDark: 6, // segundos às escuras (sem luz por perto) até as almas levarem a Inês
  intercom: { 5: 'Próxima paragem: Santa Luzia. Próxima paragem: Santa Luzia.', 6: 'Próxima paragem: tu.' },
  phoneLoop: 3,
  morseLoop: 2,
};

const hash = (n) => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };

// ---------- lanterna ----------
// run.lantern = null | { by: 'nuno' | 'ines', t, n }
export function takeLantern(run) { run.lantern = { by: 'nuno', t: 0, n: 0 }; run.flags.lanterna_na_mao = true; }
export function dropLantern(run) { run.lantern = null; run.flags.lanterna_na_mao = false; }
export function giveLantern(run) { if (run.lantern) { run.lantern.by = 'ines'; run.flags.lanterna_na_mao = false; run.flags.ines_lanterna = true; } }

// Avança a contagem. Devolve eventos: { type: 'apito', n } e, ao terceiro, { type: 'final', ending }.
export function tickLantern(run, dt) {
  const L = run.lantern, ev = [];
  if (!L || run.ended) return ev;
  L.t += dt;
  while (L.n < STORY.whistles.length && L.t >= STORY.whistles[L.n]) {
    L.n++;
    ev.push({ type: 'apito', n: L.n });
    if (L.n === STORY.whistles.length) ev.push({ type: 'final', ending: L.by === 'ines' ? 2 : 1 });
  }
  return ev;
}

// ---------- luzes do comboio por volta ----------
// k 0..1 para as luzes interiores. ts: estado do comboio (trainState). t: tempo do jogo (para falhas).
export function trainLightK(run, ts, t) {
  if (!ts.lightsOn) return 0; // túnel da V3
  if (inOutage(run)) return 0;
  const l = run.loop;
  if (l < 2) return 1;
  // falhas: V2 tremidas curtas; V4–V6 escuros de 0,6–1,6 s a cada 9–16 s
  const slot = Math.floor(t / 12.5);
  const start = slot * 12.5 + hash(slot + l * 17) * 6;
  const len = l >= 4 ? 0.6 + hash(slot * 3 + 1) * 1.0 : 0.25 + hash(slot * 5 + 2) * 0.3;
  if (t >= start && t < start + len) return l >= 4 ? 0 : 0.15 + 0.2 * hash(Math.floor(t * 20));
  return 1;
}
export function inOutage(run) {
  const o = STORY.outage;
  return run.loop === o.loop && run.stage === 'viagem' && run.t >= o.at && run.t < o.at + o.len;
}

// ---------- candeeiro 1 em Morse (V2, só quando ficas na estação) ----------
const MORSE = { A: '.-', L: '.-..', V: '...-', O: '---', R: '.-.', D: '-..' };
export const MORSE_WORD = 'ALVORADA';
export const MORSE_TEXT = MORSE_WORD.split('').map((c) => MORSE[c].replace(/\./g, '·').replace(/-/g, '−')).join('   ');
const UNIT = 0.28;
const SEQ = (() => {
  const s = [];
  MORSE_WORD.split('').forEach((c, i) => {
    MORSE[c].split('').forEach((m, j) => { if (j) s.push([0, 1]); s.push([1, m === '.' ? 1 : 3]); });
    s.push([0, i === MORSE_WORD.length - 1 ? 9 : 3]);
  });
  return s;
})();
const SEQ_LEN = SEQ.reduce((a, [, u]) => a + u, 0) * UNIT;
export function morseOn(t) {
  let x = ((t % SEQ_LEN) + SEQ_LEN) % SEQ_LEN;
  for (const [on, u] of SEQ) { x -= u * UNIT; if (x < 0) return !!on; }
  return false;
}
export const MORSE_CYCLE = SEQ_LEN;
export function morseActive(run, aboard) { return run.loop === STORY.morseLoop && !aboard && (run.stage === 'viagem' || run.stage === 'espera'); }

// ---------- final secreto "Alvorada" (GUIÃO §10, por esta ordem, V5 ou V6, na cabine) ----------
export const NAMES = ['maria', 'joaquim', 'rita', 'padre', 'fernando', 'laura'];
export function namesKnown(facts) { return NAMES.every((n) => facts['nome_' + n]); }
// Pendurar a lanterna no gancho: só fica se já souberes os seis nomes e a fotografia estiver no suporte.
export function hangLanternOk(run, facts) { return run.loop >= 5 && namesKnown(facts) && !!run.flags.foto_suporte; }
// Puxar o apito três vezes: abre a Alvorada se tudo estiver no sítio.
export function alvoradaReady(run, facts) { return hangLanternOk(run, facts) && !!run.flags.lanterna_gancho && !!run.flags.rolo_alvorada; }

// ---------- intercomunicador e apitos da V6 ----------
export function intercomLine(loop) { return STORY.intercom[loop] || null; }
// V6: os apitos começam sozinhos (de 35 em 35 s, ao longe, durante toda a volta)
export function selfWhistle(run, prevTotal) {
  if (run.loop < LOOP.max) return false;
  return Math.floor(prevTotal / 35) !== Math.floor(run.total / 35);
}
