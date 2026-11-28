// Camadas de nevoeiro rasteiro (iluminadas por vértice pelos candeeiros e pelo isqueiro).
import { Builder, V } from './builder.js';
import { cloneMat } from './ps1.js';

export function makeFogLayers(scene, M) {
  const defs = [
    { y: -0.55, alpha: 0.45, speed: [0.018, 0.004], tile: 8 },
    { y: 0.25, alpha: 0.26, speed: [0.024, 0.007], tile: 9 },
    { y: 1.3, alpha: 0.13, speed: [-0.014, 0.011], tile: 13 },
  ];
  return defs.map((d, i) => {
    const mat = cloneMat(M.fog);
    mat.uniforms.uAlpha.value = d.alpha;
    const b = new Builder();
    b.quad(mat, V(-32, 0, 32), V(64, 0, 0), V(0, 0, -64), { tile: d.tile, seg: 2, uvOff: [i * 0.37, i * 0.61] });
    const mesh = b.mesh();
    mesh.position.y = d.y;
    mesh.renderOrder = 2 + i;
    mesh.frustumCulled = false;
    scene.add(mesh);
    return { mesh, mat, ...d };
  });
}

export function updateFog(layers, cx, cz, t, still = false) {
  const sx = Math.round(cx / 2) * 2, sz = Math.round(cz / 2) * 2;
  for (const L of layers) {
    L.mesh.position.x = sx;
    L.mesh.position.z = sz;
    const k = still ? 0.3 : 1;
    L.mat.uniforms.uScroll.value.set(sx / L.tile + t * L.speed[0] * k, -sz / L.tile + t * L.speed[1] * k);
  }
}
