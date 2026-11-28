// Som mínimo gerado em WebAudio (a fase 6 completa). Só arranca depois do primeiro clique.
export function createSound() {
  let ctx = null, master, hum, humGain, flameGain, heart = 0;
  let muted = false;
  const S = {
    get ready() { return !!ctx; },
    start() {
      if (ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      master = ctx.createGain(); master.gain.value = 0.8; master.connect(ctx.destination);
      const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
      const d = noise.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      S.noise = noise;
      const src = () => { const s = ctx.createBufferSource(); s.buffer = noise; s.loop = true; s.start(); return s; };
      // vento
      const wf = ctx.createBiquadFilter(); wf.type = 'bandpass'; wf.frequency.value = 380; wf.Q.value = 0.6;
      const wg = ctx.createGain(); wg.gain.value = 0.09;
      src().connect(wf); wf.connect(wg); wg.connect(master);
      const lfo = ctx.createOscillator(); lfo.frequency.value = 0.06;
      const lg = ctx.createGain(); lg.gain.value = 220; lfo.connect(lg); lg.connect(wf.frequency); lfo.start();
      const lfo2 = ctx.createOscillator(); lfo2.frequency.value = 0.11;
      const lg2 = ctx.createGain(); lg2.gain.value = 0.05; lfo2.connect(lg2); lg2.connect(wg.gain); lfo2.start();
      // drone grave
      const dl = ctx.createBiquadFilter(); dl.type = 'lowpass'; dl.frequency.value = 180;
      const dg = ctx.createGain(); dg.gain.value = 0.06; dl.connect(dg); dg.connect(master);
      for (const f of [41.2, 61.7, 62.1]) { const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.connect(dl); o.start(); }
      // zumbido das lâmpadas
      hum = ctx.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 100;
      const hf = ctx.createBiquadFilter(); hf.type = 'bandpass'; hf.frequency.value = 300; hf.Q.value = 3;
      humGain = ctx.createGain(); humGain.gain.value = 0;
      hum.connect(hf); hf.connect(humGain); humGain.connect(master); hum.start();
      // chama
      const ff = ctx.createBiquadFilter(); ff.type = 'bandpass'; ff.frequency.value = 1800; ff.Q.value = 0.8;
      flameGain = ctx.createGain(); flameGain.gain.value = 0;
      src().connect(ff); ff.connect(flameGain); flameGain.connect(master);
    },
    resume() { if (ctx && ctx.state === 'suspended') ctx.resume(); },
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : 0.8; },
    hum(level) { if (humGain) humGain.gain.setTargetAtTime(level * 0.035, ctx.currentTime, 0.03); },
    flame(on) { if (flameGain) flameGain.gain.setTargetAtTime(on ? 0.025 : 0, ctx.currentTime, 0.05); },
    click() {
      if (!ctx) return;
      const s = ctx.createBufferSource(); s.buffer = S.noise;
      const f = ctx.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 2500;
      const g = ctx.createGain(); const t = ctx.currentTime;
      g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.05);
      s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + 0.06);
    },
    step(vol) {
      if (!ctx || vol < 0.01) return;
      const t = ctx.currentTime;
      const s = ctx.createBufferSource(); s.buffer = S.noise;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 260;
      const g = ctx.createGain(); g.gain.setValueAtTime(vol * 0.5, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + 0.2);
      const o = ctx.createOscillator(); o.type = 'square'; o.frequency.setValueAtTime(70 + Math.random() * 30, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.15);
      const og = ctx.createGain(); og.gain.setValueAtTime(vol * 0.04, t); og.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      o.connect(og); og.connect(master); o.start(t); o.stop(t + 0.16);
    },
    heartbeat(dt, level) {
      if (!ctx || level <= 0) { heart = 0; return; }
      heart -= dt;
      if (heart > 0) return;
      heart = 1.1 - level * 0.55;
      const t = ctx.currentTime;
      for (const [o2, v] of [[0, 1], [0.16, 0.7]]) {
        const o = ctx.createOscillator(); o.frequency.setValueAtTime(58, t + o2); o.frequency.exponentialRampToValueAtTime(34, t + o2 + 0.12);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t + o2); g.gain.exponentialRampToValueAtTime(0.3 * v * level, t + o2 + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + o2 + 0.14);
        o.connect(g); g.connect(master); o.start(t + o2); o.stop(t + o2 + 0.16);
      }
    },
    tear() {
      if (!ctx) return;
      const t = ctx.currentTime;
      const s = ctx.createBufferSource(); s.buffer = S.noise;
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.setValueAtTime(3000, t); f.frequency.exponentialRampToValueAtTime(200, t + 1.0);
      const g = ctx.createGain(); g.gain.setValueAtTime(0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 1.1);
      s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + 1.2);
    },
  };
  return S;
}
