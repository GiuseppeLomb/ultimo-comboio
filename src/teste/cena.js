// Cena de teste do produto (PLANO_PRODUTO.md, antes de P3–P5): o look final com o apeadeiro completo, o banco do
// Custódio, o candeeiro de sódio, o Nuno e o Custódio. V1: o Custódio deitado de lado no banco, com a chave na mão
// caída e jornais em tecido sobre o corpo; o Nuno com o isqueiro aceso. V4: primeira passagem de gore.
//   teste/cena.html?v=1|4&cam=alvo|comboio|jogo|perto&telhado=1&aa=smaa|fxaa|nenhum · window.__cena (validação), __trocar()
import * as THREE from 'three';
import { createRenderer, ps1Mat, U, anisotropia } from '../render/ps1.js';
import { makeTextures } from '../render/textures.js';
import { makeMaterials } from '../render/materials.js';
import { gltfLoader } from '../render/loaders.js';
import { CONFIG } from '../data/config.js';
import { STATION } from '../data/station.js';
import { medirBanco, deitar, validar } from '../render/poses.js';

const q = new URLSearchParams(location.search);
const V = +(q.get('v') || 1) >= 4 ? 4 : 1, CAM = q.get('cam') || 'alvo';
document.querySelectorAll('#info a[href^="?"]').forEach((a) => { const u = new URLSearchParams(a.search); if (!u.has('cam')) u.set('cam', CAM); else u.set('v', V); a.search = u; });

// ---------- renderizador e luz do mundo (look L3) ----------
const W = CONFIG.world;
if (q.has('aa')) CONFIG.aa = q.get('aa'); // antialiasing: smaa (predefinido), fxaa ou nenhum
// nevoeiro verde-água quase preto, denso com a altura (junto ao chão) e com a distância, e vinheta: os pretos
// profundos dos alvos (cerca de 30% da imagem); o âmbar fica no candeeiro e no que ele toca
// (?nev=r_g_b&amb=&lua=&vig= para afinar)
const qn = (k, d) => (q.has(k) ? +q.get(k) : d);
U.uFogHK.value.set(0.55, 0.7); U.uWetK.value = CONFIG.l3.wet;
// luz ambiente verde-água fraca: sobe os meios-tons para todas as silhuetas se lerem
U.uAmbient.value.set(0.12, 0.175, 0.17).multiplyScalar(qn('amb', 2.6)); U.uMoonDir.value.set(...W.moonDir).normalize(); U.uMoonCol.value.set(...W.moon).multiplyScalar(qn('lua', 3.6));
const NEV = q.has('nev') ? q.get('nev').split('_').map(Number) : [0.055, 0.08, 0.076];
U.uFogColor.value.set(...NEV); U.uFogNear.value = qn('fn', 4); U.uFogFar.value = qn('ff', 20);
const R = createRenderer(document.getElementById('view'), CONFIG);
window.__R = R;
R.post.uVig.value = qn('vig', 1.05);
const scene = new THREE.Scene();
window.__cenaObj = scene; // para inspeção nos testes
scene.background = new THREE.Color(...NEV);
const camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.2, 140);
window.__camara = camera; // (e window.__R, mais abaixo: o renderizador, para os testes)
const fit = () => R.resize(camera);
addEventListener('resize', fit); fit();

await document.fonts.load('16px VT323').catch(() => {});
const T = makeTextures();
await Promise.all(['concrete', 'wallExt', 'gravel', 'wood', 'roof'].map((k) => new Promise((res) => {
  const im = new Image();
  im.onload = () => { const t = T[k]; t.image = im; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; res(); };
  im.onerror = res; im.src = '../assets/texturas/' + k + '.webp';
})));
// mapa de altura das telhas (o relevo do telhado é geometria: a luz é por vértice)
const ALT = await new Promise((res) => {
  const im = new Image();
  im.onload = () => { const c = document.createElement('canvas'); c.width = im.width; c.height = im.height; const g = c.getContext('2d'); g.drawImage(im, 0, 0); res({ w: im.width, h: im.height, d: g.getImageData(0, 0, im.width, im.height).data }); };
  im.onerror = () => res(null); im.src = '../assets/texturas/roof_altura.webp';
});
const M = makeMaterials(T);

