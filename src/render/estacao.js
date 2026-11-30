// P5: a estação no look final. Duas partes:
// 1) texturasEstacao(T, S): texturas desenhadas no arranque (nada a descarregar): azulejo de padrão azul e branco,
//    painel SANTA LUZIA (e o da V4 com letras caídas), erva seca de novembro, sujidade e humidade da fachada (e a da V4),
//    cartazes dos anos 80, fissuras da plataforma e a luz das portas do comboio com a forma da porta.
// 2) decorarEstacao(...): os modelos de assets/modelos/estacao/ (carregados depois do título) no lugar das caixas do
//    station.js: secretaria metálica, TV de tubo, telefone de disco, cofre, arquivo, cadeira, cinzeiro, luz de parede,
//    mãos-francesas do alpendre, marco quilométrico, árvores secas, vedação de arame farpado, armário de sinalização e
//    sinais luminosos. Variantes, rotações e escalas pelas regras de vizinhos (src/logic/variacao.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { ps1Mat } from './ps1.js';
import { Builder } from './builder.js';
import { sequencia, ruido } from '../logic/variacao.js';

let sd = 1;
const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
const semente = (s) => { sd = s; };
function alta(w, h, desenha) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d'); desenha(g, w, h);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  return t;
}
const rgba = (r, g, b, a) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;

