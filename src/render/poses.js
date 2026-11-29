// Personagens no banco (cena de teste e, depois, o jogo) e o teste das mãos e dos pés (tools/pipeline/validar_poses.cjs).
// Tudo em metros, com a personagem de frente para +Z e o banco ao longo de X com as costas em −Z (tools/pipeline).
import * as THREE from 'three';

// Medidas do banco a partir da geometria: o assento é a altura (entre 0,3 e 0,65 m) com mais vértices.
export function medirBanco(banco) {
  banco.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(banco, true);
  const hist = new Map(), v = new THREE.Vector3();
  banco.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      if (v.y > 0.3 && v.y < 0.65) { const k = Math.round(v.y * 50); hist.set(k, (hist.get(k) || 0) + 1); }
    }
  });
  const seatY = [...hist].sort((a, b) => b[1] - a[1])[0][0] / 50;
  return { seatY, x0: box.min.x, x1: box.max.x, z0: box.min.z, z1: box.max.z, cz: (box.min.z + box.max.z) / 2 + 0.06 };
}

// Ponto mais baixo da malha (com a pose atual) e a caixa, em mundo
export function caixa(o) { o.updateMatrixWorld(true); return new THREE.Box3().setFromObject(o, true); }

// vértice mais baixo dentro da planta do assento (sem o encosto), entre baixo e cima de seatY
function baixoNoAssento(o, M, baixo = 0.4, cima = 0.3) {
  const v = new THREE.Vector3();
  let low = Infinity;
  o.updateMatrixWorld(true);
  o.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const p = m.geometry.attributes.position;
    for (let i = 0; i < p.count; i += 2) {
      m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
      if (v.x > M.x0 + 0.05 && v.x < M.x1 - 0.05 && v.z > M.z0 + 0.12 && v.z < M.z1 - 0.02 && v.y > M.seatY - baixo && v.y < M.seatY + cima) low = Math.min(low, v.y);
    }
  });
  return low;
}
const anca = (o) => { o.updateMatrixWorld(true); return new THREE.Vector3().setFromMatrixPosition(o.getObjectByName('Hips').matrixWorld); };

// Sentado: anca sobre o assento, pés no chão (a animação 'Sentado' já tem os pés no chão); sobe até nada ficar
// abaixo do assento na planta do banco (os pés podem sair um pouco do chão)
export function sentar(o, banco, M, x = 0) {
  o.position.set(x, 0, M.cz); o.rotation.set(0, 0, 0);
  o.position.z += M.cz - anca(o).z;
  const low = baixoNoAssento(o, M, 0.25, 0.15);
  if (low < M.seatY) o.position.y += M.seatY - low;
}

// Deitado: ao comprido no assento (a pose já está ao longo de X; cabeca escolhe o lado), assente pelo corpo
// (o braço que cai para fora do assento não conta), com a anca a meio da profundidade do assento
export function deitar(o, banco, M, cabeca = -1) {
  o.rotation.set(0, cabeca < 0 ? 0 : Math.PI, 0);
  o.position.set(0, M.seatY + 0.5, 0);
  const b = caixa(o);
  o.position.x += (M.x0 + M.x1) / 2 - (b.min.x + b.max.x) / 2;
  o.position.z += M.cz - anca(o).z;
  const low = baixoNoAssento(o, M, 0.6, 0.6);
  if (low < Infinity) o.position.y += M.seatY + 0.01 - low;
}

// Teste das mãos e dos pés numa pose: mãos não atrás da anca (no sentido da personagem), pés no chão,
// e nada a atravessar o assento do banco (só sentado/deitado).
// mão = centro dos vértices dominados pelo osso da mão (o osso de alguns rigs gerados não coincide com a malha)
function centroMao(o, nome) {
  const c = new THREE.Vector3(), v = new THREE.Vector3();
  let n = 0;
  o.traverse((m) => {
    if (!m.isSkinnedMesh) return;
    const k = m.skeleton.bones.findIndex((b) => b.name === nome);
    const si = m.geometry.attributes.skinIndex, sw = m.geometry.attributes.skinWeight;
    for (let i = 0; i < si.count; i++) {
      let bk = -1, bw = 0;
      for (let j = 0; j < 4; j++) if (sw.getComponent(i, j) > bw) { bw = sw.getComponent(i, j); bk = si.getComponent(i, j); }
      if (bk === k) { c.add(m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld)); n++; }
    }
  });
  return n ? c.divideScalar(n) : new THREE.Vector3().setFromMatrixPosition(o.getObjectByName(nome).matrixWorld);
}
export function validar(o, { chao = true, banco = null, maos = true, peMax = 0.05, maosMin = -0.3 } = {}) {
  o.updateMatrixWorld(true);
  const frente = new THREE.Vector3(0, 0, 1).applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())).setY(0).normalize();
  const hips = new THREE.Vector3().setFromMatrixPosition(o.getObjectByName('Hips').matrixWorld);
  const atras = maos ? Math.min(...['LeftHand', 'RightHand'].map((n) => centroMao(o, n).sub(hips).dot(frente))) : 0;
  const b = caixa(o);
  const r = { maosAtras: +atras.toFixed(3), peMin: +b.min.y.toFixed(3) };
  if (banco) {
    // vértices dentro da planta do banco abaixo do assento (menos 3 cm de tolerância para o tecido assentar)
    let dentro = 0;
    const v = new THREE.Vector3();
    o.traverse((m) => {
      if (!m.isSkinnedMesh) return;
      const p = m.geometry.attributes.position;
      for (let i = 0; i < p.count; i += 2) {
        m.getVertexPosition(i, v).applyMatrix4(m.matrixWorld);
        if (v.x > banco.x0 + 0.05 && v.x < banco.x1 - 0.05 && v.z > banco.z0 + 0.12 && v.z < banco.z1 - 0.02 && v.y < banco.seatY - 0.03 && v.y > banco.seatY - 0.2) dentro++;
      }
    });
    r.atravessa = dentro;
  }
  r.ok = r.maosAtras > maosMin && (!chao || (r.peMin > -0.06 && r.peMin < peMax)) && (!banco || r.atravessa < 15);
  return r;
}
