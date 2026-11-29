// Inventário estilo RE: grelha de itens, item em 3D low-poly a rodar, descrição, Usar / Combinar / Examinar.
import * as THREE from 'three';
import { Builder, T } from '../render/builder.js';
import { ps1Mat } from '../render/ps1.js';

const LUZ = new THREE.Vector3(0.5, 0.8, 0.6).normalize();
const sombra = (base) => (p, n) => { const k = 0.38 + 0.62 * Math.max(0, n.dot(LUZ)); return [base[0] * k, base[1] * k, base[2] * k]; };

function modelo(nome) {
  const b = new Builder();
  const m = ps1Mat({ unlit: true });
  const metal = sombra([0.62, 0.62, 0.6]), latao = sombra([0.72, 0.58, 0.3]);
  switch (nome) {
    case 'chaveTri':
      b.box(m, 0.9, 0.12, 0.14, { m: T(0, 0.5, 0), col: metal });
      b.box(m, 0.12, 0.7, 0.12, { m: T(0, -0.2, 0), col: metal });
      b.cyl(m, 0.2, 0.24, { m: T(0, -0.42, 0), seg: 3, col: metal });
      break;
    case 'chaveQuad':
      for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2; b.box(m, 0.16, 0.08, 0.06, { m: T(Math.cos(a) * 0.22, 0.45 + Math.sin(a) * 0.22, 0, 0, 0, a + Math.PI / 2), col: latao }); }
      b.box(m, 0.07, 0.8, 0.07, { m: T(0, -0.42, 0), col: latao });
      b.box(m, 0.2, 0.2, 0.2, { m: T(0.08, -0.5, 0), col: latao });
      break;
    case 'giz':
      b.cyl(m, 0.1, 0.9, { m: T(0, -0.45, 0, 0, 0, 0.3), seg: 6, col: sombra([0.92, 0.92, 0.88]) });
      break;
    case 'livro':
      b.box(m, 0.75, 1.0, 0.18, { m: T(0, -0.5, 0), col: sombra([0.2, 0.3, 0.24]) });
      b.box(m, 0.7, 0.95, 0.19, { m: T(0.03, -0.475, 0), skip: 'kl', col: sombra([0.86, 0.82, 0.7]) });
      break;
    case 'foto':
      b.box(m, 0.9, 0.7, 0.02, { m: T(0, -0.35, 0), col: sombra([0.9, 0.88, 0.82]) });
      b.box(m, 0.76, 0.56, 0.022, { m: T(0, -0.28, 0), col: sombra([0.28, 0.26, 0.24]) });
      break;
    case 'cartao':
      b.box(m, 1.0, 0.62, 0.03, { m: T(0, -0.31, 0), col: sombra([0.86, 0.84, 0.76]) });
      b.box(m, 1.0, 0.12, 0.032, { m: T(0, 0.19, 0), col: sombra([0.16, 0.2, 0.32]) });
      b.box(m, 0.28, 0.36, 0.034, { m: T(-0.3, -0.2, 0), col: sombra([0.4, 0.38, 0.36]) });
      break;
    default:
      b.box(m, 0.5, 0.5, 0.5, { m: T(0, -0.25, 0), col: sombra([0.6, 0.6, 0.6]) });
  }
  return b.mesh();
}