// ---------- azulejo ----------
// vidrado: tom de cada azulejo, reflexo, craquelê fino e lascas nos cantos
function vidrar(g, x, y, s) {
  const rf = g.createLinearGradient(x, y, x + s, y + s);
  rf.addColorStop(0, 'rgba(255,255,255,0.10)'); rf.addColorStop(0.5, 'rgba(255,255,255,0)'); rf.addColorStop(1, 'rgba(0,0,0,0.06)');
  g.fillStyle = rf; g.fillRect(x, y, s, s);
  g.strokeStyle = 'rgba(90,85,70,0.18)'; g.lineWidth = 0.6;
  for (let k = 0; k < 3; k++) {
    let px = x + rnd() * s, py = y + rnd() * s; g.beginPath(); g.moveTo(px, py);
    for (let m = 0; m < 4; m++) { px += (rnd() - 0.5) * s * 0.4; py += (rnd() - 0.5) * s * 0.4; g.lineTo(px, py); }
    g.stroke();
  }
  if (rnd() < 0.25) { // lasca: o barro por baixo do vidrado
    const cx = x + (rnd() < 0.5 ? 2 : s - 2), cy = y + (rnd() < 0.5 ? 2 : s - 2), r = 3 + rnd() * s * 0.12;
    g.fillStyle = rgba(150 + rnd() * 30, 110, 80, 0.95);
    g.beginPath(); for (let a = 0; a < 6.3; a += 0.7) g.lineTo(cx + Math.cos(a) * r * (0.6 + rnd() * 0.5), cy + Math.sin(a) * r * (0.6 + rnd() * 0.5)); g.fill();
  }
}
// rodapé alto: azulejo de padrão (quartos de círculo nos cantos que fecham com os vizinhos e flor ao centro);
// a textura cobre 1,12 × 0,56 m (8 × 4 azulejos de 14 cm), como no station.js
function azulejoPadrao() {
  semente(311);
  return alta(512, 256, (g) => {
    const s = 64;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 8; i++) {
      const x = i * s, y = j * s, tom = 214 + rnd() * 20;
      g.fillStyle = rgba(tom, tom - 3, tom - 16, 1); g.fillRect(x, y, s, s);
      g.save(); g.beginPath(); g.rect(x, y, s, s); g.clip();
      const az = rgba(26 + rnd() * 16, 50 + rnd() * 16, 124 + rnd() * 34, 0.9);
      g.strokeStyle = az; g.fillStyle = az;
      for (const [cx, cy] of [[x, y], [x + s, y], [x, y + s], [x + s, y + s]]) {
        g.lineWidth = 5; g.beginPath(); g.arc(cx, cy, s * 0.36, 0, 7); g.stroke();
        g.beginPath(); g.arc(cx, cy, s * 0.15, 0, 7); g.fill();
      }
      const cx = x + s / 2, cy = y + s / 2;
      for (let k = 0; k < 4; k++) { const a = (k * Math.PI) / 2; g.beginPath(); g.ellipse(cx + Math.cos(a) * s * 0.13, cy + Math.sin(a) * s * 0.13, s * 0.12, s * 0.055, a, 0, 7); g.fill(); }
      g.fillStyle = rgba(tom, tom - 3, tom - 16, 1); g.beginPath(); g.arc(cx, cy, s * 0.045, 0, 7); g.fill();
      vidrar(g, x, y, s);
      g.restore();
    }
    g.strokeStyle = 'rgba(110,104,90,0.95)'; g.lineWidth = 2.2;
    for (let x = 0; x <= 512; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.stroke(); }
    for (let y = 0; y <= 256; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  });
}
// painel SANTA LUZIA (1,6 × 0,4 m; 16 × 4 azulejos de 10 cm): letras de cobalto pintadas à mão, moldura com cantos.
// podre (V4): caem os azulejos do 2.º A e do I (SANT  LUZ A, como na placa), mais alguns da moldura; humidade e fissuras.
const FRASE = 'SANTA LUZIA';
function painel(podre) {
  semente(4413);
  return alta(1024, 256, (g, w, h) => {
    const s = 64;
    for (let j = 0; j < 4; j++) for (let i = 0; i < 16; i++) { const t = 216 + rnd() * 18; g.fillStyle = rgba(t, t - 2, t - 15, 1); g.fillRect(i * s, j * s, s, s); }
    const az = (a = 0.92) => rgba(28, 52, 132, a);
    g.strokeStyle = az(); g.lineWidth = 16; g.strokeRect(12, 12, w - 24, h - 24);
    g.lineWidth = 3; g.strokeRect(30, 30, w - 60, h - 60);
    for (const [cx, cy] of [[30, 30], [w - 30, 30], [30, h - 30], [w - 30, h - 30]]) { // cantos com flor
      g.fillStyle = az(); g.beginPath(); g.arc(cx, cy, 15, 0, 7); g.fill();
      g.fillStyle = 'rgb(222,219,204)'; g.beginPath(); g.arc(cx, cy, 6, 0, 7); g.fill();
    }
    for (let x = 64; x < w - 40; x += 32) { g.fillStyle = az(0.85); g.beginPath(); g.arc(x, 12, 3.5, 0, 7); g.arc(x, h - 12, 3.5, 0, 7); g.fill(); }
    // letras uma a uma (para saber que azulejos caem), três passagens de pincel
    g.font = 'bold 112px Georgia, "Times New Roman", serif'; g.textBaseline = 'middle';
    const larg = [...FRASE].map((c) => (c === ' ' ? 34 : g.measureText(c).width + 10));
    const total = larg.reduce((a, b) => a + b, 0);
    let x = (w - total) / 2;
    const pos = [];
    for (let k = 0; k < FRASE.length; k++) {
      const c = FRASE[k];
      pos.push([x, x + larg[k]]);
      if (c !== ' ') for (let p = 0; p < 3; p++) { g.fillStyle = az(0.42 + p * 0.12); g.fillText(c, x + 5 + (rnd() - 0.5) * 2.5, h / 2 + 6 + (rnd() - 0.5) * 2.5); }
      x += larg[k];
    }
    for (let j = 0; j < 4; j++) for (let i = 0; i < 16; i++) { g.save(); g.beginPath(); g.rect(i * s, j * s, s, s); g.clip(); vidrar(g, i * s, j * s, s); g.restore(); }
    g.strokeStyle = 'rgba(105,100,86,0.95)'; g.lineWidth = 2;
    for (let i = 0; i <= 16; i++) { g.beginPath(); g.moveTo(i * s, 0); g.lineTo(i * s, h); g.stroke(); }
    for (let j = 0; j <= 4; j++) { g.beginPath(); g.moveTo(0, j * s); g.lineTo(w, j * s); g.stroke(); }
    // sujidade por cima e escorrido em baixo
    for (let i = 0; i < 40; i++) { g.fillStyle = rgba(70, 60, 40, rnd() * 0.12); g.beginPath(); g.ellipse(rnd() * w, rnd() * h, 10 + rnd() * 40, 6 + rnd() * 20, 0, 0, 7); g.fill(); }
    if (!podre) return;
    // azulejos caídos: os que tapam o 2.º A (4) e o I (9), linhas do meio; e três da moldura
    const caidos = [];
    for (const k of [4, 9]) { const [a, b] = pos[k]; for (let i = Math.floor(a / s); i <= Math.floor((b - 6) / s); i++) caidos.push([i, 1], [i, 2]); }
    caidos.push([2, 0], [13, 3], [15, 1]);
    for (const [i, j] of caidos) {
      const x0 = i * s, y0 = j * s;
      g.fillStyle = rgba(96, 92, 82, 1); g.fillRect(x0, y0, s, s); // argamassa
      for (let n = 0; n < 60; n++) { g.fillStyle = rgba(60 + rnd() * 40, 58 + rnd() * 36, 50 + rnd() * 30, 0.8); g.fillRect(x0 + rnd() * s, y0 + rnd() * s, 2 + rnd() * 4, 2 + rnd() * 3); }
      g.strokeStyle = 'rgba(40,38,32,0.9)'; g.lineWidth = 2;
      for (let n = 0; n < 3; n++) { g.beginPath(); g.moveTo(x0 + 6 + n * 18, y0 + 4); g.lineTo(x0 + 10 + n * 18, y0 + s - 4); g.stroke(); } // riscos da cola
      g.fillStyle = 'rgba(10,10,8,0.5)'; g.fillRect(x0, y0, s, 5); g.fillRect(x0, y0, 4, s); // sombra da borda
    }
    // fissuras e escorridos de humidade
    g.strokeStyle = 'rgba(30,28,22,0.75)'; g.lineWidth = 1.4;
    for (let n = 0; n < 6; n++) { let px = rnd() * w, py = 0; g.beginPath(); g.moveTo(px, py); while (py < h) { px += (rnd() - 0.5) * 30; py += 10 + rnd() * 20; g.lineTo(px, py); } g.stroke(); }
    for (let n = 0; n < 26; n++) {
      const px = rnd() * w, l = 40 + rnd() * 200, lw = 4 + rnd() * 12;
      const gr = g.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, 'rgba(60,52,30,0.4)'); gr.addColorStop(1, 'rgba(60,52,30,0)');
      g.fillStyle = gr; g.fillRect(px, 0, lw, l);
    }
  });
}

