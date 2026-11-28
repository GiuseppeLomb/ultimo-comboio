// Motor de som (Web Audio). Regras de assets/LEIA-ME.md:
// música 60%, ambiente 70%, efeitos 100%, DynamicsCompressor no fim; variações _01/_02 ao acaso sem repetir
// seguido, tom ±4% e volume ±10%; PannerNode HRTF para sons com posição; reverb por zona; passa-baixo atrás de paredes.
const BASE = 'assets/audio/';

const ZONES = {
  aberto: { secs: 2.8, decay: 2.2, damp: 0.55, wet: 0.32 }, // plataforma: longo e frio
  interior: { secs: 0.7, decay: 3.0, damp: 0.35, wet: 0.22 }, // bilheteira
  carruagem: { secs: 0.55, decay: 2.6, damp: 0.15, wet: 0.28, metal: 0.0045 }, // curto e metálico
  wc: { secs: 0.35, decay: 2.0, damp: 0.05, wet: 0.3 }, // curto e duro
  tunel: { secs: 5.5, decay: 1.6, damp: 0.5, wet: 0.5 }, // muito longo
};

function makeIR(ctx, z) {
  const n = Math.floor(ctx.sampleRate * z.secs);
  const buf = ctx.createBuffer(2, n, ctx.sampleRate);
  const comb = z.metal ? Math.floor(ctx.sampleRate * z.metal) : 0;
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n;
      const v = (Math.random() * 2 - 1) * Math.pow(1 - t, z.decay);
      lp += (v - lp) * (1 - z.damp * (0.5 + t * 0.5));
      d[i] = lp + (comb && i > comb ? d[i - comb] * 0.45 : 0);
    }
  }
  return buf;
}

