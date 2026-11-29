// Música por etapas, à letra de assets/audio/musica/musica.json:
// fundo em loop alinhado à grelha de compassos; camada variável gerada ao vivo com notas soltas
// (células por acorde, sem repetir seguida, silêncios, humanização ±7 ms, velocidade 0.85±0.1, fade-out 0,35 s);
// troca de etapa no início de um compasso com crossfade de 2 compassos.
const M = 'musica/';

export function createMusic(A) {
  let spec = null, t0 = null, cur = null, stageName = null, timer = 0;
  let slot = 0, lastCell = -1, lastSilence = false, grau = 1, loopIdx = 0, nextSolo = 0;

  const S = {
    async init() {
      spec = await (await fetch('assets/audio/' + M + 'musica.json')).json();
    },
    get stage() { return stageName; },
    setStage(name) {
      if (!A.ctx || !spec || name === stageName) return;
      const st = spec.etapas[name];
      if (!st) return;
      const BAR = spec.compasso_s, now = A.ctx.currentTime;
      if (t0 === null) t0 = now + 0.15;
      const k = Math.max(0, Math.ceil((now + 0.12 - t0) / BAR));
      const tb = t0 + k * BAR;
      const fadeDur = BAR * 2;
      if (cur) {
        const old = cur;
        old.gain.gain.setValueAtTime(old.gain.gain.value, tb);
        old.gain.gain.linearRampToValueAtTime(0, tb + fadeDur);
        try { old.src.stop(tb + fadeDur + 0.1); } catch (e) { /* ok */ }
      }
      cur = null;
      stageName = name;
      grau = 1; loopIdx = 0; lastCell = -1; lastSilence = false;
      slot = Math.ceil(k / 2) * 2; // células de 8 tempos = 2 compassos
      nextSolo = tb + 4;
      const file = fundoFile(name, 1);
      if (!file) return;
      A.load(file).then((buf) => {
        if (!buf || stageName !== name) return;
        const start = Math.max(tb, A.ctx.currentTime + 0.05);
        const off = (start - t0) % spec.duracao_loop_s;
        const h = A.sourceAt(buf, start, { bus: 'music', loop: name !== 'voltas_3_4', offset: off, gain: 0 });
        h.gain.gain.setValueAtTime(0, start);
        h.gain.gain.linearRampToValueAtTime(1, start + fadeDur);
        cur = h;
        if (name === 'voltas_3_4') scheduleGrau(start - off + spec.duracao_loop_s, buf);
      });
      for (const n of notesFor(name)) A.load(n);
      if (!timer) timer = setInterval(tick, 120);
    },
    stop(fade = 2) {
      if (cur && A.ctx) { cur.gain.gain.setTargetAtTime(0, A.ctx.currentTime, fade / 3); try { cur.src.stop(A.ctx.currentTime + fade + 0.2); } catch (e) { /* ok */ } }
      cur = null; stageName = null;
    },
    // Imagem de choque: música única + impacto, música da etapa a 20% durante 6 s.
    shock() {
      if (!A.ctx) return;
      A.load(M + 'unicos/choque.ogg').then((b) => b && A.sourceAt(b, A.ctx.currentTime, { bus: 'sfx', gain: 0.9 }));
      A.play('sobrenatural/impacto_imagem_choque', { vary: false });
      A.duckMusic(0.2, 6);
    },
    final(which) {
      S.stop(1.5);
      const f = which === 'alvorada' ? 'final_alvorada' : 'final_desfazer';
      A.load(M + 'unicos/' + f + '.ogg').then((b) => b && A.sourceAt(b, A.ctx.currentTime + 0.5, { bus: 'music' }));
    },
  };

  function fundoFile(name, g) {
    const st = spec.etapas[name];
    if (!st || !st.fundo) return null;
    if (name === 'voltas_3_4') return M + `loops/voltas_3_4_grau_${g}.ogg`;
    return M + st.fundo;
  }
  function instrument(name) {
    const c = spec.etapas[name] && spec.etapas[name].camada;
    if (!c) return null;
    if (c.startsWith('clarinete')) return 'clarinete';
    return c;
  }
  function noteFile(inst, nota, dur) {
    if (inst === 'piano') return M + `instrumentos/piano/${nota}.ogg`;
    if (inst === 'guitarra') return M + `instrumentos/guitarra/${nota}_${dur <= 1 ? 'curta' : 'tremulo'}.ogg`;
    return M + `instrumentos/clarinete/${nota}_oitava_abaixo.ogg`;
  }
  function notesFor(name) {
    const inst = instrument(name);
    if (!inst) return [];
    const ns = ['A3', 'B3', 'C4', 'D4', 'E4', 'F4', 'G3', 'G4'];
    if (inst === 'guitarra') return ns.flatMap((n) => [noteFile(inst, n, 1), noteFile(inst, n, 2)]);
    return ns.map((n) => noteFile(inst, n, 2));
  }
  function scheduleGrau(at, buf) {
    // sobe 1 grau a cada loop (fica no 4)
    const name = stageName;
    const run = () => {
      if (stageName !== name || !A.ctx) return;
      loopIdx++;
      const g = Math.min(4, 1 + loopIdx);
      A.load(fundoFile(name, g)).then((b) => {
        if (!b || stageName !== name) return;
        const h = A.sourceAt(b, at, { bus: 'music', loop: g === 4 });
        const prev = cur;
        cur = h;
        if (prev) try { prev.src.stop(at); } catch (e) { /* ok */ }
        grau = g;
        if (g < 4) { at += spec.duracao_loop_s; setTimeout(run, Math.max(0, (at - A.ctx.currentTime - 3) * 1000)); }
      });
    };
    setTimeout(run, Math.max(0, (at - A.ctx.currentTime - 3) * 1000));
  }
  function playNote(inst, nota, start, dur, vel, rate = 1) {
    const f = noteFile(inst, nota, dur / (60 / spec.bpm));
    const p = A.loaded(f);
    if (!p) { A.load(f); return; }
    p.then((buf) => {
      if (!buf || !A.ctx || start < A.ctx.currentTime - 0.02) return;
      const h = A.sourceAt(buf, start, { bus: 'music', gain: vel, rate });
      h.gain.gain.setValueAtTime(vel, start + dur);
      h.gain.gain.setTargetAtTime(0, start + dur, 0.35 / 3);
      h.src.stop(start + dur + 0.6);
    });
  }
  function tick() {
    if (!A.ctx || !spec || !stageName) return;
    const now = A.ctx.currentTime, BAR = spec.compasso_s, beat = 60 / spec.bpm;
    const st = spec.etapas[stageName];
    const inst = instrument(stageName);
    if (!inst) return;
    if (stageName === 'voltas_5_6_e_tunel') {
      // clarinete solto: uma nota ao acaso a cada 6–14 s, 2,5–4,5 s
      if (now + 0.5 >= nextSolo) {
        const nota = ['A3', 'B3', 'C4', 'D4', 'F4'][Math.floor(Math.random() * 5)];
        playNote('clarinete', nota, nextSolo, 2.5 + Math.random() * 2, 0.8 + Math.random() * 0.15);
        nextSolo += 6 + Math.random() * 8;
      }
      return;
    }
    const chords = spec.acordes_por_compasso;
    while (t0 + slot * BAR < now + 1.6) {
      const ts = t0 + slot * BAR;
      const chord = chords[slot % chords.length];
      let prob = typeof st.silencio_prob === 'number' ? st.silencio_prob : 0.15;
      if (stageName === 'voltas_3_4') prob = 0.3 + (0.3 * (grau - 1)) / 3;
      const silent = !lastSilence && Math.random() < prob;
      lastSilence = silent;
      if (!silent && ts > now) {
        const cells = spec.celulas_melodia[chord];
        let ci;
        do ci = Math.floor(Math.random() * cells.length); while (cells.length > 1 && ci === lastCell);
        lastCell = ci;
        const detune = stageName === 'voltas_3_4' ? (Math.random() * 2 - 1) * 0.3 * (grau / 4) : 0;
        for (const n of cells[ci]) {
          const hum = (Math.random() * 2 - 1) * 0.007;
          const vel = 0.85 + (Math.random() * 2 - 1) * 0.1 + (n.tempo === 0 ? 0.08 : 0);
          playNote(inst, n.nota, ts + n.tempo * beat + hum, n.duracao * beat, vel, Math.pow(2, detune / 12));
        }
      }
      slot += 2;
    }
  }
  return S;
}
