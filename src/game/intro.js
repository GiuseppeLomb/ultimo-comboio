// Abertura dentro do motor (~24 s, sem controlo): o Nuno corre pela estrada de terra até Santa Luzia.
// P6 (D05, D06): a câmara segue uma curva suave (Catmull-Rom) por pontos de controlo em dados, sem cortes:
// lateral baixo → de frente, mais perto → grua por trás com o nevoeiro a abrir → passagem para a câmara de jogo à
// entrada da plataforma. Retrato tem pontos próprios (o Nuno nunca sai do quadro e fica acima das legendas).
import * as THREE from 'three';

// pontos de controlo no referencial do Nuno: [t (s), câmara à frente, câmara ao lado, câmara alta, olhar à frente,
// olhar alto, luz à frente, luz ao lado, intensidade da luz]
const PONTOS = {
  paisagem: [
    [0.0, 0.8, 3.4, 1.35, 1.0, 1.0, 1.6, 2.4, 1.7],
    [5.5, 1.4, 3.3, 1.35, 1.0, 1.0, 1.6, 2.4, 1.7],
    [8.0, 5.0, -1.0, 1.3, 0.0, 1.05, -2.8, 0.0, 1.8],
    [12.5, 4.4, -1.1, 1.3, 0.0, 1.05, -2.8, 0.0, 1.8],
    [15.0, -3.0, 0.7, 1.9, 4.0, 1.15, 0.0, 1.5, 1.4],
    [19.5, -3.4, 0.7, 2.6, 3.5, 1.0, 0.0, 1.5, 1.3],
    [22.0, -3.6, 0.7, 3.0, 5.0, 1.0, 0.0, 1.5, 1.2],
  ],
  retrato: [
    [0.0, 3.4, 1.5, 1.45, 0.3, 1.0, 1.6, 2.4, 1.7],
    [5.5, 3.8, 1.4, 1.45, 0.3, 1.0, 1.6, 2.4, 1.7],
    [8.0, 4.6, -0.7, 1.4, 0.0, 1.0, -2.8, 0.0, 1.8],
    [12.5, 4.0, -0.8, 1.4, 0.0, 1.0, -2.8, 0.0, 1.8],
    [15.0, -3.2, 0.5, 2.3, 2.6, 1.0, 0.0, 1.5, 1.4],
    [19.5, -3.8, 0.5, 3.0, 2.6, 0.9, 0.0, 1.5, 1.3],
    [22.0, -4.0, 0.5, 3.4, 3.6, 0.9, 0.0, 1.5, 1.2],
  ],
};
// Catmull-Rom uniforme numa lista de pontos de controlo (cada coluna à parte)
function curva(P, t) {
  if (t <= P[0][0]) return P[0].slice(1);
  if (t >= P[P.length - 1][0]) return P[P.length - 1].slice(1);
  let i = 0;
  while (P[i + 1][0] < t) i++;
  const p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(P.length - 1, i + 2)];
  const u = (t - p1[0]) / (p2[0] - p1[0]), u2 = u * u, u3 = u2 * u;
  return p1.slice(1).map((_, k) => {
    const a = p0[k + 1], b = p1[k + 1], c = p2[k + 1], d = p3[k + 1];
    return 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
  });
}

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
  // a direção do Nuno segue com atraso (a câmara não vira de repente nas curvas da estrada)
  const dirS = new THREE.Vector2(0, 1);

  const I = {
    t: 0, s: 0, done: false, length: L,
    captions: [[1.2, 0], [3.6, 1], [9.5, 2]],
    reset() { I.t = 0; I.s = 0; I.done = false; dirS.set(0, 0); },
    // Devolve o estado da câmara; aspect < 1 usa os pontos de retrato (com transição contínua entre os dois).
    update(dt, aspect = 16 / 9) {
      I.t += dt;
      const left = L - I.s;
      const v = left > 7 ? 3.55 : Math.max(1.1, 1.1 + (left / 7) * 2.4);
      I.s = Math.min(L, I.s + v * dt);
      if (I.s >= L - 0.01) I.done = true;
      const p = at(I.s);
      if (dirS.lengthSq() === 0) dirS.set(p.dx, p.dz);
      dirS.lerp(new THREE.Vector2(p.dx, p.dz), Math.min(1, dt * 1.5)).normalize();
      const side = new THREE.Vector3(-dirS.y, 0, dirS.x);
      const dir = new THREE.Vector3(dirS.x, 0, dirS.y);
      const N = new THREE.Vector3(p.x, 0, p.z);
      // retrato ↔ paisagem: mistura contínua pela proporção do ecrã
      const kr = Math.min(1, Math.max(0, (1.25 - aspect) / 0.6));
      const a = curva(PONTOS.paisagem, I.t), b = curva(PONTOS.retrato, I.t);
      const c = a.map((x, k) => x + (b[k] - x) * kr);
      const [cf, cs, cu, lf, lu, luzF, luzS, luzI] = c;
      const cam = N.clone().addScaledVector(dir, cf).addScaledVector(side, cs).setY(cu);
      const look = N.clone().addScaledVector(dir, lf).setY(lu);
      const Lz = N.clone().addScaledVector(dir, luzF).addScaledVector(side, luzS);
      // passagem para a câmara de jogo nos últimos 6 m; o nevoeiro abre durante a grua
      const blend = Math.min(1, Math.max(0, 1 - (left - 0.5) / 6));
      const fogOpen = Math.min(1, Math.max(0, (I.t - 13.5) / 3)) * (1 - blend);
      const shot = I.t < 6.75 ? 0 : I.t < 13.75 ? 1 : blend > 0 ? 3 : 2;
      return { x: p.x, z: p.z, facing: Math.atan2(p.dx, p.dz), speed: v, cam, look, shot, blend, fogOpen, light: [Lz.x, 3.1, Lz.z, luzI] };
    },
  };
  return I;
}
