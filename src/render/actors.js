// Personagens CC0 (Quaternius) com o shader PS1: normais suaves (Gouraud), UV projetadas em caixa,
// texturas pintadas por código, sombra pintada por vértice e animações partilhadas do mesmo esqueleto.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { ps1Mat } from './ps1.js';

// modelos comprimidos por tools/pipeline/modelos.mjs (meshopt); as fontes estão em assets/modelos/fontes/
const FILES = { casual: 'base_anim.glb', business: 'business.glb', woman: 'woman.glb', adventurer: 'adventurer.glb' };

export async function loadActorLib(T, base = 'assets/modelos/') {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const entries = await Promise.all(Object.entries(FILES).map(async ([k, f]) => [k, await loader.loadAsync(base + f)]));
  const lib = { T, protos: {}, clips: {}, mats: new Map() };
  for (const [k, g] of entries) {
    prepare(g.scene);
    lib.protos[k] = g.scene;
    for (const c of g.animations) lib.clips[c.name] = c;
  }
  return lib;
}

// Normais suaves, UV em caixa e cor por vértice (pés e zonas baixas mais escuros).
function prepare(root) {
  root.traverse((o) => {
    if (!o.isSkinnedMesh) return;
    const g = o.geometry;
    g.computeVertexNormals();
    g.computeBoundingBox();
    const bb = g.boundingBox, size = new THREE.Vector3();
    bb.getSize(size);
    const up = size.y >= size.z ? 1 : 2; // eixo vertical do espaço do modelo
    const H = Math.max(size.x, size.y, size.z);
    const p = g.attributes.position, n = g.attributes.normal;
    const uv = new Float32Array(p.count * 2), col = new Float32Array(p.count * 3);
    const k = 4.2 / H; // ~0,4 m por repetição da textura
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i));
      const h = up === 1 ? y : z;
      if (ax >= ay && ax >= az) { uv[i * 2] = (up === 1 ? z : y) * k; uv[i * 2 + 1] = h * k; }
      else if ((up === 1 ? az : ay) >= (up === 1 ? ay : az)) { uv[i * 2] = x * k; uv[i * 2 + 1] = h * k; }
      else { uv[i * 2] = x * k; uv[i * 2 + 1] = (up === 1 ? z : y) * k; }
      const t = (h - (up === 1 ? bb.min.y : bb.min.z)) / H;
      const s = 0.62 + 0.38 * Math.min(1, t / 0.35);
      col[i * 3] = col[i * 3 + 1] = col[i * 3 + 2] = s;
    }
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    o.userData.matNames = (Array.isArray(o.material) ? o.material : [o.material]).map((m) => m.name);
    o.frustumCulled = false;
  });
}

// palette: { NomeDoMaterial: [r,g,b] | {color, map} , _default }
function matFor(lib, palette, name, key, mesh = '') {
  const id = key + '|' + mesh + ':' + name;
  if (lib.mats.has(id)) return lib.mats.get(id);
  const T = lib.T;
  const spec = palette[mesh + ':' + name] ?? palette[name] ?? palette._default ?? [0.5, 0.5, 0.5];
  const s = Array.isArray(spec) ? { color: spec } : spec;
  const low = name.toLowerCase();
  const map = s.fabric ? T.fabric : s.map !== undefined ? s.map
    : low.includes('skin') ? T.skinHi
    : low.includes('hair') || low.includes('eyebrow') ? T.hairHi
    : low.includes('eye') ? null
    : T.fabric;
  const c = new THREE.Color(s.color[0], s.color[1], s.color[2]);
  const m = ps1Mat({ map, color: c.getHex(), emissive: s.emissive ?? 0, rim: palette._rim });
  lib.mats.set(id, m);
  return m;
}

