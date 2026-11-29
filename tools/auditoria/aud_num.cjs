// Precisa do Playwright (Apache 2.0): npm i -D playwright; corre a partir de uma pasta com shots/.
const { chromium } = require('playwright');
const fs = require('fs');
const ROOT = require('path').resolve(__dirname, '../..').split(require('path').sep).join('/'); // raiz do repositório
(async () => {
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--no-proxy-server'] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.route('http://game.test/**', (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    if (!fs.existsSync(ROOT + rel)) return route.fulfill({ status: 404, body: 'x' });
    route.fulfill({ path: ROOT + rel }).catch(() => route.abort());
  });
  await p.goto('http://game.test/?debug=1');
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
  await p.click('#wsOk'); await p.waitForTimeout(900); await p.click('#stEnter'); await p.waitForTimeout(2000);
  await p.evaluate(() => { window.__uc.intro.done = true; }); await p.waitForTimeout(1500);
  await p.evaluate(() => { const k = document.querySelector('[data-k=soulsOff]'); k.checked = true; k.dispatchEvent(new Event('change', { bubbles: true })); const u = window.__uc; u.game.debugLoop(3); u.game.debugSkip(33 + 7 + 3); });
  await p.waitForTimeout(800);
  // varrimento: o Nuno anda da parede até à borda e volta, devagar; conta as mudanças do corte e do tejadilho
  for (const x of [-12, 2]) {
    await p.evaluate((x) => { const u = window.__uc; u.game.aboard = false; u.player.x = x; u.player.z = -3.5; u.player.path = null; u.game.camTarget.x = x; u.game.camTarget.z = -3.5; }, x);
    await p.waitForTimeout(800);
    const seq = [];
    for (const key of ['KeyS', 'KeyW']) {
      await p.keyboard.down(key);
      for (let k = 0; k < 60; k++) { seq.push(await p.evaluate(() => { const u = window.__uc; return [+u.player.z.toFixed(2), u.tr.clip.uClip.value.y < 3 ? 1 : 0, +u.game.cineK.toFixed(2), +u.game.frameW.toFixed(2)]; })); await p.waitForTimeout(40); }
      await p.keyboard.up(key);
    }
    let flips = 0, at = []; for (let k = 1; k < seq.length; k++) if (seq[k][1] !== seq[k - 1][1]) { flips++; at.push(seq[k][0]); }
    console.log('x=' + x, 'mudanças do corte:', flips, 'em z =', at.join(', '));
  }
  await b.close();
})();