// ---------- texturas desenhadas por código ----------
function tex(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  return t;
}
let sd = 7; const rnd = () => ((sd = (sd * 1664525 + 1013904223) >>> 0) / 4294967296);
// painel de azulejo SANTA LUZIA (azul e branco, com moldura e juntas)
const tAzulejo = tex(512, 160, (g, w, h) => {
  g.fillStyle = '#dfe2da'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#27458e'; g.lineWidth = 14; g.strokeRect(7, 7, w - 14, h - 14);
  g.lineWidth = 3; g.strokeRect(20, 20, w - 40, h - 40);
  g.fillStyle = '#23408a'; g.font = 'bold 64px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('SANTA LUZIA', w / 2, h / 2 + 4);
  g.strokeStyle = 'rgba(70,80,80,0.35)'; g.lineWidth = 1;
  for (let x = 0; x <= w; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, h); g.stroke(); }
  for (let y = 0; y <= h; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(w, y); g.stroke(); }
  for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(90,70,40,${rnd() * 0.25})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 6, 2 + rnd() * 6); }
});
// linha amarela da borda, gasta
const tAmarelo = tex(256, 16, (g, w, h) => {
  g.fillStyle = '#b89a2a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(60,60,55,${0.3 + rnd() * 0.6})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 5, 1 + rnd() * 3); }
});
// ---------- sangue (V4): salpicos, escorridos de largura variável com gota no fim, mãos e poça ----------
const sangue = (a = 0.95) => `rgba(${(105 + rnd() * 40) | 0},${(3 + rnd() * 6) | 0},${(5 + rnd() * 6) | 0},${a})`;
function mancha(g, x, y, rx, ry = rx, n = 20, irr = 0.4) { // forma irregular cheia
  g.beginPath();
  for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, k = 1 - irr / 2 + rnd() * irr; const px = x + Math.cos(a) * rx * k, py = y + Math.sin(a) * ry * k; i ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.closePath(); g.fill();
}
function salpico(g, x, y, r) { // mancha central, raios finos com gotas na ponta e gotículas à volta
  g.fillStyle = sangue(); mancha(g, x, y, r, r * (0.7 + rnd() * 0.4), 24, 0.55);
  for (let i = 0; i < 28; i++) {
    const a = rnd() * 6.283, l = r * (1.1 + rnd() * 1.8), w = r * (0.04 + rnd() * 0.12);
    const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l;
    g.beginPath(); g.moveTo(x + Math.cos(a + 1.57) * w, y + Math.sin(a + 1.57) * w); g.lineTo(ex, ey); g.lineTo(x + Math.cos(a - 1.57) * w, y + Math.sin(a - 1.57) * w); g.fill();
    if (rnd() < 0.6) { g.beginPath(); g.arc(ex, ey, w * (0.8 + rnd()), 0, 7); g.fill(); }
  }
  for (let i = 0; i < 45; i++) { const a = rnd() * 6.283, l = r * (1.3 + rnd() * 2.4); g.beginPath(); g.arc(x + Math.cos(a) * l, y + Math.sin(a) * l, 0.7 + rnd() * r * 0.08, 0, 7); g.fill(); }
}
function escorrido(g, x, y, l, w) { // largura a variar e a afinar, gota no fim
  let px = x;
  const f = 0.025 + rnd() * 0.05, ph = rnd() * 6;
  for (let t = 0; t <= l; t += 1) {
    const k = w * (0.5 + 0.5 * Math.sin(t * f + ph)) * (1 - 0.55 * t / l) + 0.8;
    px += (rnd() - 0.5) * 0.7;
    g.beginPath(); g.arc(px, y + t, k / 2, 0, 7); g.fill();
  }
  g.beginPath(); g.ellipse(px, y + l + w * 0.3, w * 0.5, w * 0.7, 0, 0, 7); g.fill();
}
// parede: um salpico em cima e escorridos a sair dele (cada chamada dá outro desenho)
const tSangueParede = (n = 9) => tex(512, 512, (g, w) => {
  const cx = w * (0.35 + rnd() * 0.3), cy = 90 + rnd() * 40, r = 36 + rnd() * 22;
  salpico(g, cx, cy, r);
  for (let i = 0; i < n; i++) { g.fillStyle = sangue(0.92); escorrido(g, cx + (rnd() - 0.5) * r * 1.8, cy + r * 0.3, 70 + rnd() * 300, 5 + rnd() * 13); }
});
// placa: salpico largo e escorridos curtos, dentro do painel
const tSanguePlaca = tex(512, 256, (g, w) => {
  salpico(g, w * 0.32, 70, 34); salpico(g, w * 0.7, 60, 22);
  for (let i = 0; i < 10; i++) { g.fillStyle = sangue(0.9); escorrido(g, w * (0.2 + rnd() * 0.6), 80, 40 + rnd() * 120, 4 + rnd() * 8); }
});
// mãos: palma, dedos que afinam, falhas de pressão e uma arrastada
const tMaos = tex(512, 256, (g) => {
  const mao = (x, y, a, s, alfa = 0.95) => {
    g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.fillStyle = sangue(alfa); g.strokeStyle = g.fillStyle; g.lineCap = 'round';
    mancha(g, 0, 0, 30, 36, 18, 0.18);
    for (const [dx, l, ang, w0] of [[-26, 46, -0.28, 15], [-10, 60, -0.08, 15], [6, 64, 0.04, 15], [21, 54, 0.16, 13], [34, 40, 1.0, 15]]) {
      const bx = dx, by = dx > 30 ? 4 : -28, ex = bx + Math.sin(ang) * l, ey = by - Math.cos(ang) * l;
      g.lineWidth = w0; g.beginPath(); g.moveTo(bx, by); g.lineTo((bx + ex) / 2, (by + ey) / 2); g.stroke();
      g.lineWidth = w0 * 0.8; g.beginPath(); g.moveTo((bx + ex) / 2, (by + ey) / 2); g.lineTo(ex, ey); g.stroke();
      g.beginPath(); g.arc(ex, ey, w0 * 0.45, 0, 7); g.fill();
    }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 70; i++) { g.fillStyle = `rgba(0,0,0,${0.4 + rnd() * 0.6})`; g.beginPath(); g.arc((rnd() - 0.5) * 60, (rnd() - 0.6) * 110, 1 + rnd() * 4, 0, 7); g.fill(); }
    g.restore();
  };
  mao(120, 150, -0.35, 0.95); mao(300, 140, 0.3, 0.9);
  for (let i = 0; i < 9; i++) mao(400 + i * 8, 170 + i * 4, 1.25, 0.85, 0.5 - i * 0.045); // arrastada
});
// poça grande: corpo irregular, lóbulos, regos e gotas na borda
const tPocaGrande = tex(512, 512, (g, w, h) => {
  g.fillStyle = 'rgba(70,3,5,1)';
  mancha(g, w / 2, h / 2, w * 0.3, h * 0.24, 30, 0.3);
  for (let i = 0; i < 6; i++) { const a = rnd() * 6.283; mancha(g, w / 2 + Math.cos(a) * w * 0.22, h / 2 + Math.sin(a) * h * 0.18, w * (0.08 + rnd() * 0.08), h * (0.06 + rnd() * 0.08), 16, 0.4); }
  for (let i = 0; i < 5; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate(rnd() * 6.283); escorrido(g, 0, w * 0.22, 40 + rnd() * 90, 8 + rnd() * 10); g.restore(); }
  for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, l = w * (0.32 + rnd() * 0.15); g.beginPath(); g.arc(w / 2 + Math.cos(a) * l, h / 2 + Math.sin(a) * l * 0.85, 1 + rnd() * 5, 0, 7); g.fill(); }
});
// letras SANTA LUZIA pintadas no painel em branco da placa, gastas; na V4 caem o 2.º A e o I (SANT  LUZ A)
function tLetras(podre) {
  return tex(512, 128, (g, w, h) => {
    const s = 'SANTA LUZIA', cai = podre ? [4, 9] : [];
    let z = 96, ws, tot;
    do { g.font = `bold ${z}px Arial, sans-serif`; ws = [...s].map((ch) => g.measureText(ch).width); tot = ws.reduce((a, b) => a + b, 0) * 1.04; z -= 2; } while (tot > w * 0.9);
    g.textBaseline = 'middle';
    let x = (w - tot) / 2;
    [...s].forEach((ch, i) => {
      if (cai.includes(i)) { g.fillStyle = 'rgba(60,50,40,0.25)'; g.fillText(ch, x, h / 2 + 4); } // marca da letra que caiu
      else { g.fillStyle = '#1d2733'; g.save(); g.translate(x, h / 2 + 4); if (podre && i === 3) g.rotate(0.12); g.fillText(ch, 0, 0); g.restore(); }
      x += ws[i] * 1.04;
    });
    g.globalCompositeOperation = 'destination-out'; // tinta gasta
    for (let i = 0; i < (podre ? 900 : 500); i++) { g.fillStyle = `rgba(0,0,0,${0.3 + rnd() * 0.7})`; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 4, 1 + rnd() * 3); }
  });
}
const decal = (t, opts = {}) => ps1Mat({ map: t, transparent: true, alphaTest: 0.05, ...opts });
const mAmarelo = ps1Mat({ map: tAmarelo, wet: 0.6 });
const mAzulejo = ps1Mat({ map: tAzulejo, color: 0xb8bcb4, wet: 0.5 }); // vidrado (sem brilho próprio: com a cor fiel do L3 já se lê)