export class Actor {
  constructor(lib, kind, palette, height = 1.75) {
    this.lib = lib;
    this.root = new THREE.Group();
    this.model = skClone(lib.protos[kind]);
    this.root.add(this.model);
    const key = kind + JSON.stringify(Object.keys(palette)) + Math.random().toString(36).slice(2, 6);
    this.model.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const mats = o.userData.matNames.map((nm) => matFor(lib, palette, nm, palette._id || key, o.name.replace(/_\d+$/, '')));
      o.material = mats.length === 1 ? mats[0] : mats;
    });
    // escala para a altura pedida
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    for (const [nm, clip] of Object.entries(lib.clips)) this.actions[nm] = this.mixer.clipAction(clip);
    this.play('Idle', 0);
    this.mixer.update(0);
    this.root.updateMatrixWorld(true);
    const bb = new THREE.Box3().setFromObject(this.model, true);
    const h = bb.max.y - bb.min.y;
    if (h > 0) this.model.scale.multiplyScalar(height / h);
    this.root.updateMatrixWorld(true);
    const bb2 = new THREE.Box3().setFromObject(this.model, true);
    this.model.position.y -= bb2.min.y;
    this.bones = {};
    this.model.traverse((o) => { if (o.isBone) this.bones[o.name] = o; });
    this.cur = 'Idle';
    this.frozen = false;
    // Desempenho: uma personagem parada (frozen) só recalcula os ossos e só envia a textura dos ossos para a GPU
    // quando a pose muda (pose, passo, rotação de ossos) ou quando ela própria se mexe no mundo (ex.: o comboio anda).
    this.dirty = true;
    const mu = this.mixer.update.bind(this.mixer);
    this.mixer.update = (dt) => { this.dirty = true; return mu(dt); };
    const actor = this, model = this.model, last = new THREE.Matrix4(), mw = model.updateMatrixWorld.bind(model);
    let fresh = 0;
    model.updateMatrixWorld = function (force) {
      if (actor.frozen && !actor.dirty && model.parent && model.parent.matrixWorld.equals(last)) return;
      if (model.parent) last.copy(model.parent.matrixWorld);
      actor.dirty = false;
      fresh = 2; // os esqueletos enviam na próxima renderização
      mw(true);
    };
    model.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      const sk = o.skeleton, up = sk.update.bind(sk);
      sk.update = function () { if (!actor.frozen || fresh > 0) up(); };
      o.onAfterRender = () => { if (fresh > 0) fresh--; };
    });
  }
  // marcar a pose como alterada (rotações de ossos feitas à mão)
  touch() { this.dirty = true; }

  play(name, fade = 0.25, { once = false, speed = 1 } = {}) {
    const a = this.actions[name];
    if (!a) return;
    if (this.cur === name && !once) { a.timeScale = speed; return; }
    a.reset();
    a.timeScale = speed;
    a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity);
    a.clampWhenFinished = once;
    a.enabled = true;
    a.setEffectiveWeight(1);
    a.play();
    const prev = this.actions[this.cur];
    if (prev && prev !== a) {
      if (fade > 0) prev.crossFadeTo(a, fade, false);
      else prev.stop();
    }
    this.cur = name;
  }

  // Pose fixa num instante de uma animação (ex.: o fim de "Death").
  pose(name, t) {
    this.mixer.stopAllAction();
    const a = this.actions[name];
    a.reset(); a.play(); a.paused = false;
    a.time = Math.min(t, a.getClip().duration - 0.001);
    this.mixer.update(0);
    a.paused = true;
    this.cur = name;
  }

  // Andar/correr/parado conforme a velocidade (m/s).
  locomote(speed, run) {
    if (this.cur === 'HitRecieve' && this.actions.HitRecieve.isRunning()) return;
    if (speed < 0.15) this.play('Idle', 0.25);
    else if (run || speed > 2.8) this.play('Run', 0.2, { speed: speed / 3.6 });
    else this.play('Walk', 0.2, { speed: speed / 1.9 });
  }

  update(dt) {
    if (!this.frozen) this.mixer.update(dt);
  }

  // Prende um objeto (em metros, no espaço do personagem) a um osso, mantendo a escala do mundo.
  attach(obj, boneName, localPos, localRot = new THREE.Euler()) {
    const bone = this.bones[boneName];
    if (!bone) return;
    this.root.updateMatrixWorld(true);
    const want = new THREE.Matrix4().compose(
      localPos.clone().applyMatrix4(this.root.matrixWorld),
      this.root.getWorldQuaternion(new THREE.Quaternion()).multiply(new THREE.Quaternion().setFromEuler(localRot)),
      new THREE.Vector3(1, 1, 1),
    );
    const m = new THREE.Matrix4().copy(bone.matrixWorld).invert().multiply(want);
    m.decompose(obj.position, obj.quaternion, obj.scale);
    bone.add(obj);
    this.dirty = true;
  }

  boneLocal(name) {
    const b = this.bones[name];
    this.root.updateMatrixWorld(true);
    const v = b.getWorldPosition(new THREE.Vector3());
    return this.root.worldToLocal(v);
  }
}