export function createInventory(TXT, ITEMS) {
  const el = document.createElement('div');
  el.id = 'inv';
  el.setAttribute('role', 'dialog');
  el.innerHTML = `<div class="inv-panel"><h2></h2><div class="inv-grid"></div>
    <div class="inv-view"><canvas width="160" height="160"></canvas><h3></h3><p></p>
    <div class="inv-btns"><button data-a="use"></button><button data-a="combine"></button><button data-a="examine"></button><button data-a="close"></button></div></div></div>`;
  document.body.appendChild(el);
  el.querySelector('h2').textContent = TXT.invTitle;
  const grid = el.querySelector('.inv-grid'), name = el.querySelector('h3'), desc = el.querySelector('.inv-view p');
  const btns = Object.fromEntries([...el.querySelectorAll('.inv-btns button')].map((b) => [b.dataset.a, b]));
  btns.use.textContent = TXT.invUse; btns.combine.textContent = TXT.invCombine; btns.examine.textContent = TXT.invExamine; btns.close.textContent = TXT.close;
  const canvas = el.querySelector('canvas');
  let renderer = null, scene, camera, mesh = null, raf = 0, items = [], sel = 0, combineFrom = null, resolve = null;

  function ensure3D() {
    if (renderer) return;
    renderer = new THREE.WebGLRenderer({ canvas, antialias: false, alpha: true });
    renderer.setPixelRatio(1);
    renderer.setSize(160, 160, false);
    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20);
    camera.position.set(0, 0.3, 3.2);
    camera.lookAt(0, 0, 0);
  }
  function show3D(id) {
    ensure3D();
    if (mesh) scene.remove(mesh);
    mesh = id ? modelo(ITEMS[id].modelo) : null;
    if (mesh) { mesh.rotation.x = 0.35; scene.add(mesh); }
  }
  function loop(t) {
    if (!el.classList.contains('on')) return;
    if (mesh) mesh.rotation.y = t * 0.0011;
    renderer.render(scene, camera);
    raf = requestAnimationFrame(loop);
  }
  function draw() {
    grid.textContent = '';
    const N = Math.max(8, items.length);
    for (let i = 0; i < N; i++) {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'slot' + (i === sel ? ' sel' : '') + (items[i] && items[i] === combineFrom ? ' from' : '');
      b.textContent = items[i] ? ITEMS[items[i]].nome : '';
      b.disabled = !items[i];
      b.onclick = () => pick(i);
      grid.appendChild(b);
    }
    const id = items[sel];
    name.textContent = id ? ITEMS[id].nome : TXT.invEmpty;
    desc.textContent = combineFrom ? TXT.invCombineWith.replace('{x}', ITEMS[combineFrom].nome) : id ? ITEMS[id].texto : '';
    for (const k of ['use', 'combine', 'examine']) btns[k].disabled = !id;
    show3D(id);
  }
  function pick(i) {
    if (combineFrom && items[i] && items[i] !== combineFrom) { done({ combine: [combineFrom, items[i]] }); return; }
    sel = i; draw();
  }
  function done(r) {
    el.classList.remove('on');
    cancelAnimationFrame(raf);
    combineFrom = null;
    const f = resolve; resolve = null;
    if (f) f(r);
  }
  btns.use.onclick = () => done({ use: items[sel] });
  btns.examine.onclick = () => done({ examine: items[sel] });
  btns.combine.onclick = () => { combineFrom = items[sel]; draw(); };
  btns.close.onclick = () => done();
  window.addEventListener('keydown', (e) => {
    if (!resolve) return;
    if (e.code === 'Escape' || e.code === 'KeyI') { e.preventDefault(); done(); }
    else if (e.code === 'Tab') return; // Tab anda pelos botões (Usar, Combinar, Examinar, Fechar)
    else if (e.code === 'ArrowRight') { sel = Math.min(items.length - 1, sel + 1); draw(); }
    else if (e.code === 'ArrowLeft') { sel = Math.max(0, sel - 1); draw(); }
    else if (e.code === 'ArrowDown') { sel = Math.min(items.length - 1, sel + 4); draw(); }
    else if (e.code === 'ArrowUp') { sel = Math.max(0, sel - 4); draw(); }
    else if (e.code === 'Enter' && items[sel] && !(e.target && e.target.closest && e.target.closest('button'))) done({ use: items[sel] });
  });
  return {
    get open() { return !!resolve; },
    show(inv) {
      items = [...inv]; sel = 0; combineFrom = null;
      el.classList.add('on');
      draw();
      const first = el.querySelector('.slot:not(:disabled)') || btns.close;
      if (first) first.focus({ preventScroll: true });
      raf = requestAnimationFrame(loop);
      return new Promise((r) => { resolve = r; });
    },
    close: () => done(),
  };
}