// ---------- geometria (cor por vértice branca, que o shader PS1 espera; planos subdivididos a 0,5 m) ----------
const branco = (g) => { g.setAttribute('color', new THREE.Float32BufferAttribute(new Array(g.attributes.position.count * 3).fill(1), 3)); return g; };
const uvs = (g, su, sv) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, a.getX(i) * su, a.getY(i) * sv); return g; };
function plano(mat, w, d, x, y, z, { tile = 2, rx = -Math.PI / 2, ry = 0, rz = 0, sub = 0.5 } = {}) { // tile: metros por repetição, ou [repetições em u, em v]
  const [su, sv] = Array.isArray(tile) ? tile : [w / tile, d / tile];
  const m = new THREE.Mesh(branco(uvs(new THREE.PlaneGeometry(w, d, Math.max(1, Math.ceil(w / sub)), Math.max(1, Math.ceil(d / sub))), su, sv)), mat);
  m.position.set(x, y, z); m.rotation.set(rx, ry, rz); scene.add(m); return m;
}
function caixa(mat, w, h, d, x, y, z, tile = 1) {
  const m = new THREE.Mesh(branco(uvs(new THREE.BoxGeometry(w, h, d), Math.max(w, d) / tile, h / tile)), mat);
  m.position.set(x, y + h / 2, z); scene.add(m); return m;
}
function barra(mat, a, b, r0, r1 = r0, seg = 6) { // cilindro entre dois pontos
  const d = new THREE.Vector3().subVectors(b, a), m = new THREE.Mesh(branco(new THREE.CylinderGeometry(r1, r0, d.length(), seg)), mat);
  m.position.copy(a).addScaledVector(d, 0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.clone().normalize()); scene.add(m); return m;
}
const P = (x, y, z) => new THREE.Vector3(x, y, z);

// plataforma (x −6..9), borda em z 1.4; via à frente, 0,9 m abaixo, a sumir no nevoeiro
const Z0 = -2.4, Z1 = 1.4, HB = 0.9;
plano(M.concrete, 15, Z1 - Z0 - 0.35, 1.5, 0, (Z0 + Z1 - 0.35) / 2);
plano(M.coping, 15, 0.35, 1.5, 0.004, Z1 - 0.175, { tile: 1 });
plano(mAmarelo, 15, 0.09, 1.5, 0.008, Z1 - 0.26, { tile: 1.2 });
plano(M.platFace, 15, HB, 1.5, -HB / 2, Z1, { rx: 0, tile: 1 });
plano(M.gravel, 60, 4.5, 15, -HB, Z1 + 2.2, { tile: 1.5, sub: 1 });
for (let x = -10; x <= 44; x += 0.65) caixa(M.sleeper, 0.22, 0.12, 2.4, x, -HB, Z1 + 1.9, 0.5);
for (const z of [Z1 + 1.2, Z1 + 2.6]) { caixa(M.rail, 56, 0.12, 0.07, 17, -HB + 0.12, z, 1); caixa(M.railTop, 56, 0.02, 0.07, 17, -HB + 0.24, z, 1); }
// terreno atrás da plataforma, para lá do edifício
plano(M.dirt, 40, 14, 22, -0.02, Z0 - 7, { tile: 3, sub: 1 });

