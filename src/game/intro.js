// Abertura dentro do motor (~24 s, sem controlo): o Nuno corre pela estrada de terra até Santa Luzia.
// Planos: lateral baixo, de frente a recuar, grua por trás (o nevoeiro abre e aparecem as luzes), e passagem
// suave para a câmara de jogo à entrada da plataforma.
import * as THREE from 'three';

export function createIntro(S) {
  const pts = [...S.road].reverse().map(([x, z]) => new THREE.Vector2(x, z));
  pts.push(new THREE.Vector2(S.entrance.x, S.entrance.z));
  const cum = [0];
  for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
  const L = cum[cum.length - 1];

  function at(s) {
    s = Math.max(0, Math.min(L - 0.001, s));
    let i = 1;
    while (cum[i] < s) i++;
    const a = pts[i - 1], b = pts[i];
    const t = (s - cum[i - 1]) / (cum[i] - cum[i - 1]);
    // direção suavizada entre segmentos
    const d = b.clone().sub(a).normalize();
    const n = pts[Math.min(pts.length - 1, i + 1)].clone().sub(b);
    if (n.lengthSq() > 0 && t > 0.6) d.lerp(n.normalize(), (t - 0.6) / 0.4 * 0.5).normalize();
    return { x: a.x + (b.x - a.x) * t, z: a.y + (b.y - a.y) * t, dx: d.x, dz: d.y };
  }

  const I = {
    t: 0, s: 0, done: false, length: L,
    captions: [[1.2, 0], [3.6, 1], [9.5, 2]],
    reset() { I.t = 0; I.s = 0; I.done = false; },
    // Devolve o estado do plano atual.
    update(dt) {
      I.t += dt;
      const left = L - I.s;
      const v = left > 7 ? 3.55 : Math.max(1.1, 1.1 + (left / 7) * 2.4);
      I.s = Math.min(L, I.s + v * dt);
      if (I.s >= L - 0.01) I.done = true;
      const p = at(I.s);
      const side = new THREE.Vector3(-p.dz, 0, p.dx);
      const dir = new THREE.Vector3(p.dx, 0, p.dz);
      const N = new THREE.Vector3(p.x, 0, p.z);
      const t = I.t;
      let cam, look, shot, blend = 0, light;
      const up = (v, y) => v.setY(y);
      if (t < 7) {
        // 1: lateral baixo, com luz de luar do lado da câmara; a placa da estrada passa atrás
        shot = 0;
        cam = up(N.clone().addScaledVector(side, 3.4).addScaledVector(dir, 0.8 + t * 0.08), 1.35);
        look = up(N.clone().addScaledVector(dir, 1.0), 1.0);
        const L = N.clone().addScaledVector(side, 2.4).addScaledVector(dir, 1.6);
        light = [L.x, 3.2, L.z, 1.7];
      } else if (t < 13.5) {
        // 2: de frente e afastado, em contraluz (a cara fica na sombra)
        shot = 1;
        cam = up(N.clone().addScaledVector(dir, 8.6 - (t - 7) * 0.1).addScaledVector(side, -1.1), 1.25);
        look = up(N.clone(), 1.0);
        const L = N.clone().addScaledVector(dir, -2.8);
        light = [L.x, 3.0, L.z, 1.8];
      } else if (t < 19.5 && left > 6) {
        // 3: grua baixa por trás; o Nuno no terço de baixo, a estrada e as luzes da estação à frente
        shot = 2;
        const k = (t - 13.5) / 6;
        cam = up(N.clone().addScaledVector(dir, -3.0 - k * 0.6).addScaledVector(side, 0.7), 1.7 + k * 1.6);
        look = up(N.clone().addScaledVector(dir, 6 + k * 2), 1.2 - k * 0.2);
        const L = N.clone().addScaledVector(side, 1.5);
        light = [L.x, 3.0, L.z, 1.4];
      } else {
        // 4: passa para a câmara de jogo à entrada da plataforma
        shot = 3;
        blend = Math.min(1, Math.max(0, 1 - (left - 0.5) / 6));
        cam = up(N.clone().addScaledVector(dir, -3.6).addScaledVector(side, 0.7), 3.3);
        look = up(N.clone().addScaledVector(dir, 8), 1.0);
        const L = N.clone().addScaledVector(side, 1.5);
        light = [L.x, 3.0, L.z, 1.2];
      }
      // nevoeiro: abre no plano da grua para as luzes da estação aparecerem
      const fogOpen = shot === 2 ? Math.min(1, (t - 13.5) / 3) : shot === 3 ? 1 - blend : 0;
      return { x: p.x, z: p.z, facing: Math.atan2(p.dx, p.dz), speed: v, cam, look, shot, blend, fogOpen, light };
    },
  };
  return I;
}