// ---------- erva seca de novembro (quatro variantes num atlas 2 × 2; a base de cada uma em baixo) ----------
function haste(g, x, y, alt, curva, larg, cor) {
  const ex = x + curva, ey = y - alt;
  for (let k = 0; k < 3; k++) { // três segmentos cada vez mais finos
    const t0 = k / 3, t1 = (k + 1) / 3;
    const p = (t) => [x + curva * t * t + (ex - x - curva) * t * 0, y - alt * t];
    const [ax, ay] = p(t0), [bx, by] = p(t1);
    g.strokeStyle = cor; g.lineWidth = larg * (1 - k * 0.3); g.lineCap = 'round';
    g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke();
  }
  return [ex, ey];
}
function ervas() {
  semente(1111);
  return alta(512, 512, (g) => {
    g.clearRect(0, 0, 512, 512);
    const palha = () => rgba(150 + rnd() * 40, 128 + rnd() * 34, 78 + rnd() * 26, 1);
    const morta = () => rgba(96 + rnd() * 30, 76 + rnd() * 22, 50 + rnd() * 16, 1);
    for (let q = 0; q < 4; q++) {
      const x0 = (q & 1) * 256, y0 = 256 - (q >> 1) * 256, bx = x0 + 128, by = y0 + 252;
      g.save(); g.beginPath(); g.rect(x0, y0, 256, 256); g.clip();
      if (q === 0) { // tufo de erva seca, curvada e partida
        for (let i = 0; i < 46; i++) haste(g, bx + (rnd() - 0.5) * 50, by, 90 + rnd() * 140, (rnd() - 0.5) * 140, 2 + rnd() * 2, rnd() < 0.7 ? palha() : morta());
      } else if (q === 1) { // erva com espigas secas
        for (let i = 0; i < 26; i++) haste(g, bx + (rnd() - 0.5) * 44, by, 60 + rnd() * 100, (rnd() - 0.5) * 110, 2 + rnd() * 1.5, palha());
        for (let i = 0; i < 9; i++) {
          const [ex, ey] = haste(g, bx + (rnd() - 0.5) * 30, by, 150 + rnd() * 80, (rnd() - 0.5) * 90, 1.6, palha());
          g.fillStyle = rgba(170 + rnd() * 30, 140 + rnd() * 20, 80, 1);
          for (let k = 0; k < 9; k++) { g.beginPath(); g.ellipse(ex + (rnd() - 0.5) * 6, ey + k * 4, 2.6, 4.5, (rnd() - 0.5) * 0.8, 0, 7); g.fill(); }
        }
      } else if (q === 2) { // labaça seca: hastes castanho-avermelhadas com cachos de sementes ferrugem
        for (let i = 0; i < 6; i++) { // folhas mortas enroladas na base
          g.fillStyle = morta(); g.beginPath(); g.ellipse(bx + (rnd() - 0.5) * 70, by - 8 - rnd() * 14, 26 + rnd() * 16, 7, (rnd() - 0.5) * 1.2, 0, 7); g.fill();
        }
        for (let i = 0; i < 3; i++) {
          const x = bx + (i - 1) * 22 + (rnd() - 0.5) * 10, alt = 170 + rnd() * 60, cv = (rnd() - 0.5) * 40;
          const [ex, ey] = haste(g, x, by, alt, cv, 4, rgba(92, 50, 34, 1));
          for (let k = 0; k < 7; k++) { // ramos com sementes
            const t = 0.15 + k * 0.1, yy = ey + alt * t * 0.9, xx = ex - cv * t, lado = k % 2 ? 1 : -1;
            g.strokeStyle = rgba(92, 50, 34, 1); g.lineWidth = 1.5; g.beginPath(); g.moveTo(xx, yy); g.lineTo(xx + lado * 20, yy - 16); g.stroke();
            g.fillStyle = rgba(130 + rnd() * 30, 64 + rnd() * 20, 34, 1);
            for (let m = 0; m < 10; m++) { g.beginPath(); g.arc(xx + lado * (rnd() * 20), yy - rnd() * 18, 2.2, 0, 7); g.fill(); }
          }
        }
      } else { // roseta de inverno verde-acinzentada, rente ao chão, com algumas hastes secas
        for (let i = 0; i < 12; i++) haste(g, bx + (rnd() - 0.5) * 60, by, 70 + rnd() * 110, (rnd() - 0.5) * 90, 1.8, palha());
        for (let i = 0; i < 14; i++) {
          const a = -Math.PI * (0.08 + rnd() * 0.84);
          g.fillStyle = rgba(78 + rnd() * 20, 92 + rnd() * 16, 64 + rnd() * 10, 1);
          g.save(); g.translate(bx, by - 6); g.rotate(a); g.beginPath(); g.ellipse(34, 0, 34, 9, 0, 0, 7); g.fill(); g.restore();
        }
      }
      g.restore();
    }
  });
}

