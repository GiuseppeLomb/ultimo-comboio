// P4: os modelos do comboio (assets/modelos/comboio/, carregados depois do título) no lugar das caixas do train.js.
// Cada peça fica com o corte por planos certo: as da parede da plataforma (far) ficam inteiras quando estás dentro;
// as do lado da câmara cortam-se como as paredes; o que está em 'keep' (rolo, apito, faróis) nunca se corta.
// Bancos e bagageiros juntam-se numa malha por carruagem (poucas chamadas de desenho).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ps1Mat } from './ps1.js';

const Y = new THREE.Vector3(0, 1, 0);

// material do jogo a partir do material do modelo (textura de cor), com o corte do comboio
function material(src, tr, grupo, opts = {}) {
  const m = ps1Mat({ map: opts.semMapa ? null : src.map || null, wet: opts.wet ?? 0.3, wrap: opts.wrap ?? 0.45, rim: opts.rim || [0.06, 0.08, 0.08] });
  m.vertexColors = false;
  if (opts.cor) m.uniforms.uColor.value.setRGB(...opts.cor);
  if (grupo !== 'keep') { const C = grupo === 'far' ? tr.clipFar : tr.clip; m.uniforms.uClip = C.uClip; m.uniforms.uClipX = C.uClipX; }
  return m;
}
// uma cópia do modelo com os materiais do jogo, posta em (x, y, z), rodada ry em volta da vertical, com escala s
function peca(tr, cena, grupo, x, y, z, ry = 0, s = 1, opts = {}) {
  const o = cena.clone(true);
  o.traverse((m) => { if (m.isMesh) { m.material = material(m.material, tr, grupo, opts); m.frustumCulled = false; m.userData.group = grupo; } });
  o.position.set(x, y, z); o.rotation.y = ry;
  if (Array.isArray(s)) o.scale.set(...s); else o.scale.setScalar(s);
  tr.group.add(o);
  return o;
}
// várias cópias juntas numa só malha (mesmo material): lista de matrizes
function juntar(tr, cena, grupo, matrizes, opts = {}) {
  const partes = [];
  let mat = null;
  cena.updateMatrixWorld(true);
  cena.traverse((m) => {
    if (!m.isMesh) return;
    mat = mat || m.material;
    for (const M of matrizes) {
      const g = m.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      // atributos quantizados (meshopt) para float, como pede o mergeGeometries com transformações
      for (const k of ['position', 'normal', 'uv']) if (g.attributes[k] && g.attributes[k].normalized) {
        const a = g.attributes[k], f = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c);
        g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(M, m.matrixWorld));
      partes.push(g.index ? g.toNonIndexed() : g);
    }
  });
  if (!partes.length) return null;
  const g = mergeGeometries(partes, false);
  const mesh = new THREE.Mesh(g, material(mat, tr, grupo, opts));
  mesh.frustumCulled = false; mesh.userData.group = grupo;
  tr.group.add(mesh);
  return mesh;
}
const esconder = (tr, nome) => { for (const m of tr.troca[nome] || []) m.visible = false; };
const caixaDe = (cena) => { cena.updateMatrixWorld(true); return new THREE.Box3().setFromObject(cena); };

