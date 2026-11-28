// Painel ?debug=1 (fase 1: colisões, almas, gás, efeitos, luzes). Cresce nas fases seguintes.
import * as THREE from 'three';
import { Builder, V } from '../render/builder.js';
import { ps1Mat } from '../render/ps1.js';

export function createDebug(game) {
  const flags = { collisions: false, soulsOff: false, infiniteGas: false, noPs1: false, lampsOff: false };
  const el = document.createElement('div');
  el.id = 'debug';
  el.innerHTML = `<div id="dbgFps">-</div><details><summary>DEBUG</summary>
    ${[['collisions', 'Ver colisões'], ['soulsOff', 'Desligar almas'], ['infiniteGas', 'Gás infinito'], ['lampsOff', 'Apagar candeeiros'], ['noPs1', 'Sem efeito PS1']]
      .map(([k, l]) => `<label><input type="checkbox" data-k="${k}"> ${l}</label>`).join('')}
    <button data-a="soul">Alma para perto</button><button data-a="reset">Repor</button>
    <label>Volta <select data-s="loop">${[1, 2, 3, 4, 5, 6].map((n) => `<option>${n}</option>`).join('')}</select></label>
    <button data-a="skip">+30 s</button><button data-a="items">Dar itens</button><button data-a="matches">+4 fósforos</button>
    <button data-a="facts">Ligar factos</button>
    <label>Final <select data-s="ending"><option value="">—</option>${[1, 2, 3, 4].map((n) => `<option>${n}</option>`).join('')}</select></label></details>`;
  document.body.appendChild(el);
  let overlay = null;
  el.addEventListener('change', (e) => {
    const k = e.target.dataset.k;
    if (!k) return;
    flags[k] = e.target.checked;
    if (k === 'collisions') {
      if (!overlay) overlay = makeOverlay(game.grid);
      overlay.visible = flags.collisions;
      if (!overlay.parent) game.scene.add(overlay);
    }
    if (k === 'noPs1') game.setPs1(!flags.noPs1);
  });
  el.addEventListener('click', (e) => {
    const a = e.target.dataset.a;
    if (a === 'soul') game.debugSoulNear();
    if (a === 'reset') game.reset();
    if (a === 'skip') game.debugSkip(30);
    if (a === 'items') game.debugItems();
    if (a === 'matches') game.debugMatches();
    if (a === 'facts') game.debugFacts();
  });
  el.addEventListener('change', (e) => {
    const k = e.target.dataset.s;
    if (k === 'loop') game.debugLoop(+e.target.value);
    if (k === 'ending' && e.target.value) game.debugEnding(+e.target.value);
  });
  const fpsEl = el.querySelector('#dbgFps');
  let acc = 0, frames = 0;
  return {
    flags,
    frame(dt, info) {
      acc += dt; frames++;
      if (acc > 0.5) {
        fpsEl.textContent = `${Math.round(frames / acc)} fps · ${info.calls} draws · ${info.tris} tris · alma ${info.soul} · ${game.run.stage} ${Math.floor(game.run.t)}s`;
        acc = 0; frames = 0;
      }
    },
  };
}

function makeOverlay(g) {
  const data = new Uint8Array(g.w * g.h * 4);
  for (let j = 0; j < g.h; j++)
    for (let i = 0; i < g.w; i++) {
      const k = (j * g.w + i) * 4, w = g.data[j * g.w + i] === 1;
      data[k] = w ? 40 : 255; data[k + 1] = w ? 255 : 30; data[k + 2] = 40; data[k + 3] = 255;
    }
  const tex = new THREE.DataTexture(data, g.w, g.h);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  tex.needsUpdate = true;
  const mat = ps1Mat({ map: tex, unlit: true, transparent: true, alpha: 0.35, depthWrite: false });
  const b = new Builder();
  const x0 = g.minX, z0 = g.minZ, x1 = g.minX + g.w * g.cell, z1 = g.minZ + g.h * g.cell;
  // v=0 em z0 (DataTexture não inverte)
  b.quad(mat, V(x0, 0.03, z0), V(x1 - x0, 0, 0), V(0, 0, z1 - z0), { uv: [0, 0, 1, 1], flipN: true, double: true, seg: 1 });
  const m = b.mesh();
  m.renderOrder = 10;
  return m;
}