// ---------- fachada: sujidade, humidade e manchas por cima da fotografia (aberturas transparentes) ----------
function fachada(B, podre) {
  semente(podre ? 778 : 777);
  return alta(1024, 512, (g, W, H) => {
    const X = (x) => ((x - B.x0) / (B.x1 - B.x0)) * W, Y = (y) => (1 - y / B.h) * H;
    g.clearRect(0, 0, W, H);
    // sujidade geral em manchas grandes
    for (let i = 0; i < 70; i++) { g.fillStyle = rgba(38, 34, 26, 0.05 + rnd() * 0.07); g.beginPath(); g.ellipse(rnd() * W, rnd() * H, 30 + rnd() * 120, 20 + rnd() * 80, rnd() * 3, 0, 7); g.fill(); }
    // salpicos de terra na base
    const base = g.createLinearGradient(0, Y(0), 0, Y(0.6));
    base.addColorStop(0, 'rgba(46,36,24,0.7)'); base.addColorStop(1, 'rgba(46,36,24,0)');
    g.fillStyle = base; g.fillRect(0, Y(0.6), W, Y(0) - Y(0.6));
    for (let i = 0; i < 260; i++) { g.fillStyle = rgba(40, 32, 22, 0.15 + rnd() * 0.35); const y = Y(rnd() * rnd() * 0.7); g.fillRect(rnd() * W, y, 1 + rnd() * 4, 1 + rnd() * 3); }
    // humidade a subir do chão: linha de maré com sal por cima
    const mar = podre ? 1.05 : 0.75;
    g.beginPath(); g.moveTo(0, H);
    const linha = [];
    for (let x = 0; x <= W; x += 16) { const y = Y(mar + Math.sin(x * 0.013) * 0.12 + (rnd() - 0.5) * 0.08); linha.push([x, y]); g.lineTo(x, y); }
    g.lineTo(W, H); g.closePath(); g.fillStyle = rgba(44, 46, 36, podre ? 0.42 : 0.3); g.fill();
    g.strokeStyle = 'rgba(196,192,176,0.28)'; g.lineWidth = 4; g.beginPath(); linha.forEach(([x, y], i) => (i ? g.lineTo(x, y - 3) : g.moveTo(x, y - 3))); g.stroke();
    // escorridos do beiral (mais nos cantos e por baixo do peitoril da janela)
    const escorre = (x, y, l, lw, a, cor = [32, 38, 30]) => {
      const gr = g.createLinearGradient(0, y, 0, y + l);
      gr.addColorStop(0, rgba(...cor, a)); gr.addColorStop(1, rgba(...cor, 0));
      g.fillStyle = gr; g.beginPath(); g.moveTo(x - lw / 2, y);
      let px = x;
      for (let t = 0; t <= 1.001; t += 0.1) { px += (rnd() - 0.5) * 3; g.lineTo(px + (lw / 2) * (1 - t * 0.7), y + l * t); }
      for (let t = 1; t >= -0.001; t -= 0.1) g.lineTo(x - (lw / 2) * (1 - t * 0.7) + (rnd() - 0.5) * 2, y + l * t);
      g.closePath(); g.fill();
    };
    const n = podre ? 90 : 50;
    for (let i = 0; i < n; i++) {
      const canto = rnd() < 0.35, x = canto ? (rnd() < 0.5 ? rnd() * 90 : W - rnd() * 90) : rnd() * W;
      escorre(x, Y(2.98), (0.3 + rnd() * (podre ? 2.0 : 1.3)) * (H / B.h), 4 + rnd() * 16, 0.12 + rnd() * 0.22);
    }
    for (let i = 0; i < 10; i++) escorre(X(B.win[0] + rnd() * (B.win[1] - B.win[0])), Y(0.97), (0.25 + rnd() * 0.6) * (H / B.h), 4 + rnd() * 10, 0.3);
    // ferrugem por baixo dos pregos do quadro do horário e da grade da janela
    for (const x of [8.18, 9.12, B.win[0] + 0.05, B.win[1] - 0.05]) escorre(X(x), Y(x > 8 ? 1.2 : 1.0), (0.3 + rnd() * 0.4) * (H / B.h), 5, 0.45, [110, 58, 24]);
    // bolor negro-esverdeado nos cantos e junto ao tubo de queda (lado nascente)
    for (let i = 0; i < (podre ? 500 : 220); i++) {
      const lado = rnd() < 0.6 ? W - rnd() * rnd() * 140 : rnd() * rnd() * 120, y = H - rnd() * rnd() * H * (podre ? 0.8 : 0.5);
      g.fillStyle = rgba(16, 24, 16, 0.12 + rnd() * 0.3); g.beginPath(); g.arc(lado, y, 1 + rnd() * 5, 0, 7); g.fill();
    }
    if (podre) { // mancha de água grande à esquerda da porta
      const gr = g.createRadialGradient(X(3.3), Y(1.6), 10, X(3.3), Y(1.6), 160);
      gr.addColorStop(0, 'rgba(24,30,22,0.5)'); gr.addColorStop(1, 'rgba(24,30,22,0)');
      g.fillStyle = gr; g.fillRect(0, 0, W, H);
    }
    // aberturas: porta (com o aro) e janela
    g.globalCompositeOperation = 'destination-out';
    g.fillStyle = '#000';
    g.fillRect(X(B.door[0] - 0.06), Y(2.31), X(B.door[1] + 0.06) - X(B.door[0] - 0.06), H);
    g.fillRect(X(B.win[0]), Y(2.0), X(B.win[1]) - X(B.win[0]), Y(1.0) - Y(2.0));
  });
}