// ---------- fachada: paredes, porta, janela, telhado de telha com beiral e mãos-francesas, azulejo ----------
const FX0 = -6, FX1 = 1.2, FH = 3.0, FZ = Z0, FD = 3.2;
// parede com aberturas [x0, x1, y0, y1]: grelha de 0,5 m (para a luz por vértice) com as arestas das aberturas
function parede(mat, x0, x1, h, z, buracos, tile) {
  const xs = new Set([x0, x1]), ys = new Set([0, h]);
  for (let x = x0; x < x1; x += 0.5) xs.add(+x.toFixed(3));
  for (let y = 0; y < h; y += 0.5) ys.add(+y.toFixed(3));
  for (const b of buracos) { xs.add(b[0]); xs.add(b[1]); ys.add(b[2]); ys.add(b[3]); }
  const X = [...xs].sort((a, b) => a - b), Y = [...ys].sort((a, b) => a - b), pos = [], uv = [];
  for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < Y.length - 1; j++) {
    const cx = (X[i] + X[i + 1]) / 2, cy = (Y[j] + Y[j + 1]) / 2;
    if (buracos.some((b) => cx > b[0] && cx < b[1] && cy > b[2] && cy < b[3])) continue;
    for (const [x, y] of [[X[i], Y[j]], [X[i + 1], Y[j]], [X[i + 1], Y[j + 1]], [X[i], Y[j]], [X[i + 1], Y[j + 1]], [X[i], Y[j + 1]]]) { pos.push(x, y, z); uv.push(x / tile, y / tile); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
  const m = new THREE.Mesh(branco(g), mat); scene.add(m); return m;
}
// vãos abertos na parede: o da porta (1,64 × 2,4 m) com a moldura de pedra rente à parede e 6 cm de sobreposição;
// o da janela (já sem o telhadinho nem os suportes) só do tamanho do caixilho: o reboco do modelo fica por trás da
// parede e vê-se a janela recolhida, com o peitoril à frente
const PX = -1.6, JX = 0.15, JY = 0.55;
const VAO_P = [PX - 0.76, PX + 0.76, 0, 2.3], VAO_J = [JX - 0.4, JX + 0.4, JY + 0.34, JY + 1.2];
parede(M.wallExt, FX0, FX1, FH + 0.3, FZ, [VAO_P, VAO_J], 2.2); // sobe até ao telhado: inteira por baixo do corte
plano(M.wallExt, FD, FH, FX1, FH / 2, FZ - FD / 2, { rx: 0, ry: Math.PI / 2, tile: 2.2 });
for (const [a, b] of [[FX0, VAO_P[0]], [VAO_P[1], FX1]]) caixa(M.wallLow, b - a, 0.35, 0.06, (a + b) / 2, 0, FZ + 0.03, 1); // rodapé
// interior da estação, atrás da porta e da janela: sala escura com chão de tábuas, paredes de estuque e teto (pelos
// vãos e pelos vidros partidos vê-se um interior, não um buraco preto); o banco e o caixote ficam mais abaixo
const ZI = FZ - FD + 0.1;
{
  const mInt = ps1Mat({ map: T.wallExt, color: 0x77786f }), mTab = ps1Mat({ map: T.wood, color: 0x8a857a });
  plano(mTab, FX1 - FX0, FZ - ZI, (FX0 + FX1) / 2, 0.003, (FZ + ZI) / 2, { tile: 1.2 }); // chão
  plano(mInt, FX1 - FX0, FH + 0.3, (FX0 + FX1) / 2, (FH + 0.3) / 2, ZI, { rx: 0, tile: 2.2 }); // parede do fundo
  plano(mInt, FZ - ZI, FH + 0.3, FX0, (FH + 0.3) / 2, (FZ + ZI) / 2, { rx: 0, ry: Math.PI / 2, tile: 2.2 }); // lado esquerdo
  plano(mInt, FZ - ZI, FH + 0.3, FX1 - 0.02, (FH + 0.3) / 2, (FZ + ZI) / 2, { rx: 0, ry: -Math.PI / 2, tile: 2.2 }); // lado direito
  plano(mInt, FX1 - FX0, FZ - ZI, (FX0 + FX1) / 2, FH + 0.25, (FZ + ZI) / 2, { rx: Math.PI / 2, tile: 2.2 }); // teto
}
// (a porta e a janela são modelos: ver mais abaixo, em "modelos")
plano(mAzulejo, 2.2, 0.69, -4.0, 2.05, FZ + 0.03, { rx: 0, tile: 2.2 });
// telhado: água da frente, do cume (z −4) ao beiral (z −1.7), com tabeira, viga e mãos-francesas; empena.
// Telha de barro velha (fotografia da Poly Haven, 4 m por repetição) com o relevo do mapa de altura em geometria
// (a luz é por vértice); o candeeiro está abaixo do beiral e não chega ao topo do telhado (semLuz: 0).
const mTelha = ps1Mat({ map: T.roof, semLuz: 0, wet: 0.2 }), mBeiral = ps1Mat({ map: T.wood });
{
  const zr = FZ - FD / 2, yr = FH + 1.1, ze = FZ + 0.7, ye = FH - 0.05;
  const len = Math.hypot(yr - ye, ze - zr), ang = Math.atan2(yr - ye, ze - zr), wt = FX1 - FX0 + 0.5;
  const g = new THREE.PlaneGeometry(wt, len, Math.ceil(wt / 0.06), Math.ceil(len / 0.06)), p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    const u = (p.getX(i) + wt / 2) / 4, v = (p.getY(i) + len / 2) / 4;
    uv.setXY(i, u, v);
    if (ALT) { const px = Math.floor((u % 1) * ALT.w) % ALT.w, py = Math.floor((1 - (v % 1)) * ALT.h) % ALT.h; p.setZ(i, (ALT.d[(py * ALT.w + px) * 4] / 255) * 0.07); }
  }
  g.computeVertexNormals();
  const t = new THREE.Mesh(branco(g), mTelha);
  t.position.set((FX0 + FX1) / 2, (yr + ye) / 2 + 0.02, (zr + ze) / 2); t.rotation.x = -Math.PI / 2 + ang; scene.add(t);
  caixa(mBeiral, wt, 0.18, 0.05, (FX0 + FX1) / 2, ye - 0.12, ze, 1); // tabeira
  caixa(mBeiral, FX1 - FX0 + 0.3, 0.12, 0.12, (FX0 + FX1) / 2, FH - 0.45, ze - 0.1, 1); // viga do beiral
  for (const x of [FX0 + 0.4, -3.4, -0.63, FX1 - 0.2]) {
    barra(mBeiral, P(x, FH - 1.05, FZ + 0.06), P(x, FH - 0.36, ze - 0.12), 0.05); // mão-francesa
    barra(mBeiral, P(x, FH - 0.36, FZ + 0.05), P(x, FH - 0.36, ze - 0.05), 0.045); // cachorro
  }
  plano(M.wallExt, FD, 1.25, FX1 + 0.01, FH + 0.6, FZ - FD / 2, { rx: 0, ry: Math.PI / 2, tile: 2.2 }); // empena
}
// corte do beiral (como o corte do comboio): quando o telhado fica entre a câmara e a zona do jogador, o troço à
// frente da parede (beiral, tabeira, viga e mãos-francesas) some inteiro, com um corte limpo na linha da parede
// (que sobe até ao telhado, por isso não abre buraco); k de 0 (inteiro) a 1 (cortado): o plano de corte desliza do
// beiral até à parede.
function cortarTelhado(k) {
  for (const m of [mTelha, mBeiral]) {
    m.uniforms.uClip.value.set(k > 0.001 ? FZ + 0.02 + (1 - k) * 1.2 : 1e9, 1.8, 1e9, 0);
    m.uniforms.uClipSoft.value = 0; m.uniforms.uClipX.value.set(FX0 - 1, FX1 + 1);
  }
}

