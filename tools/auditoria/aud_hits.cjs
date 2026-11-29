// Clicáveis sem nada visível: para cada caixa de clique ativa (objects.js e train_objects.js), em cada volta,
// conta os triângulos visíveis (com cortes do comboio e transparência) que tocam a caixa e diz de que texturas são.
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
  await p.evaluate(() => { const k = document.querySelector('[data-k=soulsOff]'); k.checked = true; k.dispatchEvent(new Event('change', { bubbles: true })); window.__uc.game.debugSkip(33 + 7 + 3); });
  await p.evaluate(async () => {
    const THREE = await import('/vendor/three/three.module.js');
    const u = window.__uc;
    const texName = new Map(Object.entries(u.T).map(([k, t]) => [t, k]));
    const vis = (o) => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; };
    window.__check = () => {
      u.scene.updateMatrixWorld(true);
      const meshes = [];
      u.scene.traverse((o) => {
        if (!o.isMesh || !vis(o)) return;
        const m = Array.isArray(o.material) ? o.material[0] : o.material;
        if (!m || m.type === 'MeshBasicMaterial') return; // caixas de clique
        const U = m.uniforms || {};
        if (U.uBlend && U.uBlend.value === 1) return; // brilhos, nevoeiro, sombras, poças de luz (aditivos/transparentes)
        if (U.uAlpha && U.uAlpha.value < 0.05) return; // tejadilho escondido
        meshes.push(o);
      });
      const tri = new THREE.Triangle(), a = new THREE.Vector3(), bb = new THREE.Vector3(), cc = new THREE.Vector3(), box = new THREE.Box3(), mb = new THREE.Box3();
      const clipped = (m, v) => {
        const U = m.uniforms; if (!U || !U.uClip) return false;
        const C = U.uClip.value, X = U.uClipX.value;
        return v.x > X.x && v.x < X.y && ((v.z > C.x && v.y > C.y) || (v.z > C.z && v.y > C.w));
      };
      const res = [];
      for (const c of u.clickables) {
        if (!c.active) continue;
        box.setFromObject(c.box).expandByScalar(0.03);
        let n = 0; const what = new Map();
        for (const o of meshes) {
          if (o.isSkinnedMesh) { mb.setFromObject(o, true); if (mb.intersectsBox(box)) { n += 50; what.set('personagem', (what.get('personagem') || 0) + 50); } continue; }
          const g = o.geometry; if (!g.boundingBox) g.computeBoundingBox();
          mb.copy(g.boundingBox).applyMatrix4(o.matrixWorld);
          if (!mb.intersectsBox(box)) continue;
          const pos = g.attributes.position, idx = g.index, m = Array.isArray(o.material) ? o.material[0] : o.material;
          const N = idx ? idx.count : pos.count;
          let k = 0;
          for (let i = 0; i < N; i += 3) {
            const i0 = idx ? idx.getX(i) : i, i1 = idx ? idx.getX(i + 1) : i + 1, i2 = idx ? idx.getX(i + 2) : i + 2;
            a.fromBufferAttribute(pos, i0).applyMatrix4(o.matrixWorld); bb.fromBufferAttribute(pos, i1).applyMatrix4(o.matrixWorld); cc.fromBufferAttribute(pos, i2).applyMatrix4(o.matrixWorld);
            if (clipped(m, a) && clipped(m, bb) && clipped(m, cc)) continue;
            tri.set(a, bb, cc);
            if (box.intersectsTriangle(tri)) k++;
          }
          if (k) { n += k; const nm = (m.uniforms && m.uniforms.uMap && m.uniforms.uMap.value && texName.get(m.uniforms.uMap.value)) || 'sem textura'; what.set(nm, (what.get(nm) || 0) + k); }
        }
        res.push({ id: c.o.id, n, what: [...what].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([k, v]) => `${k}:${v}`).join(' ') });
      }
      return res;
    };
  });
  const all = {};
  for (let L = 1; L <= 6; L++) {
    await p.evaluate((L) => { const u = window.__uc; u.game.debugLoop(L); u.game.run.flags.cabine_aberta = true; u.game.aboard = false; u.player.x = 0; u.player.z = -2; }, L);
    await p.waitForTimeout(500);
    const st = await p.evaluate(() => window.__check());
    await p.evaluate(() => { const u = window.__uc; u.game.aboard = true; u.pLocal.x = 30; u.pLocal.z = 0; });
    await p.waitForTimeout(500);
    const tr = await p.evaluate(() => window.__check());
    for (const r of [...st, ...tr]) (all[r.id] = all[r.id] || {})['V' + L] = r;
  }
  // túnel (chão, por fora do comboio)
  const rows = [];
  for (const [id, byL] of Object.entries(all)) {
    const ns = Object.entries(byL).map(([L, r]) => `${L}:${r.n}`).join(' ');
    const any = Object.values(byL)[0];
    const min = Math.min(...Object.values(byL).map((r) => r.n));
    rows.push({ id, min, ns, what: any.what });
  }
  rows.sort((x, y) => x.min - y.min);
  for (const r of rows) console.log(String(r.min).padStart(5), r.id.padEnd(18), r.ns.padEnd(44), r.what);
  fs.writeFileSync('shots/aud/clicaveis.json', JSON.stringify(rows, null, 1));
  await b.close();
})();
