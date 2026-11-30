// P7: gore no 3D (PLANO_PRODUTO.md, e). Sangue desenhado por código (o da cena de teste aprovada): salpicos, escorridos
// de largura variável com gota no fim, mãos, poça grande com lóbulos, rasto de arrasto e marcas de unhas. Jatos de gotas
// com gravidade que deixam manchas ao cair, poças que crescem, salpicos na câmara (camada por cima do jogo, vermelho
// escuro, nunca branco). "Gore reduzido": sem jatos nem salpicos na câmara, sangue escuro e pouco, poças pequenas.
// O que se põe numa volta sai quando a volta muda (limpar), como pede o plano.
import * as THREE from 'three';
import { ps1Mat } from './ps1.js';

let sd = 13;
const rnd = () => ((sd = (sd * 16807) % 2147483647) / 2147483647);
function tex(w, h, fn) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  fn(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.NoColorSpace;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter;
  return t;
}
const sangue = (a = 0.95) => `rgba(${(105 + rnd() * 40) | 0},${(3 + rnd() * 6) | 0},${(5 + rnd() * 6) | 0},${a})`;
function mancha(g, x, y, rx, ry = rx, n = 20, irr = 0.4) {
  g.beginPath();
  for (let i = 0; i <= n; i++) { const a = (i / n) * 6.283, k = 1 - irr / 2 + rnd() * irr; const px = x + Math.cos(a) * rx * k, py = y + Math.sin(a) * ry * k; i ? g.lineTo(px, py) : g.moveTo(px, py); }
  g.closePath(); g.fill();
}
function salpico(g, x, y, r) {
  g.fillStyle = sangue(); mancha(g, x, y, r, r * (0.7 + rnd() * 0.4), 24, 0.55);
  for (let i = 0; i < 28; i++) {
    const a = rnd() * 6.283, l = r * (1.1 + rnd() * 1.8), w = r * (0.04 + rnd() * 0.12);
    const ex = x + Math.cos(a) * l, ey = y + Math.sin(a) * l;
    g.beginPath(); g.moveTo(x + Math.cos(a + 1.57) * w, y + Math.sin(a + 1.57) * w); g.lineTo(ex, ey); g.lineTo(x + Math.cos(a - 1.57) * w, y + Math.sin(a - 1.57) * w); g.fill();
    if (rnd() < 0.6) { g.beginPath(); g.arc(ex, ey, w * (0.8 + rnd()), 0, 7); g.fill(); }
  }
  for (let i = 0; i < 45; i++) { const a = rnd() * 6.283, l = r * (1.3 + rnd() * 2.4); g.beginPath(); g.arc(x + Math.cos(a) * l, y + Math.sin(a) * l, 0.7 + rnd() * r * 0.08, 0, 7); g.fill(); }
}
function escorrido(g, x, y, l, w) {
  let px = x;
  const f = 0.025 + rnd() * 0.05, ph = rnd() * 6;
  for (let t = 0; t <= l; t += 1) {
    const k = w * (0.5 + 0.5 * Math.sin(t * f + ph)) * (1 - 0.55 * t / l) + 0.8;
    px += (rnd() - 0.5) * 0.7;
    g.beginPath(); g.arc(px, y + t, k / 2, 0, 7); g.fill();
  }
  g.beginPath(); g.ellipse(px, y + l + w * 0.3, w * 0.5, w * 0.7, 0, 0, 7); g.fill();
}
function mao(g, x, y, a, s, alfa = 0.95) {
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
}