// ---------- cartazes dos anos 80 (oito, num atlas 4 × 2 de 256 × 384), gastos, rasgados e agrafados ----------
export const CARTAZ_UV = Array.from({ length: 8 }, (_, k) => { const c = k % 4, r = k >> 2; return [c * 0.25, 1 - (r * 384 + 368) / 768, c * 0.25 + 0.25, 1 - (r * 384) / 768]; });
function cartazes() {
  semente(1983);
  return alta(1024, 768, (g) => {
    g.clearRect(0, 0, 1024, 768);
    const W = 256, H = 368;
    const txt = (s, x, y, f, cor, al = 'center') => { g.font = f; g.fillStyle = cor; g.textAlign = al; g.textBaseline = 'middle'; g.fillText(s, x, y); };
    const fundo = (cor) => { g.fillStyle = cor; g.fillRect(0, 0, W, H); };
    const desenhos = [
      () => { // baile
        fundo('#d8cdb0'); g.fillStyle = '#b4402c'; g.fillRect(0, 0, W, 130);
        txt('GRANDE', 128, 40, 'bold 34px Impact, "Arial Black", sans-serif', '#f2e8d0'); txt('BAILE', 128, 92, 'bold 62px Impact, "Arial Black", sans-serif', '#f2e8d0');
        txt('Sociedade Recreativa', 128, 160, 'italic 19px Georgia, serif', '#3a2a20'); txt('de Santa Luzia', 128, 184, 'italic 19px Georgia, serif', '#3a2a20');
        txt('SÁBADO 19 NOV.', 128, 226, 'bold 24px Arial, sans-serif', '#b4402c'); txt('com o conjunto', 128, 262, '16px Georgia, serif', '#3a2a20');
        txt('OS FERROVIÁRIOS', 128, 292, 'bold 22px Arial, sans-serif', '#1d2a44'); txt('Entrada livre · 21 horas', 128, 334, '15px Arial, sans-serif', '#3a2a20');
      },
      () => { // vende-se, com tiras para arrancar
        fundo('#e6e0cc'); txt('VENDE-SE', 128, 60, 'bold 52px Impact, "Arial Black", sans-serif', '#151515');
        ['Terreno com poço', 'e casa para restaurar', '', 'Tratar no café', 'junto à estação'].forEach((s, i) => txt(s, 128, 120 + i * 28, '19px Georgia, serif', '#222'));
        for (let i = 0; i < 8; i++) {
          if (i === 2 || i === 5) continue; // já arrancadas
          g.save(); g.translate(16 + i * 30, 300); g.strokeStyle = '#999'; g.setLineDash([3, 3]); g.strokeRect(-14, -50, 28, 118); g.rotate(-Math.PI / 2); txt('25 413', 0, 0, '14px "Courier New", monospace', '#222'); g.restore();
        }
      },
      () => { // participação de falecimento
        fundo('#ece8dc'); g.strokeStyle = '#111'; g.lineWidth = 12; g.strokeRect(10, 10, W - 20, H - 20);
        g.fillStyle = '#111'; g.fillRect(124, 32, 8, 40); g.fillRect(110, 44, 36, 8);
        txt('PARTICIPAÇÃO', 128, 100, 'bold 22px Georgia, serif', '#111');
        ['A família de', '', 'MARIA DO CÉU LOPES', '61 anos', '', 'participa o seu falecimento', 'a 15 de Novembro de 1983.', 'Missa de 7.º dia na igreja', 'de Santa Luzia.'].forEach((s, i) => txt(s, 128, 136 + i * 22, i === 2 ? 'bold 19px Georgia, serif' : '15px Georgia, serif', '#1a1a1a'));
      },
      () => { // circo
        fundo('#d9b23a'); txt('CIRCO', 128, 76, 'bold 76px Impact, "Arial Black", sans-serif', '#a8231c');
        txt('IRMÃOS FARIA', 128, 140, 'bold 26px Arial, sans-serif', '#1c1c40');
        for (let i = 0; i < 7; i++) { const cx = 30 + rnd() * 196, cy = 180 + rnd() * 90; g.fillStyle = '#a8231c'; g.beginPath(); for (let k = 0; k < 10; k++) { const a = (k * Math.PI) / 5, r = k % 2 ? 6 : 14; g.lineTo(cx + Math.cos(a) * r, cy + Math.sin(a) * r); } g.fill(); }
        txt('Leões · Palhaços · Trapézio', 128, 300, 'bold 17px Arial, sans-serif', '#1c1c40'); txt('Largo da Feira, às 21 h', 128, 330, '16px Arial, sans-serif', '#1c1c40');
      },
      () => { // aviso dos caminhos de ferro
        fundo('#e8e4d8'); g.fillStyle = '#9a1c16'; g.fillRect(0, 0, W, 74); txt('AVISO', 128, 40, 'bold 46px Arial, sans-serif', '#f4efe2');
        ['É PROIBIDO', 'ATRAVESSAR A VIA', 'FORA DAS', 'PASSAGENS DE NÍVEL'].forEach((s, i) => txt(s, 128, 120 + i * 36, 'bold 22px Arial, sans-serif', '#151515'));
        txt('Multa até 500$00', 128, 290, '17px Arial, sans-serif', '#151515'); txt('A Direção da Linha', 128, 330, 'italic 14px Georgia, serif', '#333');
      },
      () => { // feira do gado
        fundo('#b9c2a0'); txt('FEIRA', 128, 66, 'bold 54px Impact, "Arial Black", sans-serif', '#22301c'); txt('DO GADO', 128, 122, 'bold 40px Impact, "Arial Black", sans-serif', '#22301c');
        txt('VILA FRIA', 128, 190, 'bold 26px Georgia, serif', '#5a2a14'); txt('1.º domingo de cada mês', 128, 236, '17px Georgia, serif', '#22301c'); txt('Gado bovino, ovino e suíno', 128, 268, '15px Georgia, serif', '#22301c');
      },
      () => { // campanha de vacinação
        fundo('#c8d6dc'); txt('CAMPANHA DE', 128, 52, 'bold 24px Arial, sans-serif', '#163048'); txt('VACINAÇÃO', 128, 96, 'bold 40px Arial, sans-serif', '#163048');
        g.fillStyle = '#e6eef0'; g.beginPath(); g.arc(128, 180, 48, 0, 7); g.fill(); g.fillStyle = '#163048'; g.fillRect(122, 150, 12, 60); g.fillRect(98, 174, 60, 12);
        txt('Crianças até aos 6 anos', 128, 262, '17px Arial, sans-serif', '#163048'); txt('Posto Médico · terças-feiras', 128, 292, '15px Arial, sans-serif', '#163048');
      },
      () => { // desaparecido
        fundo('#e9e5d8'); txt('DESAPARECIDO', 128, 44, 'bold 34px Impact, "Arial Black", sans-serif', '#111');
        g.fillStyle = '#8a8880'; g.fillRect(58, 76, 140, 150); g.fillStyle = '#4a4844'; g.beginPath(); g.arc(128, 134, 34, 0, 7); g.fill(); g.beginPath(); g.ellipse(128, 226, 62, 46, 0, Math.PI, 0); g.fill();
        ['Visto pela última vez', 'no apeadeiro de Santa Luzia', 'na noite de 15-11-1983', 'Quem souber, avise o posto.'].forEach((s, i) => txt(s, 128, 252 + i * 24, '15px Georgia, serif', '#1a1a1a'));
      },
    ];
    desenhos.forEach((d, k) => {
      const ox = (k % 4) * 256, oy = (k >> 2) * 384;
      g.save(); g.translate(ox, oy); g.beginPath(); g.rect(0, 0, W, H); g.clip();
      d();
      // envelhecer: amarelo, desbotado, dobras, chuva, sujidade e agrafos
      g.fillStyle = 'rgba(150,120,60,0.18)'; g.fillRect(0, 0, W, H);
      g.fillStyle = 'rgba(220,215,200,0.16)'; g.fillRect(0, 0, W, H);
      g.strokeStyle = 'rgba(80,70,50,0.3)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(0, H / 2 + (rnd() - 0.5) * 20); g.lineTo(W, H / 2 + (rnd() - 0.5) * 20); g.stroke();
      for (let i = 0; i < 18; i++) { const x = rnd() * W, l = 40 + rnd() * 200, gr = g.createLinearGradient(0, 0, 0, l); gr.addColorStop(0, 'rgba(70,60,40,0.22)'); gr.addColorStop(1, 'rgba(70,60,40,0)'); g.fillStyle = gr; g.save(); g.translate(0, rnd() * H * 0.4); g.fillRect(x, 0, 3 + rnd() * 8, l); g.restore(); }
      for (let i = 0; i < 60; i++) { g.fillStyle = rgba(60, 50, 34, rnd() * 0.25); g.fillRect(rnd() * W, rnd() * H, 2 + rnd() * 10, 2 + rnd() * 6); }
      g.fillStyle = '#777'; for (const [x, y] of [[10, 10], [W - 12, 10], [10, H - 12], [W - 12, H - 12]]) g.fillRect(x, y, 6, 2);
      // cantos e beiras rasgados
      g.globalCompositeOperation = 'destination-out';
      for (let c = 0; c < 2; c++) {
        const cx = rnd() < 0.5 ? 0 : W, cy = rnd() < 0.5 ? 0 : H, r = 20 + rnd() * 60;
        g.beginPath(); g.moveTo(cx, cy); for (let a = 0; a <= 1.001; a += 0.12) g.lineTo(cx + (cx ? -1 : 1) * r * (1 - a) * (0.7 + rnd() * 0.5), cy + (cy ? -1 : 1) * r * a * (0.7 + rnd() * 0.5)); g.closePath(); g.fill();
      }
      g.restore();
    });
  });
}

