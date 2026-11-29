// Percurso com a câmara do jogo: node aud_tour.cjs <W> <H>  → shots/aud/tour/<W>x<H>/<n>.png
// Precisa do Playwright (Apache 2.0): npm i -D playwright; corre a partir de uma pasta com shots/.
const { chromium } = require('playwright');
const fs = require('fs');
const ROOT = require('path').resolve(__dirname, '../..').split(require('path').sep).join('/'); // raiz do repositório
(async () => {
  const [W = '1280', H = '720'] = process.argv.slice(2);
  const OUT = `shots/aud/tour/${W}x${H}/`;
  fs.mkdirSync(OUT, { recursive: true });
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--no-proxy-server', '--autoplay-policy=no-user-gesture-required'] });
  const touch = +W < 700;
  const p = await b.newPage({ viewport: { width: +W, height: +H }, hasTouch: touch, isMobile: touch });
  const logs = [];
  p.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  p.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(m.text().slice(0, 150)); });
  await p.route('http://game.test/**', (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    if (!fs.existsSync(ROOT + rel)) return route.fulfill({ status: 404, body: 'x' });
    route.fulfill({ path: ROOT + rel }).catch(() => route.abort());
  });
  const ev = (js, a) => p.evaluate(js, a);
  const wait = (ms) => p.waitForTimeout(ms);
  const c = (sel) => (touch ? p.tap(sel) : p.click(sel));
  const shot = async (n) => { await p.screenshot({ path: OUT + n + '.png' }); };
  const tp = (x, z) => ev(([x, z]) => { const u = window.__uc; u.player.x = x; u.player.z = z; u.player.path = null; u.game.camTarget.x = x; u.game.camTarget.z = z; }, [x, z]);
  const board = async () => { await tp(-10.6, 0.6); await p.keyboard.down('KeyS'); await wait(800); await p.keyboard.up('KeyS'); await wait(600); };
  await p.goto('http://game.test/?debug=1');
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
  await ev(() => { document.getElementById('debug').style.opacity = '0'; });
  await c('#wsOk'); await wait(1400);
  await c('#stEnter');
  // abertura: fotogramas a intervalos (planos, legendas, passagem para a câmara de jogo)
  for (const t of [0.6, 2.5, 5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5]) {
    const now = await ev(() => window.__uc.intro.t);
    if (t > now) await wait((t - now) * 1000);
    await shot('abertura_' + String(t).replace('.', '_'));
  }
  for (let i = 0; i < 15 && (await ev(() => window.__uc.game.state)) !== 'play'; i++) await wait(1000);
  await wait(1200); await shot('v1_inicio');
  await ev(() => { const k = document.querySelector('[data-k=soulsOff]'); k.checked = true; k.dispatchEvent(new Event('change', { bubbles: true })); });
  await tp(-2.2, -2.4); await wait(1500); await shot('v1_banco_custodio');
  await tp(6.5, -6.3); await wait(1500); await shot('v1_bilheteira');
  await tp(-20, -6); await wait(1500); await shot('v1_estrada');
  await tp(13, -1); await wait(1500); await shot('v1_fim_plataforma');
  // V2
  await ev(() => { const u = window.__uc; u.game.debugLoop(2); u.game.debugSkip(33 + 7 + 3 - u.game.run.t); });
  await tp(-2.2, -2.4); await wait(1500); await shot('v2_custodio_sentado');
  await board(); await ev(() => { const u = window.__uc; u.pLocal.x = 8; u.pLocal.z = 0; }); await wait(1500); await shot('v2_carruagem3');
  await ev(() => { const u = window.__uc; u.pLocal.x = 34.4; u.pLocal.z = -0.6; }); await wait(1500); await shot('v2_wc');
  await ev(() => { const u = window.__uc; u.pLocal.x = 45; u.pLocal.z = 0; }); await wait(1500); await shot('v2_carruagem1');
  await ev(() => { const u = window.__uc; u.game.run.flags.cabine_aberta = true; u.pLocal.x = 59; u.pLocal.z = 0.2; }); await wait(1500); await shot('v2_cabine');
  // V3: almas, Inês, túnel
  await ev(() => { const u = window.__uc; u.game.debugLoop(3); u.pLocal.x = 9; u.pLocal.z = 0; const s = u.story.ines; s.st = 'aboard'; s.p.x = 10.5; s.p.z = 0; s.seated = false; });
  await wait(1800); await shot('v3_almas_ines');
  await ev(() => { const u = window.__uc; u.game.debugSkip(45 - u.game.run.t + 5 + 82); }); await wait(1800); await shot('v3_tunel_parado');
  await ev(() => { const u = window.__uc; u.game.tunnelDoors = true; u.pLocal.x = 20; u.pLocal.z = -2.3; }); await wait(1800); await shot('v3_tunel_fora');
  await ev(() => { const u = window.__uc; u.game.tunnelDoors = false; u.pLocal.x = 20; u.pLocal.z = 0; u.game.debugSkip(175 - u.game.run.t + 2); }); await wait(1500);
  // V4 (comboio chega de novo; volta 4)
  await ev(() => { const u = window.__uc; u.game.debugLoop(4); u.game.debugSkip(5); }); await wait(1500);
  await ev(() => { const u = window.__uc; u.pLocal.x = 8; u.pLocal.z = 0; }); await wait(1500); await shot('v4_almas_de_pe');
  await ev(() => { const u = window.__uc; u.pLocal.x = 20.0; u.pLocal.z = -0.9; }); await wait(300);
  await p.keyboard.down('KeyW'); await wait(900); await p.keyboard.up('KeyW'); await wait(800);
  await tp(-6.5, -0.4); await wait(1500); await shot('v4_custodio_beira');
  await tp(-2, -2.2); await wait(1500); await shot('v4_estacao');
  await tp(6.5, -6.3); await wait(1500); await shot('v4_bilheteira');
  // V5 e V6 a bordo
  await board(); await ev(() => { const u = window.__uc; u.game.debugLoop(5); u.pLocal.x = 8; u.pLocal.z = 0; u.game.debugSkip(45 - u.game.run.t + 5 + 20); }); await wait(2500); await shot('v5_viagem');
  await ev(() => { const u = window.__uc; u.game.debugSkip(55 - u.game.run.t); }); await wait(1500); await shot('v5_apagao');
  await ev(() => { const u = window.__uc; u.game.debugLoop(6); u.pLocal.x = 21; u.pLocal.z = 0; }); await wait(1800); await shot('v6_passagem');
  await ev(() => { const u = window.__uc; u.game.run.flags.cabine_aberta = true; u.pLocal.x = 58; u.pLocal.z = 0.2; }); await wait(1500); await shot('v6_cabine');
  // finais: primeiro diapositivo e cartão
  for (const n of [1, 2, 3, 4]) {
    await ev(() => { const u = window.__uc; if (u.game.state !== 'play') { document.querySelector('#ending .ed-title-btn') && document.querySelector('#ending .ed-title-btn').click(); } });
    await wait(1500);
    if ((await ev(() => window.__uc.game.state)) !== 'play') { await ev(() => { if (!document.getElementById('start').classList.contains('off')) document.getElementById('stContinue').click(); }); await wait(2500); await ev(() => { window.__uc.intro.done = true; }); await wait(1500); }
    await ev((n) => { void window.__uc.game.debugEnding(n); }, n); await wait(2800); await shot('final' + n + '_a');
    for (let i = 0; i < 12 && !(await ev(() => !document.querySelector('#ending .ed-card').hidden)); i++) { await p.keyboard.press('Space'); await wait(250); await p.keyboard.press('Space'); await wait(1300); }
    await wait(1400); await shot('final' + n + '_cartao');
    await ev(() => document.querySelector('#ending .ed-title-btn').click()); await wait(1500);
  }
  console.log(`${W}x${H}`, logs.join(' | ') || 'sem erros', fs.readdirSync(OUT).length, 'capturas');
  await b.close();
})();
