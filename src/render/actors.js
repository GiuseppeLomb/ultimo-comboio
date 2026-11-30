// Personagens CC0 (Quaternius) com o shader PS1: normais suaves (Gouraud), UV projetadas em caixa,
// texturas pintadas por código, sombra pintada por vértice e animações partilhadas do mesmo esqueleto.
import * as THREE from 'three';
import { clone as skClone } from 'three/addons/utils/SkeletonUtils.js';
import { gltfLoader } from './loaders.js';
import { ps1Mat } from './ps1.js';

// P3: cada personagem com as suas animações (Universal Animation Library, CC0, convertida para o esqueleto dela por
// tools/pipeline/blender_animar.py). Nuno e Custódio trazem a textura de cor (KTX2); as almas (personagens CC0 da
// Quaternius) levam a roupa de 1983 por paleta, com UV em caixa. Fontes em assets/modelos/fontes/.
const FILES = { nuno: 'nuno_rig.glb', custodio: 'custodio_rig.glb', almaH: 'alma_h.glb', almaV: 'alma_v.glb', almaM: 'alma_m.glb' };
const TEXTURADOS = new Set(['nuno', 'custodio', 'ines']);
// nomes antigos (o resto do jogo) → animações novas
const ALIAS = { Idle: 'Parado', Walk: 'Andar', Run: 'Correr', Death: 'Morte', HitRecieve: 'Susto', Interact: 'Interagir' };
// ossos antigos → ossos novos
const OSSOS = { WristL: 'LeftHand', WristR: 'RightHand', UpperLegL: 'LeftUpLeg', UpperLegR: 'RightUpLeg', LowerLegL: 'LeftLeg', LowerLegR: 'RightLeg', FootL: 'LeftFoot', FootR: 'RightFoot', Neck: 'neck' };
// braço de uma animação por cima de outra (andar com a lanterna ou com o isqueiro aceso): as pistas do ombro, braço,
// antebraço e mão do lado que segura vêm da animação do braço; o resto da base
const BRACO = (lado) => ['Shoulder', 'Arm', 'ForeArm', 'Hand'].map((b) => lado + b);
function camada(base, braco, lado, nome) {
  const ossos = new Set(BRACO(lado));
  const doBraco = (t) => ossos.has(t.name.split('.')[0]);
  return new THREE.AnimationClip(nome, base.duration, [...base.tracks.filter((t) => !doBraco(t)), ...braco.tracks.filter(doBraco)]);
}

