import * as THREE from 'three';
import { CONFIG } from './data/config.js';
import { STATION } from './data/station.js';
import { TXT } from './data/texts.js';
import { OBJECTS } from './data/objects.js';
import { createRenderer, U, MAXL, cloneMat } from './render/ps1.js';
import { makeTextures } from './render/textures.js';
import { makeMaterials } from './render/materials.js';
import { buildStation, quadMesh } from './render/station.js';
import { loadActorLib } from './render/actors.js';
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
import { loadImageManifest } from './ui/imagefx.js';
import { typewriter } from './ui/typewriter.js';
import { createAudio } from './audio/engine.js';
import { createMusic } from './audio/music.js';
import { createIntro } from './game/intro.js';
import { ITEMS, COMBOS } from './data/items.js';
import { PHRASES, ENDINGS } from './data/notebook.js';
import { newRun, tick, watch, addMatches, addItem, combine } from './logic/run.js';
import { newMeta, addClue, learn, seePhrase, addEnding, serialize, deserialize } from './logic/meta.js';
import { viewObject, doAction, useItemOn } from './logic/interact.js';
import { createInventory } from './ui/inventory.js';
import { createNotebook } from './ui/notebook.js';
import { createMenu } from './ui/menu.js';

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
  const R = createRenderer(canvas, CONFIG);
  R.renderer.info.autoReset = false;
  const W = CONFIG.world;
  U.uAmbient.value.set(...W.ambient);
  U.uMoonDir.value.set(...W.moonDir).normalize();
  U.uMoonCol.value.set(...W.moon);
  U.uFogColor.value.set(...W.fog);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(...W.fog);
  const camera = new THREE.PerspectiveCamera(CONFIG.cam.fov, 16 / 9, 0.3, 120);

  const T = makeTextures();
  const M = makeMaterials(T);
  const st = buildStation(scene, M, STATION);
  const fog = makeFogLayers(scene, M);
  const [lib] = await Promise.all([loadActorLib(T), loadImageManifest()]);

  const nuno = makeNuno(lib, M);
  scene.add(nuno.root);
  const pShadow = makeShadow(M, 0.75);
  scene.add(pShadow);
  const soulA = makeSoul(lib, M, 'business');
  scene.add(soulA.root);
  const sShadow = makeShadow(M, 0.7);
  scene.add(sShadow);
  const HL = makeHomeless(lib, M, STATION);
  scene.add(HL.a.root, HL.papers);

  // marcador do destino
  const mb = new Builder();
  mb.decal(M.glow, 0, 0.02, 0, 0.45, 0.45);
  const marker = mb.mesh();
  marker.visible = false;
  scene.add(marker);

  // ---------- objetos clicáveis: caixa invisível para o raio + brilho leve ----------
  const hitMat = new THREE.MeshBasicMaterial();
  const clickables = OBJECTS.map((o) => {
    const [x, y, z, w, h, d] = o.hit;
    const box = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat);
    box.position.set(x, y, z);
    box.visible = false;
    box.userData.obj = o;
    scene.add(box);
    const gm = cloneMat(M.hiGlow);
    const glow = quadMesh(gm, Math.min(1.4, Math.max(w, h) + 0.5), Math.min(1.4, Math.max(w, h) + 0.5));
    glow.position.set(x, y + 0.05, z + 0.2);
    glow.renderOrder = 5;
    scene.add(glow);
    return { o, box, glow, gm, k: 0 };
  });
  const hitBoxes = clickables.map((c) => c.box);

  // ---------- estado lógico ----------
  const grid = buildNav(STATION.nav, CONFIG.player.radius);
  const soulGrid = buildNav(STATION.nav, 0.2);
  const E = STATION.entrance;
  const player = createPlayer(E.x, E.z, Math.PI / 2);
  const lighter = createLighter(CONFIG.lighter.gas);
  const soul = createSoul(0, STATION.soulTest.x, STATION.soulTest.z);
  const rnd = rng(4413);
  const LL = STATION.lampLight;
  const lampLights = STATION.lamps.map((l) => ({ id: l.id, x: l.x, y: STATION.lampHeight - 0.1, z: l.z, range: LL.range, intensity: LL.intensity, color: LL.color, fault: l.fault, k: 1, prevK: 1 }));
  const interior = { ...STATION.interior, k: 1 };
  const signal = { ...STATION.signal, k: 1 };
  const roadLight = { ...STATION.roadLamp, k: 1 };
  const CL = CONFIG.lighter;
  const lighterLight = { x: 0, y: 0, z: 0, range: CL.range, intensity: CL.intensity, color: CL.color, k: 0 };
  // luz de cinema (luar) que acompanha o Nuno só durante a abertura
  const introLight = { x: 0, y: 0, z: 0, range: 9, intensity: 1.1, color: [0.55, 0.66, 0.78], k: 0 };
  const lights = [...lampLights, interior, signal, roadLight, lighterLight, introLight];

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
      game.dying = 0; game.fadeIn = 1;
      game.camTarget.set(E.x, 0.8, E.z);
    },
    setPs1(on) { R.post.uDither.value = on ? 1 : 0; R.post.uGrade.value = on ? 1 : 0; CONFIG.snap = on ? 0.5 : 100; fitCamera(); },
    debugSoulNear() { soul.x = player.x + 4; soul.z = player.z; soul.path = null; placeSoul(); },
    debugLoop(n) { game.run.loop = n; music.setStage(stageFor(n)); },
    debugSkip(s) { for (const ev of tick(game.run, s)) onLoopEvent(ev); },
    debugItems() { for (const id of Object.keys(ITEMS)) addItem(game.run, id); },
    debugMatches() { addMatches(game.run, 4); },
    debugFacts() { learn(meta, PHRASES.flatMap((p) => p.needs), PHRASES); for (const p of PHRASES) seePhrase(meta, p.id); learn(meta, [], PHRASES); saveMeta(); },
    debugEnding(n) { endGame(n); },
  };
  if (DEBUG) {
    const { createDebug } = await import('./ui/debug.js');
    dbg = createDebug(game);
    window.__uc = { game, player, soul, lighter, toggleLighter, intro, A, music, overlay, CONFIG, meta, inventory, notebook, menu };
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
    U.uAmbient.value.set(W.ambient[0] * amb, W.ambient[1] * amb, W.ambient[2] * amb);
    R.post.uVig.value = 0.55 - 0.25 * pk;
    U.uFogNear.value = game.camDist - 1.5;
    U.uFogFar.value = game.camDist + 14 + PC.fog * pk;
  }
  fitCamera();
  window.addEventListener('resize', fitCamera);
  window.addEventListener('orientationchange', () => setTimeout(fitCamera, 200));

  // ---------- som ambiente ----------
  const amb = {};
  function startAmbience() {
    amb.wind = A.loop('ambiente/vento_loop', { bus: 'amb', vol: 0.55, fadeIn: 2 });
    amb.lamps = lampLights.map((l) => A.loop('ambiente/candeeiro_zumbido_loop', { bus: 'amb', pos: [l.x, l.y, l.z], vol: 0.5, ref: 1.4, roll: 1.4 }));
    amb.clock = A.loop('ambiente/relogio_estacao_tique_loop', { bus: 'amb', pos: [5.5, 2.45, -3.95], vol: 0.55, ref: 1.2, roll: 1.6 });
    amb.whisper = A.loop('sobrenatural/sussurros_almas_loop', { bus: 'sfx', vol: 0 });
    amb.heartSlow = A.loop('sobrenatural/coracao_lento_loop', { bus: 'sfx', vol: 0 });
    amb.heartFast = A.loop('sobrenatural/coracao_rapido_loop', { bus: 'sfx', vol: 0 });
  }
  function stopAmbience() { for (const k in amb) { const v = amb[k]; if (Array.isArray(v)) v.forEach((h) => h && h.stop(0.5)); else if (v) v.stop(0.5); delete amb[k]; } }

  // ---------- estados ----------
  const start = document.getElementById('start');
  const letter = document.getElementById('letterbox');
  const cap = document.getElementById('caption');
  const skipBtn = document.getElementById('btnSkip');
  document.getElementById('stWarn').textContent = TXT.warning;
  document.getElementById('stTitle').textContent = TXT.title;
  document.getElementById('stPhase').textContent = TXT.phase;
  const enter = document.getElementById('stEnter');
  enter.textContent = TXT.enter;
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
  enter.addEventListener('click', async () => {
    enter.blur();
    if (game.state !== 'start') return;
    game.state = 'loading';
    await A.start();
    applySettings();
    A.resume();
    await music.init().catch(() => {});
    A.preload(['passos/terra', 'passos/betao', 'objetos/isqueiro_acender', 'ambiente/caes_ao_longe', 'sobrenatural/alma_aproxima']);
    startAmbience();
    start.classList.add('off');
    beginIntro();
  });
  skipBtn.addEventListener('click', () => { if (game.state === 'intro') { intro.done = true; } });
  window.addEventListener('keydown', (e) => {
    if (game.state === 'intro' && !skipBtn.hidden && ['Escape', 'Enter', 'Space', 'NumpadEnter'].includes(e.code)) { e.preventDefault(); intro.done = true; }
  });
  hud.els.btn.addEventListener('pointerdown', (e) => { e.preventDefault(); input.toggleLighter = true; });
  const busy = () => overlay.open || inventory.open || notebook.open || menu.open;
  document.getElementById('btnInv').addEventListener('click', () => { if (!busy()) openInventory(); });
  document.getElementById('btnNotebook').addEventListener('click', () => { if (!busy()) openNotebook(); });
  document.getElementById('btnPause').addEventListener('click', () => { if (!busy() && game.state === 'play') menu.show(); });
  for (const [k, id] of [['invBtn', 'btnInv'], ['nbBtn', 'btnNotebook'], ['pauseBtn', 'btnPause']]) document.getElementById(id).setAttribute('aria-label', TXT[k]);
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.repeat || game.state !== 'play' || busy() || hud.helpOpen) return;
    if (e.code === 'Escape') { if (game.useItem) setUse(null); else menu.show(); }
    else if (e.code === 'KeyI' || e.code === 'Tab') { e.preventDefault(); openInventory(); }
    else if (e.code === 'KeyC') openNotebook();
  });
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
    if (id) useChip.textContent = TXT.using.replace('{x}', ITEMS[id].nome);
  }
  // caderno: pista + factos + frases vistas
  function record(id, entry, facts, frases) {
    addClue(meta, id, entry);
    for (const p of frases || []) seePhrase(meta, p);
    const gained = learn(meta, facts || [], PHRASES);
    if (gained.length) setTimeout(() => hud.say(TXT.phraseGained, 2.4), 400);
    saveMeta();
  }
  async function openObject(o) {
    game.pending = null;
    setPath(player, null);
    player.facing = Math.atan2(o.hit[0] - player.x, o.hit[2] - player.z);
    const P = [o.hit[0], o.hit[1], o.hit[2]];
    if (game.useItem) { const it = game.useItem; setUse(null); return useOn(it, o); }
    if (/jornal|abilio|caixote|horario|calendario/.test(o.id)) A.play('objetos/jornal', { pos: P, vol: 0.6 });
    if (o.id === 'gaveta') A.play('objetos/gaveta_abrir', { pos: P });
    if (o.id === 'tv') A.play('objetos/tv_ligar', { pos: P });
    tutorialDone(2);
    let v = viewObject(o, game.run);
    record(o.id, { img: v.img, text: v.text, more: v.more, loop: game.run.loop }, v.facts, v.frases);
    for (;;) {
      const r = await overlay.show({ img: v.img, text: v.text, more: v.more, actions: v.actions });
      if (!r || !r.action) break;
      const a = v.actions.find((x) => x.id === r.action);
      if (a.cost && game.run.matches < a.cost) { A.play('objetos/fosforo_falha', { vol: 0.8 }); hud.say(TXT.noMatches, 2.4); break; }
      let code;
      if (a.input) {
        code = await overlay.code({ img: v.img, text: v.text, onTurn: () => A.play('objetos/cofre_rodar', { pos: P, vol: 0.35 }) }, a.input.digits);
        if (code === null) continue; // cancelou: não gasta nada
      }
      const res = doAction(o, a.id, game.run, code);
      if (!res.ok) break;
      if (a.cost) A.play('objetos/fosforo_riscar', { pos: [player.x, 1.2, player.z], vol: 0.8 });
      if (a.sound && !res.failed) A.play(a.sound, { pos: P });
      if (res.gave) hud.say(TXT.gotItem.replace('{x}', ITEMS[res.gave].nome), 2);
      v = viewObject(o, game.run);
      v = { ...v, text: res.text || v.text };
    }
    if (o.id === 'gaveta') A.play('objetos/gaveta_fechar', { pos: P });
    if (o.id === 'tv') A.play('objetos/tv_desligar', { pos: P });
  }
  const USES = []; // usar itens em objetos da estação: nenhum por agora (cabine, alavanca e mapa vêm com o comboio)
  function useOn(item, o) {
    const res = useItemOn(item, o, game.run, USES);
    if (!res.ok) { if (res.reason === 'sem_fosforos') { A.play('objetos/fosforo_falha', { vol: 0.8 }); hud.say(TXT.noMatches, 2.4); } else hud.say(TXT.notHere, 1.8); return; }
    A.play('objetos/fosforo_riscar', { pos: [player.x, 1.2, player.z], vol: 0.8 });
    if (res.text) overlay.show({ img: o.img, text: res.text });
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
  const TRAIN = [0, 1.6, STATION.track.z];
  function onLoopEvent(ev) {
    if (ev.type === 'chegada') A.play('comboio/chegada_e_paragem', { pos: TRAIN, ref: 9, roll: 0.5 });
    else if (ev.type === 'portas_abrem') A.play('comboio/portas_abrir', { pos: TRAIN, ref: 7, roll: 0.6 });
    else if (ev.type === 'portas_fecham') A.play('comboio/portas_fechar', { pos: TRAIN, ref: 7, roll: 0.6 });
    else if (ev.type === 'partida') A.play('comboio/partida', { pos: TRAIN, ref: 9, roll: 0.5 });
    else if (ev.type === 'volta') {
      setTimeout(() => A.play('objetos/caixa_fosforos', { vol: 0.8 }), 1200);
      hud.say(TXT.newLoop.replace('{n}', ev.loop), 2);
      music.setStage(stageFor(ev.loop));
    } else if (ev.type === 'fim_v6') endGame(1);
  }
  // Final (versão da fase 2: imagem + texto; os ecrãs de final completos vêm na fase 5)
  async function endGame(n) {
    if (game.state !== 'play') return;
    game.state = 'ending';
    lighter.on = false;
    music.final(n === 4 ? 'alvorada' : 'desfazer');
    const e = ENDINGS.find((x) => x.n === n);
    addEnding(meta, n); saveMeta();
    await overlay.show({ img: 'img_final_maquinista', text: `${e.titulo}\n\n${TXT.endingMaquinista}\n\n${TXT.endingOf.replace('{n}', n)}`, minTime: 2 });
    toTitle();
  }
  function toTitle() {
    game.state = 'start';
    hud.setVisible(false);
    document.body.classList.add('cine');
    if (game.tutorial) { game.tutorial.tip.close(); game.tutorial = null; }
    game.reset();
    music.stop(1);
    start.classList.remove('off');
  }
  function restartRun() { game.reset(); beginIntro(); }
  function applySettings() {
    A.setVolume(settings.volume); A.setMuted(settings.muted);
    document.documentElement.style.setProperty('--ts', settings.textSize);
    document.body.classList.toggle('rm', settings.reduceMotion);
    saveMeta();
  }
  function surface(x, z) { return x < STATION.platform.x0 - 0.2 || z < -4.25 && !inBuilding(x, z) ? 'terra' : 'betao'; }

  // ---------- morte ----------
  async function die() {
    game.state = 'dying';
    game.dying = 1.3;
    lighter.on = false;
    A.play('sobrenatural/toque_da_alma_morte', { vary: false });
    setTimeout(async () => {
      music.shock();
      await overlay.show({ img: 'img_morte', text: TXT.touched, shock: true, minTime: 2 });
      restartRun();
    }, 1300);
  }

  // ---------- ciclo ----------
  const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion();
  const camOff = new THREE.Vector3(), camLook = new THREE.Vector3();
  let last = performance.now(), markT = 0, hoverObj = null;

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.t += dt;
    const t = game.t;
    const flags = dbg ? dbg.flags : {};
    const paused = overlay.open || hud.helpOpen || inventory.open || notebook.open || menu.open;

    for (const l of lampLights) {
      l.prevK = l.k;
      l.k = flags.lampsOff ? 0 : lampFlicker(l.id, l.fault, t);
    }
    interior.k = lampFlicker(interior.id, interior.fault, t);
    roadLight.k = lampFlicker(roadLight.id, roadLight.fault, t);

    let walkSpeed = 0, run = false;
    if (game.state === 'intro') {
      const s = intro.update(dt);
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
        if (o) { game.pending = o; [tx, tz] = o.stand; }
        else {
          game.pending = null;
          if (game.useItem) setUse(null);
          const g = screenToGround(c.x, c.y);
          if (!g) continue;
          tx = g.x; tz = g.z;
        }
        const path = findPath(grid, player.x, player.z, tx, tz);
        setPath(player, path);
        if (path) { const e = path[path.length - 1]; marker.position.set(e.x, 0, e.z); marker.visible = !o; markT = 0.6; }
        else if (o && Math.hypot(player.x - tx, player.z - tz) < 1.6) openObject(o);
      }
      const ax = input.axis();
      if (Math.hypot(ax.x, ax.y) > 0.15) game.pending = null;
      const yaw = game.yaw || 0;
      const wx = ax.x * Math.cos(yaw) + ax.y * Math.sin(yaw);
      const wz = -ax.x * Math.sin(yaw) + ax.y * Math.cos(yaw);
      const ox = player.x, oz = player.z;
      updatePlayer(player, { x: wx, z: wz, run: input.run() }, grid, CONFIG.player, dt);
      walkSpeed = player.speed; run = input.run() && player.moving;
      updateLighter(lighter, dt, flags.infiniteGas);
      for (const ev of tick(game.run, dt)) onLoopEvent(ev);
      if (game.pending && !player.path) {
        const o = game.pending;
        if (Math.hypot(player.x - o.stand[0], player.z - o.stand[1]) < 1.6) openObject(o);
        else game.pending = null;
      }
      // tutorial
      const tu = game.tutorial;
      if (tu) {
        if (tu.wait > 0) { tu.wait -= dt; if (tu.wait <= 0) { tu.step++; tu.tip = hud.tip(tips[tu.step]); } }
        else if (tu.step === 0 && Math.hypot(player.x - tu.from.x, player.z - tu.from.z) > 2.5) tutorialDone(0);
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
          A.play('passos/' + surface(player.x, player.z), { pos: [player.x, 0.1, player.z], vol: 0.55 });
        }
      } else game.stepT = 0.15;

      // alma de teste
      const res = updateSoul(soul, { grid: soulGrid, player, lights, cfg: CONFIG.soul, rng: rnd, active: !flags.soulsOff }, dt);
      const sd = Math.hypot(soul.x - player.x, soul.z - player.z);
      game.scaredCd -= dt; game.approachCd -= dt;
      if (soul.stepped) {
        placeSoul();
        soulA.mixer.update(0.22 + rnd() * 0.12);
        if (sd < 4.5 && game.approachCd <= 0) { A.play('sobrenatural/alma_aproxima', { pos: [soul.x, 1.2, soul.z] }); game.approachCd = 5; }
        if (sd < 3 && game.scaredCd <= 0) { nuno.play('HitRecieve', 0.1, { once: true }); A.play('corpo/respiracao_assustada', { pos: [player.x, 1.5, player.z], vol: 0.7 }); game.scaredCd = 7; }
      }
      if (res === 'touch') die();
      const near = flags.soulsOff ? 99 : sd;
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
    if (game.state === 'dying') game.dying -= dt;
    if (markT > 0) { markT -= dt; marker.visible = markT > 0 && Math.floor(markT * 10) % 2 === 0; }

    // ---------- desenho ----------
    nuno.root.position.set(player.x, 0, player.z);
    nuno.root.rotation.y = player.facing;
    if (!paused) {
      nuno.locomote(walkSpeed, run);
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
    pShadow.position.set(player.x, 0.012, player.z);

    // alma: imóvel na luz; no escuro, espasmos da cabeça entre passos
    if (!soul.lit && game.state === 'play' && !paused) {
      game.twitch -= dt;
      if (game.twitch <= 0 && soulA.bones.Head) {
        game.twitch = 0.3 + rnd() * 0.9;
        soulA.bones.Head.rotation.z += (rnd() - 0.5) * 0.5;
        soulA.bones.Head.rotation.z = Math.max(-0.5, Math.min(0.5, soulA.bones.Head.rotation.z));
      }
    }
    soulA.root.visible = sShadow.visible = !flags.soulsOff && game.state !== 'intro';

    // candeeiros: emissão, brilho, zumbido e falhas
    for (let i = 0; i < st.lamps.length; i++) {
      const L = st.lamps[i], l = lampLights[i], k = l.k;
      L.mat.uniforms.uEmissive.value.setRGB(0.87 * k, 0.94 * k, 0.82 * k);
      L.glowMat.uniforms.uColor.value.setRGB(0.6 * k, 0.68 * k, 0.56 * k);
      L.glow.quaternion.copy(camera.quaternion);
      if (amb.lamps && amb.lamps[i]) amb.lamps[i].set({ vol: 0.5 * k });
      if (l.prevK > 0.6 && k < 0.2 && A.ready && (l.cd || 0) < t) { A.play('ambiente/candeeiro_falha', { bus: 'amb', pos: [l.x, l.y, l.z], vol: 0.7 }); l.cd = t + 1.5; }
    }
    st.interiorBulb.uniforms.uEmissive.value.setRGB(interior.k, 0.75 * interior.k, 0.42 * interior.k);
    st.signalGlow.quaternion.copy(camera.quaternion);
    const rk = roadLight.k;
    st.roadLamp.mat.uniforms.uEmissive.value.setRGB(rk, 0.62 * rk, 0.3 * rk);
    st.roadLamp.glowMat.uniforms.uColor.value.setRGB(0.7 * rk, 0.42 * rk, 0.18 * rk);
    st.roadLamp.glow.quaternion.copy(camera.quaternion);
    st.clock.hour.rotation.z = -((11 + 59 / 60) / 12) * Math.PI * 2;
    st.clock.minute.rotation.z = -(59 / 60) * Math.PI * 2;

    // câmara de jogo
    if (game.state !== 'intro') {
      gameplayCamera(dt, false);
      camera.lookAt(game.aim);
    }

    // clicáveis: brilho ao aproximar ou com o cursor por cima; cursor diferente
    hoverObj = null;
    if (game.state === 'play' && !paused && input.hover && !touch) hoverObj = pickObject(input.hover.x, input.hover.y);
    canvas.classList.toggle('over-obj', !!hoverObj);
    for (const c of clickables) {
      const d = Math.hypot(player.x - c.o.hit[0], player.z - c.o.hit[2]);
      const want = game.state !== 'play' ? 0 : c.o === hoverObj ? 1 : d < 2.8 ? 0.55 * (1 - d / 2.8) + 0.2 : d < 9 ? 0.13 : 0;
      c.k += (want - c.k) * Math.min(1, dt * 6);
      const pulse = 0.85 + 0.15 * Math.sin(t * 3 + c.o.hit[0]);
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
    const tr = inside || occl ? 0 : 1, tf = inside || occl ? 0.14 : 1;
    C.alpha.roof += (tr - C.alpha.roof) * Math.min(1, dt * 6);
    C.alpha.facade += (tf - C.alpha.facade) * Math.min(1, dt * 6);
    for (const m of C.roof) m.uniforms.uAlpha.value = C.alpha.roof;
    for (const m of C.facade) m.uniforms.uAlpha.value = C.alpha.facade;
    void I;

    // som: ouvinte no Nuno, reverb por zona, vento mais baixo dentro
    A.setListener(player.x, 1.6, player.z);
    A.setZone(inside ? 'interior' : 'aberto');
    if (amb.wind) amb.wind.set({ vol: inside ? 0.22 : 0.55 });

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
    R.post.uTear.value = !settings.reduceMotion && game.state === 'dying' && game.dying > 0 ? Math.min(1, (1.3 - game.dying) * 2.5) : 0;
    if (game.fadeIn > 0) game.fadeIn = Math.max(0, game.fadeIn - dt * 0.7);
    R.post.uFade.value = game.state === 'dying' ? Math.min(1, Math.max(0, (0.5 - game.dying) / 0.5)) : game.fadeIn;
    hud.update(dt, { lighter, matches: game.run.matches, loop: game.run.loop, clock: watch(game.run), t });

    R.renderer.info.reset();
    R.render(scene, camera);
    if (dbg) dbg.frame(dt, { calls: R.renderer.info.render.calls, tris: R.renderer.info.render.triangles, soul: soul.lit ? 'parada (luz)' : 'escuro' });
    requestAnimationFrame(frame);
  }

  function gameplayCamera(dt, instant) {
    const k = instant ? 1 : 1 - Math.exp(-CONFIG.cam.follow * dt);
    game.camTarget.x += (player.x - game.camTarget.x) * k;
    game.camTarget.z += (player.z - game.camTarget.z) * k;
    const pk = game.portraitK || 0, PC = CONFIG.cam.portrait;
    const pitch = (CONFIG.cam.pitch + (PC.pitch - CONFIG.cam.pitch) * pk) * deg, d = game.camDist;
    const yaw = (CONFIG.cam.yaw + ((CONFIG.camYawPortrait ?? PC.yaw) - CONFIG.cam.yaw) * pk) * deg;
    game.yaw = yaw;
    // em retrato a câmara roda e olha um pouco à frente: o Nuno fica mais abaixo e a plataforma ocupa a altura do ecrã
    game.aim.copy(game.camTarget);
    game.aim.x -= Math.sin(yaw) * PC.lookAhead * pk;
    game.aim.z -= Math.cos(yaw) * PC.lookAhead * pk;
    camOff.set(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d);
    camera.position.copy(game.aim).add(camOff);
  }

  requestAnimationFrame(frame);
  document.body.classList.add('ready');
}

boot().catch((e) => {
  console.error(e);
  const s = document.getElementById('stPhase');
  if (s) s.textContent = 'Erro ao arrancar: ' + e.message;
});
