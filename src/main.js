import * as THREE from 'three';
import { CONFIG } from './data/config.js';
import { STATION } from './data/station.js';
import { TXT } from './data/texts.js';
import { OBJECTS } from './data/objects.js';
import { createRenderer, U, MAXL, cloneMat, ps1Mat, anisotropia } from './render/ps1.js';
import { makeTextures } from './render/textures.js';
import { makeMaterials } from './render/materials.js';
import { buildStation, quadMesh } from './render/station.js';
import { loadActorLib, carregarActor } from './render/actors.js';
import { gltfLoader } from './render/loaders.js';
import { decorarComboio, trocarLanterna, bancosDaVolta } from './render/comboio_modelos.js';
import { texturasEstacao, decorarEstacao } from './render/estacao.js';
import { createGore } from './render/gore.js';
import { makeNuno, makeSoul, makeHomeless, makeShadow } from './render/characters.js';
import { makeFogLayers, updateFog } from './render/fx.js';
import { Builder } from './render/builder.js';
import { buildNav, findPath } from './logic/nav.js';
import { createPlayer, updatePlayer, setPath } from './logic/player.js';
import { createLighter, toggleLighter, updateLighter } from './logic/lighter.js';
import { lampFlicker } from './logic/lights.js';
import { createSoul, updateSoul, resetSoul } from './logic/souls.js';
import { rng } from './logic/rng.js';
import { createInput } from './ui/input.js';
import { createHud } from './ui/hud.js';
import { createOverlay } from './ui/overlay.js';
import { loadImageManifest, prefetchImages } from './ui/imagefx.js';
import { typewriter } from './ui/typewriter.js';
import { createAudio } from './audio/engine.js';
import { createMusic } from './audio/music.js';
import { createIntro } from './game/intro.js';
import { ITEMS, COMBOS } from './data/items.js';
import { PHRASES, ENDINGS } from './data/notebook.js';
import { newRun, tick, watch, addMatches, addItem, combine, variantFor, LOOP } from './logic/run.js';
import { newMeta, addClue, learn, seePhrase, addEnding, serialize, deserialize } from './logic/meta.js';
import { viewObject, doAction, useItemOn } from './logic/interact.js';
import { createInventory } from './ui/inventory.js';
import { createNotebook } from './ui/notebook.js';
import { createMenu } from './ui/menu.js';
import { TRAIN } from './data/train.js';
import { trainState, doorAt, doorUsable, trainNavDef, arrivalShot, frameSolve } from './logic/train.js';
import { TRAIN_OBJECTS, TRAIN_USES } from './data/train_objects.js';
import { createStory } from './game/story.js';
import { createDraw } from './ui/draw.js';
import { createScreens } from './ui/screens.js';
import { buildTrain, buildTravel } from './render/train.js';

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const deg = Math.PI / 180;
const store = {
  get(k, d) { try { const v = localStorage.getItem('uc_' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem('uc_' + k, JSON.stringify(v)); } catch (e) { /* sem gravação */ } },
};

async function boot() {
  try {
    const f = new FontFace('VT323', 'url(fonts/VT323-Regular.ttf)');
    document.fonts.add(f);
    await f.load();
  } catch (e) { /* fonte de recurso */ }
  const touch = matchMedia('(pointer: coarse)').matches;
  // o que fica entre tentativas: caderno, finais, definições, abertura vista, tutorial feito
  let raw = null;
  try { raw = localStorage.getItem('uc_meta'); } catch (e) { /* sem gravação */ }
  const meta = raw ? deserialize(raw) : newMeta();
  if (!raw && matchMedia('(prefers-reduced-motion: reduce)').matches) meta.settings.reduceMotion = true;
  const saveMeta = () => { try { localStorage.setItem('uc_meta', serialize(meta)); } catch (e) { /* sem gravação */ } };
  const settings = meta.settings;

  const canvas = document.getElementById('view');
  // look: L3 (produto) ou L1 (protótipo, ?look=L1). No L3 o jogo desenha à resolução do ecrã (DPR até 2); no
  // telemóvel a escala começa em 0,75 e adapta-se. ?aa=smaa|fxaa|nenhum escolhe o antialiasing.
  const qs = new URLSearchParams(location.search);
  const L3 = qs.get('look') !== 'L1';
  const telemovel = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 0 && Math.min(screen.width, screen.height) < 900);
  if (!L3) { CONFIG.look = 'L1'; CONFIG.internalPixels = 400 * 225; }
  else {
    CONFIG.escala = telemovel ? CONFIG.escalas[0] : 1;
    if (qs.has('aa')) CONFIG.aa = qs.get('aa');
    U.uFogHK.value.set(...CONFIG.l3.fogHK);
    U.uWetK.value = CONFIG.l3.wet;
  }
  const R = createRenderer(canvas, CONFIG);
  R.renderer.info.autoReset = false;
  const W = CONFIG.world;
  U.uAmbient.value.set(...W.ambient).multiplyScalar(L3 ? CONFIG.l3.ambientK : 1);
  U.uMoonDir.value.set(...W.moonDir).normalize();
  U.uMoonCol.value.set(...W.moon).multiplyScalar(L3 ? CONFIG.l3.moonK : 1);
  const FOG = L3 ? CONFIG.l3.fog : W.fog;
  U.uFogColor.value.set(...FOG);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(...FOG);
  const camera = new THREE.PerspectiveCamera(CONFIG.cam.fov, 16 / 9, 0.3, 120);

  const T = makeTextures();
  texturasEstacao(T, STATION); // P5: azulejo, erva seca, fachada suja, cartazes, fissuras, luz das portas (desenhados)
  if (L3) for (const t of [T.glow, T.beam, T.bars, T.glassLit]) if (t) { t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; } // L3: brilhos e grades suaves, sem quadrados
  const M = makeMaterials(T);
  const st = buildStation(scene, M, STATION);
  // L3: cones de luz dos candeeiros (o âmbar mais forte e mais largo), com cor por vértice a desvanecer para baixo
  const cones = [];
  if (L3) for (const L of STATION.lamps) {
    const am = L.tag === 'candeeiro', h = STATION.lampHeight - 0.15;
    const g = new THREE.CylinderGeometry(0.14, am ? 1.9 : 1.3, h, 18, 6, true);
    const p = g.attributes.position, base = am ? [0.3, 0.15, 0.045] : [0.06, 0.095, 0.085], col = [];
    for (let i = 0; i < p.count; i++) { const y = (p.getY(i) + h / 2) / h, k = Math.pow(y, 1.6) * 0.9 + 0.04; col.push(base[0] * k, base[1] * k, base[2] * k); }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    const cm = ps1Mat({ additive: true, unlit: true, color: 0xffffff, fogMode: 1 });
    const cone = new THREE.Mesh(g, cm);
    cone.position.set(L.x, h / 2, L.z); cone.renderOrder = 2;
    scene.add(cone); cones.push(cm);
  }
  const fog = makeFogLayers(scene, M);
  // ---------- comboio e paisagem da viagem ----------
  const TZ = STATION.track.z;
  const tr = buildTrain(M, TRAIN);
  tr.group.position.set(TRAIN.dockX, 0, TZ);
  scene.add(tr.group);
  const trv = buildTravel(M, TRAIN, TZ, STATION.track.bed);
  trv.group.visible = false;
  scene.add(trv.group);
  // L3: texturas fotográficas CC0 (assets/texturas, tools/pipeline/texturas.mjs) no lugar das geradas por código;
  // a mesma textura muda de imagem, por isso todos os materiais que a usam ficam com a nova
  const photo = (k, pasta = '') => new Promise((res) => {
    const im = new Image();
    im.onload = () => { const t = T[k]; t.image = im; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; res(); };
    im.onerror = () => res();
    im.src = 'assets/texturas/' + pasta + k + '.webp';
  });
  const GL = gltfLoader(R.renderer), glb = (n) => GL.loadAsync('assets/modelos/' + n + '.glb');
  const [lib, , isqGlb, jornGlb] = await Promise.all([loadActorLib(T, undefined, R.renderer), loadImageManifest(), glb('isqueiro'), glb('jornais_custodio'), ...(L3 ? ['concrete', 'wallExt', 'gravel', 'wood', 'roof'].map((k) => photo(k)) : [])]);

  const nuno = makeNuno(lib, M, isqGlb.scene);
  scene.add(nuno.root);
  const pShadow = makeShadow(M, 0.75);
  scene.add(pShadow);
  const soulA = makeSoul(lib, M, 'business');
  scene.add(soulA.root);
  const sShadow = makeShadow(M, 0.7);
  scene.add(sShadow);
  const HL = makeHomeless(lib, M, STATION, jornGlb.scene);
  scene.add(HL.a.root); // os jornais vão presos ao corpo

  // marcador do destino
  const mb = new Builder();
  mb.decal(M.glow, 0, 0.02, 0, 0.45, 0.45);
  const marker = mb.mesh();
  marker.visible = false;
  scene.add(marker);

  // ---------- objetos clicáveis: caixa invisível para o raio + brilho leve ----------
  const hitMat = new THREE.MeshBasicMaterial();
  // objetos do comboio sentados num banco: a caixa e o sítio onde o Nuno pára vêm do banco
  for (const o of TRAIN_OBJECTS) {
    if (!o.seat) continue;
    const s = tr.seats.find((q) => q.car === 3 && q.n === o.seat);
    o.hit = [s.x, 0.62, s.z, 0.55, 0.3, 0.45];
    o.stand = [s.x, s.z > 0 ? 0.25 : -0.25];
  }
  function makeClickable(o, parent) {
    const [x, y, z, w, h, d] = o.hit;
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat);
    box.position.set(x, y, z);
    box.visible = false;
    box.userData.obj = o;
    parent.add(box);
    const gm = cloneMat(M.hiGlow);
    const glow = quadMesh(gm, Math.min(1.4, Math.max(w, h) + 0.5), Math.min(1.4, Math.max(w, h) + 0.5));
    glow.position.set(x, y + 0.05, z + 0.2);
    glow.renderOrder = 5;
    parent.add(glow);
    const c = { o, box, glow, gm, k: 0, active: false };
    clickables.push(c);
    return c;
  }
  const clickables = [];
  for (const o of OBJECTS) makeClickable(o, scene);
  for (const o of TRAIN_OBJECTS) makeClickable({ ...o, train: true }, tr.group);
  let hitBoxes = [];

  // ---------- estado lógico ----------
  const grid = buildNav(STATION.nav, CONFIG.player.radius);
  const trainGrids = {
    locked: buildNav(trainNavDef(TRAIN, true), 0.22), open: buildNav(trainNavDef(TRAIN, false), 0.22),
    tunLocked: buildNav(trainNavDef(TRAIN, true, true), 0.22), tunOpen: buildNav(trainNavDef(TRAIN, false, true), 0.22),
  };
  const trainGrid = () => (game.tunnelDoors ? (game.run.flags.cabine_aberta ? trainGrids.tunOpen : trainGrids.tunLocked) : game.run.flags.cabine_aberta ? trainGrids.open : trainGrids.locked);
  const pLocal = createPlayer(0, 0); // posição dentro do comboio (coordenadas locais)
  const soulGrid = buildNav(STATION.nav, 0.2);
  const E = STATION.entrance;
  const player = createPlayer(E.x, E.z, Math.PI / 2);
  const lighter = createLighter(CONFIG.lighter.gas);
  const soul = createSoul(0, STATION.soulTest.x, STATION.soulTest.z);
  const rnd = rng(4413);
  const LL = STATION.lampLight;
  // L3: uma luz âmbar forte por cena (o candeeiro do banco do Custódio, de sódio); os outros candeeiros frios e fracos
  const lampDef = (l) => (!L3 ? LL : l.tag === 'candeeiro' ? STATION.lampAmber : STATION.lampCold);
  const lampLights = STATION.lamps.map((l) => ({ id: l.id, x: l.x, y: STATION.lampHeight - 0.1, z: l.z, range: lampDef(l).range, intensity: lampDef(l).intensity, color: lampDef(l).color, amber: L3 && l.tag === 'candeeiro', fault: l.fault, k: 1, prevK: 1 }));
  const interior = { ...STATION.interior, k: 1 };
  const signal = { ...STATION.signal, k: 1 };
  const roadLight = { ...STATION.roadLamp, k: 1 };
  const CL = CONFIG.lighter;
  const lighterLight = { x: 0, y: 0, z: 0, range: CL.range, intensity: CL.intensity, color: CL.color, k: 0 };
  // luz de cinema (luar) que acompanha o Nuno só durante a abertura
  const introLight = { x: 0, y: 0, z: 0, range: 9, intensity: 1.1, color: [0.55, 0.66, 0.78], k: 0 };
  const lights = [...lampLights, interior, signal, roadLight, lighterLight, introLight];
  const trainLights = tr.lights.map((l) => ({ ...l, x: 0, y: l.ly, z: 0, range: 6.5, intensity: 1.35, color: [0.85, 0.95, 0.88], k: 0 }));
  const passLight = { x: 0, y: 2.4, z: 0, range: 8, intensity: 1.8, color: [0.9, 0.92, 0.8], k: 0, lx: -999, side: 1 };
  // farol: luz que vai à frente do comboio e varre a plataforma antes de ele aparecer
  const headLight = { x: 0, y: 1.2, z: TZ - 1.5, range: 9, intensity: 2.4, color: [0.95, 0.97, 0.86], k: 0 };
  lights.push(...trainLights, passLight, headLight);
  for (const m of trv.tunnelNear) { m.uniforms.uClip = tr.clip.uClip; m.uniforms.uClipX = tr.clip.uClipX; }

  const hud = createHud(TXT, touch);
  const input = createInput(canvas, hud.els);
  const overlay = createOverlay(TXT, settings);
  const inventory = createInventory(TXT, ITEMS);
  const notebook = createNotebook(TXT, PHRASES, ENDINGS, () => meta, (id) => showClue(id));
  const menu = createMenu(TXT, settings, () => applySettings(), {
    recomecar: () => restartRun(),
    caderno: () => openNotebook(),
    menu: () => toTitle(),
  });
  const draw = createDraw(TXT, () => A.play('objetos/giz_risco', { vol: 0.5 }));
  const A = createAudio();
  const music = createMusic(A);
  const intro = createIntro(STATION);
  let dbg = null;

  const BD = STATION.building;
  const inBuilding = (x, z) => x > BD.x0 && x < BD.x1 && z > BD.z0 && z < BD.z1;
  A.occlusion((p) => inBuilding(p[0], p[2]) !== inBuilding(player.x, player.z));

  const game = {
    state: 'start', t: 0, dying: 0, fadeIn: 0, twitch: 0, scaredCd: 0, approachCd: 0, dogT: 12, stepT: 0,
    run: newRun(), useItem: null, pending: null, tutorial: null, wayBack: 0, thunderT: 90,
    aboard: false, trainPend: null, trainDist: 0, lastTravel: false, doorK: 0, passT: 3, creakT: 20, car: -1, wasStopped: true, doorMsgT: 0,
    frameW: 0, cineK: 0, cineEp: null, cineSkip: false, cineOn: false, cutK: 0, cutX0: 0, cutX1: 0, roofA: 1,
    tunnelDoors: false, outside: false, saimaoAt: null, testSoul: false, ts: null,
    grid, scene,
    camTarget: new THREE.Vector3(E.x, 0.8, E.z),
    aim: new THREE.Vector3(E.x, 0.8, E.z),
    portraitK: 0,
    camDist: CONFIG.cam.dist,
    reset() {
      player.x = E.x; player.z = E.z; player.facing = Math.PI / 2; setPath(player, null);
      lighter.gas = lighter.max; lighter.on = false;
      resetSoul(soul); placeSoul();
      game.run = newRun(); game.pending = null; setUse(null);
      game.aboard = false; game.trainPend = null;
      game.dying = 0; game.fadeIn = 1;
      game.camTarget.set(E.x, 0.8, E.z);
      game.testSoul = false;
      story.reset();
      prefetchLoop(1);
    },
    setPs1(on) { R.post.uDither.value = on ? 1 : 0; R.post.uGrade.value = on ? 1 : 0; CONFIG.snap = on ? 0.5 : 100; fitCamera(); },
    debugSoulNear() { game.testSoul = true; soul.x = player.x + 4; soul.z = player.z; soul.path = null; placeSoul(); },
    debugLoop(n) { game.run.loop = n; music.setStage(stageFor(n)); story.setLoop(n); prefetchLoop(n); },
    debugSkip(s) { for (const ev of tick(game.run, s)) onLoopEvent(ev); },
    debugItems() { for (const id of Object.keys(ITEMS)) addItem(game.run, id); },
    debugMatches() { addMatches(game.run, 4); },
    debugFacts() { learn(meta, PHRASES.flatMap((p) => p.needs), PHRASES); for (const p of PHRASES) seePhrase(meta, p.id); learn(meta, [], PHRASES); saveMeta(); },
    debugEnding(n) { endGame(n); },
  };
  // P7: gore no 3D (src/render/gore.js), com "Gore reduzido" lido das definições a cada momento
  const gore = createGore(scene, settings);
  const story = createStory({
    scene, lib, M, Tex: T, tr, st, STATION, TRAIN, TZ, game, player, pLocal, A, music, hud, TXT, CONFIG, rnd, camera, gore, trv, settings,
    HL, nuno, lighter, lights, lampLights, meta, overlay, draw,
    grids: { station: grid }, trainGrid, tsNow: () => game.ts || trainState(game.run, TRAIN),
    record: (id, entry, facts, frases) => record(id, entry, facts, frases),
    endGame: (n) => endGame(n), die: () => die(),
  });
  for (const o of story.dyn) makeClickable(o, tr.group);
  story.reset();
  // P4: o comboio novo (modelos e texturas fotográficas em assets/*/comboio/) carrega depois do título, sem atrasar o
  // arranque: o comboio só chega a meio da primeira volta. Até lá ficam as peças do train.js.
  const COMBOIO = ['bancos_napa', 'sanita', 'lavatorio', 'espelho', 'porta_rolos', 'alavanca', 'intercomunicador', 'farol_locomotiva', 'radio', 'mala', 'bagageiro', 'rolo_destino', 'apito', 'gancho', 'suporte_lanterna'];
  const comboioPronto = Promise.all([
    ...(L3 ? ['trainPaint', 'trainRoof', 'trainFloor', 'trainWall'].map((k) => photo(k, 'comboio/')) : []),
    Promise.all(COMBOIO.map((n) => GL.loadAsync('assets/modelos/comboio/' + n + '.glb').then((g) => [n, g.scene]).catch(() => [n, null]))),
  ]).then((r) => {
    const G = Object.fromEntries(r[r.length - 1].filter(([, s]) => s));
    const feito = decorarComboio(tr, G, TRAIN, M);
    tr.aoMudarVolta = (l) => bancosDaVolta(tr, l);
    bancosDaVolta(tr, game.run ? game.run.loop : 1);
    trocarLanterna(story.lantern, G.farol_locomotiva);
    return feito;
  });
  window.__comboioPronto = comboioPronto;
  // P5: os adereços da estação (assets/modelos/estacao/ e os do kit) carregam depois do título, como o comboio
  const ESTACAO = ['tv', 'secretaria', 'cadeira', 'cofre', 'telefone', 'arquivo', 'armario_sinalizacao', 'sinais_luminosos', 'arvore_seca', 'arvore_velha', 'vedacao_arame', 'beatas', 'luz_teto', 'mao_francesa', 'marco_km'];
  window.__estacaoPronta = Promise.all([
    ...(L3 ? [photo('tunelTijolo', 'comboio/')] : []),
    Promise.all(ESTACAO.map((n) => GL.loadAsync('assets/modelos/estacao/' + n + '.glb').then((g) => [n, g.scene]).catch(() => [n, null]))),
  ]).then((r) => {
    const feito = decorarEstacao(st, Object.fromEntries(r[r.length - 1].filter(([, s]) => s)), STATION, M, scene);
    if (R.renderer.compileAsync) R.renderer.compileAsync(scene, camera).catch(() => {});
    return feito;
  });
  // a Inês (gerada no Higgsfield) só entra na V3: carrega depois do título, fora do arranque
  window.__inesPronta = carregarActor(lib, 'ines', 'assets/modelos/comboio/ines_rig.glb', R.renderer).then(() => { story.trocarInes(); return true; }).catch(() => false);
  if (DEBUG) {
    const { createDebug } = await import('./ui/debug.js');
    dbg = createDebug(game);
    window.__uc = { game, player, pLocal, soul, lighter, toggleLighter, intro, A, music, overlay, CONFIG, meta, inventory, notebook, menu, story, tr, HL, hud, R, camera, scene, clickables, objWorld, T, M, // só ?debug=1: ferramentas de auditoria
      openId: (id) => { const c = clickables.find((q) => q.o.id === id); return c && openObject(c.o); },
      die: () => die(), gore, settings, trv,
      useId: (item, id) => { const c = clickables.find((q) => q.o.id === id); return c && useOn(item, c.o); },
      setUse: (id) => setUse(id),
      screenOf: (id) => { const c = clickables.find((q) => q.o.id === id); const v = c.box.getWorldPosition(new THREE.Vector3()).project(camera); const r = canvas.getBoundingClientRect(); return [r.left + (v.x + 1) / 2 * r.width, r.top + (1 - v.y) / 2 * r.height]; } };
  }

  function placeSoul() {
    soulA.root.position.set(soul.x, 0, soul.z);
    soulA.root.rotation.y = soul.facing;
    sShadow.position.set(soul.x, 0.012, soul.z);
  }
  placeSoul();

  function fitCamera() {
    R.resize(camera);
    const need = CONFIG.cam.minWidth / (2 * Math.tan((CONFIG.cam.fov * deg) / 2) * camera.aspect);
    const pk = Math.min(1, Math.max(0, (1.15 - camera.aspect) / 0.55)); // 0 paisagem … 1 retrato
    const PC = CONFIG.cam.portrait;
    game.portraitK = pk;
    game.camDist = Math.min(CONFIG.cam.maxDist + (PC.maxDist - CONFIG.cam.maxDist) * pk, Math.max(CONFIG.cam.dist, need));
    const amb = 1 + (PC.ambient - 1) * pk;
    const ak = amb * (L3 ? CONFIG.l3.ambientK : 1);
    U.uAmbient.value.set(W.ambient[0] * ak, W.ambient[1] * ak, W.ambient[2] * ak);
    R.post.uVig.value = 0.55 - 0.25 * pk;
    U.uFogNear.value = game.camDist - 1.5;
    U.uFogFar.value = game.camDist + 14 + PC.fog * pk;
  }
  fitCamera();
  window.addEventListener('resize', fitCamera);
  window.addEventListener('orientationchange', () => setTimeout(fitCamera, 200));

  // ---------- som ambiente ----------
  const amb = {};
  let ambTok = 0;
  // um grupo de sons por fotograma: arrancar tudo no clique de Entrar fazia um pico (auditoria D04)
  function startAmbience() {
    const tok = ++ambTok;
    const steps = [
      () => { amb.wind = A.loop('ambiente/vento_loop', { bus: 'amb', vol: 0.55, fadeIn: 2 }); },
      () => { amb.lamps = lampLights.map((l) => A.loop('ambiente/candeeiro_zumbido_loop', { bus: 'amb', pos: [l.x, l.y, l.z], vol: 0.5, ref: 1.4, roll: 1.4 })); },
      () => { amb.clock = A.loop('ambiente/relogio_estacao_tique_loop', { bus: 'amb', pos: [5.5, 2.45, -3.95], vol: 0.55, ref: 1.2, roll: 1.6 }); },
      () => {
        amb.heartSlow = A.loop('sobrenatural/coracao_lento_loop', { bus: 'sfx', vol: 0 });
        amb.heartFast = A.loop('sobrenatural/coracao_rapido_loop', { bus: 'sfx', vol: 0 });
        amb.whisper = A.loop('sobrenatural/sussurros_almas_loop', { bus: 'sfx', vol: 0 }); // por último: o fotograma usa os três
      },
    ];
    let i = 0;
    const next = () => { if (tok !== ambTok) return; steps[i++](); if (i < steps.length) setTimeout(next, 40); };
    setTimeout(next, 40);
  }
  function stopAmbience() { ambTok++; for (const k in amb) { const v = amb[k]; if (Array.isArray(v)) v.forEach((h) => h && h.stop(0.5)); else if (v) v.stop(0.5); delete amb[k]; } }

  // ---------- estados ----------
  const start = document.getElementById('start');
  const letter = document.getElementById('letterbox');
  const cap = document.getElementById('caption');
  const skipBtn = document.getElementById('btnSkip');
  document.getElementById('stTitle').textContent = TXT.title;
  const screens = createScreens(TXT, settings, ENDINGS);
  document.getElementById('stPhase').textContent = TXT.phase;
  const enter = document.getElementById('stEnter');
  skipBtn.textContent = TXT.skip;
  hud.setVisible(false);

  let runLoop = null, breath = null, capTw = null, capIdx = 0;
  function beginIntro() {
    game.state = 'intro';
    intro.reset();
    capIdx = 0;
    hud.setVisible(false);
    letter.classList.add('on');
    cap.classList.remove('on');
    skipBtn.hidden = !(meta.introSeen || DEBUG);
    document.body.classList.add('cine');
    lighter.on = false;
    setPath(player, null);
    music.setStage('abertura_corrida');
    runLoop = A.loop('passos/corrida_terra_loop', { bus: 'sfx', vol: 0.75, fadeIn: 0.5 });
    breath = A.loop('corpo/respiracao_corrida_loop', { bus: 'sfx', vol: 0.5, fadeIn: 1 });
    game.fadeIn = 1;
  }
  function endIntro() {
    meta.introSeen = true; saveMeta();
    document.body.classList.remove('cine');
    game.state = 'play';
    letter.classList.remove('on');
    cap.classList.remove('on');
    if (capTw) capTw.cancel();
    skipBtn.hidden = true;
    if (runLoop) runLoop.stop(0.8);
    if (breath) breath.stop(3);
    player.x = E.x; player.z = E.z; player.facing = Math.PI / 2;
    game.camTarget.set(E.x, 0.8, E.z);
    fitCamera();
    hud.setVisible(true);
    music.setStage(stageFor(game.run.loop));
    if (!meta.tutorialDone) setTimeout(() => startTutorial(), 900);
  }
  // aviso de conteúdo (o primeiro clique também liga o som) → título
  let audioReady = false;
  document.getElementById('wsOk').addEventListener('click', async () => {
    if (audioReady) return;
    audioReady = true;
    await A.start();
    applySettings();
    A.resume();
    await music.init().catch(() => {});
    A.preload(['passos/terra', 'passos/betao', 'objetos/isqueiro_acender', 'ambiente/caes_ao_longe', 'sobrenatural/alma_aproxima']);
    screens.warn.classList.add('off');
    music.setStage('menu');
    screens.showTitle(meta);
  });
  function startGame() {
    if (game.state !== 'start') return;
    game.state = 'loading';
    screens.hideTitle();
    game.reset();
    startAmbience();
    // D01: a estação por trás do título escurece ao mesmo tempo que o título desvanece; a abertura nasce do preto
    game.fadeIn = 0; game.fadeOutK = 0; game.afterFade = beginIntro; // (o reset põe o preto de uma vez: aqui desce devagar)
  }
  document.getElementById('stContinue').addEventListener('click', (e) => { e.currentTarget.blur(); startGame(); });
  enter.addEventListener('click', async () => {
    enter.blur();
    if (game.state !== 'start') return;
    const progress = meta.introSeen || Object.keys(meta.clues).length > 0 || meta.endings.length > 0;
    if (progress && !(await screens.ask())) return;
    if (progress) { const keep = meta.settings; Object.assign(meta, newMeta(), { settings: keep }); saveMeta(); }
    startGame();
  });
  document.getElementById('stSettings').addEventListener('click', () => { if (game.state === 'start') menu.show(true, true); });
  document.getElementById('stCredits').addEventListener('click', async () => { if (game.state === 'start') await screens.showCredits(); });
  skipBtn.addEventListener('click', () => { if (game.state === 'intro') intro.done = true; else if (game.cineOn) game.cineSkip = true; });
  window.addEventListener('keydown', (e) => {
    const skipKey = ['Escape', 'Enter', 'Space', 'NumpadEnter'].includes(e.code);
    if (game.state === 'intro' && !skipBtn.hidden && skipKey) { e.preventDefault(); intro.done = true; }
    else if (game.state === 'play' && game.cineOn && skipKey && !e.repeat) { e.preventDefault(); game.cineSkip = true; }
  });
  hud.els.btn.addEventListener('pointerdown', (e) => { e.preventDefault(); input.toggleLighter = true; });
  const busy = () => overlay.open || inventory.open || notebook.open || menu.open || draw.open;
  document.getElementById('btnInv').addEventListener('click', () => { if (!busy()) openInventory(); });
  document.getElementById('btnNotebook').addEventListener('click', () => { if (!busy()) openNotebook(); });
  document.getElementById('btnPause').addEventListener('click', () => { if (!busy() && game.state === 'play') menu.show(); });
  for (const [k, id] of [['invBtn', 'btnInv'], ['nbBtn', 'btnNotebook'], ['pauseBtn', 'btnPause']]) document.getElementById(id).setAttribute('aria-label', TXT[k]);
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.repeat || game.state !== 'play' || busy() || hud.helpOpen) return;
    if (e.code === 'Escape') { if (game.useItem) setUse(null); else menu.show(); }
    else if (e.code === 'KeyI' || e.code === 'Tab') { e.preventDefault(); openInventory(); }
    else if (e.code === 'KeyC') openNotebook();
    else if (e.code === 'KeyE') examineNearest(); // sem rato: examinar o que está mais perto
  });
  function examineNearest() {
    let best = null, bd = 2.4;
    for (const c of clickables) {
      if (!c.active) continue;
      const w = objWorld(c.o), d = Math.hypot(player.x - w[0], player.z - w[2]);
      if (d < bd) { bd = d; best = c.o; }
    }
    if (best) openObject(best); else hud.say(TXT.nothingNear, 1.6);
  }
  canvas.addEventListener('contextmenu', () => setUse(null));
  document.addEventListener('visibilitychange', () => A.resume());

  // ---------- tutorial: 3 dicas, uma de cada vez ----------
  const tips = touch ? TXT.tutorialTouch : TXT.tutorialDesk;
  function startTutorial() { game.tutorial = { step: 0, from: { x: player.x, z: player.z }, tip: hud.tip(tips[0]), wait: 0 }; }
  function tutorialDone(step) {
    const tu = game.tutorial;
    if (!tu || tu.step !== step || tu.wait > 0) return;
    tu.tip.close();
    if (step >= 2) { game.tutorial = null; meta.tutorialDone = true; saveMeta(); return; }
    tu.wait = 1.4;
  }
  hud.els.tip.addEventListener('pointerdown', () => { if (game.tutorial) tutorialDone(game.tutorial.step); });

  // ---------- interação ----------
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const hit = new THREE.Vector3();
  function ndc(cx, cy) {
    const r = canvas.getBoundingClientRect();
    return new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
  }
  function pickObject(cx, cy) {
    ray.setFromCamera(ndc(cx, cy), camera);
    tr.group.updateMatrixWorld(true);
    const h = ray.intersectObjects(hitBoxes, false)[0];
    return h ? h.object.userData.obj : null;
  }
  function screenToGround(cx, cy) {
    ray.setFromCamera(ndc(cx, cy), camera);
    return ray.ray.intersectPlane(ground, hit) ? hit.clone() : null;
  }
  const useChip = document.getElementById('useChip');
  function setUse(id) {
    game.useItem = id;
    useChip.classList.toggle('on', !!id);
    if (id) useChip.textContent = (touch || input.touchUsed ? TXT.usingTouch : TXT.using).replace('{x}', ITEMS[id].nome);
  }
  // no telemóvel (e também com o rato): arrastar o aviso "Usar: ..." até ao objeto
  {
    let drag = null;
    useChip.addEventListener('pointerdown', (e) => {
      if (!game.useItem) return;
      e.preventDefault();
      useChip.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, moved: false };
      useChip.classList.add('drag');
    });
    useChip.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
      if (Math.hypot(dx, dy) > 6) drag.moved = true;
      useChip.style.transform = `translate(calc(-50% + ${dx}px), ${dy}px)`;
      input.hover = { x: e.clientX, y: e.clientY }; // o objeto por baixo do dedo brilha
    });
    const end = (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      useChip.classList.remove('drag');
      useChip.style.transform = '';
      if (drag.moved && e.type === 'pointerup') {
        const o = pickObject(e.clientX, e.clientY);
        if (o) input.clicks.push({ x: e.clientX, y: e.clientY }); // o mesmo caminho de um clique: vai até lá e usa
        else hud.say(TXT.notHere, 1.4);
      }
      drag = null;
    };
    useChip.addEventListener('pointerup', end);
    useChip.addEventListener('pointercancel', end);
  }
  // caderno: pista + factos + frases vistas
  function record(id, entry, facts, frases) {
    addClue(meta, id, entry);
    for (const p of frases || []) seePhrase(meta, p);
    const gained = learn(meta, facts || [], PHRASES);
    if (gained.length) setTimeout(() => hud.say(TXT.phraseGained, 2.4), 400);
    saveMeta();
  }
  // posição de um objeto no mundo (os do comboio estão em coordenadas locais)
  function objWorld(o) { return o.train ? [tr.group.position.x + o.hit[0], o.hit[1], TZ + o.hit[2]] : [o.hit[0], o.hit[1], o.hit[2]]; }
  function objCtx(o) { const p = objWorld(o); return { facts: meta.facts, lit: story.personalLight(p[0], p[2], 3.2), cond: story.cond, ready: story.ready }; }
  async function openObject(o) {
    game.pending = null;
    setPath(player, null); setPath(pLocal, null);
    const P = objWorld(o);
    if (game.aboard) pLocal.facing = Math.atan2(o.hit[0] - pLocal.x, o.hit[2] - pLocal.z);
    else player.facing = Math.atan2(o.hit[0] - player.x, o.hit[2] - player.z);
    if (game.useItem) { const it = game.useItem; setUse(null); return useOn(it, o); }
    if (/jornal|custodio|caixote|horario|calendario/.test(o.id)) A.play('objetos/jornal', { pos: P, vol: 0.6 });
    if (o.id === 'gaveta') A.play('objetos/gaveta_abrir', { pos: P });
    if (o.id === 'tv') A.play('objetos/tv_ligar', { pos: P });
    const phone = o.id === 'telefone' && game.run.loop === 3 && !game.run.flags.telefone_atendido;
    if (phone) { A.play('objetos/telefone_atender', { pos: P }); game.run.flags.telefone_atendido = true; }
    tutorialDone(2);
    let ctx = objCtx(o);
    const base = o.dyn ? story.dynObject(o, ctx.lit) : o;
    let v = viewObject(base, game.run, ctx);
    record(o.id, { img: v.img, text: v.text, more: v.more, loop: game.run.loop }, v.facts, v.frases);
    if (v.effect) await story.effect(v.effect, o, {});
    if (v.shock) A.play('sobrenatural/impacto_imagem_choque', { vary: false });
    for (;;) {
      const r = await overlay.show({ img: v.img, text: v.text, more: v.more, actions: v.actions, shock: v.shock, minTime: v.shock ? 1.5 : 0 });
      if (!r || !r.action) break;
      const a = v.actions.find((x) => x.id === r.action);
      if (a.cost && game.run.matches < a.cost) { A.play('objetos/fosforo_falha', { vol: 0.8 }); hud.say(TXT.noMatches, 2.4); break; }
      let code;
      if (a.input) {
        const n = a.input.digits || a.input.letters;
        code = await overlay.code({ img: v.img, text: v.text, onTurn: () => A.play(a.input.letters ? 'objetos/alavanca' : 'objetos/cofre_rodar', { pos: P, vol: 0.35 }) }, n, !!a.input.letters);
        if (code === null) continue; // cancelou: não gasta nada
      }
      ctx = objCtx(o);
      const res = doAction(base, a.id, game.run, code, ctx);
      if (!res.ok) break;
      if (a.cost) A.play('objetos/fosforo_riscar', { pos: [player.x, 1.2, player.z], vol: 0.8 });
      if (a.sound && !res.failed) A.play(a.sound, { pos: P });
      if (res.gave) hud.say(TXT.gotItem.replace('{x}', ITEMS[res.gave].nome), 2);
      const extra = res.effect && !res.failed ? await story.effect(res.effect, o, res) : null;
      if ((extra && extra.close) || game.state !== 'play') break;
      v = viewObject(base, game.run, objCtx(o));
      v = { ...v, text: (extra && extra.text) || res.text || v.text, img: (extra && extra.img) || v.img, shock: false };
    }
    if (o.id === 'gaveta') A.play('objetos/gaveta_fechar', { pos: P });
    if (o.id === 'tv') A.play('objetos/tv_desligar', { pos: P });
    if (phone) A.play('objetos/telefone_pousar', { pos: P });
  }
  const USES = [...TRAIN_USES]; // usar itens em objetos (estação e comboio)
  async function useOn(item, o) {
    const res = useItemOn(item, o, game.run, USES, objCtx(o));
    if (!res.ok) { if (res.reason === 'sem_fosforos') { A.play('objetos/fosforo_falha', { vol: 0.8 }); hud.say(TXT.noMatches, 2.4); } else hud.say(TXT.notHere, 1.8); return; }
    if (res.free) { await overlay.show({ img: o.img || null, text: res.text }); return; }
    A.play('objetos/fosforo_riscar', { pos: [player.x, 1.2, player.z], vol: 0.8 });
    const extra = res.effect ? await story.effect(res.effect, o, res) : null;
    const text = (extra && extra.text) || res.text;
    if (text && game.state === 'play') await overlay.show({ img: (extra && extra.img) || o.img || null, text });
  }
  async function openInventory() {
    if (game.state !== 'play') return;
    A.play('corpo/roupa_movimento', { vol: 0.5 });
    const r = await inventory.show(game.run.inv);
    if (!r) return;
    if (r.use) { setUse(r.use); return; }
    if (r.examine) {
      const it = ITEMS[r.examine];
      if (r.examine === 'livro_servico') A.play('objetos/livro_de_servico', { vol: 0.7 });
      else A.play('objetos/papel_apanhar', { vol: 0.5 });
      record('item_' + r.examine, { img: it.img, text: it.nome + '. ' + it.texto, more: it.more, loop: game.run.loop }, it.facts, it.frases);
      if (it.img) await overlay.show({ img: it.img, text: it.texto, more: it.more });
      else hud.say(it.texto, 2.6);
      return;
    }
    if (r.combine) {
      const res = combine(game.run, r.combine[0], r.combine[1], COMBOS);
      hud.say(res ? (res.done || TXT.gotItem.replace('{x}', ITEMS[res.give].nome)) : TXT.noCombo, 2);
    }
  }
  async function openNotebook(tab) {
    A.play('objetos/papel_apanhar', { vol: 0.4 });
    await notebook.show(tab);
  }
  function showClue(id) {
    const c = meta.clues[id];
    if (c && c.img) overlay.show({ img: c.img, text: c.text, more: c.more });
  }
  const stageFor = (l) => (l <= 2 ? 'estacao_voltas_1_2' : l <= 4 ? 'voltas_3_4' : 'voltas_5_6_e_tunel');
  const TRAIN_POS = [0, 1.6, STATION.track.z];
  function onLoopEvent(ev) {
    if (ev.type === 'chegada') A.play('comboio/chegada_e_paragem', { pos: TRAIN_POS, ref: 9, roll: 0.5 });
    else if (ev.type === 'portas_abrem') A.play('comboio/portas_abrir', { pos: TRAIN_POS, ref: 7, roll: 0.6 });
    else if (ev.type === 'portas_fecham') A.play('comboio/portas_fechar', { pos: TRAIN_POS, ref: 7, roll: 0.6 });
    else if (ev.type === 'partida') A.play('comboio/partida', { pos: TRAIN_POS, ref: 9, roll: 0.5 });
    else if (ev.type === 'volta') {
      setTimeout(() => A.play('objetos/caixa_fosforos', { vol: 0.8 }), 1200);
      hud.say(TXT.newLoop.replace('{n}', ev.loop), 2);
      music.setStage(stageFor(ev.loop));
      prefetchLoop(ev.loop);
    } else if (ev.type === 'fim_v6') endGame(1);
    story.onLoopEvent(ev);
  }
  // imagens que podem aparecer nesta volta (objetos com a variante da volta e itens): só os bytes, em segundo plano
  function prefetchLoop(loop) {
    const idle = window.requestIdleCallback || ((f) => setTimeout(f, 200));
    idle(() => prefetchLoopNow(loop)); // fora do fotograma da mudança de volta
  }
  function prefetchLoopNow(loop) {
    const ids = new Set(), seen = new WeakSet();
    const scan = (x, d) => {
      if (typeof x === 'string') { if (/^(img|ret)_[a-z0-9_]+$/.test(x)) ids.add(x); return; }
      if (!x || typeof x !== 'object' || d > 6 || seen.has(x) || x.isObject3D) return;
      seen.add(x);
      for (const k in x) if (k !== 'v') scan(x[k], d + 1);
    };
    for (const c of clickables) scan(variantFor(c.o, loop, story.ready), 0);
    scan(ITEMS, 0);
    prefetchImages([...ids]);
  }
  // Final (versão da fase 2: imagem + texto; os ecrãs de final completos vêm na fase 5)
  async function endGame(n) {
    if (game.state !== 'play') return;
    game.state = 'ending';
    lighter.on = false;
    music.final(n === 4 ? 'alvorada' : 'desfazer');
    addEnding(meta, n); saveMeta();
    hud.setVisible(false);
    document.body.classList.add('cine');
    if (overlay.open) overlay.close();
    stopAmbience();
    const slides = TXT.endingSlides[n].map((s) => ({ ...s, text: [...s.text] }));
    if (n === 3 && game.run.flags.ines_tunel) slides.push({ text: [TXT.endingInes] });
    const choice = await screens.showEnding(n, { slides, found: meta.endings });
    toTitle();
    if (choice === 'creditos') await screens.showCredits();
  }
  function toTitle() {
    game.state = 'start';
    hud.setVisible(false);
    document.body.classList.add('cine');
    if (game.tutorial) { game.tutorial.tip.close(); game.tutorial = null; }
    game.reset();
    stopAmbience();
    music.setStage('menu');
    screens.showTitle(meta);
  }
  function restartRun() { gore.limpar(); game.arrasto = null; game.reset(); beginIntro(); }
  function applySettings() {
    A.setVolume(settings.volume); A.setMuted(settings.muted);
    document.documentElement.style.setProperty('--ts', settings.textSize);
    document.body.classList.toggle('rm', settings.reduceMotion);
    saveMeta();
  }
  function surface(x, z) { return x < STATION.platform.x0 - 0.2 || z < -4.25 && !inBuilding(x, z) ? 'terra' : 'betao'; }

  // ---------- comboio: entrar, sair, mover ----------
  const hit2 = new THREE.Vector3(), hit3 = new THREE.Vector3();
  function nearestDoor(lx, maxD = 99) {
    let best = null, bd = maxD;
    for (const d of TRAIN.doors) {
      if (!doorUsable(TRAIN, d, STATION.platform.x0, STATION.platform.x1)) continue;
      const dd = Math.abs(lx - d);
      if (dd < bd) { bd = dd; best = d; }
    }
    return best;
  }
  function syncAboard() {
    player.x = tr.group.position.x + pLocal.x; player.z = TZ + pLocal.z;
    player.facing = pLocal.facing; player.speed = pLocal.speed; player.moving = pLocal.moving;
  }
  function boardTrain(d) {
    game.aboard = true; game.trainPend = null; game.car = -1;
    pLocal.x = d; pLocal.z = -TRAIN.width / 2 + 0.4; pLocal.facing = 0;
    setPath(pLocal, null); setPath(player, null);
    syncAboard();
    A.play('passos/metal', { pos: [player.x, 0.2, player.z], vol: 0.7 });
  }
  function leaveTrain(d) {
    game.aboard = false; game.trainPend = null;
    player.x = TRAIN.dockX + d; player.z = STATION.platform.z1 - 0.35; player.facing = Math.PI;
    setPath(player, null); setPath(pLocal, null);
    A.play('passos/betao', { pos: [player.x, 0.1, player.z], vol: 0.7 });
  }
  function musicFor(ts) {
    const l = game.run.loop;
    if (game.aboard && ts.travel) return l >= 5 || ts.inTunnel ? 'voltas_5_6_e_tunel' : l >= 3 ? 'voltas_3_4' : 'comboio_em_viagem';
    return stageFor(l);
  }
  function updateTrain(dt, ts, t) {
    const tx = ts.travel ? TRAIN.travelX : ts.x;
    const changed = ts.travel !== game.lastTravel;
    game.lastTravel = ts.travel;
    tr.group.position.x = tx;
    if (game.aboard) {
      syncAboard();
      if (changed) { game.fadeIn = 1; game.camTarget.set(player.x, 0.8, player.z); } // estação ↔ viagem: já está a preto (fade de saída, D02)
    }
    // portas (só abrem as que dão para a plataforma)
    game.doorK += ((ts.doorsOpen || game.tunnelDoors ? 1 : 0) - game.doorK) * Math.min(1, dt * 3);
    for (const d of tr.doors) {
      const usable = game.tunnelDoors || doorUsable(TRAIN, d.x, STATION.platform.x0, STATION.platform.x1);
      for (const m of d.leaves) m.position.x = m.userData.base + m.userData.s * (usable ? game.doorK : 0) * (TRAIN.doorW / 2 - 0.05);
    }
    // viagem: a paisagem passa; túnel
    trv.group.visible = ts.travel && game.aboard;
    if (ts.travel) {
      game.trainDist += ts.speed * dt;
      trv.via.position.x = -(game.trainDist % 0.6);
      trv.poles.forEach((p, i) => { p.position.x = ((((i * 50 - game.trainDist) % 300) + 300) % 300) - 120; });
      trv.tunnel.visible = ts.inTunnel;
      if (ts.inTunnel) { const into = ts.travelT - TRAIN.tunnel.start; trv.tunnel.position.x = into < 3 ? 70 * (1 - into / 3) : 0; }
      if (game.aboard && ts.stopped && !game.wasStopped) A.play('comboio/travagem_interior', { vol: 0.9 });
      if (game.aboard) {
        game.creakT -= dt;
        if (game.creakT <= 0) { game.creakT = 14 + rnd() * 18; A.play('comboio/rangido_metal', { pos: [player.x + (rnd() - 0.5) * 8, 1.5, player.z], vol: 0.6 }); }
      }
    } else game.trainDist = 0;
    game.wasStopped = ts.stopped;
    // luzes interiores
    const lk = story.trainLight(ts, t);
    for (const L of trainLights) { L.x = tx + L.lx; L.z = TZ + L.lz; L.k = lk; }
    headLight.x = tx + tr.length + 6; headLight.k = ts.travel && !game.aboard ? 0 : 1;
    const pk = game.doorK * lk;
    M.doorPool.uniforms.uColor.value.setRGB(0.66 * pk, 0.78 * pk, 0.65 * pk);
    for (const d of tr.doors) d.pool.visible = pk > 0.02 && doorUsable(TRAIN, d.x, STATION.platform.x0, STATION.platform.x1);
    // vidros: de fora vê-se a luz de dentro; de dentro, a noite
    for (const g of tr.glassMats) {
      if (game.aboard) g.uniforms.uEmissive.value.setRGB(0.024, 0.03, 0.027);
      else g.uniforms.uEmissive.value.setRGB(0.024 + 0.3 * lk, 0.03 + 0.36 * lk, 0.027 + 0.3 * lk);
    }
    M.tube.uniforms.uEmissive.value.setScalar(0.04 + 0.81 * lk);
    // faixas de luz a passar pelas janelas (candeeiros lá fora; no túnel, luzes de serviço)
    if (ts.travel && ts.speed > 4 && game.aboard) {
      game.passT -= dt;
      if (game.passT <= 0 && passLight.lx < -25) {
        passLight.lx = tr.length + 25; passLight.side = -passLight.side;
        passLight.color = ts.inTunnel ? [0.95, 0.6, 0.28] : [0.9, 0.92, 0.8];
        game.passT = ts.inTunnel ? 1.1 : 4 + rnd() * 6;
      }
      passLight.lx -= (ts.speed + 6) * dt;
    } else passLight.lx = -999;
    passLight.k = passLight.lx > -25 ? 1 : 0;
    passLight.x = tx + passLight.lx; passLight.z = TZ + passLight.side * 3.4;
    // som de andamento a bordo
    if (game.aboard && ts.speed > 0.5) {
      if (!amb.rail && A.ready) amb.rail = A.loop('comboio/interior_em_andamento_loop', { vol: 0 });
      if (amb.rail) amb.rail.set({ vol: 0.25 + 0.6 * Math.min(1, ts.speed / TRAIN.speed) });
    } else if (amb.rail) amb.rail.set({ vol: 0 });
  }

  // ---------- morte ----------
  async function die() {
    game.state = 'dying';
    game.dying = 1.6; // P7: o gore acontece primeiro (1,1 s); depois o rasgão e o corte seco para a imagem
    lighter.on = false;
    A.play('sobrenatural/toque_da_alma_morte', { vary: false });
    // P7: jato de sangue do pescoço, salpicos na câmara, o corpo arrastado para o escuro (rasto e poça a crescer); no
    // pico, corte seco para img_morte. Com gore reduzido: sem jato nem salpicos, pouco sangue escuro, câmara a recuar.
    const fy = game.aboard ? (game.outside ? STATION.track.bed + 0.13 : TRAIN.floor) : 0;
    const pesc = (nuno.bones.neck || nuno.bones.Head).getWorldPosition(new THREE.Vector3());
    gore.jato(pesc, new THREE.Vector3(Math.sin(player.facing) * 0.4, 1, Math.cos(player.facing) * 0.4), 0.9, fy);
    setTimeout(() => gore.salpicos(), 380);
    nuno.play('Morte', 0.12, { once: true });
    game.arrasto = { x: player.x, z: player.z, y: fy, t: 0, px: player.x, pz: player.z, dx: -Math.sin(player.facing), dz: -Math.cos(player.facing) };
    setTimeout(async () => {
      music.shock();
      await overlay.show({ img: 'img_morte', text: TXT.touched, shock: true, minTime: 2 });
      restartRun();
    }, 1600);
  }

  // ---------- ciclo ----------
  const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
  const camOff = new THREE.Vector3(), camLook = new THREE.Vector3();
  let last = performance.now(), markT = 0, hoverObj = null;

  // L3 no telemóvel: escala adaptativa. Média dos fotogramas a cada 2 s: duas médias seguidas acima de 20 ms descem
  // um degrau de CONFIG.escalas (até 0,75); abaixo de 12 ms sobe ao fim de 6 s (até 1). No computador fica em 1.
  const res = { acc: 0, n: 0, t0: 0, bad: 0, good: 0 };
  function adaptRes(ms, now) {
    if (!L3 || !telemovel || document.hidden || ms > 250) return;
    res.acc += ms; res.n++;
    if (now - res.t0 < 2000) return;
    const avg = res.acc / res.n, steps = CONFIG.escalas, i = steps.indexOf(CONFIG.escala);
    res.acc = 0; res.n = 0; res.t0 = now;
    if (avg > 20) { res.good = 0; if (++res.bad >= 2 && i > 0) { CONFIG.escala = steps[i - 1]; res.bad = 0; fitCamera(); } }
    else if (avg < 12) { res.bad = 0; if (++res.good >= 3 && i >= 0 && i < steps.length - 1) { CONFIG.escala = steps[i + 1]; res.good = 0; fitCamera(); } }
    else { res.bad = 0; res.good = 0; }
  }
  let anisoT = -1e9;
  function frame(now) {
    adaptRes(now - last, now);
    // L3: filtragem anisotrópica máxima nas texturas novas (o mundo muda por volta), a cada 2 s
    if (L3 && now - anisoT > 2000) { anisoT = now; anisotropia(scene, R.renderer); }
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.t += dt;
    const t = game.t;
    const flags = dbg ? dbg.flags : {};
    const paused = overlay.open || hud.helpOpen || inventory.open || notebook.open || menu.open || draw.open;
    const ts = trainState(game.run, TRAIN);
    game.ts = ts;
    if (game.doorMsgT > 0) game.doorMsgT -= dt;

    for (const l of lampLights) {
      l.prevK = l.k;
      l.k = flags.lampsOff ? 0 : lampFlicker(l.id, l.fault, t);
    }
    interior.k = lampFlicker(interior.id, interior.fault, t);
    roadLight.k = lampFlicker(roadLight.id, roadLight.fault, t);

    let walkSpeed = 0, run = false;
    if (game.state === 'intro') {
      const s = intro.update(dt, camera.aspect);
      player.x = s.x; player.z = s.z; player.facing = s.facing;
      introLight.k = 1 - s.blend;
      introLight.x = s.light[0]; introLight.y = s.light[1]; introLight.z = s.light[2]; introLight.intensity = s.light[3];
      walkSpeed = s.speed; run = s.speed > 2.6;
      // legendas
      while (capIdx < intro.captions.length && intro.t >= intro.captions[capIdx][0]) {
        cap.classList.add('on');
        if (capTw) capTw.cancel();
        capTw = typewriter(cap, TXT.intro[intro.captions[capIdx][1]], 40);
        capIdx++;
      }
      if (intro.t > 15.5) cap.classList.remove('on');
      if (Math.abs(intro.t - 3) < dt || Math.abs(intro.t - 12) < dt) A.play('ambiente/caes_ao_longe', { bus: 'amb', pos: [s.x - 30, 1, s.z - 25], vol: 0.8, ref: 6 });
      // câmara de cinema, a passar para a câmara de jogo no fim
      gameplayCamera(dt, true);
      camera.position.lerpVectors(s.cam, camera.position, s.blend);
      camLook.lerpVectors(s.look, game.aim, s.blend);
      camera.lookAt(camLook);
      const base = { near: game.camDist - 1.5, far: game.camDist + 14 + CONFIG.cam.portrait.fog * game.portraitK };
      U.uFogNear.value = base.near + s.fogOpen * 14;
      U.uFogFar.value = base.far + s.fogOpen * 32;
      if (intro.done) endIntro();
    } else if (game.state === 'play' && !paused) {
      introLight.k = 0;
      // isqueiro
      if (input.toggleLighter) {
        input.toggleLighter = false;
        const was = lighter.on;
        toggleLighter(lighter);
        if (!was && !lighter.on) hud.say(TXT.noGas, 2);
        if (lighter.on) { A.play('objetos/isqueiro_acender', { pos: [player.x, 1.1, player.z] }); tutorialDone(1); }
      }
      // cliques: objeto primeiro, depois chão
      while (input.clicks.length) {
        const c = input.clicks.shift();
        const o = pickObject(c.x, c.y);
        let tx, tz;
        game.trainPend = null;
        if (o) { game.pending = o; [tx, tz] = o.stand; }
        else {
          game.pending = null;
          if (game.useItem) setUse(null);
          const g = screenToGround(c.x, c.y);
          if (!g) continue;
          tx = g.x; tz = g.z;
          let lx = g.x - tr.group.position.x, lz = g.z - TZ;
          let onTrain = lx > -0.5 && lx < tr.length + 0.5 && Math.abs(lz) < TRAIN.width / 2 + 0.3;
          if (!game.aboard) { // de fora, clicar no comboio (tejadilho ou parede) também conta
            const gx = tr.group.position.x;
            const box = new THREE.Box3(new THREE.Vector3(gx - 0.5, -0.6, TZ - TRAIN.width / 2), new THREE.Vector3(gx + tr.length + 0.5, 3.6, TZ + TRAIN.width / 2));
            ray.setFromCamera(ndc(c.x, c.y), camera);
            if (ray.ray.intersectBox(box, hit2)) { onTrain = true; lx = hit2.x - gx; }
          }
          if (game.aboard && !onTrain) {
            const d = nearestDoor(lx);
            if (d === null || !ts.doorsOpen) { hud.say(TXT.doorsClosed, 1.6); continue; }
            tx = d; tz = -TRAIN.width / 2 + 0.35; game.trainPend = { exit: d };
          } else if (!game.aboard && onTrain) {
            const d = nearestDoor(lx);
            if (d === null || !ts.doorsOpen || !ts.stopped) continue;
            tx = TRAIN.dockX + d; tz = STATION.platform.z1 - 0.25; game.trainPend = { board: d };
          } else if (game.aboard) { tx = lx; tz = lz; }
        }
        const P = game.aboard ? pLocal : player, G = game.aboard ? trainGrid() : grid;
        const path = findPath(G, P.x, P.z, tx, tz);
        setPath(P, path);
        if (path) {
          const e = path[path.length - 1];
          marker.position.set(game.aboard ? e.x + tr.group.position.x : e.x, game.aboard ? TRAIN.floor : 0, game.aboard ? e.z + TZ : e.z);
          marker.visible = !o; markT = 0.6;
        } else if (o && Math.hypot(P.x - tx, P.z - tz) < 1.6) openObject(o);
      }
      const ax = input.axis();
      if (Math.hypot(ax.x, ax.y) > 0.15) game.pending = null;
      const yaw = game.yaw || 0;
      const wx = ax.x * Math.cos(yaw) + ax.y * Math.sin(yaw);
      const wz = -ax.x * Math.sin(yaw) + ax.y * Math.cos(yaw);
      if (game.aboard) {
        updatePlayer(pLocal, { x: wx, z: wz, run: input.run() }, trainGrid(), CONFIG.player, dt);
        syncAboard();
        walkSpeed = pLocal.speed; run = input.run() && pLocal.moving;
        // sair pela porta: a andar para a plataforma junto a uma porta aberta
        const d = doorAt(TRAIN, pLocal.x, pLocal.z, 0.6);
        const wantOut = (game.trainPend && game.trainPend.exit !== undefined && !pLocal.path) || (d >= 0 && wz < -0.4);
        if (d >= 0 && wantOut && ts.doorsOpen && ts.stopped && doorUsable(TRAIN, d, STATION.platform.x0, STATION.platform.x1)) leaveTrain(d);
        else if (d >= 0 && wz < -0.4 && !ts.doorsOpen && !game.tunnelDoors && game.doorMsgT <= 0) { hud.say(TXT.doorsClosed, 1.6); game.doorMsgT = 2.5; }
        // passagem entre carruagens
        const car = TRAIN.cars.findIndex((c) => pLocal.x >= c.x0 - 0.2 && pLocal.x <= c.x1 + 0.2);
        if (car >= 0 && game.car >= 0 && car !== game.car) A.play('comboio/porta_entre_carruagens_bate', { pos: [player.x, 1.2, player.z], vol: 0.5 });
        if (car >= 0) game.car = car;
      } else {
        updatePlayer(player, { x: wx, z: wz, run: input.run() }, grid, CONFIG.player, dt);
        walkSpeed = player.speed; run = input.run() && player.moving;
        // entrar: junto à borda, em frente a uma porta aberta, a andar para o comboio
        if (ts.doorsOpen && ts.stopped && player.z > STATION.platform.z1 - 0.45) {
          const d = nearestDoor(player.x - TRAIN.dockX, 0.65);
          const wantIn = (game.trainPend && game.trainPend.board !== undefined && !player.path) || wz > 0.4;
          if (d !== null && wantIn) boardTrain(d);
        }
      }
      updateLighter(lighter, dt, flags.infiniteGas);
      for (const ev of tick(game.run, dt)) onLoopEvent(ev);
      const PP = game.aboard ? pLocal : player;
      if (game.pending && !PP.path) {
        const o = game.pending;
        if (Math.hypot(PP.x - o.stand[0], PP.z - o.stand[1]) < 1.6 || (o.dyn && Math.hypot(PP.x - o.hit[0], PP.z - o.hit[2]) < 2)) openObject(o);
        else game.pending = null;
      }
      // tutorial
      const tu = game.tutorial;
      if (tu) {
        if (tu.wait > 0) { tu.wait -= dt; if (tu.wait <= 0) { tu.step++; tu.tip = hud.tip(tips[tu.step]); } }
        else if (tu.step === 0 && (player.moving || pLocal.moving)) tutorialDone(0); // anda: a dica sai logo
      }
      // estrada: não há caminho para trás
      if (player.z < STATION.roadEndZ) {
        game.wayBack = 1.2;
        hud.say(TXT.noWay, 2.2);
        player.x = -2.0; player.z = -2.6; setPath(player, null);
        game.camTarget.set(player.x, 0.8, player.z);
        game.fadeIn = 1;
      }
      // passos por superfície
      if (player.moving) {
        game.stepT -= dt;
        if (game.stepT <= 0) {
          game.stepT = run ? 0.33 : 0.5;
          A.play('passos/' + (game.aboard ? 'metal' : surface(player.x, player.z)), { pos: [player.x, 0.1, player.z], vol: 0.55 });
        }
      } else game.stepT = 0.15;

      // alma de teste
      const res = game.aboard ? null : updateSoul(soul, { grid: soulGrid, player, lights, cfg: CONFIG.soul, rng: rnd, active: !flags.soulsOff && game.testSoul }, dt);
      const sd = game.aboard ? 99 : Math.hypot(soul.x - player.x, soul.z - player.z);
      game.scaredCd -= dt; game.approachCd -= dt;
      if (soul.stepped) {
        placeSoul();
        soulA.mixer.update(0.22 + rnd() * 0.12);
        if (sd < 4.5 && game.approachCd <= 0) { A.play('sobrenatural/alma_aproxima', { pos: [soul.x, 1.2, soul.z] }); game.approachCd = 5; }
        if (sd < 3 && game.scaredCd <= 0) { nuno.play('HitRecieve', 0.1, { once: true }); A.play('corpo/respiracao_assustada', { pos: [player.x, 1.5, player.z], vol: 0.7 }); game.scaredCd = 7; }
      }
      if (res === 'touch') die();
      const near = flags.soulsOff ? 99 : Math.min(game.testSoul ? sd : 99, game.soulNear ?? 99);
      if (amb.whisper) {
        amb.whisper.set({ vol: Math.max(0, 1 - near / 10) * 0.8 });
        amb.heartSlow.set({ vol: near < 6 && near >= 2.5 ? 0.7 : 0 });
        amb.heartFast.set({ vol: near < 2.5 ? 0.85 : 0 });
      }
      // trovões raros nas voltas 4–6
      if (game.run.loop >= 4) {
        game.thunderT -= dt;
        if (game.thunderT <= 0) { game.thunderT = 60 + rnd() * 90; A.play('ambiente/trovao_longe', { bus: 'amb', vol: 0.9 }); }
      }
      // cães ao longe, ao acaso a cada 20–60 s
      game.dogT -= dt;
      if (game.dogT <= 0) {
        game.dogT = 20 + rnd() * 40;
        const a = rnd() * 6.28;
        A.play('ambiente/caes_ao_longe', { bus: 'amb', pos: [player.x + Math.cos(a) * 40, 1, player.z + Math.sin(a) * 40], vol: 0.8, ref: 6 });
      }
    } else {
      input.clicks.length = 0;
      input.toggleLighter = false;
    }
    if (game.state === 'dying') {
      game.dying -= dt;
      // arrastado de costas 1,3 m para o escuro, a deixar rasto
      const ar = game.arrasto;
      if (ar && !game.aboard) {
        ar.t += dt; const k = Math.min(1, ar.t / 1.1), e = k * k;
        player.x = ar.x + ar.dx * 1.3 * e; player.z = ar.z + ar.dz * 1.3 * e;
        if (Math.hypot(player.x - ar.px, player.z - ar.pz) > 0.18) { gore.rasto(ar.px, ar.pz, player.x, player.z, ar.y, ar.t < 0.3); ar.px = player.x; ar.pz = player.z; }
        if (k >= 1 && !ar.poca) { ar.poca = true; gore.poca(player.x, ar.y, player.z, 0.6, 3); }
      } else if (ar && !ar.poca) { ar.poca = true; gore.poca(pLocal.x + tr.group.position.x, ar.y, pLocal.z + TZ, 0.5, 2.5); }
    }
    gore.update(dt);
    if (markT > 0) { markT -= dt; marker.visible = markT > 0 && Math.floor(markT * 10) % 2 === 0; }

    // ---------- desenho ----------
    updateTrain(dt, ts, t);
    game.soulNear = story.update(dt, ts, t, game.state === 'play' && !paused, flags) ?? 99;
    const fy = game.aboard ? (game.outside ? STATION.track.bed + 0.13 : TRAIN.floor) : 0;
    nuno.root.position.set(player.x, fy, player.z);
    nuno.root.rotation.y = player.facing;
    if (!paused) {
      // braço levantado: a lanterna na mão (A05) ou o isqueiro aceso
      nuno.braco = game.run && game.run.lantern && game.run.lantern.by === 'nuno' ? 'Lanterna' : lighter.on ? 'Isqueiro' : null;
      if (game.state !== 'dying') nuno.locomote(walkSpeed, run); // a morrer: a queda (Morte) não é substituída
      nuno.update(dt);
    }
    nuno.lighter.visible = nuno.flame.visible = lighter.on;
    if (lighter.on) {
      const f = 0.85 + 0.15 * Math.sin(t * 31) * Math.sin(t * 17.3);
      nuno.flame.scale.set(nuno.flame.scale.x, nuno.flame.scale.x * f * (1 + 0.1 * Math.sin(t * 43)), nuno.flame.scale.z);
      nuno.flame.parent.getWorldQuaternion(tmpQ);
      nuno.flame.quaternion.copy(tmpQ.invert().multiply(camera.quaternion));
      nuno.flame.getWorldPosition(tmpV);
      lighterLight.x = tmpV.x; lighterLight.y = tmpV.y + 0.05; lighterLight.z = tmpV.z;
      lighterLight.k = 1; lighterLight.flick = f;
      if (!amb.flame && A.ready) amb.flame = A.loop('objetos/isqueiro_chama_loop', { pos: [player.x, 1.1, player.z], vol: 0.5, ref: 1 });
      if (amb.flame) amb.flame.set({ pos: [player.x, 1.1, player.z] });
    } else {
      lighterLight.k = 0;
      if (amb.flame) { amb.flame.stop(0.2); amb.flame = null; }
    }
    pShadow.position.set(player.x, fy + 0.012, player.z);

    // alma: imóvel na luz; no escuro, espasmos da cabeça entre passos
    if (!soul.lit && game.state === 'play' && !paused) {
      game.twitch -= dt;
      if (game.twitch <= 0 && soulA.bones.Head) {
        game.twitch = 0.3 + rnd() * 0.9;
        soulA.bones.Head.rotation.z += (rnd() - 0.5) * 0.5;
        soulA.bones.Head.rotation.z = Math.max(-0.5, Math.min(0.5, soulA.bones.Head.rotation.z));
      }
    }
    soulA.root.visible = sShadow.visible = !flags.soulsOff && game.testSoul && game.state !== 'intro';

    // candeeiros: emissão, brilho, zumbido e falhas
    for (let i = 0; i < st.lamps.length; i++) {
      const L = st.lamps[i], l = lampLights[i], k = l.k;
      const am = l.amber; // L3: o candeeiro de sódio é âmbar (armadura, brilho e cone)
      L.mat.uniforms.uEmissive.value.setRGB((am ? 1.0 : 0.87) * k, (am ? 0.62 : 0.94) * k, (am ? 0.26 : 0.82) * k);
      L.glowMat.uniforms.uColor.value.setRGB((am ? 0.95 : 0.6) * k, (am ? 0.48 : 0.68) * k, (am ? 0.14 : 0.56) * k);
      if (cones[i]) cones[i].uniforms.uColor.value.setScalar(k);
      L.glow.quaternion.copy(camera.quaternion);
      if (amb.lamps && amb.lamps[i]) amb.lamps[i].set({ vol: 0.5 * k });
      if (l.prevK > 0.6 && k < 0.2 && A.ready && (l.cd || 0) < t) { A.play('ambiente/candeeiro_falha', { bus: 'amb', pos: [l.x, l.y, l.z], vol: 0.7 }); l.cd = t + 1.5; }
    }
    st.interiorBulb.uniforms.uEmissive.value.setRGB(interior.k, 0.75 * interior.k, 0.42 * interior.k);
    st.signalGlow.quaternion.copy(camera.quaternion);
    for (const g of tr.headGlows) g.quaternion.copy(camera.quaternion);
    const rk = roadLight.k;
    st.roadLamp.mat.uniforms.uEmissive.value.setRGB(rk, 0.62 * rk, 0.3 * rk);
    st.roadLamp.glowMat.uniforms.uColor.value.setRGB(0.7 * rk, 0.42 * rk, 0.18 * rk);
    st.roadLamp.glow.quaternion.copy(camera.quaternion);
    if (game.run.loop < 4) { // na V4+ anda para trás (src/game/story.js)
      st.clock.hour.rotation.z = -((11 + 59 / 60) / 12) * Math.PI * 2;
      st.clock.minute.rotation.z = -(59 / 60) * Math.PI * 2;
    }

    // câmara de jogo (com o comboio na estação, recua para ele caber no ecrã)
    if (game.state !== 'intro') {
      updateFraming(dt, ts, paused);
      gameplayCamera(dt, false);
      if (game.aboard && ts.speed > 1 && !settings.reduceMotion) {
        const a = (0.03 * ts.speed) / TRAIN.speed;
        camera.position.x += Math.sin(t * 37) * a; camera.position.y += Math.sin(t * 29 + 1) * a * 0.6;
      }
      camera.lookAt(game.aim);
    }

    // clicáveis: brilho ao aproximar ou com o cursor por cima; cursor diferente
    hoverObj = null;
    if (game.state === 'play' && !paused && input.hover && (!touch || useChip.classList.contains('drag'))) hoverObj = pickObject(input.hover.x, input.hover.y);
    canvas.classList.toggle('over-obj', !!hoverObj);
    hitBoxes = [];
    const RF = game.run.flags, RL = game.run.loop;
    for (const c of clickables) {
      const o = c.o;
      if (o.dyn) { c.active = story.dynActive(o); if (c.active) story.dynSync(o); }
      else if (o.tunnel) { c.active = game.outside; if (c.active) { o.hit[0] = o.stand[0] = pLocal.x; o.hit[2] = o.stand[1] = pLocal.z; o.hit[1] = STATION.track.bed + 0.2; } }
      else if (o.train) c.active = game.aboard && !game.outside && (!o.loops || (RL >= o.loops[0] && RL <= o.loops[1])) && (!o.needFlag || RF[o.needFlag]);
      else {
        c.active = !game.aboard;
        if (!o._hit0) { o._hit0 = o.hit; o._stand0 = o.stand; }
        const vo = variantFor({ ...o, hit: o._hit0, stand: o._stand0 }, RL, story.ready);
        o.hit = vo.hit; o.stand = vo.stand;
      }
      c.box.position.set(o.hit[0], o.hit[1], o.hit[2]);
      c.glow.position.set(o.hit[0], o.hit[1] + 0.05, o.hit[2] + 0.2);
      if (c.active) hitBoxes.push(c.box);
      const ow = objWorld(o);
      const d = c.active ? Math.hypot(player.x - ow[0], player.z - ow[2]) : 99;
      const want = game.state !== 'play' || !c.active ? 0 : o === hoverObj ? 1 : d < 2.8 ? 0.55 * (1 - d / 2.8) + 0.2 : d < 9 ? 0.13 : 0;
      c.k += (want - c.k) * Math.min(1, dt * 6);
      const pulse = 0.85 + 0.15 * Math.sin(t * 3 + o.hit[0]);
      c.gm.uniforms.uColor.value.setRGB(0.32 * c.k * pulse, 0.3 * c.k * pulse, 0.24 * c.k * pulse);
      c.glow.visible = c.k > 0.01;
      c.glow.quaternion.copy(camera.quaternion);
    }

    // corte do edifício
    const C = st.cut, I = C.interior;
    const inside = inBuilding(player.x, player.z);
    tmpV.set(player.x, 1.2, player.z);
    const dir = tmpV.clone().sub(camera.position);
    const dist = dir.length();
    ray.ray.set(camera.position, dir.normalize());
    const bh = ray.ray.intersectBox(C.box, hit);
    const occl = bh && camera.position.distanceTo(bh) < dist - 0.2;
    // B01: corte por planos, como no comboio (sem transparência pontilhada). Dentro ou atrás do edifício a fachada e
    // as paredes do lado descem até 1,05 m e o telhado sai todo; o alpendre, se tapar o Nuno, corta-se na linha da parede.
    const ha = ray.ray.intersectBox(C.alpendre, hit3);
    const occA = ha && camera.position.distanceTo(ha) < dist - 0.2;
    const kd = Math.min(1, dt * 6);
    C.k += ((inside || occl ? 1 : 0) - C.k) * kd;
    C.zR += ((inside || occl ? STATION.building.z0 - 1 : occA ? STATION.building.z1 : C.alpendreZ + 0.05) - C.zR) * kd;
    C.clipFac.uClip.value.set(1e9, 0, STATION.building.z0 + 0.25, 6 + (1.05 - 6) * C.k);
    C.clipRoof.uClip.value.set(1e9, 0, C.zR, 1.0);
    for (const m of st.ladoCamara) m.visible = !game.aboard; // B07: postes, vedação e árvores entre a câmara e o comboio
    void I;
    {
      // dentro: sem tejadilho; a parede do lado da câmara fica com 0,55 m e o resto (tabiques, topos, WC, bancos) com 1,05 m;
      // a parede da plataforma fica inteira. De fora, se o comboio tapar o Nuno, o comboio todo fica cortado a 0,95 m.
      const gx = tr.group.position.x, W2 = TRAIN.width / 2, C = tr.clip, CF = tr.clipFar;
      const box = new THREE.Box3(new THREE.Vector3(gx - 0.5, -0.6, TZ - 1.6), new THREE.Vector3(gx + tr.length + 0.5, 3.6, TZ + 1.6));
      const hT = ray.ray.intersectBox(box, hit2);
      const occT = !game.aboard && hT && camera.position.distanceTo(hT) < dist - 0.2;
      game.cutK += ((game.aboard || occT ? 1 : 0) - game.cutK) * Math.min(1, dt * 8);
      const hy = (y) => 6 + (y - 6) * game.cutK;
      if (game.aboard && game.outside) { C.uClip.value.set(-1e9, hy(0.3), -1e9, hy(0.3)); CF.uClip.value.copy(C.uClip.value); }
      else if (game.aboard) { C.uClip.value.set(-1e9, hy(1.05), TZ + W2 - 0.1, hy(0.55)); CF.uClip.value.set(1e9, 0, 1e9, 0); }
      else { C.uClip.value.set(-1e9, hy(0.95), -1e9, hy(0.95)); CF.uClip.value.copy(C.uClip.value); }
      // D07: o tejadilho corta-se pela mesma altura que as paredes (desce com elas), em vez de sumir num fotograma
      game.roofA = 1;
      for (const m of tr.cut.roof) { m.uniforms.uAlpha.value = 1; m.uniforms.uClip = C.uClip; m.uniforms.uClipX = C.uClipX; }
    }

    // som: ouvinte no Nuno, reverb por zona, vento mais baixo dentro
    A.setListener(player.x, 1.6, player.z);
    const inWC = game.aboard && pLocal.x > TRAIN.cars[1].wc[0] && pLocal.x < TRAIN.cars[1].wc[1] && pLocal.z < 0.5;
    A.setZone(game.aboard ? (ts.inTunnel ? 'tunel' : inWC ? 'wc' : 'carruagem') : inside ? 'interior' : 'aberto');
    if (amb.wind) amb.wind.set({ vol: game.aboard ? 0.1 : inside ? 0.22 : 0.55 });
    if (game.state === 'play' || game.state === 'dying') music.setStage(musicFor(ts));

    updateFog(fog, game.camTarget.x, game.camTarget.z, t);

    // luzes para o shader: as mais próximas do alvo da câmara
    const sorted = lights.filter((l) => l.k > 0.01).sort((a, b) => Math.hypot(a.x - game.camTarget.x, a.z - game.camTarget.z) - Math.hypot(b.x - game.camTarget.x, b.z - game.camTarget.z));
    const n = Math.min(MAXL, sorted.length);
    for (let i = 0; i < n; i++) {
      const l = sorted[i];
      const kk = l.k * (l.flick ?? 1);
      U.uLightPos.value[i].set(l.x, l.y, l.z);
      U.uLightCol.value[i].set(l.color[0] * l.intensity * kk, l.color[1] * l.intensity * kk, l.color[2] * l.intensity * kk);
      U.uLightRange.value[i] = l.range;
    }
    U.uLightCount.value = n;

    // pós
    R.post.uTime.value = t;
    R.post.uTear.value = !settings.reduceMotion && game.state === 'dying' && game.dying > 0 ? Math.min(1, Math.max(0, 1.6 - game.dying - 1.1) * 4) : 0; // P7: só depois do gore
    if (game.fadeIn > 0) game.fadeIn = Math.max(0, game.fadeIn - dt * 0.7);
    // D02: a bordo, o salto entre a estação e a zona da viagem acontece depois de um fade de saída de 0,8 s (e o fade
    // de entrada depois dele); nada corta para preto de um fotograma para o outro
    const fr = game.run, falta = fr.stage === 'partida' ? LOOP.depart - fr.t : fr.stage === 'viagem' ? LOOP.travel - fr.t : 99;
    const saida = game.aboard && game.state === 'play' && falta < 0.8 ? 1 - Math.max(0, falta) / 0.8 : 0;
    if (saida > 0.97) game.fadeIn = 1; // fica a preto até ao salto (um fotograma depois de a etapa mudar) e só então aclara
    if (game.afterFade) {
      game.fadeOutK = Math.min(1, (game.fadeOutK || 0) + dt / 1.0);
      if (game.fadeOutK >= 1) { const f = game.afterFade; game.afterFade = null; f(); }
    }
    const fora = game.afterFade ? game.fadeOutK : 0;
    R.post.uFade.value = game.state === 'dying' ? Math.min(1, Math.max(0, (0.5 - game.dying) / 0.5)) : Math.max(game.fadeIn, saida, fora);
    hud.update(dt, { lighter, matches: game.run.matches, loop: game.run.loop, clock: watch(game.run), t });

    R.renderer.info.reset();
    R.render(scene, camera);
    if (dbg) dbg.frame(dt, { calls: R.renderer.info.render.calls, tris: R.renderer.info.render.triangles, soul: soul.lit ? 'parada (luz)' : 'escuro' });
    requestAnimationFrame(frame);
  }

  function updateFraming(dt, ts, paused) {
    const P = STATION.platform;
    const onPlat = game.state === 'play' && !game.aboard && player.x > P.x0 - 2.5 && player.x < P.x1 + 2.5 && player.z > P.z0 - 0.8 && player.z < P.z1 + 0.6;
    const sh = arrivalShot(game.run, settings.reduceMotion);
    if (sh.ep !== game.cineEp) { game.cineEp = sh.ep; game.cineSkip = false; }
    const ck = onPlat && !game.cineSkip ? sh.k : 0;
    if (settings.reduceMotion) game.cineK = ck; // corta direto
    else game.cineK += (ck - game.cineK) * Math.min(1, dt * (game.cineSkip ? 3 : 5));
    game.cineOn = onPlat && !game.cineSkip && sh.k > 0.02 && !paused;
    // B08: com o comboio parado a câmara só recua se o Nuno estiver junto à borda; na chegada e na partida, sempre
    const querTrem = onPlat && ts.visibleAtStation && (game.run.stage !== 'portas' || player.z > STATION.platform.z1 - 1.6);
    game.frameW += ((querTrem ? 1 : 0) - game.frameW) * Math.min(1, dt * 1.2);
    // na partida a câmara desliza um pouco atrás do comboio
    const slide = game.run.stage === 'partida' ? Math.min(4, ts.x - TRAIN.dockX) : 0;
    game.slide = settings.reduceMotion ? slide : (game.slide || 0) + (slide - (game.slide || 0)) * Math.min(1, dt * 1.5);
    document.body.classList.toggle('playing', game.state === 'play');
    if (game.state === 'play') skipBtn.hidden = !game.cineOn;
    else if (game.state !== 'intro') skipBtn.hidden = true;
  }

  function gameplayCamera(dt, instant) {
    const k = instant ? 1 : 1 - Math.exp(-CONFIG.cam.follow * dt);
    game.camTarget.x += (player.x - game.camTarget.x) * k;
    game.camTarget.z += (player.z - game.camTarget.z) * k;
    const pk = game.portraitK || 0, PC = CONFIG.cam.portrait;
    const pitch = (CONFIG.cam.pitch + (PC.pitch - CONFIG.cam.pitch) * pk) * deg;
    let d = game.camDist;
    const yaw = (CONFIG.cam.yaw + ((CONFIG.camYawPortrait ?? PC.yaw) - CONFIG.cam.yaw) * pk) * deg;
    game.yaw = yaw;
    // em retrato a câmara roda e olha um pouco à frente: o Nuno fica mais abaixo e a plataforma ocupa a altura do ecrã
    game.aim.copy(game.camTarget);
    game.aim.x -= Math.sin(yaw) * PC.lookAhead * pk;
    game.aim.z -= Math.cos(yaw) * PC.lookAhead * pk;
    // comboio na estação: recua e desliza até caberem a cabeça do Nuno (em cima) e um ponto do comboio (em baixo).
    // Parado: metade do tejadilho do lado da plataforma; no plano da chegada/partida: o comboio inteiro.
    const w = instant ? 0 : Math.max(game.frameW, game.cineK);
    if (w > 0.001) {
      const fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
      const ck = game.cineK, W2 = TRAIN.width / 2;
      const qz = TZ + 0.3 * (1 - ck) + (W2 + 0.3) * ck, qy = 3.2 * (1 - ck) + 1.0 * ck;
      const nx = game.camTarget.x, nz = game.camTarget.z;
      const qx = nx - (rz / rx) * (qz - nz);
      const sol = frameSolve({ p: pitch, f: (CONFIG.cam.fov * deg) / 2, d0: d, dMax: Math.max(d, 12.5 + 3 * ck),
        sN: fx * nx + fz * nz, sQ: fx * qx + fz * qz, sDef: fx * game.aim.x + fz * game.aim.z, yHead: 1.0, yQ: qy - game.aim.y });
      d += (sol.d - d) * w;
      game.aim.x += fx * sol.shift * w + (game.slide || 0) * ck; game.aim.z += fz * sol.shift * w;
    }
    if (game.state === 'dying') d += (settings.goreReduced ? 3.5 : -2.2) * Math.min(1, (1.6 - game.dying) / 0.8); // a morrer: aproxima-se do gore; com gore reduzido afasta-se
    U.uFogNear.value = d - 1.5;
    U.uFogFar.value = d + 14 + PC.fog * pk;
    camOff.set(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d);
    camera.position.copy(game.aim).add(camOff);
  }

  // Pré-aquecimento (auditoria D04): compila os shaders de tudo, também do que só aparece noutras voltas,
  // e envia as texturas para a GPU durante o carregamento, em vez de no primeiro fotograma em que aparecem.
  function warmUp() {
    const hidden = [], texs = new Set();
    for (const t of Object.values(T)) if (t && t.isTexture) texs.add(t); // inclui as variantes das voltas (story.js, swapTex)
    scene.traverse((o) => {
      if (!o.visible) { hidden.push(o); o.visible = true; }
      for (const m of [].concat(o.material || [])) {
        if (m.map) texs.add(m.map);
        if (m.uniforms) for (const u of Object.values(m.uniforms)) if (u && u.value && u.value.isTexture) texs.add(u.value);
      }
    });
    // e um render de tudo (sem recorte pela câmara) para um alvo de 4×4: cria os estados de desenho de cada objeto
    const culled = [], rt = new THREE.WebGLRenderTarget(4, 4), prevRT = R.renderer.getRenderTarget();
    scene.traverse((o) => { if (o.frustumCulled) { culled.push(o); o.frustumCulled = false; } });
    try {
      R.renderer.compile(scene, camera);
      for (const t of texs) R.renderer.initTexture(t);
      R.renderer.setRenderTarget(rt); R.renderer.render(scene, camera);
    } finally {
      R.renderer.setRenderTarget(prevRT); rt.dispose();
      for (const o of hidden) o.visible = false;
      for (const o of culled) o.frustumCulled = true;
    }
  }
  warmUp();
  // A camada de grão das imagens (mix-blend-mode, 2× o ecrã) custa ~60 ms à GPU na primeira vez que aparece
  // (auditoria D03): o overlay fica quase transparente durante o carregamento para o compositor a preparar.
  const ovEl = document.getElementById('ov');
  ovEl.classList.add('warm');
  setTimeout(() => ovEl.classList.remove('warm'), 700);

  requestAnimationFrame(frame);
  document.body.classList.add('ready');
}

boot().catch((e) => {
  console.error(e);
  const s = document.getElementById('stPhase');
  if (s) s.textContent = 'Erro ao arrancar: ' + e.message;
});