export async function loadActorLib(T, base = 'assets/modelos/', renderer = null) {
  const loader = gltfLoader(renderer);
  const entries = await Promise.all(Object.entries(FILES).map(async ([k, f]) => [k, await loader.loadAsync(base + f)]));
  const lib = { T, protos: {}, clipsOf: {}, mats: new Map() };
  for (const [k, g] of entries) registar(lib, k, g);
  return lib;
}
// Personagens que só entram mais tarde (a Inês, da V3 em diante): carregam depois do título, fora do arranque.
export async function carregarActor(lib, kind, url, renderer = null) {
  registar(lib, kind, await gltfLoader(renderer).loadAsync(url));
  return lib;
}
function registar(lib, k, g) {
  {
    if (!TEXTURADOS.has(k)) prepare(g.scene);
    else g.scene.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });
    lib.protos[k] = g.scene;
    const clips = Object.fromEntries(g.animations.map((c) => [c.name, c]));
    // o lado que segura: a mão que sobe mais da animação parada para a do braço
    for (const [bracoN, sufixo] of [['Lanterna', 'Lanterna'], ['Isqueiro', 'Isqueiro']]) {
      if (!clips[bracoN] || !clips.Andar) continue;
      const lado = ladoDoBraco(g.scene, clips.Parado || clips.Andar, clips[bracoN]);
      for (const b of ['Andar', 'Correr', 'Parado']) if (clips[b]) clips[b + sufixo] = camada(clips[b], clips[bracoN], lado, b + sufixo);
      clips[bracoN].userData = { lado };
    }
    lib.clipsOf[k] = clips;
  }
}
function ladoDoBraco(scene, base, braco) {
  const mx = new THREE.AnimationMixer(scene), alt = {};
  for (const [nome, c] of [['base', base], ['braco', braco]]) {
    mx.stopAllAction(); const a = mx.clipAction(c); a.reset().play(); mx.update(0.3); scene.updateMatrixWorld(true);
    alt[nome] = ['Left', 'Right'].map((l) => { const o = scene.getObjectByName(l + 'Hand'); return o ? new THREE.Vector3().setFromMatrixPosition(o.matrixWorld).y : 0; });
    a.stop();
  }
  mx.uncacheRoot(scene);
  return alt.braco[0] - alt.base[0] > alt.braco[1] - alt.base[1] ? 'Left' : 'Right';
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
    this.kind = kind;
    this.root = new THREE.Group();
    this.model = skClone(lib.protos[kind]);
    this.root.add(this.model);
    const key = kind + JSON.stringify(Object.keys(palette)) + Math.random().toString(36).slice(2, 6);
    this.model.traverse((o) => {
      if (!o.isSkinnedMesh) return;
      if (TEXTURADOS.has(kind)) { // a textura do próprio modelo, com o recorte verde-água e o envolvimento de luz
        const m = ps1Mat({ map: o.material.map, rim: palette._rim || [0.16, 0.24, 0.23], wrap: palette._wrap ?? 0.35 });
        m.uniforms.uColor.value.setScalar(palette._claro || 1); m.vertexColors = false;
        o.material = m; return;
      }
      const mats = o.userData.matNames.map((nm) => matFor(lib, palette, nm, palette._id || key, o.name.replace(/_\d+$/, '')));
      o.material = mats.length === 1 ? mats[0] : mats;
    });
    // escala para a altura pedida
    this.mixer = new THREE.AnimationMixer(this.model);
    this.actions = {};
    const clips = lib.clipsOf[kind];
    for (const [nm, clip] of Object.entries(clips)) this.actions[nm] = this.mixer.clipAction(clip);
    for (const [velho, novo] of Object.entries(ALIAS)) if (this.actions[novo]) this.actions[velho] = this.actions[novo];
    this.braco = null; // 'Lanterna' ou 'Isqueiro': anda e pára com esse braço levantado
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
    for (const [velho, novo] of Object.entries(OSSOS)) if (this.bones[novo] && !this.bones[velho]) this.bones[velho] = this.bones[novo];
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

  // Andar/correr/parado conforme a velocidade (m/s), com o braço da lanterna ou do isqueiro se o tiver levantado.
  locomote(speed, run) {
    if (this.cur === 'HitRecieve' && this.actions.HitRecieve.isRunning()) return;
    const b = this.braco && this.actions['Parado' + this.braco] ? this.braco : '';
    if (speed < 0.15) this.play(b ? 'Parado' + b : this.parado && this.actions[this.parado] ? this.parado : 'Idle', 0.3);
    else if (run || speed > 2.8) this.play(b && this.actions['Correr' + b] ? 'Correr' + b : 'Run', 0.25, { speed: speed / 3.6 });
    else this.play(b ? 'Andar' + b : 'Walk', 0.25, { speed: speed / 1.9 });
  }
  // a mão que segura (lanterna ou isqueiro): o osso da mão desse lado
  maoDe(braco) {
    const c = this.lib.clipsOf[this.kind][braco];
    const lado = c && c.userData && c.userData.lado ? c.userData.lado : 'Right';
    return this.bones[lado + 'Hand'];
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
    _id: 'custodio', _rim: [0.22, 0.32, 0.3], _claro: 1.3, _wrap: 0.6,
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
    _id: 'ines', _rim: [0.16, 0.24, 0.24], _claro: 1.2, _wrap: 0.5,
    White: [0.42, 0.14, 0.18], Grey: [0.24, 0.3, 0.42], Brown: [0.2, 0.15, 0.12], Orange: [0.3, 0.36, 0.48],
    Skin: [0.95, 0.78, 0.68], Hair_Blond: [0.16, 0.1, 0.07], Hair_Brown: [0.16, 0.1, 0.07],
  },
  alma: {
    _id: 'alma',
    Suit: [0.26, 0.26, 0.27], White: [0.52, 0.52, 0.5], Tie: [0.16, 0.16, 0.18], Black: [0.12, 0.12, 0.12],
    Skin: [0.66, 0.7, 0.64], Hair: [0.3, 0.3, 0.3], Eyebrows: [0.25, 0.25, 0.25], Eye: [0.02, 0.02, 0.02],
  },
};