// ---------- fissuras da plataforma (quatro variantes) ----------
function fissuras() {
  semente(47);
  return alta(512, 512, (g) => {
    g.clearRect(0, 0, 512, 512);
    for (let q = 0; q < 4; q++) {
      const x0 = (q & 1) * 256, y0 = (q >> 1) * 256;
      g.save(); g.beginPath(); g.rect(x0 + 4, y0 + 4, 248, 248); g.clip();
      const ramo = (x, y, a, l, w) => {
        g.strokeStyle = rgba(18, 18, 14, 0.85); g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y);
        for (let d = 0; d < l; d += 6) { a += (rnd() - 0.5) * 0.6; x += Math.cos(a) * 6; y += Math.sin(a) * 6; g.lineTo(x, y); if (w > 1 && rnd() < 0.08) { g.stroke(); ramo(x, y, a + (rnd() < 0.5 ? 0.9 : -0.9), l * 0.4, w * 0.6); g.beginPath(); g.moveTo(x, y); } }
        g.stroke();
      };
      ramo(x0 + 10 + rnd() * 60, y0 + 30 + rnd() * 190, (rnd() - 0.5) * 0.8, 160 + rnd() * 90, 2.2 + rnd());
      if (q % 2) ramo(x0 + 128, y0 + 128, rnd() * 6.3, 90, 1.6);
      g.restore();
    }
  });
}

// ---------- luz das portas abertas no chão da plataforma (B09): a forma da porta, aberta para fora, bordas suaves ----------
// A textura cobre o quadrilátero do train.js: 4,2 m de largura; v de 0 (4,6 m dentro da plataforma) a 1 (dentro do comboio),
// com a porta (1,1 m) em v = 0,767.
function luzPorta() {
  return alta(256, 256, (g, w, h) => {
    g.clearRect(0, 0, w, h); g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
    const yp = (1 - 0.767) * h, yf = h * 0.98, ap = (1.1 / 4.2) * w, af = (3.0 / 4.2) * w;
    g.filter = 'blur(9px)';
    const gr = g.createLinearGradient(0, yp, 0, yf);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.beginPath(); g.moveTo(w / 2 - ap / 2, yp + 4); g.lineTo(w / 2 + ap / 2, yp + 4); g.lineTo(w / 2 + af / 2, yf); g.lineTo(w / 2 - af / 2, yf); g.closePath(); g.fill();
    g.filter = 'none';
    g.fillStyle = '#000'; g.fillRect(0, 0, w, yp - 2); // dentro do comboio: nada
  });
}