function preferredExt() {
  try {
    const forced = new URLSearchParams(location.search).get('audio'); // ?audio=m4a para testar o formato do iPhone
    if (forced === 'm4a' || forced === 'ogg') return '.' + forced; return document.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"') ? '.ogg' : '.m4a'; } catch (e) { return '.ogg'; }
}

export function createAudio() {
  let ctx = null, master, comp, send, musicDuck, ext = preferredExt();
  const buses = {}, wet = {}, groups = new Map(), loops = new Set(), last = new Map(), bufs = new Map();
  let occl = null, zone = 'aberto', vol = 1, muted = false;

  const A = {
    get ctx() { return ctx; },
    get ready() { return !!ctx; },
    async start() {
      if (ctx) return;
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
      comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -16; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.004; comp.release.value = 0.25;
      comp.connect(ctx.destination);
      master = ctx.createGain(); master.gain.value = muted ? 0 : vol; master.connect(comp);
      musicDuck = ctx.createGain(); musicDuck.connect(master);
      for (const [k, g] of [['music', 0.6], ['amb', 0.7], ['sfx', 1.0]]) {
        buses[k] = ctx.createGain(); buses[k].gain.value = g;
        buses[k].connect(k === 'music' ? musicDuck : master);
      }
      send = ctx.createGain(); send.gain.value = 1;
      buses.amb.connect(send); buses.sfx.connect(send);
      for (const [k, z] of Object.entries(ZONES)) {
        const cv = ctx.createConvolver(); cv.buffer = makeIR(ctx, z);
        wet[k] = ctx.createGain(); wet[k].gain.value = k === zone ? z.wet : 0;
        send.connect(cv); cv.connect(wet[k]); wet[k].connect(master);
      }
      try {
        const list = await (await fetch(BASE + 'sfx/sfx.json')).json();
        for (const it of list) {
          const rel = it.ficheiro.replace(/^assets\/audio\/sfx\//, '');
          const key = rel.replace(/(_\d\d)?\.ogg$/, '');
          if (!groups.has(key)) groups.set(key, []);
          groups.get(key).push('sfx/' + rel);
        }
      } catch (e) { console.warn('sfx.json não carregou', e); }
    },
    resume() { if (ctx && ctx.state !== 'running') ctx.resume(); },
    setVolume(v) { vol = v; if (master) master.gain.setTargetAtTime(muted ? 0 : v, ctx.currentTime, 0.05); },
    setMuted(m) { muted = m; A.setVolume(vol); },
    setZone(z) {
      if (!ctx || z === zone || !ZONES[z]) return;
      zone = z;
      for (const k in wet) wet[k].gain.setTargetAtTime(k === z ? ZONES[k].wet : 0, ctx.currentTime, 0.25);
    },
    get zone() { return zone; },
    occlusion(fn) { occl = fn; },
    duckMusic(level, secs) {
      if (!ctx) return;
      const t = ctx.currentTime;
      musicDuck.gain.cancelScheduledValues(t);
      musicDuck.gain.setTargetAtTime(level, t, 0.05);
      musicDuck.gain.setTargetAtTime(1, t + secs, 0.6);
    },
    // Formato: .ogg onde o browser o descodifica; senão .m4a (Safari/iOS). Se o .ogg falhar, passa a .m4a.
    load(path) {
      if (!ctx) return Promise.resolve(null); // sem Web Audio: sem som, sem erros
      if (!bufs.has(path)) {
        const get = (ext) => fetch(BASE + path.replace(/\.ogg$/, ext)).then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); })
          .then((ab) => new Promise((res, rej) => ctx.decodeAudioData(ab, res, rej)));
        bufs.set(path, get(ext).catch(() => {
          if (ext === '.m4a') throw new Error('sem formato');
          ext = '.m4a';
          return get('.m4a');
        }).catch((e) => { console.warn('som em falta', path, e); return null; }));
      }
      return bufs.get(path);
    },
    get format() { return ext; },
    loaded(path) { return bufs.get(path); },
    preload(keys) { for (const k of keys) for (const p of groups.get(k) || (k.endsWith('.ogg') ? [k] : [])) A.load(p); },
    // escolhe uma variação sem repetir a anterior
    pick(key) {
      const g = groups.get(key);
      if (!g) return key.endsWith('.ogg') ? key : null;
      if (g.length === 1) return g[0];
      let i;
      do i = Math.floor(Math.random() * g.length); while (g[i] === last.get(key));
      last.set(key, g[i]);
      return g[i];
    },
    // Fonte agendada (música): devolve {src, gain}
    sourceAt(buffer, when, { bus = 'music', gain = 1, rate = 1, loop = false, offset = 0 } = {}) {
      const src = ctx.createBufferSource();
      src.buffer = buffer; src.loop = loop; src.playbackRate.value = rate;
      const g = ctx.createGain(); g.gain.value = gain;
      src.connect(g); g.connect(buses[bus]);
      src.start(when, offset % buffer.duration);
      return { src, gain: g };
    },
    // Toca um som. opts: pos [x,y,z], vol, rate, loop, bus, vary (variação de tom/volume), ref, roll
    play(key, o = {}) {
      if (!ctx) return null;
      const path = A.pick(key);
      if (!path) return null;
      const h = { stopped: false, key, pos: o.pos, vol: o.vol ?? 1 };
      const vary = o.vary !== false;
      const rate = (o.rate ?? 1) * (vary ? 1 + (Math.random() * 2 - 1) * 0.04 : 1);
      const v = h.vol * (vary && !o.loop ? 1 + (Math.random() * 2 - 1) * 0.1 : 1);
      h.gain = ctx.createGain(); h.gain.gain.value = o.fadeIn ? 0 : v;
      let out = h.gain;
      if (o.pos) {
        h.lp = ctx.createBiquadFilter(); h.lp.type = 'lowpass'; h.lp.frequency.value = 20000;
        h.pan = ctx.createPanner();
        Object.assign(h.pan, { panningModel: 'HRTF', distanceModel: 'inverse', refDistance: o.ref ?? 1.6, rolloffFactor: o.roll ?? 1.2, maxDistance: 80 });
        h.gain.connect(h.lp); h.lp.connect(h.pan); out = h.pan;
        setPos(h.pan, o.pos);
        if (occl && occl(o.pos)) h.lp.frequency.value = 800;
      }
      out.connect(buses[o.bus || 'sfx']);
      A.load(path).then((buf) => {
        if (!buf || h.stopped) return;
        const s = ctx.createBufferSource();
        s.buffer = buf; s.loop = !!o.loop; s.playbackRate.value = rate;
        s.connect(h.gain);
        s.start(0, o.loop ? Math.random() * buf.duration : 0);
        if (o.fadeIn) h.gain.gain.setTargetAtTime(v, ctx.currentTime, o.fadeIn / 3);
        h.src = s;
        s.onended = () => { if (!o.loop) h.stopped = true; };
      });
      h.set = (p) => {
        if (h.stopped) return;
        if (p.vol !== undefined) { h.vol = p.vol; h.gain.gain.setTargetAtTime(p.vol, ctx.currentTime, 0.08); }
        if (p.pos && h.pan) { setPos(h.pan, p.pos); h.pos = p.pos; }
        if (h.lp && h.pos && occl) h.lp.frequency.setTargetAtTime(occl(h.pos) ? 800 : 20000, ctx.currentTime, 0.1);
        if (p.rate !== undefined && h.src) h.src.playbackRate.setTargetAtTime(p.rate, ctx.currentTime, 0.1);
      };
      h.stop = (fade = 0.15) => {
        if (h.stopped) return;
        h.stopped = true;
        loops.delete(h);
        h.gain.gain.setTargetAtTime(0, ctx.currentTime, fade / 3 + 0.001);
        setTimeout(() => { try { h.src && h.src.stop(); } catch (e) { /* já parou */ } h.gain.disconnect(); }, fade * 1000 + 200);
      };
      if (o.loop) loops.add(h);
      return h;
    },
    loop(key, o = {}) { return A.play(key, { ...o, loop: true, vary: false }); },
    setListener(x, y, z) {
      if (!ctx) return;
      const L = ctx.listener;
      if (L.positionX) {
        L.positionX.setTargetAtTime(x, ctx.currentTime, 0.03); L.positionY.setTargetAtTime(y, ctx.currentTime, 0.03); L.positionZ.setTargetAtTime(z, ctx.currentTime, 0.03);
        L.forwardX.value = 0; L.forwardY.value = 0; L.forwardZ.value = -1; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0;
      } else { L.setPosition(x, y, z); L.setOrientation(0, 0, -1, 0, 1, 0); }
    },
    stopAll(fade = 0.3) { for (const h of [...loops]) h.stop(fade); },
  };
  function setPos(p, [x, y, z]) {
    if (p.positionX) { p.positionX.value = x; p.positionY.value = y; p.positionZ.value = z; } else p.setPosition(x, y, z);
  }
  return A;
}