export function decorarComboio(tr, G, TR, Mt) {
  const W2 = TR.width / 2, cab = TR.cars.find((c) => c.cab), nx = cab.x1;
  const feito = [];
  // bancos de napa (dois lugares) no lugar das caixas: largura ao longo de z, de frente para +x ou −x, assento a 0,50 m
  if (G.bancos_napa) {
    const bb = caixaDe(G.bancos_napa), larg = bb.max.x - bb.min.x, fundo = bb.max.z - bb.min.z;
    // altura do assento no modelo: a altura (entre 30% e 70%) com mais vértices de face para cima
    let assento = (bb.max.y - bb.min.y) * 0.5;
    G.bancos_napa.traverse((m) => {
      if (!m.isMesh) return;
      const p = m.geometry.attributes.position, n = m.geometry.attributes.normal, hist = new Map(), v = new THREE.Vector3();
      for (let i = 0; i < p.count; i++) {
        if (n && n.getY(i) < 0.7) continue;
        v.fromBufferAttribute(p, i).applyMatrix4(m.matrixWorld);
        const t = (v.y - bb.min.y) / (bb.max.y - bb.min.y);
        if (t > 0.3 && t < 0.7) { const k = Math.round(v.y * 50); hist.set(k, (hist.get(k) || 0) + 1); }
      }
      if (hist.size) assento = [...hist].sort((a, b) => b[1] - a[1])[0][0] / 50 - bb.min.y;
    });
    const sy = 0.42 / Math.max(0.1, assento); // assento a 0,42 acima do chão do comboio (0,12): 0,54 m; o almofadado assenta
    const porCarro = new Map();
    for (const b of tr.bancos) {
      const M = new THREE.Matrix4().compose(
        new THREE.Vector3(b.x + 0.25, TR.floor - bb.min.y * sy, (b.za + b.zb) / 2),
        new THREE.Quaternion().setFromAxisAngle(Y, b.face > 0 ? Math.PI / 2 : -Math.PI / 2),
        new THREE.Vector3((b.zb - b.za) / larg, sy, 0.5 / fundo));
      if (!porCarro.has(b.car)) porCarro.set(b.car, []);
      porCarro.get(b.car).push(M);
    }
    tr.bancosNapa = [];
    for (const [, ms] of porCarro) { const m = juntar(tr, G.bancos_napa, '', ms, { wet: 0.5 }); if (m) tr.bancosNapa.push(m); }
    esconder(tr, 'bancos'); feito.push('bancos');
    // lugar do maquinista: um banco de napa estreito
    peca(tr, G.bancos_napa, '', nx - 1.65, TR.floor - bb.min.y * sy, -0.55, Math.PI / 2, [0.55 / larg, sy, 0.5 / fundo], { wet: 0.5 });
    esconder(tr, 'lugar'); feito.push('lugar');
  }
  // bagageiros: troços de 2 m ao longo de cada carruagem, dos dois lados
  if (G.bagageiro) {
    for (const b of tr.bagageiros) {
      const n = Math.max(1, Math.round((b.x1 - b.x0) / 2)), sx = (b.x1 - b.x0) / (2 * n);
      for (const [z, ry, grupo] of [[-W2 + 0.08, 0, 'far'], [W2 - 0.08, Math.PI, 'near']]) {
        const ms = [];
        for (let i = 0; i < n; i++) ms.push(new THREE.Matrix4().compose(new THREE.Vector3(b.x0 + (i + 0.5) * 2 * sx, 2.17, z), new THREE.Quaternion().setFromAxisAngle(Y, ry), new THREE.Vector3(sx, 1, 1)));
        juntar(tr, G.bagageiro, grupo, ms, { wet: 0.4, cor: [1.4, 1.4, 1.35] });
      }
    }
    esconder(tr, 'bagageiro'); feito.push('bagageiros');
  }
  // WC: sanita de inox, lavatório, espelho manchado e porta-rolos (parede da plataforma)
  if (tr.wc && G.sanita && G.lavatorio && G.espelho) {
    const { w0, w1 } = tr.wc;
    peca(tr, G.sanita, 'far', w1 - 0.35, TR.floor, -W2 + 0.4, 0, 1, { wet: 0.8 });
    peca(tr, G.lavatorio, 'far', w0 + 0.6, TR.floor, -W2 + 0.32, 0, 1, { wet: 0.6 });
    peca(tr, G.espelho, 'far', w0 + 0.6, 1.0, -W2 + 0.07, 0, 1, { wet: 1, cor: [0.7, 0.78, 0.76] });
    if (G.porta_rolos) peca(tr, G.porta_rolos, 'far', w1 - 0.8, 0.7, -W2 + 0.09, 0, 1);
    esconder(tr, 'wc'); feito.push('wc');
  }
  // alavanca de emergência numa caixa vermelha na parede (carruagem 2)
  if (G.alavanca) {
    const [ax, ay, az] = tr.anchors.alavanca;
    const caixa = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.42, 0.07), material({ map: Mt && Mt.trainPaint ? Mt.trainPaint.uniforms.uMap.value : null }, tr, 'far', { cor: [1.0, 0.75, 0.7], wet: 0.6 }));
    caixa.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(caixa.geometry.attributes.position.count * 3).fill(1), 3));
    caixa.position.set(ax, ay - 0.05, -W2 + 0.115); tr.group.add(caixa);
    peca(tr, G.alavanca, 'far', ax, ay - 0.2, -W2 + 0.17, 0, 1, { semMapa: true, cor: [0.5, 0.5, 0.48], wet: 0.8 }); // manípulo de metal (a textura do modelo é azul)
    esconder(tr, 'alavanca'); feito.push('alavanca');
  }
  if (G.mala) { const [mx, , mz] = tr.anchors.mala; peca(tr, G.mala, 'far', mx, 2.19, -W2 + 0.28, 0, 1, { wet: 0.2 }); esconder(tr, 'mala'); feito.push('mala'); }
  // intercomunicador (C02): altifalante de grelha na parede da carruagem 2; a luz pisca quando fala (story.js)
  if (G.intercomunicador) { const [ix, iy] = tr.anchors.intercom; peca(tr, G.intercomunicador, 'far', ix, iy - 0.14, -W2 + 0.06, 0, 1); esconder(tr, 'intercom'); feito.push('intercomunicador'); }
  // cabine: rádio na prateleira (C03), manípulo na consola, rolo de destino, apito, gancho e suporte da lanterna
  if (G.radio) { peca(tr, G.radio, 'far', nx - 0.5, 0.82, -W2 + 0.3, 0, 1, { wet: 0.3 }); esconder(tr, 'radio'); feito.push('rádio'); }
  if (G.alavanca) peca(tr, G.alavanca, '', nx - 0.55, 0.92, -0.55, Math.PI / 2, 0.8, { semMapa: true, cor: [0.4, 0.38, 0.36], wet: 0.8 });
  if (G.rolo_destino) { peca(tr, G.rolo_destino, 'keep', nx + 0.01, 2.44, 0, Math.PI / 2, 1); esconder(tr, 'rolo'); feito.push('rolo'); }
  if (G.apito) { peca(tr, G.apito, 'keep', nx - 1.2, 2.9, 0, 0, 1); esconder(tr, 'apito'); feito.push('apito'); }
  if (G.gancho) { peca(tr, G.gancho, 'keep', nx + 0.01, 0.92, 0, Math.PI / 2, 1); esconder(tr, 'gancho'); feito.push('gancho'); }
  if (G.suporte_lanterna) { peca(tr, G.suporte_lanterna, 'far', tr.anchors.lanterna[0], 1.3, -W2 + 0.08, 0, 1); esconder(tr, 'suporte'); feito.push('suporte'); }
  // (os faróis da frente são os redondos do train.js; o farol de locomotiva CC0 é a lanterna de serviço, trocarLanterna)
  return feito;
}

// V4+: bancos mais escuros e gastos (manchas e humidade)
export function bancosDaVolta(tr, l) {
  for (const m of tr.bancosNapa || []) m.material.uniforms.uColor.value.setScalar(l >= 4 ? 0.62 : 1);
}

// lanterna de serviço: o farol de locomotiva (CC0) no lugar da caixa do makeLantern; mantém o brilho
export function trocarLanterna(lantern, cena) {
  if (!cena) return;
  const glow = lantern.userData.glow;
  for (const c of [...lantern.children]) if (c !== glow) lantern.remove(c);
  const o = cena.clone(true);
  o.traverse((m) => { if (m.isMesh) { const mat = ps1Mat({ map: m.material.map || null, wet: 0.7, rim: [0.1, 0.1, 0.08] }); mat.vertexColors = false; m.material = mat; m.frustumCulled = false; } });
  lantern.add(o);
  if (glow) glow.position.y = 0.16;
}