// Cria ou troca as texturas da estação em T (antes de makeMaterials). Tudo desenhado aqui, nada a descarregar.
export function texturasEstacao(T, S) {
  T.azulejo = azulejoPadrao();
  T.azPanel = painel(false);
  T.azPanelRot = painel(true);
  T.weeds = ervas();
  T.fachadaSuja = fachada(S.building, false);
  T.fachadaPodre = fachada(S.building, true);
  T.cartazes = cartazes();
  T.fissuras = fissuras();
  T.doorPool = luzPorta();
  // tijolo do túnel: começa com a textura do muro e passa à fotografia (assets/texturas/comboio/tunelTijolo.webp);
  // fonte própria, para a fotografia não mudar também o muro
  T.tunelTijolo = T.wallLow.clone(); T.tunelTijolo.source = new (THREE.TextureSource || THREE.Source)(T.wallLow.image);
  return T;
}

// ---------- modelos ----------
function material(src, { cor, wet = 0.3, emiss, semMapa } = {}) {
  const m = ps1Mat({ map: semMapa ? null : src.map || null, wet, wrap: 0.45, rim: [0.05, 0.07, 0.07] });
  m.vertexColors = false;
  if (!m.uniforms.uHasMap.value && src.color) m.uniforms.uColor.value.setRGB(src.color.r, src.color.g, src.color.b);
  if (cor) m.uniforms.uColor.value.multiply(new THREE.Color().setRGB(...cor));
  if (emiss && m.uniforms.uEmissive) m.uniforms.uEmissive.value.setRGB(...emiss);
  return m;
}
const caixa = (o) => { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o); };
// matriz que pousa o modelo: base em y, centro em (x, z), rodado ry, escala s
function matriz(bb, x, y, z, ry, s) {
  const c = bb.getCenter(new THREE.Vector3());
  return new THREE.Matrix4().makeTranslation(x, y, z)
    .multiply(new THREE.Matrix4().makeRotationY(ry))
    .multiply(new THREE.Matrix4().makeScale(s, s, s))
    .multiply(new THREE.Matrix4().makeTranslation(-c.x, -bb.min.y, -c.z));
}
// uma cópia com os materiais do jogo
function pousar(scene, cena, x, y, z, ry = 0, { altura, largura, escala = 1, ...opts } = {}) {
  const bb = caixa(cena), sz = bb.getSize(new THREE.Vector3());
  const s = altura ? altura / sz.y : largura ? largura / sz.x : escala;
  const o = cena.clone(true);
  o.traverse((m) => { if (m.isMesh) m.material = material(m.material, opts); });
  const g = new THREE.Group(); g.add(o);
  g.matrixAutoUpdate = false; g.matrix.copy(matriz(bb, x, y, z, ry, s)); g.updateMatrixWorld(true);
  scene.add(g);
  return { g, s, tam: sz.multiplyScalar(s), topo: y + sz.y };
}
// várias cópias numa só malha por material (árvores, vedação)
function juntar(scene, cena, matrizes, opts = {}) {
  cena.updateMatrixWorld(true);
  const porMat = new Map();
  cena.traverse((m) => {
    if (!m.isMesh) return;
    for (const M of matrizes) {
      const g = m.geometry.clone();
      for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
      for (const k of ['position', 'normal', 'uv']) if (g.attributes[k] && g.attributes[k].normalized) {
        const a = g.attributes[k], f = new Float32Array(a.count * a.itemSize);
        for (let i = 0; i < a.count; i++) for (let c = 0; c < a.itemSize; c++) f[i * a.itemSize + c] = a.getComponent(i, c);
        g.setAttribute(k, new THREE.BufferAttribute(f, a.itemSize));
      }
      if (!g.attributes.normal) g.computeVertexNormals();
      if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2));
      g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(M, m.matrixWorld));
      if (!porMat.has(m.material)) porMat.set(m.material, []);
      porMat.get(m.material).push(g.index ? g.toNonIndexed() : g);
    }
  });
  const out = [];
  for (const [src, partes] of porMat) {
    const mesh = new THREE.Mesh(mergeGeometries(partes, false), material(src, opts));
    scene.add(mesh); out.push(mesh);
  }
  return out;
}

