// Uma tentativa (run): voltas, relógio, fósforos, inventário e estado do mundo. JS puro e determinístico.
// Volta (GUIÃO §5): o comboio chega, espera 45 s de portas abertas, parte, viaja ~3 min e volta a Santa Luzia.
// Na primeira volta o Nuno chega antes do comboio (espera inicial).
export const LOOP = { wait: 35, arrive: 7, doors: 45, depart: 5, travel: 175, max: 6, matches: 4 };
export const STAGES = ['espera', 'chegada', 'portas', 'partida', 'viagem'];

export function newRun() {
  return {
    loop: 1, stage: 'espera', t: 0, total: 0, sinceArrival: -LOOP.wait,
    matches: LOOP.matches, nextBonus: 0,
    inv: [], flags: {}, aboard: false, ended: null,
  };
}

function stageLen(run) {
  return { espera: LOOP.wait, chegada: LOOP.arrive, portas: LOOP.doors, partida: LOOP.depart, viagem: LOOP.travel }[run.stage];
}

// Avança o relógio da volta. Devolve a lista de eventos que aconteceram (por ordem).
export function tick(run, dt) {
  const ev = [];
  if (run.ended) return ev;
  run.t += dt; run.total += dt; run.sinceArrival += dt;
  while (run.t >= stageLen(run)) {
    run.t -= stageLen(run);
    const i = STAGES.indexOf(run.stage);
    if (run.stage === 'viagem') {
      if (run.loop >= LOOP.max) { run.ended = 'maquinista'; ev.push({ type: 'fim_v6' }); return ev; }
      run.loop++;
      run.matches = LOOP.matches + run.nextBonus;
      run.nextBonus = 0;
      run.stage = 'chegada';
      run.sinceArrival = 0;
      ev.push({ type: 'volta', loop: run.loop }, { type: 'chegada' });
    } else {
      run.stage = STAGES[i + 1];
      if (run.stage === 'chegada') { run.sinceArrival = 0; ev.push({ type: 'chegada' }); }
      if (run.stage === 'portas') ev.push({ type: 'portas_abrem' });
      if (run.stage === 'partida') ev.push({ type: 'portas_fecham' }, { type: 'partida' });
      if (run.stage === 'viagem') ev.push({ type: 'viagem' });
    }
  }
  return ev;
}

// Relógio do Nuno: 23:59 à chegada do comboio; anda enquanto a volta dura; volta a 23:59 na chegada seguinte.
export function watch(run) {
  const s = Math.floor(run.sinceArrival);
  const m = 23 * 60 + 59 + Math.floor(s / 60);
  const hh = Math.floor((((m % 1440) + 1440) % 1440) / 60), mm = (((m % 1440) + 1440) % 1440) % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

// Fósforos: cada ação forte gasta um. Devolve false se não houver.
export function spendMatch(run, n = 1) {
  if (run.matches < n) return false;
  run.matches -= n;
  return true;
}
export function addMatches(run, n) { run.matches += n; }

export function hasItem(run, id) { return run.inv.includes(id); }
export function addItem(run, id) { if (!run.inv.includes(id)) run.inv.push(id); }
export function removeItem(run, id) { run.inv = run.inv.filter((x) => x !== id); }
export function setFlag(run, k, v = true) { run.flags[k] = v; }

// Combinações do inventário: devolve o resultado ou null. regras: [{a, b, give, take:[...]}]
export function combine(run, a, b, rules) {
  const r = rules.find((x) => (x.a === a && x.b === b) || (x.a === b && x.b === a));
  if (!r || !hasItem(run, a) || !hasItem(run, b)) return null;
  for (const t of r.take || [a, b]) removeItem(run, t);
  if (r.give) addItem(run, r.give);
  return r;
}

// Escolhe a variante de um objeto para a volta atual: o.v = { 1: {...}, 4: {...} } (a última ≤ volta).
// Uma variante com "scene" só vale quando o cenário já mostra essa mudança (ready: Set de cenas prontas);
// assim o texto nunca descreve uma coisa que não está no ecrã.
export function variantFor(o, loop, ready) {
  if (!o.v) return o;
  let best = null;
  for (const k of Object.keys(o.v).map(Number).sort((a, b) => a - b)) {
    const v = o.v[k];
    if (k <= loop && (!v.scene || (ready && ready.has(v.scene)))) best = v;
  }
  return best ? { ...o, ...best } : o;
}