// texturas (feitas uma vez)
const T = {};
function texturas() {
  if (T.poca) return T;
  T.parede = tex(512, 512, (g, w) => { const cx = w * 0.5, cy = 100, r = 44; salpico(g, cx, cy, r); for (let i = 0; i < 10; i++) { g.fillStyle = sangue(0.92); escorrido(g, cx + (rnd() - 0.5) * r * 1.8, cy + r * 0.3, 90 + rnd() * 300, 6 + rnd() * 13); } });
  T.maos = tex(512, 256, (g) => { mao(g, 120, 150, -0.35, 0.95); mao(g, 300, 140, 0.3, 0.9); for (let i = 0; i < 9; i++) mao(g, 400 + i * 8, 170 + i * 4, 1.25, 0.85, 0.5 - i * 0.045); });
  T.poca = tex(512, 512, (g, w, h) => {
    g.fillStyle = 'rgba(70,3,5,1)'; mancha(g, w / 2, h / 2, w * 0.3, h * 0.24, 30, 0.3);
    for (let i = 0; i < 6; i++) { const a = rnd() * 6.283; mancha(g, w / 2 + Math.cos(a) * w * 0.22, h / 2 + Math.sin(a) * h * 0.18, w * (0.08 + rnd() * 0.08), h * (0.06 + rnd() * 0.08), 16, 0.4); }
    for (let i = 0; i < 5; i++) { g.save(); g.translate(w / 2, h / 2); g.rotate(rnd() * 6.283); escorrido(g, 0, w * 0.22, 40 + rnd() * 90, 8 + rnd() * 10); g.restore(); }
    for (let i = 0; i < 40; i++) { const a = rnd() * 6.283, l = w * (0.32 + rnd() * 0.15); g.beginPath(); g.arc(w / 2 + Math.cos(a) * l, h / 2 + Math.sin(a) * l * 0.85, 1 + rnd() * 5, 0, 7); g.fill(); }
  });
  T.gota = tex(128, 128, (g) => { g.fillStyle = sangue(); mancha(g, 64, 64, 22, 18, 16, 0.5); for (let i = 0; i < 12; i++) { const a = rnd() * 6.283, l = 26 + rnd() * 30; g.beginPath(); g.arc(64 + Math.cos(a) * l, 64 + Math.sin(a) * l, 1 + rnd() * 4, 0, 7); g.fill(); } });
  // rasto de arrasto: faixa a ir de baixo para cima, com falhas e dedos/unhas a riscar no fim
  T.rasto = tex(128, 512, (g, w, h) => {
    for (let y = 0; y < h; y += 2) { g.fillStyle = sangue(0.35 + rnd() * 0.5); const lw = w * (0.35 + 0.25 * Math.sin(y * 0.03) + rnd() * 0.1); g.fillRect(w / 2 - lw / 2 + (rnd() - 0.5) * 6, y, lw, 3); }
    g.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 160; i++) { g.fillStyle = `rgba(0,0,0,${rnd()})`; g.fillRect(rnd() * w, rnd() * h, 2 + rnd() * 10, 1 + rnd() * 6); }
  });
  T.unhas = tex(256, 256, (g, w, h) => {
    g.lineCap = 'round';
    for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) {
      const x0 = 40 + k * 110 + i * 16; g.strokeStyle = sangue(0.8); g.lineWidth = 3 + rnd() * 2;
      g.beginPath(); g.moveTo(x0, 20); for (let y = 20; y < h - 10; y += 12) g.lineTo(x0 + (rnd() - 0.5) * 4 + (y / h) * 10, y); g.stroke();
    }
  });
  // Custódio (V4): pele esticada sem rosto, a rasgar ao meio, com sangue escuro a escorrer do rasgão
  T.semRosto = tex(256, 320, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, w * 0.55);
    gr.addColorStop(0, '#b89a86'); gr.addColorStop(0.7, '#8e7262'); gr.addColorStop(1, 'rgba(90,70,60,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(w / 2, h * 0.47, w * 0.42, h * 0.46, 0, 0, 7); g.fill();
    g.strokeStyle = 'rgba(70,50,44,0.5)'; g.lineWidth = 2; // a pele puxada sobre onde estariam os olhos e a boca
    for (const y of [0.36, 0.38, 0.64]) { g.beginPath(); g.moveTo(w * 0.28, h * y); g.quadraticCurveTo(w / 2, h * (y + 0.02), w * 0.72, h * y); g.stroke(); }
    g.fillStyle = sangue(0.95); g.beginPath(); g.moveTo(w * 0.5, h * 0.18); // rasgão ao meio
    for (let y = 0.18; y < 0.8; y += 0.04) g.lineTo(w * (0.5 + (rnd() - 0.5) * 0.06 + (y - 0.18) * 0.05), h * y);
    for (let y = 0.8; y > 0.18; y -= 0.04) g.lineTo(w * (0.47 + (rnd() - 0.5) * 0.04 - (0.8 - y) * 0.02), h * y);
    g.fill();
    for (let i = 0; i < 5; i++) { g.fillStyle = sangue(0.9); escorrido(g, w * (0.44 + rnd() * 0.12), h * 0.5, 40 + rnd() * 80, 4 + rnd() * 6); }
  });
  T.semRostoInteiro = tex(256, 320, (g, w, h) => { // gore reduzido: sem rosto, sem rasgão
    const gr = g.createRadialGradient(w / 2, h * 0.45, 10, w / 2, h * 0.45, w * 0.55);
    gr.addColorStop(0, '#a48a78'); gr.addColorStop(0.7, '#7a6254'); gr.addColorStop(1, 'rgba(80,62,54,0)');
    g.fillStyle = gr; g.beginPath(); g.ellipse(w / 2, h * 0.47, w * 0.42, h * 0.46, 0, 0, 7); g.fill();
  });
  return T;
}
const MAT = new Map();
function mat(nome, reduzido) {
  const k = nome + (reduzido ? 'r' : '');
  if (!MAT.has(k)) {
    const m = ps1Mat({ map: texturas()[nome], transparent: true, alphaTest: 0.03, wet: 1, emissive: reduzido ? 0x000000 : 0x090101 });
    if (reduzido) m.uniforms.uColor.value.setRGB(0.45, 0.32, 0.32); // reduzido: sangue escuro, quase preto
    m.depthWrite = false;
    MAT.set(k, m);
  }
  return MAT.get(k);
}
const plano = new THREE.PlaneGeometry(1, 1);