// Paletas (cores no espaço do ecrã; o shader multiplica pela textura e pela luz)
export const PALETTES = {
  nuno: {
    _id: 'nuno', _rim: [0.2, 0.26, 0.27], // como em face_nuno.png
    Suit: [0.5, 0.5, 0.47], // gabardina cinzenta
    'Suit_Legs:Suit': { color: [0.26, 0.31, 0.43], fabric: true }, // calças de ganga
    White: [0.12, 0.12, 0.13], Tie: [0.1, 0.1, 0.11], // camisola escura por baixo
    Black: [0.16, 0.15, 0.14],
    Skin: [0.96, 0.78, 0.66],
    Hair: [0.11, 0.085, 0.07], Eyebrows: [0.1, 0.08, 0.06], Eye: [0.05, 0.05, 0.05],
  },
  custodio: {
    _id: 'custodio',
    Suit: { color: [0.3, 0.27, 0.22] }, White: [0.6, 0.56, 0.46], Tie: [0.2, 0.16, 0.13], Black: [0.16, 0.14, 0.12],
    Skin: [0.78, 0.68, 0.6], Hair: [0.55, 0.54, 0.52], Eyebrows: [0.5, 0.5, 0.48], Eye: [0.05, 0.05, 0.05],
  },
  // mulheres (Maria, Rita, Laura): roupa de 1983 desbotada
  almaW: {
    _id: 'almaW',
    White: [0.5, 0.5, 0.47], Grey: [0.24, 0.25, 0.27], Brown: [0.26, 0.22, 0.2], Orange: [0.34, 0.26, 0.24],
    Skin: [0.66, 0.7, 0.64], Hair_Blond: [0.28, 0.27, 0.25], Hair_Brown: [0.22, 0.2, 0.18],
  },
  // Inês, 20 anos, 1998: casaco de ganga, camisola cor de vinho
  ines: {
    _id: 'ines', _rim: [0.16, 0.2, 0.21],
    White: [0.42, 0.14, 0.18], Grey: [0.24, 0.3, 0.42], Brown: [0.2, 0.15, 0.12], Orange: [0.3, 0.36, 0.48],
    Skin: [0.95, 0.78, 0.68], Hair_Blond: [0.16, 0.1, 0.07], Hair_Brown: [0.16, 0.1, 0.07],
  },
  alma: {
    _id: 'alma',
    Suit: [0.26, 0.26, 0.27], White: [0.52, 0.52, 0.5], Tie: [0.16, 0.16, 0.18], Black: [0.12, 0.12, 0.12],
    Skin: [0.66, 0.7, 0.64], Hair: [0.3, 0.3, 0.3], Eyebrows: [0.25, 0.25, 0.25], Eye: [0.02, 0.02, 0.02],
  },
};