// candeeiro de sódio (modelo, mais abaixo): o poste fica em (LX, LZ); a cabeça e a luz medem-se no modelo
const LX = 1.6, LZ = 0.55, LH = STATION.lampHeight;
let HX = LX, HY = LH, HZ = LZ - 0.7, brilho = null;
// vedação de postes e arame (a placa do apeadeiro é um modelo, mais abaixo)
{
  for (let x = 2.2; x <= 26; x += 2.1) barra(M.woodRaw, P(x, -0.05, Z0 - 0.35), P(x + (rnd() - 0.5) * 0.06, 1.25, Z0 - 0.35), 0.045);
  for (const y of [0.45, 0.8, 1.12]) caixa(M.metalDark, 24, 0.012, 0.012, 14.1, y, Z0 - 0.35, 1);
}
// árvores despidas no nevoeiro (procedimentais: tronco e ramos em três níveis)
function arvore(x, z, h) {
  const ramo = (a, dir, len, r, n) => {
    const b = a.clone().addScaledVector(dir, len); barra(M.bark, a, b, r, r * 0.7, 5);
    if (n === 0) return;
    for (let k = 0; k < 3; k++) {
      const d = dir.clone().applyAxisAngle(P(0, 1, 0), rnd() * 6.283).applyAxisAngle(P(1, 0, 0), (rnd() - 0.5) * 1.1).add(P(0, 0.45, 0)).normalize();
      ramo(b, d, len * (0.55 + rnd() * 0.2), r * 0.62, n - 1);
    }
  };
  ramo(P(x, -0.05, z), P((rnd() - 0.5) * 0.15, 1, (rnd() - 0.5) * 0.15).normalize(), h * 0.42, 0.13 + h * 0.012, 3);
}
for (const [x, z, h] of [[5, -6, 7], [9, -8.5, 8], [13.5, -5.5, 6.5], [18, -9, 9], [23, -6.5, 7.5], [-8, -8, 7], [29, -10, 8], [12, 9, 7], [20, 10.5, 8.5], [3, 11, 6]]) arvore(x, z, h);

// ---------- poças, jornais e beatas no chão ----------
// poças: água a refletir o nevoeiro claro (e as luzes, em riscos), com bordo irregular
const tAgua = tex(128, 128, (g, w, h) => {
  const gr = g.createRadialGradient(w / 2, h / 2, 4, w / 2, h / 2, w / 2);
  gr.addColorStop(0, 'rgba(70,88,86,1)'); gr.addColorStop(0.8, 'rgba(60,76,74,1)'); gr.addColorStop(1, 'rgba(60,76,74,0)'); // água: o nevoeiro refletido, mais o reflexo das luzes
  g.fillStyle = gr; g.beginPath();
  for (let i = 0; i <= 20; i++) { const a = (i / 20) * 6.283, r = w * (0.32 + rnd() * 0.16); i ? g.lineTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r) : g.moveTo(w / 2 + Math.cos(a) * r, h / 2 + Math.sin(a) * r); }
  g.fill();
});
// só as poças espelham as luzes (poca: true): reflexo curto, partido e a ondular. A da frente do Nuno (−1,1; 0,95)
// fica onde a câmara de três quartos vê a imagem do candeeiro.
const mPoca = ps1Mat({ map: tAgua, emissive: 0x040808, wet: 1, poca: true });
for (const [x, z, s] of [[-1.1, 0.95, 1.4], [2.6, -0.4, 1.0], [-2.2, -0.2, 0.8], [5.5, 0.6, 1.5], [0.8, -1.6, 0.7], [2.4, 1.0, 0.9]].slice(V === 4 ? 1 : 0)) plano(mPoca, s, s * 0.6, x, 0.006, z, { tile: s, rz: rnd() * 3 }); // na V4 a da frente é de sangue
for (let i = 0; i < 5; i++) plano(M.newspaper, 0.45, 0.32, -4.4 + rnd() * 3.5, 0.01 + i * 0.002, -1.1 + rnd() * 1.6, { tile: 0.45, rz: rnd() * 6 });
const mBeata = ps1Mat({ color: 0xd8d2c0 });
for (let i = 0; i < 14; i++) {
  const b = new THREE.Mesh(branco(new THREE.CylinderGeometry(0.006, 0.006, 0.045, 5)), mBeata);
  b.position.set(-4.6 + rnd() * 3.2, 0.007, -1.9 + rnd() * 2.2); b.rotation.set(Math.PI / 2, 0, rnd() * 6.283); scene.add(b);
}

