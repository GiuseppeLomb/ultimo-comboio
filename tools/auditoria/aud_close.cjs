// Grandes planos com câmara livre (só para a auditoria): personagens, poses, interseções, objetos.
// node aud_close.cjs  → shots/aud/close/<n>.png
// Precisa do Playwright (Apache 2.0): npm i -D playwright; corre a partir de uma pasta com shots/.
const { chromium } = require('playwright');
const fs = require('fs');
const ROOT = require('path').resolve(__dirname, '../..').split(require('path').sep).join('/'); // raiz do repositório
const OUT = 'shots/aud/close/';
fs.mkdirSync(OUT, { recursive: true });
(async () => {
  const b = await chromium.launch({ channel: 'msedge', args: ['--use-angle=d3d11', '--enable-gpu', '--no-proxy-server'] });
  const p = await b.newPage({ viewport: { width: 960, height: 540 } });
  const logs = [];
  p.on('pageerror', (e) => logs.push('pageerror: ' + e.message));
  await p.route('http://game.test/**', (route) => {
    let rel = decodeURIComponent(new URL(route.request().url()).pathname);
    if (rel.endsWith('/')) rel += 'index.html';
    if (!fs.existsSync(ROOT + rel)) return route.fulfill({ status: 404, body: 'x' });
    route.fulfill({ path: ROOT + rel }).catch(() => route.abort());
  });
  const ev = (js, a) => p.evaluate(js, a);
  const wait = (ms) => p.waitForTimeout(ms);
  await p.goto('http://game.test/?debug=1');
  await p.waitForFunction(() => document.body.classList.contains('ready'), null, { timeout: 30000 });
  await p.click('#wsOk'); await wait(900); await p.click('#stEnter'); await wait(2000);
  await ev(() => { window.__uc.intro.done = true; }); await wait(1500);
  await ev(() => {
    const k = document.querySelector('[data-k=soulsOff]'); k.checked = true; k.dispatchEvent(new Event('change', { bubbles: true }));
    document.getElementById('debug').style.display = 'none';
    document.getElementById('hud').style.display = 'none'; document.getElementById('topBtns').style.display = 'none';
    const u = window.__uc, R = u.R, orig = R.render;
    window.__cam = null;
    const anyMat = u.tr.group.children.find((o) => o.material && o.material.uniforms).material.uniforms;
    R.render = function (s, c) {
      if (window.__cam) {
        c.position.set(...window.__cam.pos); c.lookAt(...window.__cam.look); c.updateMatrixWorld();
        anyMat.uFogNear.value = 20; anyMat.uFogFar.value = 70;
      }
      orig.call(R, s, c);
    };
  });
  const cam = (pos, look) => ev(([pos, look]) => { window.__cam = { pos, look }; }, [pos, look]);
  const shot = async (n) => { await wait(350); await p.screenshot({ path: OUT + n + '.png' }); };
  const W = (o) => ev((o) => { const v = o.getWorldPosition ? o : null; return v; }, o);
  const pos = (js) => ev(js);

  // ---------- V1 estação ----------
  await ev(() => { const u = window.__uc; u.player.x = 4; u.player.z = -2; });
  let h = await pos(() => { const r = window.__uc.HL.a.root.position; return [r.x, r.y, r.z]; });
  await cam([h[0] + 0.2, 1.4, h[2] + 1.8], [h[0], 0.5, h[2]]); await shot('01_v1_custodio_deitado');
  await cam([h[0] - 2.2, 0.9, h[2] + 0.6], [h[0], 0.5, h[2]]); await shot('02_v1_custodio_lado');
  await cam([-2.6, 1.2, -1.6], [-2.6, 0.0, -2.67]); await shot('03_v1_jornal_chao');
  await cam([5.6, 2.2, -4.9], [6.6, 0.9, -7.6]); await shot('04_bilheteira_tv_cofre');
  await cam([7.6, 1.9, -5.9], [8.4, 0.8, -4.6]); await shot('05_bilheteira_gaveta_telefone');
  await cam([-14, 3.5, 6], [-4, 1.2, 1.5]); await shot('06_plataforma_baixa');
  await cam([16, 4, 9], [12, 1.5, 3]); await shot('07_sinal_fim_plataforma');
  await cam([-20, 2.2, -6], [-14.5, 1, -2]); await shot('08_estrada_entrada');
  // ---------- comboio parado (V1), exterior ----------
  await ev(() => { const u = window.__uc; u.game.debugSkip(33 + 7 + 3 - u.game.run.t); u.player.x = 6.5; u.player.z = -6.5; });
  await wait(600);
  await cam([-8, 1.6, 8.5], [-8, 1.4, 2.85]); await shot('09_comboio_lado_camara');
  await cam([-8, 1.2, -2.5], [-8, 1.3, 2.85]); await shot('10_comboio_lado_plataforma');
  await cam([36, 2.2, 2.85], [30, 1.2, 2.85]); await shot('11_comboio_frente_cabine');
  // ---------- a bordo (V2): carruagens, WC, cabine ----------
  await ev(() => { const u = window.__uc; u.game.debugLoop(2); u.game.run.flags.cabine_aberta = true; u.game.aboard = true; u.pLocal.x = 9; u.pLocal.z = 0; });
  await wait(600);
  const gx = await pos(() => window.__uc.tr.group.position.x);
  const L = (x, y, z) => [gx + x, y, 2.85 + z];
  await cam(L(4, 1.6, 0.2), L(10, 0.6, -0.4)); await shot('12_v2_carruagem3_corredor');
  await cam(L(24, 1.7, 0.3), L(27, 1.0, -1.2)); await shot('13_v2_carruagem2_alavanca');
  await cam(L(31, 1.7, 0.2), L(34.6, 0.9, -0.9)); await shot('14_v2_wc');
  await cam(L(19.5, 1.7, 0.3), L(17.4, 1.0, 0)); await shot('15_v2_passagem_carruagens');
  await cam(L(53, 1.7, 0.4), L(55.1, 1.0, 0)); await shot('16_v2_porta_cabine');
  await cam(L(57, 1.8, 0.8), L(60.6, 1.0, -0.3)); await shot('17_v2_cabine_consola');
  await cam(L(58.5, 1.6, 0.2), L(57.5, 1.4, -1.3)); await shot('18_v2_lanterna_suporte');
  // Nuno com a lanterna
  await ev(() => { const u = window.__uc; u.pLocal.x = 57.6; u.pLocal.z = -0.3; void u.openId('lanterna'); });
  await wait(2600);
  await ev(() => { const bt = [...document.querySelectorAll('#ov .ov-action')].find((x) => x.textContent.includes('Pegar')); if (bt) bt.click(); });
  await wait(1200); await ev(() => window.__uc.overlay.close()); await wait(400);
  await ev(() => { const u = window.__uc; u.pLocal.x = 50; u.pLocal.z = 0; });
  await wait(800);
  await cam(L(50, 1.3, 1.6), L(50, 0.9, 0)); await shot('19_nuno_lanterna_frente');
  await cam(L(48.4, 1.2, 0.1), L(50, 0.9, 0)); await shot('20_nuno_lanterna_lado');
  // ---------- V3: almas sentadas, Inês ----------
  await ev(() => { const u = window.__uc; window.__uc.game.run.lantern = null; u.game.run.flags.lanterna_na_mao = false; u.game.debugLoop(3); u.pLocal.x = 11; u.pLocal.z = 0; });
  await wait(800);
  const so = await pos(() => window.__uc.story.souls.map((s) => { const v = s.a.root.getWorldPosition(s.a.root.position.clone()); return [s.def.id, v.x, v.y, v.z]; }));
  await cam(L(5.5, 3.2, 1.3), L(5.5, 0.4, -0.5)); await shot('21_v3_almas_de_cima');
  const padre = so.find((s) => s[0] === 'padre'), joaq = so.find((s) => s[0] === 'joaquim'), maria = so.find((s) => s[0] === 'maria');
  await cam([padre[1], 1.25, 2.85 + 0.1], [padre[1], 0.75, padre[3]]); await shot('22_v3_padre_lado');
  await cam([joaq[1] + 1.3, 1.2, joaq[3] + 0.2], [joaq[1], 0.8, joaq[3]]); await shot('23_v3_joaquim_rita_frente');
  await cam([maria[1] - 1.3, 1.2, maria[3] - 0.3], [maria[1], 0.8, maria[3]]); await shot('24_v3_maria_frente');
  // Inês: a seguir o Nuno e sentada
  await ev(() => { const s = window.__uc.story.ines; s.st = 'aboard'; s.p.x = 12.5; s.p.z = 0; s.seated = false; window.__uc.game.debugSkip(0); });
  await wait(1500);
  const ip = await pos(() => { const r = window.__uc.story.ines; return [r.p.x, r.p.z]; });
  await cam(L(ip[0] + 1.8, 1.4, ip[1] + 0.6), L(ip[0], 0.9, ip[1])); await shot('25_v3_ines_de_pe');
  await ev(() => { const u = window.__uc; u.pLocal.x = 50; });
  await wait(9000);
  const is = await pos(() => { const r = window.__uc.story.ines; const v = window.__uc.story.ines.st; return [r.p.x, r.p.z, r.seated]; });
  await cam(L(is[0] + 1.2, 1.3, 0.3), L(is[0], 0.7, is[1])); await shot('26_v3_ines_sentada');
  // ---------- V4: almas de pé, sangue; Custódio de pé ----------
  await ev(() => { const u = window.__uc; u.game.debugLoop(4); u.pLocal.x = 12; });
  await wait(800);
  await cam(L(12, 1.5, 0.4), L(7, 0.9, 0)); await shot('27_v4_almas_de_pe_corredor');
  await cam(L(5.5, 3.2, 1.3), L(5.5, 0.4, -0.3)); await shot('28_v4_almas_de_cima');
  await ev(() => { const u = window.__uc; u.game.aboard = false; u.player.x = -6.5; u.player.z = -1.2; });
  await wait(800);
  await cam([-6.5, 1.6, -1.6], [-6.5, 1.0, 0.78]); await shot('29_v4_custodio_costas');
  await cam([-4.7, 1.3, 0.9], [-6.5, 1.0, 0.78]); await shot('30_v4_custodio_lado');
  await cam([-1, 4, 3], [-4, 0, -1]); await shot('31_v4_estacao_pocas');
  await cam([-2.0, 2.4, 0.5], [-2.05, 0.6, -3.5]); await shot('32_v2v3_custodio_sentado');
  // V2 Custódio sentado (frente)
  await ev(() => { const u = window.__uc; u.game.debugLoop(2); });
  await wait(600);
  h = await pos(() => { const r = window.__uc.HL.a.root.position; return [r.x, r.y, r.z]; });
  await cam([h[0], 1.1, h[2] + 1.6], [h[0], 0.7, h[2]]); await shot('33_v2_custodio_sentado_frente');
  await cam([h[0] - 1.6, 1.0, h[2] + 0.3], [h[0], 0.7, h[2]]); await shot('34_v2_custodio_sentado_lado');
  // ---------- V5: comboio inclinado, vidros partidos ----------
  await ev(() => { const u = window.__uc; u.game.debugLoop(5); u.game.aboard = true; u.pLocal.x = 12; u.game.debugSkip(45 + 5 + 20); });
  await wait(2500);
  const gx2 = await pos(() => window.__uc.tr.group.position.x);
  const L2 = (x, y, z) => [gx2 + x, y, 2.85 + z];
  await cam(L2(12, 1.6, 0.4), L2(6, 0.8, -0.6)); await shot('35_v5_viagem_inclinado');
  await cam(L2(24, 1.7, 0.3), L2(24, 1.5, -1.4)); await shot('36_v5_vidro_partido');
  // ---------- V3 túnel (fora) ----------
  await ev(() => { const u = window.__uc; u.game.debugLoop(3); u.game.debugSkip(175 - u.game.run.t); });
  await wait(300);
  await ev(() => { const u = window.__uc; u.game.debugSkip(45 + 5 + 82); u.game.tunnelDoors = true; u.pLocal.x = 20; u.pLocal.z = -2.3; });
  await wait(1500);
  const gx3 = await pos(() => window.__uc.tr.group.position.x);
  const L3 = (x, y, z) => [gx3 + x, y, 2.85 + z];
  await cam(L3(23, 1.0, -2.6), L3(19, 0.0, -1.6)); await shot('37_v3_tunel_fora');
  await cam(L3(20, 4.5, 2.0), L3(20, -0.6, -1.8)); await shot('38_v3_tunel_de_cima');
  fs.writeFileSync(OUT + 'erros.txt', logs.join('\n') || 'sem erros');
  console.log(logs.join('\n') || 'sem erros', fs.readdirSync(OUT).length, 'ficheiros');
  await b.close();
})();
