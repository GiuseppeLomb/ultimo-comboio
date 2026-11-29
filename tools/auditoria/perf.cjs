// Desempenho com CPU 4x mais lenta (telemóvel médio aproximado): node perf.cjs [W H] [taxa]
// Precisa do Playwright (Apache 2.0): npm i -D playwright; corre a partir de uma pasta com shots/.
const { chromium } = require('playwright');
const fs = require('fs');
const ROOT = require('path').resolve(__dirname, '../..').split(require('path').sep).join('/'); // raiz do repositório
(async () => {
  const [W = '390', H = '844', RATE = '4'] = process.argv.slice(2);
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--no-proxy-server', '--autoplay-policy=no-user-gesture-required', '--disable-frame-rate-limit'] });
  const p = await b.newPage({ viewport: { width: +W, height: +H }, hasTouch: true, isMobile: true });
  await p.route('http://game.test/**', (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    if (!fs.existsSync(ROOT + rel)) return route.fulfill({ status: 404, body: 'nao existe' });
    route.fulfill({ path: ROOT + rel }).catch(() => route.abort());
  });
  await p.goto('http://game.test/?debug=1');
  await p.waitForTimeout(2500);
  await p.tap('#wsOk'); await p.waitForTimeout(900); await p.tap('#stEnter'); await p.waitForTimeout(1500);
  await p.evaluate(() => { window.__uc.intro.done = true; });
  await p.waitForTimeout(1500);
  await p.evaluate(() => { const k = document.querySelector('[data-k=soulsOff]'); k.checked = true; k.dispatchEvent(new Event('change', { bubbles: true })); });
  const cdp = await p.context().newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: +RATE });
  const measure = async (label) => {
    const r = await p.evaluate(() => new Promise((res) => {
      const ts = [];
      const f = (t) => { ts.push(t); if (ts.length < 400 && t - ts[0] < 6000) requestAnimationFrame(f); else {
        const d = []; for (let i = 1; i < ts.length; i++) d.push(ts[i] - ts[i - 1]);
        d.sort((a, b) => a - b);
        res({ fps: +(1000 / (d.reduce((a, b) => a + b, 0) / d.length)).toFixed(1), p50: +d[Math.floor(d.length * 0.5)].toFixed(1), p95: +d[Math.floor(d.length * 0.95)].toFixed(1), n: d.length });
      } };
      requestAnimationFrame(f);
    }));
    const info = await p.evaluate(() => document.getElementById('dbgFps') ? document.getElementById('dbgFps').textContent : '');
    console.log(label.padEnd(22), JSON.stringify(r), info.slice(0, 60));
  };
  await measure('estacao V1');
  await p.evaluate(() => { const u = window.__uc; u.game.debugLoop(3); u.game.debugSkip(33 + 7 + 1); });
  await p.waitForTimeout(2500);
  await measure('chegada/portas V3');
  await p.evaluate(() => { const u = window.__uc; u.player.x = -10.6; u.player.z = 0.6; u.player.path = null; });
  await p.keyboard.down('KeyS'); await p.waitForTimeout(700); await p.keyboard.up('KeyS');
  await p.evaluate(() => { const u = window.__uc; u.pLocal.x = 8; u.pLocal.z = 0; });
  await p.waitForTimeout(1500);
  await measure('a bordo V3 (almas)');
  await p.evaluate(() => window.__uc.game.debugSkip(44 + 5 + 20));
  await p.waitForTimeout(1500);
  await measure('viagem V3');
  await b.close();
})();