export function createGore(scene, settings) {
  const volta = new THREE.Group(); scene.add(volta); // o que sai quando a volta muda
  const vivos = []; // poças a crescer e decalques a aparecer
  const anexos = [], presos = []; // grupos presos ao comboio/túnel; peças presas a ossos (saem na limpeza)
  const rastos = new Map();
  const red = () => !!settings.goreReduced;
  let ordem = 0;
  function chao(nome, x, y, z, w, d, rot = 0, pai = volta, cresce = 0) {
    const m = new THREE.Mesh(plano, mat(nome, red()));
    m.rotation.set(-Math.PI / 2, 0, rot); m.position.set(x, y + 0.004 + (ordem++ % 20) * 0.0004, z);
    m.scale.set(w, d, 1); m.renderOrder = 3;
    pai.add(m);
    if (cresce > 0) { m.userData.alvo = [w, d]; m.userData.t = 0; m.userData.dur = cresce; m.scale.set(w * 0.05, d * 0.05, 1); vivos.push(m); }
    return m;
  }
  function parede(nome, x, y, z, w, h, ry = 0, pai = volta) {
    const m = new THREE.Mesh(plano, mat(nome, red()));
    m.position.set(x, y + h / 2, z); m.rotation.y = ry; m.scale.set(w, h, 1); m.renderOrder = 3;
    pai.add(m);
    return m;
  }
  // jatos: gotas com gravidade (InstancedMesh), que deixam manchas pequenas ao cair no chão
  const N = 260;
  const gotaMat = ps1Mat({ color: 0xa00c0c, unlit: true });
  const gotas = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), gotaMat, N);
  gotas.frustumCulled = false; gotas.count = 0; scene.add(gotas);
  const P = Array.from({ length: N }, () => ({ v: new THREE.Vector3(), p: new THREE.Vector3(), vivo: false, chao: 0 }));
  const jatos = [];
  const M4 = new THREE.Matrix4();
  // salpicos na câmara: uma camada de canvas por cima do jogo (vermelho escuro com transparência; nunca branco)
  const ecra = document.createElement('canvas');
  ecra.id = 'salpicos'; ecra.setAttribute('aria-hidden', 'true');
  Object.assign(ecra.style, { position: 'fixed', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', zIndex: '4', opacity: '0', transition: 'opacity 2.4s ease-out' }); // por cima do jogo, por baixo das legendas e dos menus
  document.body.appendChild(ecra);

  const G = {
    group: volta, texturas,
    chao, parede,
    poca(x, y, z, r, dur = 6, pai = volta) { const k = red() ? 0.45 : 1; return chao('poca', x, y, z, r * 2 * k, r * 1.7 * k, rnd() * 6, pai, dur); },
    // rasto de (x0, z0) a (x1, z1), com unhas no início (de onde foi puxado)
    // um rasto só, que estica desde (x0, z0) até onde o corpo vai (chamar de novo com o mesmo id atualiza-o);
    // a textura repete-se ao longo do comprimento (1 m por repetição)
    rasto(id, x0, z0, x1, z1, y, pai = volta) {
      const dx = x1 - x0, dz = z1 - z0, L = Math.hypot(dx, dz);
      if (L < 0.05) return;
      let r = rastos.get(id);
      if (!r || !r.m.parent) {
        const mt = mat('rasto', red()).clone(); mt.uniforms.uMap.value = texturas().rasto.clone(); mt.uniforms.uMap.value.wrapT = THREE.RepeatWrapping; mt.uniforms.uMap.value.needsUpdate = true;
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mt); m.renderOrder = 3; pai.add(m);
        if (!red()) chao('unhas', x0, y, z0, 0.36, 0.36, Math.atan2(-dx, -dz), pai);
        r = { m }; rastos.set(id, r);
      }
      const m = r.m;
      m.rotation.set(-Math.PI / 2, 0, Math.atan2(-dx, -dz)); m.position.set((x0 + x1) / 2, y + 0.006, (z0 + z1) / 2);
      m.scale.set(red() ? 0.22 : 0.55, L, 1);
      const uv = m.geometry.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setY(i, uv.getY(i) > 0.5 ? L : 0); uv.needsUpdate = true;
      return m;
    },
    // jato: da origem, na direção dada, durante dur segundos (não acontece com gore reduzido)
    jato(origem, dir, dur = 0.9, chaoY = 0) {
      if (red()) return;
      jatos.push({ o: origem.clone(), d: dir.clone().normalize(), t: 0, dur, chaoY, manchas: 0 });
      for (let i = 0; i < 7; i++) { const a = rnd() * 6.28, r = 0.3 + rnd() * 0.9, s = 0.25 + rnd() * 0.45; chao('gota', origem.x + Math.cos(a) * r, chaoY, origem.z + Math.sin(a) * r, s, s, rnd() * 6); } // o primeiro esguicho
    },
    // salpicos na câmara (não acontece com gore reduzido)
    salpicos() {
      if (red() || settings.reduceMotion) return;
      const w = ecra.width = Math.max(320, innerWidth >> 1), h = ecra.height = Math.max(180, innerHeight >> 1), g = ecra.getContext('2d');
      g.clearRect(0, 0, w, h);
      for (let i = 0; i < 5; i++) salpico(g, rnd() * w, rnd() * h * 0.8, 10 + rnd() * 28);
      for (let i = 0; i < 6; i++) { g.fillStyle = sangue(0.85); escorrido(g, rnd() * w, rnd() * h * 0.4, 30 + rnd() * h * 0.5, 4 + rnd() * 8); }
      ecra.style.transition = 'none'; ecra.style.opacity = '0.92';
      void ecra.offsetWidth; // o navegador regista a opacidade antes de começar a desvanecer
      ecra.style.transition = 'opacity 2.6s ease-out 0.7s'; ecra.style.opacity = '0';
    },
    update(dt) {
      for (let i = vivos.length - 1; i >= 0; i--) {
        const m = vivos[i], u = m.userData; u.t += dt;
        const k = Math.min(1, u.t / u.dur), e = 1 - (1 - k) * (1 - k);
        m.scale.set(u.alvo[0] * (0.05 + 0.95 * e), u.alvo[1] * (0.05 + 0.95 * e), 1);
        if (k >= 1) vivos.splice(i, 1);
      }
      // novas gotas dos jatos
      for (let j = jatos.length - 1; j >= 0; j--) {
        const J = jatos[j]; J.t += dt;
        const n = Math.ceil(dt * 220 * (1 - J.t / J.dur));
        for (let k = 0; k < n; k++) {
          const q = P.find((x) => !x.vivo); if (!q) break;
          q.vivo = true; q.chao = J.chaoY; q.p.copy(J.o); q.j = J;
          q.v.copy(J.d).multiplyScalar(3 + rnd() * 2.5).add(new THREE.Vector3((rnd() - 0.5) * 1.8, rnd() * 1.0, (rnd() - 0.5) * 1.8));
        }
        if (J.t >= J.dur) jatos.splice(j, 1);
      }
      let c = 0;
      for (const q of P) {
        if (!q.vivo) continue;
        q.v.y -= 9.8 * dt; q.p.addScaledVector(q.v, dt);
        if (q.p.y <= q.chao) {
          q.vivo = false;
          if (q.j && q.j.manchas < 50 && rnd() < 0.45) { q.j.manchas++; const s = 0.12 + rnd() * 0.28; chao('gota', q.p.x, q.chao, q.p.z, s, s, rnd() * 6); }
          continue;
        }
        M4.makeTranslation(q.p.x, q.p.y, q.p.z); gotas.setMatrixAt(c++, M4);
      }
      gotas.count = c; gotas.instanceMatrix.needsUpdate = true;
    },
    // grupo preso a outro objeto (o comboio, o túnel): o sangue lá dentro anda com ele e sai com a volta
    anexo(pai) { const g = new THREE.Group(); pai.add(g); anexos.push(g); return g; },
    // um quadrado de sangue preso a um osso de uma personagem (Actor.attach), em metros no referencial dela
    noOsso(a, osso, nome, local, w, h) {
      const m = new THREE.Mesh(plano, mat(nome, red())); m.renderOrder = 3;
      a.attach(m, osso, local); m.scale.multiply(new THREE.Vector3(w, h, 1)); // attach() repõe a escala do mundo: o tamanho vem depois
      presos.push(m); return m;
    },
    // Custódio (V4): o rosto que se vira é pele esticada sem cara, a rasgar; sangue escuro pela farda abaixo
    semRosto(a) {
      const cab = a.boneLocal('Head'), pe = a.boneLocal('Spine') || a.boneLocal('Spine01');
      G.noOsso(a, 'Head', red() ? 'semRostoInteiro' : 'semRosto', cab.clone().add(new THREE.Vector3(0, 0.06, 0.115)), 0.2, 0.25);
      if (pe) G.noOsso(a, 'Spine', 'parede', pe.clone().add(new THREE.Vector3(0, -0.05, 0.16)), red() ? 0.2 : 0.38, red() ? 0.3 : 0.6);
    },
    // almas (V5): feridas do descarrilamento no peito
    ferida(a) {
      if (red()) return;
      const pe = a.boneLocal('Spine') || a.boneLocal('Spine01');
      if (pe) G.noOsso(a, a.bones.Spine ? 'Spine' : 'Spine01', 'parede', pe.clone().add(new THREE.Vector3((rnd() - 0.5) * 0.1, -0.1, 0.15)), 0.3, 0.5);
    },
    // acidente (V5): ferros dobrados a atravessar os bancos (pontos no referencial do pai)
    ferros(pai, matFerro, linhas) {
      for (const pts of linhas) {
        const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p)));
        const m = new THREE.Mesh(new THREE.TubeGeometry(c, 16, 0.035, 6), matFerro);
        pai.add(m); presos.push(m);
      }
    },
    // nova volta (ou recomeço): sai o sangue da volta anterior
    limpar() {
      for (const m of [...volta.children]) volta.remove(m);
      for (const g of anexos) for (const m of [...g.children]) g.remove(m);
      for (const m of presos) if (m.parent) m.parent.remove(m);
      presos.length = 0; rastos.clear();
      vivos.length = 0; jatos.length = 0; for (const q of P) q.vivo = false; gotas.count = 0;
      ecra.style.transition = 'none'; ecra.style.opacity = '0';
    },
  };
  return G;
}