export function decorarEstacao(st, G, S, M, scene) {
  const BD = S.building, fz1 = BD.z1, TRK = S.track, feito = [];
  const esconder = (nome) => { for (const m of st.troca[nome] || []) m.visible = false; };
  // secretária metálica com a TV de tubo em cima e o ecrã por cima do da TV (tvScreen muda nas voltas)
  let topo = 0.78;
  if (G.secretaria) {
    const r = pousar(scene, G.secretaria, 6.2, 0.012, -7.88, 0, { largura: 1.7, wet: 0.4 });
    topo = r.topo - 0.012 * 0 + 0; feito.push('secretária');
    const pb = new Builder(); pb.decal(M.paper, 5.7, topo + 0.004, -7.75, 0.3, 0.22, 0.3); pb.decal(M.paper, 5.95, topo + 0.006, -7.7, 0.25, 0.2, -0.5); pb.build(scene);
  }
  if (G.tv) {
    const r = pousar(scene, G.tv, 6.62, topo, -7.95, 0, { wet: 0.5 });
    const t = r.tam, b = new Builder();
    b.vdecal(M.tvScreen, 6.62 - t.x * 0.06, topo + t.y * 0.2, -7.95 + t.z / 2 + 0.004, t.x * 0.66, t.y * 0.62);
    b.build(scene); feito.push('tv');
  }
  if (G.secretaria && G.tv) esconder('secretaria'), esconder('tv');
  if (G.telefone) { pousar(scene, G.telefone, 6.37, 1.05, -4.62, Math.PI, { wet: 0.6 }); esconder('telefone'); feito.push('telefone'); }
  if (G.cofre) { pousar(scene, G.cofre, 8.92, 0.012, -7.92, 0, { wet: 0.5 }); esconder('cofre'); feito.push('cofre'); }
  if (G.arquivo) { pousar(scene, G.arquivo, 3.5, 0.012, -7.97, 0, { wet: 0.4 }); esconder('arquivo'); feito.push('arquivo'); }
  if (G.cadeira) { pousar(scene, G.cadeira, 6.2, 0.012, -6.95, Math.PI + 0.25, { cor: [0.62, 0.6, 0.52] }); esconder('cadeira'); feito.push('cadeira'); }
  if (G.beatas) { pousar(scene, G.beatas, 7.6, 1.05, -4.58, 0.4); feito.push('cinzeiro'); }
  // luz de parede por cima da porta (acesa, fraca)
  if (G.luz_teto) {
    const r = pousar(scene, G.luz_teto, (BD.door[0] + BD.door[1]) / 2, 2.42, fz1 + 0.07, 0, { emiss: [0.35, 0.3, 0.2] });
    r.g.traverse((m) => { if (m.isMesh) st.cut.ligar(m.material, 'facade'); }); // corta-se com a fachada
    feito.push('luz de parede');
  }
  // mãos-francesas do alpendre: presas à parede, a segurar a tabeira (cortam-se com o telhado)
  // o modelo (blender_kit.py): poste em z = 0 (encostado à parede), braço para +Z, 0,8 m de alto e 0,62 de braço
  if (G.mao_francesa) {
    const bb = caixa(G.mao_francesa), sz = bb.getSize(new THREE.Vector3()), s = 1.2, topo = 2.8;
    for (const x of [BD.x0 + 0.35, 5.0, BD.x1 - 0.2]) { // fora da porta, do relógio, do painel de azulejo e do horário
      const r = pousar(scene, G.mao_francesa, x, topo - sz.y * s, fz1 + 0.02 + (sz.z * s) / 2, 0, { escala: s, wet: 0.3 });
      r.g.traverse((m) => { if (m.isMesh) st.cut.ligar(m.material, 'roof'); });
    }
    feito.push('mãos-francesas');
  }
  // marco quilométrico de betão junto à via
  if (G.marco_km) { pousar(scene, G.marco_km, 13.6, TRK.bed + 0.05, TRK.z + 2.55, 0); esconder('marco'); feito.push('marco'); }
  // árvores secas: as duas espécies alternadas (nunca duas iguais seguidas), rodadas e com tamanhos diferentes
  if (G.arvore_seca && G.arvore_velha) {
    const tipo = sequencia(S.trees.length, 2, 5), lista = [[], [], [], []];
    S.trees.forEach(([x, z], i) => {
      const y0 = z > 7 ? -0.6 : -0.02, ry = ruido(i, 1, 3) * 6.283, s = 0.8 + ruido(i, 2, 3) * 0.45;
      const cena = tipo[i] ? G.arvore_velha : G.arvore_seca;
      lista[tipo[i] + (z > 5 ? 2 : 0)].push(matriz(caixa(cena), x, y0, z, ry, s));
    });
    const cores = [[0.85, 0.82, 0.78], [0.5, 0.46, 0.42]];
    lista.forEach((ms, k) => {
      if (!ms.length) return;
      const malhas = juntar(scene, k % 2 ? G.arvore_velha : G.arvore_seca, ms, { cor: cores[k % 2], wet: 0.2 });
      if (k >= 2) st.ladoCamara.push(...malhas); // do lado da câmara: somem com o Nuno dentro do comboio (B07)
    });
    esconder('arvores'); feito.push('árvores');
  }
  // vedação de arame farpado do lado de lá da via (lado da câmara)
  if (G.vedacao_arame) {
    const bb = caixa(G.vedacao_arame), L = bb.getSize(new THREE.Vector3()).x, ms = [];
    for (let x = -60, i = 0; x < 60; x += L, i++) ms.push(matriz(bb, x + L / 2, -0.6, 8.8 + (ruido(i, 4, 9) - 0.5) * 0.1, (ruido(i, 5, 9) - 0.5) * 0.06, 1));
    st.ladoCamara.push(...juntar(scene, G.vedacao_arame, ms, { wet: 0.3 }));
    esconder('vedacao'); feito.push('vedação');
  }
  // armário de sinalização ferrugento atrás da grade nascente e sinais luminosos no fim poente da plataforma
  if (G.armario_sinalizacao) { pousar(scene, G.armario_sinalizacao, 12.6, 0, -4.95, 0.05, { altura: 1.05, wet: 0.5 }); feito.push('armário'); }
  if (G.sinais_luminosos) { pousar(scene, G.sinais_luminosos, -19.4, TRK.bed + 0.15, 0.7, -Math.PI / 2, { wet: 0.4 }); feito.push('sinais'); }
  return feito;
}
