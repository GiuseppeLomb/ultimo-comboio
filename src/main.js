import * as THREE from 'three';
import { CONFIG } from './data/config.js';
import { STATION } from './data/station.js';
import { TXT } from './data/texts.js';
import { createRenderer, U, MAXL } from './render/ps1.js';
import { makeTextures } from './render/textures.js';
import { makeMaterials } from './render/materials.js';
import { buildStation } from './render/station.js';
import { makePlayer, makeSoul, makeHomeless, makeShadow, poseWalk, poseSoul } from './render/characters.js';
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
import { createSound } from './audio/sound.js';

const DEBUG = new URLSearchParams(location.search).get('debug') === '1';
const deg = Math.PI / 180;

async function boot() {
  try {
    const f = new FontFace('VT323', 'url(fonts/VT323-Regular.ttf)');
    document.fonts.add(f);
    await f.load();
  } catch (e) { /* segue com a fonte de recurso */ }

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
  const camera = new THREE.PerspectiveCamera(CONFIG.cam.fov, 16 / 9, 0.5, 90);

  const T = makeTextures();
  const M = makeMaterials(T);
  const st = buildStation(scene, M, STATION);
  const fog = makeFogLayers(scene, M);

  const P = makePlayer(M);
  scene.add(P.root);
  const pShadow = makeShadow(M, 0.75);
  scene.add(pShadow);
  const SL = makeSoul(M);
  scene.add(SL.root);
  const sShadow = makeShadow(M, 0.7);
  scene.add(sShadow);
  const HL = makeHomeless(M, STATION);
  scene.add(HL.h.root);
  scene.add(HL.papers);

  const mb = new Builder();
  const markMat = M.glow;
  mb.decal(markMat, 0, 0.02, 0, 0.5, 0.5);
  const marker = mb.mesh();
  marker.visible = false;
  scene.add(marker);

  // ---------- estado lógico ----------
  const grid = buildNav(STATION.nav, CONFIG.player.radius);
  const soulGrid = buildNav(STATION.nav, 0.2);
  const sp = STATION.spawn;
  const player = createPlayer(sp.x, sp.z, sp.facing);
  const lighter = createLighter(CONFIG.lighter.gas);
  const soul = createSoul(0, STATION.soulTest.x, STATION.soulTest.z);
  const rnd = rng(4413);
  const LL = STATION.lampLight;
  const lampLights = STATION.lamps.map((l) => ({ id: l.id, x: l.x, y: STATION.lampHeight - 0.1, z: l.z, range: LL.range, intensity: LL.intensity, color: LL.color, fault: l.fault, k: 1 }));
  const interior = { ...STATION.interior, k: 1 };
  const signal = { ...STATION.signal, k: 1 };
  const roadLight = { ...STATION.roadLamp, k: 1 };
  const CL = CONFIG.lighter;
  const lighterLight = { x: 0, y: 0, z: 0, range: CL.range, intensity: CL.intensity, color: CL.color, k: 0 };
  const lights = [...lampLights, interior, signal, roadLight, lighterLight];

  const hud = createHud(TXT);
  const input = createInput(canvas, hud.els);
  const sound = createSound();
  let dbg = null;

  const game = {
    running: false, t: 0, dying: 0, fadeIn: 0, walkPhase: 0, walkAmt: 0, twitch: 0,
    grid, scene,
    camTarget: new THREE.Vector3(sp.x, 0.8, sp.z),
    camDist: CONFIG.cam.dist,
    reset() {
      player.x = sp.x; player.z = sp.z; player.facing = sp.facing; setPath(player, null);
      lighter.gas = lighter.max; lighter.on = false;
      resetSoul(soul);
      placeSoul();
      game.dying = 0; game.fadeIn = 1;
      game.camTarget.set(sp.x, 0.8, sp.z);
    },
    setPs1(on) {
      R.post.uDither.value = on ? 1 : 0;
      CONFIG.snap = on ? 0.5 : 100;
      R.resize(camera);
    },
    debugSoulNear() {
      soul.x = player.x + 4; soul.z = player.z; soul.path = null;
      placeSoul();
    },
  };
  if (DEBUG) {
    const { createDebug } = await import('./ui/debug.js');
    dbg = createDebug(game);
    window.__uc = { game, player, soul, lighter, toggleLighter };
  }

  function placeSoul() {
    SL.root.position.set(soul.x, 0, soul.z);
    SL.root.rotation.y = soul.facing;
    poseSoul(SL, soul.pose, game.t);
    sShadow.position.set(soul.x, 0.012, soul.z);
  }
  placeSoul();

  function fitCamera() {
    R.resize(camera);
    const aspect = camera.aspect;
    const need = CONFIG.cam.minWidth / (2 * Math.tan((CONFIG.cam.fov * deg) / 2) * aspect);
    game.camDist = Math.min(18.5, Math.max(CONFIG.cam.dist, need));
    U.uFogNear.value = game.camDist - 1.5;
    U.uFogFar.value = game.camDist + 13;
  }
  fitCamera();
  window.addEventListener('resize', fitCamera);
  window.addEventListener('orientationchange', () => setTimeout(fitCamera, 200));

  // ---------- ecrã inicial ----------
  const start = document.getElementById('start');
  document.getElementById('stWarn').textContent = TXT.warning;
  document.getElementById('stTitle').textContent = TXT.title;
  document.getElementById('stPhase').textContent = TXT.phase;
  document.getElementById('stHint').textContent = matchMedia('(pointer: coarse)').matches ? TXT.hintTouch : TXT.hintDesk;
  const btn = document.getElementById('stEnter');
  btn.textContent = TXT.enter;
  btn.addEventListener('click', () => {
    sound.start();
    start.classList.add('off');
    game.running = true;
    game.fadeIn = 1;
    hud.say(TXT.arrive, 2.6);
  });
  hud.els.btn.addEventListener('pointerdown', (e) => { e.preventDefault(); input.toggleLighter = true; });
  document.addEventListener('visibilitychange', () => sound.resume());

  // ---------- ciclo ----------
  const ray = new THREE.Raycaster();
  const ground = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), hit = new THREE.Vector3();
  const camOff = new THREE.Vector3();
  let last = performance.now(), markT = 0;

  function screenToGround(cx, cy) {
    const r = canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ndc, camera);
    return ray.ray.intersectPlane(ground, hit) ? hit : null;
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.t += dt;
    const t = game.t;
    const flags = dbg ? dbg.flags : {};

    // luzes (lógica)
    for (const l of lampLights) l.k = flags.lampsOff ? 0 : lampFlicker(l.id, l.fault, t);
    interior.k = lampFlicker(interior.id, interior.fault, t);
    roadLight.k = lampFlicker(roadLight.id, roadLight.fault, t);

    if (game.running && game.dying <= 0) {
      // entrada
      if (input.toggleLighter) {
        input.toggleLighter = false;
        const was = lighter.on;
        toggleLighter(lighter);
        sound.click();
        if (!was && !lighter.on) hud.say(TXT.noGas, 2);
      }
      while (input.clicks.length) {
        const c = input.clicks.shift();
        const g = screenToGround(c.x, c.y);
        if (g) {
          const path = findPath(grid, player.x, player.z, g.x, g.z);
          setPath(player, path);
          if (path) { marker.position.set(path[path.length - 1].x, 0, path[path.length - 1].z); marker.visible = true; markT = 0.6; }
        }
      }
      const ax = input.axis();
      const yaw = CONFIG.cam.yaw * deg;
      const wx = ax.x * Math.cos(yaw) + ax.y * Math.sin(yaw);
      const wz = -ax.x * Math.sin(yaw) + ax.y * Math.cos(yaw);
      updatePlayer(player, { x: wx, z: wz, run: input.run() }, grid, CONFIG.player, dt);
      updateLighter(lighter, dt, flags.infiniteGas);

      // alma de teste
      const res = updateSoul(soul, { grid: soulGrid, player, lights, cfg: CONFIG.soul, rng: rnd, active: !flags.soulsOff }, dt);
      const sd = Math.hypot(soul.x - player.x, soul.z - player.z);
      if (soul.stepped) {
        placeSoul();
        sound.step(Math.pow(Math.max(0, 1 - sd / 14), 2));
      }
      if (res === 'touch') {
        game.dying = 1.6;
        lighter.on = false;
        sound.tear();
        hud.say(TXT.touched, 2.2);
      }
      sound.heartbeat(dt, flags.soulsOff ? 0 : Math.max(0, 1 - sd / 7));
    } else {
      input.clicks.length = 0;
      input.toggleLighter = false;
    }
    if (game.dying > 0) {
      game.dying -= dt;
      if (game.dying <= 0) game.reset();
    }
    if (markT > 0) { markT -= dt; marker.visible = markT > 0 && Math.floor(markT * 10) % 2 === 0; }

    // ---------- desenho ----------
    // jogador
    P.root.position.set(player.x, 0, player.z);
    P.root.rotation.y = player.facing;
    const moving = player.moving ? 1 : 0;
    game.walkAmt += (moving - game.walkAmt) * Math.min(1, dt * 10);
    game.walkPhase += player.speed * dt * 4.4;
    const run = player.speed > CONFIG.player.speed + 0.3 ? 1 : 0;
    poseWalk(P, game.walkPhase, game.walkAmt, run, t);
    P.lighter.visible = P.flame.visible = lighter.on;
    if (lighter.on) {
      P.armR.sh.rotation.x = -1.15; P.armR.sh.rotation.z = -0.2; P.armR.el.rotation.x = -0.55;
      const f = 0.85 + 0.15 * Math.sin(t * 31) * Math.sin(t * 17.3);
      P.flame.scale.set(1, f * (1 + 0.1 * Math.sin(t * 43)), 1);
      P.armR.hand.getWorldQuaternion(tmpQ);
      P.flame.quaternion.copy(tmpQ.invert().multiply(camera.quaternion));
      P.flame.getWorldPosition(tmpV);
      lighterLight.x = tmpV.x; lighterLight.y = tmpV.y + 0.05; lighterLight.z = tmpV.z;
      lighterLight.k = 1;
      lighterLight.flick = f;
    } else lighterLight.k = 0;
    sound.flame(lighter.on);
    pShadow.position.set(player.x, 0.012, player.z);

    // alma: imóvel na luz; no escuro, pequenos espasmos entre passos
    if (!soul.lit && game.running) {
      game.twitch -= dt;
      if (game.twitch <= 0) { game.twitch = 0.3 + rnd() * 0.9; SL.head.rotation.y = (rnd() - 0.5) * 0.8; }
    }
    SL.root.visible = !(dbg && dbg.flags.soulsOff);
    sShadow.visible = SL.root.visible;

    // candeeiros
    for (let i = 0; i < st.lamps.length; i++) {
      const L = st.lamps[i], k = lampLights[i].k;
      L.mat.uniforms.uEmissive.value.setRGB(0.87 * k, 0.94 * k, 0.82 * k);
      L.mat.uniforms.uColor.value.setScalar(k > 0.5 ? 1 : 0.2);
      L.glowMat.uniforms.uColor.value.setRGB(0.6 * k, 0.68 * k, 0.56 * k);
      L.glow.quaternion.copy(camera.quaternion);
    }
    st.interiorBulb.uniforms.uEmissive.value.setRGB(1.0 * interior.k, 0.75 * interior.k, 0.42 * interior.k);
    st.signalGlow.quaternion.copy(camera.quaternion);
    const rk = roadLight.k;
    st.roadLamp.mat.uniforms.uEmissive.value.setRGB(1.0 * rk, 0.62 * rk, 0.3 * rk);
    st.roadLamp.glowMat.uniforms.uColor.value.setRGB(0.7 * rk, 0.42 * rk, 0.18 * rk);
    st.roadLamp.glow.quaternion.copy(camera.quaternion);
    let hum = 0;
    for (const l of lampLights) hum += l.k * Math.max(0, 1 - Math.hypot(l.x - player.x, l.z - player.z) / 9);
    sound.hum(Math.min(1, hum));

    // relógio: sempre 23:59
    st.clock.hour.rotation.z = -((11 + 59 / 60) / 12) * Math.PI * 2;
    st.clock.minute.rotation.z = -(59 / 60) * Math.PI * 2;

    // câmara
    const k = 1 - Math.exp(-CONFIG.cam.follow * dt);
    game.camTarget.x += (player.x - game.camTarget.x) * k;
    game.camTarget.z += (player.z - game.camTarget.z) * k;
    const pitch = CONFIG.cam.pitch * deg, yaw = CONFIG.cam.yaw * deg, d = game.camDist;
    camOff.set(Math.sin(yaw) * Math.cos(pitch) * d, Math.sin(pitch) * d, Math.cos(yaw) * Math.cos(pitch) * d);
    camera.position.copy(game.camTarget).add(camOff);
    camera.lookAt(game.camTarget);

    // corte do edifício (telhado some quando estás dentro ou atrás)
    const C = st.cut, I = C.interior;
    const inside = player.x > I[0] && player.x < I[2] && player.z > I[1] && player.z < I[3];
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
    R.post.uTear.value = game.dying > 0 ? Math.min(1, (1.6 - game.dying) * 2.5) : 0;
    if (game.fadeIn > 0) game.fadeIn = Math.max(0, game.fadeIn - dt * 0.8);
    R.post.uFade.value = game.dying > 0 ? Math.max(0, (0.6 - game.dying) / 0.6) : game.fadeIn;
    hud.update(dt, lighter);

    R.renderer.info.reset();
    R.render(scene, camera);
    if (dbg) dbg.frame(dt, { calls: R.renderer.info.render.calls, tris: R.renderer.info.render.triangles, soul: soul.lit ? 'parada (luz)' : 'escuro' });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  document.body.classList.add('ready');
}

boot().catch((e) => {
  console.error(e);
  const s = document.getElementById('stHint');
  if (s) s.textContent = 'Erro ao arrancar: ' + e.message;
});
