// Auditoria de fotogramas: node aud_frames.cjs <W> <H> <ler 0|1>
// ler=1: lê cada fotograma (luminância, diferença, cortes, flashes) e guarda os fotogramas à volta das anomalias.
// ler=0: só tempos de fotograma (sem readPixels, que abranda).
// Precisa do Playwright (Apache 2.0): npm i -D playwright; corre a partir de uma pasta com shots/.
const { chromium } = require('playwright');
const fs = require('fs');
const ROOT = require('path').resolve(__dirname, '../..').split(require('path').sep).join('/'); // raiz do repositório
(async () => {
  const [W = '1280', H = '720', LER = '1'] = process.argv.slice(2);
  const OUT = `shots/aud/${W}x${H}${process.env.CPU ? '-cpu' + process.env.CPU : ''}/`;
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] });
  const touch = +W < 700;
  const p = await b.newPage({ viewport: { width: +W, height: +H }, hasTouch: touch, isMobile: touch });
  const logs = [];
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(m.type() + ': ' + m.text().slice(0, 160)); });
  p.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await p.route('http://game.test/**', (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    if (!fs.existsSync(ROOT + rel)) return route.fulfill({ status: 404, body: 'x' });
    route.fulfill({ path: ROOT + rel }).catch(() => route.abort());
  });
  const ev = (js, a) => p.evaluate(js, a);
  const wait = (ms) => p.waitForTimeout(ms);
  const c = (sel) => (touch ? p.tap(sel) : p.click(sel));
  await p.goto('http://game.test/?debug=1');
  if (process.env.CPU) { const cdp = await p.context().newCDPSession(p); await cdp.send('Emulation.setCPUThrottlingRate', { rate: +process.env.CPU }); }
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
  await ev((ler) => {
    const u = window.__uc, R = u.R, gl = R.renderer.getContext(), cv = R.renderer.domElement;
    const F = window.__fm = { on: false, read: ler, tag: '', frames: [], anoms: [], ring: [], cuts: {} };
    const orig = R.render;
    let last = performance.now(), prev = null, prevL = null;
    const G = 48, GH = 27;
    F.snap = (fr) => {
      const cc = document.createElement('canvas'); cc.width = fr.w; cc.height = fr.h;
      const x = cc.getContext('2d'), id = x.createImageData(fr.w, fr.h);
      for (let y = 0; y < fr.h; y++) id.data.set(fr.px.subarray((fr.h - 1 - y) * fr.w * 4, (fr.h - y) * fr.w * 4), y * fr.w * 4);
      x.putImageData(id, 0, 0); return cc.toDataURL('image/png');
    };
    R.render = function (s, cam) {
      orig.call(R, s, cam);
      if (!F.on) return;
      const now = performance.now(), dt = now - last; last = now;
      let L = -1, D = -1;
      if (F.read) {
        const w = cv.width, h = cv.height, px = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
        const g = new Float32Array(G * GH);
        let sum = 0;
        for (let j = 0; j < GH; j++) for (let i = 0; i < G; i++) {
          const xx = Math.floor(((i + 0.5) * w) / G), yy = Math.floor(((j + 0.5) * h) / GH), k = (yy * w + xx) * 4;
          const l = 0.2126 * px[k] + 0.7152 * px[k + 1] + 0.0722 * px[k + 2]; g[j * G + i] = l; sum += l;
        }
        L = sum / (G * GH);
        if (prev) { let d = 0; for (let q = 0; q < g.length; q++) d += Math.abs(g[q] - prev[q]); D = d / g.length; }
        prev = g;
        F.ring.push({ px, w, h, L, D, t: now, tag: F.tag, st: u.game.state, stage: u.game.run.stage, loop: u.game.run.loop });
        if (F.ring.length > 4) F.ring.shift();
        const r = F.ring, n = r.length;
        // flash/fotograma errado: o do meio salta e volta (sinais opostos)
        if (n >= 3) {
          const a = r[n - 3].L, m = r[n - 2].L, z = r[n - 1].L;
          if (Math.abs(m - a) > 18 && Math.abs(z - m) > 18 && Math.sign(m - a) !== Math.sign(z - m) && F.anoms.length < 40)
            F.anoms.push({ kind: 'fotograma isolado', tag: F.tag, t: now, L: [a, m, z].map((v) => +v.toFixed(1)), imgs: [F.snap(r[n - 3]), F.snap(r[n - 2]), F.snap(r[n - 1])], st: r[n - 2].st, stage: r[n - 2].stage, loop: r[n - 2].loop });
        }
        if (prevL !== null && L < 3 && prevL > 12 && F.anoms.length < 40) F.anoms.push({ kind: 'preto súbito', tag: F.tag, t: now, L: [prevL, L], imgs: [F.snap(r[n - 2] || r[n - 1]), F.snap(r[n - 1])], st: u.game.state, stage: u.game.run.stage, loop: u.game.run.loop });
        if (D > 28) {
          F.cuts[F.tag] = (F.cuts[F.tag] || 0) + 1;
          if (F.cuts[F.tag] <= 4 && F.anoms.length < 40 && n >= 2) F.anoms.push({ kind: 'corte (diferença grande)', tag: F.tag, t: now, D: +D.toFixed(1), L: [r[n - 2].L, L].map((v) => +v.toFixed(1)), imgs: [F.snap(r[n - 2]), F.snap(r[n - 1])], st: u.game.state, stage: u.game.run.stage, loop: u.game.run.loop });
        }
        prevL = L;
      }
      F.frames.push({ t: now, dt, L, D, tag: F.tag });
    };
  }, LER === '1');
  const seg = async (tag, f) => { await ev((t) => { window.__fm.tag = t; window.__fm.on = true; }, tag); await f(); };
  const soulsOff = (v) => ev((v) => { const k = document.querySelector('[data-k=soulsOff]'); k.checked = v; k.dispatchEvent(new Event('change', { bubbles: true })); }, v);

  await c('#wsOk'); await wait(1200);
  await seg('titulo', async () => { await wait(1500); });
  await seg('abertura', async () => { await c('#stEnter'); for (let i = 0; i < 40 && (await ev(() => window.__uc.game.state)) !== 'play'; i++) await wait(1000); await wait(2500); });
  await soulsOff(true);
  await seg('estacao', async () => { await p.keyboard.down('KeyD'); await wait(1500); await p.keyboard.up('KeyD'); await wait(1000); });
  await seg('chegada', async () => { await ev(() => window.__uc.game.debugSkip(32 - window.__uc.game.run.t)); await wait(12000); });
  await seg('entrar', async () => {
    await ev(() => { const u = window.__uc; u.player.x = -10.6; u.player.z = 0.4; u.player.path = null; u.game.camTarget.x = -10.6; u.game.camTarget.z = 0.4; });
    await wait(800); await p.keyboard.down('KeyS'); await wait(900); await p.keyboard.up('KeyS'); await wait(2500);
  });
  await seg('dentro', async () => { await p.keyboard.down('KeyD'); await wait(2500); await p.keyboard.up('KeyD'); await p.keyboard.down('KeyA'); await wait(2500); await p.keyboard.up('KeyA'); });
  await seg('partida_viagem', async () => { await ev(() => window.__uc.game.debugSkip(45 - 3 - window.__uc.game.run.t)); await wait(14000); });
  await seg('tunel_v3', async () => { await ev(() => { const u = window.__uc; u.game.debugLoop(3); u.game.debugSkip(66 - u.game.run.t); }); await wait(18000); });
  await seg('volta_chega', async () => { await ev(() => { const u = window.__uc; u.game.debugSkip(175 - 3 - u.game.run.t); }); await wait(9000); });
  await seg('sair', async () => {
    await ev(() => window.__uc.game.debugSkip(2));
    await ev(() => { const u = window.__uc; u.pLocal.x = 20.0; u.pLocal.z = -0.9; });
    await wait(500); await p.keyboard.down('KeyW'); await wait(900); await p.keyboard.up('KeyW'); await wait(2500);
  });
  await seg('objeto', async () => {
    await ev(() => { const u = window.__uc; u.player.x = 8.55; u.player.z = -5.6; u.player.path = null; u.game.camTarget.x = 8.55; u.game.camTarget.z = -5.6; });
    await wait(800); await p.keyboard.press('KeyE'); await wait(3000); await p.keyboard.press('Escape'); await wait(1500);
  });
  await seg('morte', async () => {
    await soulsOff(false);
    await ev(() => { const u = window.__uc; u.game.debugSoulNear(); });
    for (let i = 0; i < 15 && (await ev(() => window.__uc.game.state)) === 'play'; i++) await wait(1000);
    await wait(4000);
  });
  await seg('final4', async () => {
    await ev(() => { for (const b of document.querySelectorAll('#ov.on')) b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); });
    await wait(2500);
    await ev(() => { if (window.__uc.game.state === 'intro') window.__uc.intro.done = true; }); await wait(1500);
    await ev(() => { void window.__uc.game.debugEnding(4); }); await wait(9000);
  });
  await ev(() => { window.__fm.on = false; });
  const res = await ev(() => {
    const F = window.__fm, out = {};
    for (const fr of F.frames) (out[fr.tag] = out[fr.tag] || []).push(fr);
    const sum = {};
    for (const [tag, fr] of Object.entries(out)) {
      const d = fr.slice(1).map((x) => x.dt).sort((a, b) => a - b);
      const q = (k) => +(d[Math.min(d.length - 1, Math.floor(d.length * k))] || 0).toFixed(1);
      const t0 = fr[0].t;
      sum[tag] = { n: fr.length, p50: q(0.5), p95: q(0.95), max: q(0.9999), acima33: d.filter((x) => x > 33.4).length, acima50: d.filter((x) => x > 50).length,
        picos: fr.slice(1).filter((x) => x.dt > 50).slice(0, 12).map((x) => `${((x.t - t0) / 1000).toFixed(2)}s:${x.dt.toFixed(0)}ms`), cortes: F.cuts[tag] || 0 };
    }
    return { sum, anoms: F.anoms.map((a) => ({ ...a, imgs: a.imgs })) };
  });
  console.log(JSON.stringify(res.sum, null, 1));
  res.anoms.forEach((a, i) => {
    a.imgs.forEach((d, k) => fs.writeFileSync(`${OUT}anom${String(i).padStart(2, '0')}_${k}.png`, Buffer.from(d.split(',')[1], 'base64')));
    console.log(`anom${String(i).padStart(2, '0')}`, a.kind, a.tag, `estado=${a.st} etapa=${a.stage} V${a.loop}`, a.L ? 'L=' + a.L.join('/') : '', a.D ? 'D=' + a.D : '');
  });
  fs.writeFileSync(`${OUT}resumo_${LER}.json`, JSON.stringify({ sum: res.sum, anoms: res.anoms.map((a) => ({ ...a, imgs: a.imgs.length })) }, null, 1));
  console.log(logs.join('\n') || 'sem erros na consola');
  await b.close();
})();