// ---------- modelos (GLB com geometria meshopt e textura KTX2) ----------
const L = gltfLoader(R.renderer);
const nomes = ['banco_custodio', 'nuno_rig', 'custodio_rig', 'caixote_rede', 'candeeiro', 'placa_apeadeiro', 'porta_dupla', 'janela', 'weed_plant_02', 'nettle_plant', 'fern_02', 'jornais_custodio'];
const G = Object.fromEntries(await Promise.all(nomes.map(async (n) => [n, await L.loadAsync('../assets/modelos/' + n + '.glb')])));
function ps1(root, { wet = 0, rim = [0.05, 0.07, 0.07], mat = null, wrap = 0.35, claro = 1 } = {}) {
  root.traverse((o) => {
    if (!o.isMesh) return;
    const m = mat || ps1Mat({ map: o.material.map, wet, wrap, rim });
    if (!mat) m.uniforms.uColor.value.setScalar(claro); // texturas escuras (ervas, caixote) mais claras
    m.vertexColors = false; o.material = m; o.frustumCulled = false;
  });
  return root;
}
const copia = (n, opts) => { const o = ps1(G[n].scene.clone(true), opts); scene.add(o); return o; };
const banco = ps1(G.banco_custodio.scene, { wet: 0.25 }); scene.add(banco);
banco.position.set(-3.1, 0, Z0 + 0.72);
const MB = medirBanco(banco);
// vértices de um modelo no mundo, para medir onde ficam o poste e a cabeça do candeeiro, o painel da placa, a folha
// da porta e o reboco da janela (os modelos gerados não trazem estas medidas)
function vertices(root, fn) {
  root.updateMatrixWorld(true);
  const v = new THREE.Vector3();
  root.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; for (let i = 0; i < p.count; i++) fn(v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); });
}
function medir(root, filtro) { // caixa e centro dos vértices que passam o filtro
  const b = new THREE.Box3(), c = P(0, 0, 0); let n = 0;
  vertices(root, (v) => { if (filtro(v)) { b.expandByPoint(v); c.add(v); n++; } });
  return { b, c: c.multiplyScalar(1 / Math.max(1, n)), n };
}
// caixote de rede ferrugento, encostado à fachada
copia('caixote_rede', { wet: 0.35, wrap: 0.8, rim: [0.12, 0.17, 0.17], claro: 1.2 }).position.set(-5.0, 0, -1.75);
// candeeiro: o poste em (LX, LZ), a cabeça virada para a fachada; a lâmpada no fundo da cúpula
{
  const c = copia('candeeiro', { wet: 0.4, wrap: 0.5, rim: [0.08, 0.11, 0.11] });
  const poste = medir(c, (v) => v.y < 1.6).c;
  c.position.set(LX - poste.x, 0, LZ - poste.z);
  const cab = medir(c, (v) => v.y > 2.7 && Math.hypot(v.x - LX, v.z - LZ) > 0.4);
  HX = cab.c.x; HZ = cab.c.z; HY = cab.b.min.y;
  const lampada = new THREE.Mesh(branco(new THREE.CircleGeometry(0.075, 10)), ps1Mat({ color: 0xffffff, emissive: 0xffb050, unlit: true }));
  lampada.position.set(HX, HY + 0.03, HZ); lampada.rotation.x = Math.PI / 2; scene.add(lampada);
  brilho = new THREE.Mesh(branco(new THREE.PlaneGeometry(0.55, 0.55)), ps1Mat({ map: T.glow, additive: true, unlit: true, color: 0xb05514 }));
  brilho.position.set(HX, HY - 0.04, HZ); scene.add(brilho);
  const h = HY - 0.05, g = new THREE.CylinderGeometry(0.16, 1.5, h, 18, 6, true), p = g.attributes.position, col = [];
  for (let i = 0; i < p.count; i++) { const y = (p.getY(i) + h / 2) / h, k = Math.pow(y, 2.2) * 0.9 + 0.02; col.push(0.11 * k, 0.055 * k, 0.016 * k); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  const cone = new THREE.Mesh(g, ps1Mat({ additive: true, unlit: true, color: 0xffffff, fogMode: 1 }));
  cone.position.set(HX, h / 2, HZ); scene.add(cone);
}
// placa do apeadeiro: painel em branco com SANTA LUZIA por cima, em decalque (na V4 com letras caídas)
const PLACA = {};
{
  const c = copia('placa_apeadeiro', { wet: 0.3, wrap: 0.5 });
  c.position.set(4.6, 0, Z0 + 0.35);
  const pn = medir(c, (v) => v.y > 1.2 && Math.abs(v.x - 4.6) < 0.3); // o painel, entre os dois postes
  const w = 1.75, h = pn.b.max.y - pn.b.min.y - 0.12;
  Object.assign(PLACA, { y0: pn.b.min.y, y1: pn.b.max.y, z: pn.b.max.z });
  plano(decal(tLetras(V === 4)), w, h, 4.6, (pn.b.min.y + pn.b.max.y) / 2, pn.b.max.z + 0.012, { rx: 0, tile: [1, 1] });
}
// porta dupla de madeira e janela de grades, encaixadas nos vãos: a moldura de pedra (e o reboco da janela) rente
// à parede, as folhas e o caixilho recolhidos, o resto do modelo para dentro
{
  const p = copia('porta_dupla', { wet: 0.3, wrap: 0.5 });
  p.position.set(PX, 0, FZ);
  const mo = medir(p, (v) => v.y > 0.5 && v.y < 2.0 && Math.abs(v.x - PX) > 0.62); // pilares da moldura
  p.position.z += FZ + 0.03 - mo.b.max.z;
  // dentro: o banco velho encostado ao fundo e o caixote de rede
  const bi = copia('banco_custodio', { wet: 0.1 }); bi.position.set(-4.3, 0, ZI + 0.35);
  copia('caixote_rede', { wrap: 0.8 }).position.set(-0.4, 0, ZI + 0.4);
  const j = copia('janela', { wet: 0.3, wrap: 0.5 });
  j.position.set(JX, JY, FZ);
  const rb = medir(j, (v) => v.y > JY + 0.15 && v.y < JY + 1.05 && Math.abs(v.x - JX) > 0.5); // reboco dos lados
  j.position.z += FZ - 0.015 - rb.b.max.z; // reboco 1,5 cm atrás da parede
}
// ervas: nas juntas da borda, na base da fachada, junto à vedação e no terreno
const ervas = ['weed_plant_02', 'nettle_plant', 'fern_02'];
for (let i = 0; i < 34; i++) {
  const n = ervas[i % 3], e = copia(n, { rim: [0.08, 0.12, 0.1], wrap: 1, claro: 1.25 }); // (com a cor fiel do L3 já não precisam de 3×)
  const sitio = i % 4;
  const [x, z] = sitio === 0 ? [-5 + rnd() * 14, Z1 - 0.42 + rnd() * 0.06] : sitio === 1 ? [-5.8 + rnd() * 6.5, Z0 + 0.12] : sitio === 2 ? [2 + rnd() * 22, Z0 - 0.3 - rnd() * 0.5] : [3 + rnd() * 25, Z0 - 1.5 - rnd() * 9];
  e.position.set(x, 0, z); e.rotation.y = rnd() * 6.283; e.scale.setScalar((n === 'weed_plant_02' ? 2.2 : 1) * (0.7 + rnd() * 0.6));
}

// personagens com luz de recorte (verde-água) a separá-las do fundo
const RIM = [0.16, 0.24, 0.23];
const nuno = ps1(G.nuno_rig.scene, { rim: RIM }), cust = ps1(G.custodio_rig.scene, { rim: [0.22, 0.32, 0.3], claro: 1.3, wrap: 0.6 });
scene.add(nuno, cust);
const mixers = [];
const tocar = (g, o, nome) => { const mx = new THREE.AnimationMixer(o); mx.clipAction(THREE.AnimationClip.findByName(g.animations, nome)).play(); mixers.push(mx); return mx; };
const mxN = tocar(G.nuno_rig, nuno, 'Isqueiro');
const mxC = tocar(G.custodio_rig, cust, V === 1 ? 'DeitadoLado' : 'Balancar');
mxC.update(0.01); mxN.update(0.3);
const osso = (o, n) => o.getObjectByName(n);
const maisAlta = (o, sinal) => { o.updateMatrixWorld(true); return ['LeftHand', 'RightHand'].map((n) => [n, new THREE.Vector3().setFromMatrixPosition(osso(o, n).matrixWorld).y]).sort((a, b) => sinal * (b[1] - a[1]))[0][0]; };
let chave = null, maoChave = null;
if (V === 1) {
  deitar(cust, banco, MB, -1);
  // jornais em tecido (blender_jornais.py), no referencial da personagem
  cust.add(ps1(G.jornais_custodio.scene, { mat: M.newspaper }));
  // chave na mão que cai
  maoChave = osso(cust, maisAlta(cust, -1));
  chave = new THREE.Group();
  const mChave = ps1Mat({ color: 0xc8b890, emissive: 0x3a3020, wet: 1 }); // latão gasto, com brilho
  const anel = new THREE.Mesh(branco(new THREE.TorusGeometry(0.022, 0.006, 5, 10)), mChave); chave.add(anel);
  const haste = new THREE.Mesh(branco(new THREE.BoxGeometry(0.01, 0.075, 0.005)), mChave); haste.position.y = -0.058; chave.add(haste);
  const dente = new THREE.Mesh(branco(new THREE.BoxGeometry(0.024, 0.014, 0.005)), mChave); dente.position.set(0.014, -0.088, 0); chave.add(dente);
  scene.add(chave);
  nuno.position.set(-1.1, 0, -0.5); nuno.rotation.y = -2.2;
} else {
  cust.position.set(0.9, 0, Z1 - 0.45); cust.rotation.y = -Math.PI / 2 - 0.4; // na beira, virado para o Nuno
  nuno.position.set(-1.6, 0, -0.6); nuno.rotation.y = 1.3;
}
// V4, gore (primeira passagem): sangue a escorrer da fachada, do azulejo e da placa; mãos no banco; poça escura e
// brilhante a crescer; jornais encharcados. O resto fica para P7.
let poca = null;
if (V === 4) {
  // decalques com máscara (a forma está no alfa da textura): um pouco de emissão para se lerem no escuro
  const mSangue = (t, o = {}) => decal(t, { wet: 0.8, emissive: 0x1a0203, ...o });
  // fachada: salpicos com escorridos (azulejo, entre o azulejo e a porta, à esquerda, debaixo da janela)
  for (const [x, y, s, z] of [[-4.2, 1.55, 1.5, FZ + 0.05], [-2.75, 1.3, 1.3, FZ + 0.02], [-5.35, 1.45, 1.2, FZ + 0.02], [0.95, 1.0, 0.9, FZ + 0.02]]) plano(mSangue(tSangueParede(6 + ((rnd() * 6) | 0))), s, s, x, y, z, { rx: 0, tile: [1, 1] });
  // placa: dentro do painel
  plano(mSangue(tSanguePlaca), 1.7, PLACA.y1 - PLACA.y0, 4.6, (PLACA.y0 + PLACA.y1) / 2, PLACA.z + 0.02, { rx: 0, tile: [1, 1] });
  // mãos no assento e no encosto do banco (a frente do encosto mede-se no modelo)
  const mM = mSangue(tMaos, { wet: 0.9, emissive: 0x4a0606 });
  const ass = medir(banco, (v) => v.y > MB.seatY - 0.06 && v.y < MB.seatY + 0.12 && Math.abs(v.z - MB.cz) < 0.15 && Math.abs(v.x - banco.position.x) < 0.7);
  plano(mM, 0.95, 0.47, banco.position.x - 0.15, ass.b.max.y + 0.01, MB.cz + 0.04, { tile: [1, 1] });
  const enc = medir(banco, (v) => v.y > MB.seatY + 0.18 && v.y < MB.seatY + 0.42 && Math.abs(v.x - banco.position.x) < 0.7);
  plano(mM, 0.85, 0.42, banco.position.x + 0.25, MB.seatY + 0.3, enc.b.max.z + 0.015, { rx: -0.12, tile: [1, 1] });
  // a escorrer da poça pela face da plataforma
  plano(mSangue(tSangueParede(5)), 0.9, 0.9, cust.position.x - 0.4, -0.4, Z1 + 0.01, { rx: 0, tile: [1, 1] });
  // poça grande e brilhante junto ao Custódio (espelha as luzes como as poças de água), a crescer
  // (entre o Custódio e o Nuno, onde a câmara vê a imagem do candeeiro na poça)
  poca = plano(mSangue(tPocaGrande, { wet: 1, poca: 2, emissive: 0x160203 }), 2.8, 2.2, cust.position.x - 1.3, 0.012, cust.position.z - 0.35, { tile: [1, 1] });
  const mJ = ps1Mat({ map: T.newspaper, color: 0x8a4a3a, wet: 0.9 });
  for (let i = 0; i < 6; i++) plano(mJ, 0.45, 0.32, -3 + rnd() * 4, 0.015 + i * 0.002, -1.2 + rnd() * 1.8, { tile: 0.45, rz: rnd() * 6 });
}
// isqueiro aceso na mão levantada do Nuno: chama e luz âmbar pequena
const chama = new THREE.Mesh(branco(new THREE.PlaneGeometry(0.05, 0.09)), M.flame);
scene.add(chama);
const maoNuno = osso(nuno, maisAlta(nuno, 1));

// ---------- câmaras: a do produto (CONFIG.camProduto: estação 35°, comboio 50°, com transição), a do jogo atual
// (58°, de frente para a fachada) e uma perto do banco ----------
function orbita(alvo, pitchDeg, yawDeg, dist) {
  const p = THREE.MathUtils.degToRad(pitchDeg), y = THREE.MathUtils.degToRad(yawDeg);
  return { pos: [alvo[0] - Math.cos(y) * Math.cos(p) * dist, alvo[1] + Math.sin(p) * dist, alvo[2] + Math.sin(y) * Math.cos(p) * dist], look: alvo };
}
const nP = nuno.position, p58 = THREE.MathUtils.degToRad(58), CP = CONFIG.camProduto;
// a do produto segue o jogador (o peito do Nuno); ?pitch=&yaw=&dist= para experimentar outros ângulos
const doProduto = (c) => ({ pitch: +(q.get('pitch') || c.pitch), yaw: +(q.get('yaw') || c.yaw), dist: +(q.get('dist') || c.dist), fov: c.fov });
let camP = CAM === 'comboio' ? doProduto(CP.comboio) : doProduto(CP.estacao), trans = null;
const PRODUTO = CAM === 'alvo' || CAM === 'comboio' || !['jogo', 'perto'].includes(CAM);
function porCamara(c) {
  const o = orbita([nP.x, 1.0, nP.z], c.pitch, c.yaw, c.dist);
  camera.position.set(...o.pos); camera.lookAt(...o.look); camera.fov = c.fov; camera.updateProjectionMatrix();
}
if (PRODUTO) porCamara(camP);
else {
  const C = CAM === 'jogo' ? { pos: [nP.x, 0.8 + Math.sin(p58) * 7.4, nP.z + Math.cos(p58) * 7.4], look: [nP.x, 0.8, nP.z], fov: CONFIG.cam.fov }
    : { pos: [-3.0, 1.7, 0.7], look: [-3.1, 0.5, -1.7], fov: 40 };
  camera.fov = C.fov; camera.updateProjectionMatrix(); camera.position.set(...C.pos); camera.lookAt(...C.look);
}
// estação ↔ comboio: interpolação suave (início e fim lentos) da inclinação, da distância e do campo de visão
window.__trocar = () => {
  if (!PRODUTO) return;
  const para = trans ? trans.de : (camP.pitch > (CP.estacao.pitch + CP.comboio.pitch) / 2 ? doProduto(CP.estacao) : doProduto(CP.comboio));
  trans = { de: { ...camP }, para, t: 0 };
};
document.getElementById('trocar')?.addEventListener('click', (e) => { e.preventDefault(); window.__trocar(); });
addEventListener('keydown', (e) => { if (e.key === 'c' || e.key === 'C') window.__trocar(); });
function camara(dt) {
  if (!trans) return;
  trans.t = Math.min(1, trans.t + dt / CP.transicao);
  const k = trans.t * trans.t * (3 - 2 * trans.t);
  for (const n of ['pitch', 'yaw', 'dist', 'fov']) camP[n] = trans.de[n] + (trans.para[n] - trans.de[n]) * k;
  porCamara(camP);
  if (trans.t >= 1) trans = null;
}
// corte do beiral: quando a câmara está à frente da fachada e acima do beiral, com o jogador perto da fachada
let kCorte = -1;
function corte(dt) {
  const quer = !q.has('telhado') && camera.position.z > FZ + 1 && camera.position.y > FH - 0.3 && nP.z < FZ + 3.5 ? 1 : 0;
  kCorte = kCorte < 0 ? quer : kCorte + (quer - kCorte) * Math.min(1, dt * 4);
  cortarTelhado(kCorte);
}

// ---------- luzes do shader: o candeeiro âmbar, o isqueiro e um candeeiro frio ao fundo ----------
const AMB = STATION.lampAmber, LIT = CONFIG.lighter, FRIO = STATION.lampCold;
const tmp = new THREE.Vector3();
function luzes(t) {
  U.uLightPos.value[0].set(HX, HY - 0.15, HZ);
  U.uLightCol.value[0].set(...AMB.color.map((c) => c * AMB.intensity));
  U.uLightRange.value[0] = AMB.range;
  const p = tmp.setFromMatrixPosition(maoNuno.matrixWorld);
  const fl = 0.85 + Math.sin(t * 23) * 0.08 + Math.sin(t * 37) * 0.05;
  U.uLightPos.value[1].copy(p).add(new THREE.Vector3(0, 0.1, 0));
  U.uLightCol.value[1].set(...LIT.color.map((c) => c * LIT.intensity * fl));
  U.uLightRange.value[1] = LIT.range;
  U.uLightPos.value[2].set(11, LH - 0.1, 0.4);
  U.uLightCol.value[2].set(...FRIO.color.map((c) => c * FRIO.intensity * 0.9));
  U.uLightRange.value[2] = FRIO.range;
  U.uLightCount.value = 3;
  chama.position.copy(p).add(new THREE.Vector3(0, 0.1, 0)); chama.quaternion.copy(camera.quaternion);
  brilho.quaternion.copy(camera.quaternion);
  if (chave) chave.position.setFromMatrixPosition(maoChave.matrixWorld).add(new THREE.Vector3(0, -0.04, 0.03));
  if (poca) { const k = 0.65 + 0.35 * Math.min(1, (t % 30) / 20); poca.scale.set(k, k, 1); }
}

// ---------- validação das poses (a mesma regra do tools/pipeline/validar_poses.cjs) ----------
scene.updateMatrixWorld(true);
window.__cena = { v: V, cam: CAM, assento: MB.seatY,
  custodio: V === 1 ? validar(cust, { chao: false, banco: MB, maos: false }) : validar(cust, { chao: true }),
  nuno: validar(nuno, { chao: true, maosMin: -0.35 }) };

const timer = new THREE.Timer();
let frames = 0;
anisotropia(scene, R.renderer); // filtragem anisotrópica no máximo da GPU
R.renderer.setAnimationLoop(() => {
  timer.update();
  const dt = Math.min(timer.getDelta(), 0.05), t = timer.getElapsed();
  for (const mx of mixers) mx.update(dt);
  if (V === 1) mxC.setTime(0);
  camara(dt); corte(dt);
  scene.updateMatrixWorld(true);
  U.uTempo.value = t;
  luzes(q.has('t') ? +q.get('t') : t);
  R.post.uTime.value = t;
  R.render(scene, camera);
  if (++frames === 30) window.__pronta = true;
});
