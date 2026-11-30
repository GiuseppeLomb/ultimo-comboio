// Fase 4: o que muda em cada volta, ligado ao jogo (GUIÃO §5–§10).
// Almas e Inês no comboio, lanterna e apitos, saída para o túnel com o signo, telefone, Morse, intercomunicador,
// e as mudanças de cenário por volta (Custódio, estação a apodrecer, comboio com sangue e vidros partidos).
// A lógica pura está em src/logic/story.js; aqui só se desenha, toca e liga.
import * as THREE from 'three';
import { SOULS, soulView } from '../data/souls.js';
import { INES } from '../data/train_objects.js';
import { STORY, takeLantern, dropLantern, giveLantern, tickLantern, trainLightK, inOutage, morseOn, morseActive, MORSE_TEXT, MORSE_CYCLE, hangLanternOk, alvoradaReady, intercomLine, selfWhistle } from '../logic/story.js';
import { createSoul, updateSoul } from '../logic/souls.js';
import { lightAt } from '../logic/lights.js';
import { findPath } from '../logic/nav.js';
import { createPlayer, updatePlayer, setPath } from '../logic/player.js';
import { checkSaimao } from '../logic/saimao.js';
import { makeSoul, makeInes, makeLantern, sitPose, sitAt, standPose, deitarNoBanco, recorte, newspaperFaceMesh, makeShadow } from '../render/characters.js';
import { Builder, T as TM, V } from '../render/builder.js';
import { ps1Mat } from '../render/ps1.js';

export function createStory(K) {
  const { scene, lib, M, Tex, tr, STATION, TRAIN, TZ, game, player, pLocal, A, music, hud, TXT, CONFIG, rnd } = K;
  const gore = K.gore;
  const noComboio = gore ? gore.anexo(tr.group) : null; // sangue que anda com o comboio (V5, Inês)
  const noTunel = gore && K.trv ? gore.anexo(K.trv.tunnel) : null;
  const ferroMat = M.metalDark;
  const W2 = TRAIN.width / 2;
  const NX = tr.length;
  const run = () => game.run;
  const gx = () => tr.group.position.x;
  // cenas já desenhadas: as variantes de texto com "scene" só valem quando estão aqui (ver run.variantFor)
  const ready = new Set(['custodio_sentado', 'custodio_de_pe', 'relogio_para_tras', 'telefone_toca', 'estacao_apodrece', 'horario_alvorada']);

  // ---------- troca de texturas por volta: a textura passa a usar a fonte da variante (serve a todos os materiais).
  // As variantes têm os mesmos parâmetros e vão para a GPU no pré-aquecimento (main.js), por isso trocar
  // não desenha nem reenvia nada (auditoria D04).
  const SWAPS = [[Tex.signSantaLuzia, Tex.signSantaLuziaRot], [Tex.horario, Tex.horarioAlv], [Tex.trainSeat, Tex.trainSeatTorn], [Tex.trainGlass, Tex.trainGlassBroken], [Tex.azPanel, Tex.azPanelRot], [Tex.fachadaSuja, Tex.fachadaPodre]].filter(([a, b]) => a && b);
  for (const [a, b] of SWAPS) {
    for (const k of ['wrapS', 'wrapT', 'magFilter', 'minFilter', 'anisotropy', 'colorSpace', 'generateMipmaps', 'flipY', 'premultiplyAlpha', 'format', 'type', 'unpackAlignment']) b[k] = a[k];
    b.needsUpdate = true;
  }
  const orig = new Map();
  function swapTex(tex, src) {
    if (!orig.has(tex)) orig.set(tex, tex.source);
    const s = src ? src.source : orig.get(tex);
    if (tex.source === s) return;
    tex.source = s; tex.needsUpdate = true;
  }

  // ---------- estação a apodrecer (V4+): poças ----------
  const pb = new Builder();
  for (const [x, z, w, d] of [[-10.5, -0.4, 2.2, 1.1], [-5.6, -2.9, 1.6, 0.9], [-1.2, 0.3, 2.6, 1.0], [3.2, -1.2, 1.8, 1.2], [7.4, 0.1, 2.4, 0.9], [12.6, -2.4, 1.6, 1.0], [-13.6, -3.1, 1.4, 0.8]])
    pb.decal(M.puddle, x, 0.012, z, w, d, (x * 0.37) % 1);
  const puddles = pb.mesh();
  puddles.visible = false;
  scene.add(puddles);

  // ---------- comboio por volta: jornais nos bancos (V2+), mão de sangue na porta da cabine (V2+), sangue no chão (V4+) ----------
  const seats = tr.seats;
  const seatOf = (car, n) => seats.find((s) => s.car === car && s.n === n);
  const deco = { papers: new Builder(), hand: new Builder(), blood: new Builder() };
  for (const [car, n] of [[3, 2], [3, 7], [3, 17], [3, 26], [2, 3], [2, 14], [2, 22], [1, 5], [1, 18]]) {
    const s = seatOf(car, n);
    if (s) deco.papers.decal(M.newspaper, s.x, 0.52, s.z, 0.42, 0.34, (n * 0.7) % 1.5);
  }
  const cab = TRAIN.cars.find((c) => c.cab);
  deco.hand.vdecal(M.blood, 0, 0, 0, 0.3, 0.36, 0, { m: TM(cab.x0 - 0.16, 1.15, 0.12, -Math.PI / 2) });
  for (const [x, z, s] of [[4.2, 0.1, 0.9], [9.6, -0.2, 1.2], [12.1, 0.25, 0.7], [21.5, 0, 1.0], [30.2, -0.1, 0.8], [44.0, 0.2, 1.1], [52.6, 0, 0.7]]) deco.blood.decal(M.blood, x, 0.125, z, s, s * 0.8, x);
  const papers = deco.papers.mesh(), hand = deco.hand.mesh(), blood = deco.blood.mesh();
  for (const m of [papers, hand, blood]) { m.visible = false; tr.group.add(m); }

  // ---------- almas ----------
  const souls = SOULS.map((def, i) => {
    const a = makeSoul(lib, M, def.modelo);
    a.root.visible = false;
    tr.group.add(a.root);
    const sh = makeShadow(M, 0.6);
    sh.visible = false;
    tr.group.add(sh);
    const seat = seatOf(3, def.lugar);
    return { def, a, sh, seat, s: createSoul(i + 1, seat.x, 0), mode: 'off', read: false };
  });
  // assento dos bancos do comboio a 0,50 m (src/render/train.js)
  const SEAT_Y = 0.5;
  function placeSoul(so) {
    if (so.mode === 'seat') sitAt(so.a, so.sp, so.seat.x, SEAT_Y, so.seat.z, so.seat.face > 0 ? Math.PI / 2 : -Math.PI / 2);
    else { so.a.root.position.set(so.s.x, TRAIN.floor, so.s.z); so.a.root.rotation.y = so.s.facing; }
    so.sh.position.set(so.s.x, TRAIN.floor + 0.012, so.s.z);
  }
  // sentada (A02): a animação "Sentado", com a anca por cima do assento e as mãos no colo
  function soulSeat(so) {
    so.mode = 'seat';
    so.sp = sitPose(so.a, 0.15);
    so.s.x = so.s.hx = so.seat.x; so.s.z = so.s.hz = so.seat.z;
    so.s.path = null;
    placeSoul(so);
  }
  // de pé (A03): o balançar de zombie, cada uma noutro instante; anda aos solavancos com o andar de zombie
  function soulStand(so, x, z, facing) {
    so.mode = 'stand';
    standPose(so.a, 0, 'Balancar');
    so.a.actions.Balancar.time = (so.def.lugar * 0.37) % 1.1; so.a.mixer.update(0); so.a.touch();
    so.s.x = so.s.hx = x; so.s.z = so.s.hz = z; so.s.facing = facing; so.s.path = null;
    placeSoul(so);
  }
  function soulsForLoop(l) {
    souls.forEach((so, i) => {
      const on = l >= 3;
      so.a.root.visible = so.sh.visible = on;
      if (!on) { so.mode = 'off'; return; }
      if (l === 3 || l === 5) soulSeat(so);
      else if (l === 4) soulStand(so, so.seat.x + 0.3, (i % 2 ? 0.18 : -0.18), so.seat.face > 0 ? Math.PI / 2 : -Math.PI / 2);
      else soulStand(so, 16.4 + (i % 3) * 0.75, -0.42 + Math.floor(i / 3) * 0.84, Math.PI / 2); // V6: fecham o caminho para trás (75–84 cm entre elas)
    });
  }

  // ---------- Inês ----------
  let inesA = makeInes(lib, M);
  inesA.root.visible = false;
  scene.add(inesA.root);
  // o modelo definitivo chega depois do título (main.js): troca o provisório sem mexer no estado dela
  function trocarInes() {
    if (!lib.protos.ines || inesA.kind === 'ines') return;
    const velho = inesA;
    inesA = makeInes(lib, M);
    inesA.root.visible = velho.root.visible;
    inesA.root.position.copy(velho.root.position); inesA.root.rotation.copy(velho.root.rotation);
    scene.remove(velho.root); scene.add(inesA.root);
    if (ines.seated) inesSit();
  }
  // V5: duas almas que a levam (aparecem só nesse momento)
  const levadores = ['business', 'woman'].map((k) => { const a = makeSoul(lib, M, k); a.root.visible = false; a.frozen = false; scene.add(a.root); return a; });
  const inesSh = makeShadow(M, 0.6);
  inesSh.visible = false;
  scene.add(inesSh);
  const inesSeat = seatOf(2, 10);
  const ines = { st: 'off', p: createPlayer(0, 0), repath: 0, dark: 0, talked: 0, seated: false, cueGone: false };
  // sentada encolhida, de cabeça baixa (com medo)
  function inesSit() { ines.sp = sitPose(inesA, 0.35); ines.seated = true; inesA.frozen = true; ines.p.x = inesSeat.x; ines.p.z = inesSeat.z; setPath(ines.p, null); }
  function inesStand() {
    if (ines.seated) { ines.seated = false; inesA.pose('Idle', 0); inesA.frozen = false; inesA.play('Idle', 0); }
    if (ines.encolhida) { ines.encolhida = false; inesA.play('Idle', 0.4); }
  }
  // V5: encolhida no chão, abraçada aos joelhos, no corredor junto ao lugar dela
  function inesEncolher() { ines.encolhida = true; setPath(ines.p, null); inesA.frozen = false; inesA.play('Encolhida', 0.5); }

  // ---------- lanterna ----------
  const lantern = makeLantern(M);
  lantern.visible = false;
  scene.add(lantern);
  const lanternLight = { x: 0, y: 0, z: 0, range: 5.2, intensity: 1.7, color: [1.0, 0.86, 0.6], k: 0 };
  K.lights.push(lanternLight);
  const SUP = new THREE.Vector3(57.55, 1.36, -W2 + 0.22), HOOK = new THREE.Vector3(NX + 0.24, 0.62, 0);
  const wrist = new THREE.Vector3();

  // ---------- signo desenhado no chão do túnel ----------
  let signMesh = null;
  function placeSign(strokes, lx, lz) {
    const c = document.createElement('canvas'); c.width = c.height = 128;
    const g = c.getContext('2d');
    // giz a brilhar no escuro (B10): o traço com um halo esverdeado à volta
    g.lineCap = g.lineJoin = 'round';
    for (const [w, cor, blur] of [[7, 'rgba(150,200,170,0.35)', 8], [3, '#ffffff', 2]]) {
      g.strokeStyle = cor; g.lineWidth = w; g.shadowColor = 'rgba(170,230,190,0.9)'; g.shadowBlur = blur;
      for (const s of strokes) { g.beginPath(); s.forEach((p, i) => (i ? g.lineTo(p.x * 128 / 240, p.y * 128 / 240) : g.moveTo(p.x * 128 / 240, p.y * 128 / 240))); g.stroke(); }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearMipmapLinearFilter;
    const mat = ps1Mat({ map: tex, additive: true, unlit: true, color: 0xc8dcc8 });
    const b = new Builder();
    b.decal(mat, lx, STATION.track.bed + 0.14, lz, 1.7, 1.7, 0);
    if (signMesh) tr.group.remove(signMesh);
    signMesh = b.mesh();
    tr.group.add(signMesh);
    game.saimaoAt = { x: lx, z: lz };
  }

  // ---------- volta: muda o cenário ----------
  function setLoop(l) {
    const f = run().flags;
    // Custódio
    const HL = K.HL, a = HL.a;
    a.root.rotation.set(0, 0, 0);
    recorte(a);
    if (l <= 1) { deitarNoBanco(a, STATION); HL.papers.visible = true; } // V1: deitado de lado, coberto de jornais
    else if (l <= 3) { // V2–V3: sentado no banco, de cabeça caída
      const sp = sitPose(a, 0.55);
      sitAt(a, sp, STATION.homeless.x, 0.46, -3.58, 0, 0); // pés no chão
      HL.papers.visible = false;
      // o casaco que pende por baixo do assento fica dentro do banco (não atravessa à vista)
      recorte(a, new THREE.Vector3(STATION.bench.x0 + 0.02, -1, -3.96), new THREE.Vector3(STATION.bench.x1 - 0.02, 0.455, -3.37));
    } else { // V4–V6: de pé na beira da plataforma, a balançar, ombros caídos, virado para a via
      standPose(a, 0.15, 'Balancar');
      a.root.position.set(-6.5, 0, 0.78);
      a.root.rotation.y = f.viu_rosto ? Math.PI : 0; // de costas para a plataforma até se virar
      HL.papers.visible = false;
    }
    a.frozen = true;
    a.touch();
    a.key.visible = !f.roubou_chave;
    if (f.tapou_cara && !HL.face) { HL.face = newspaperFaceMesh(M); a.attach(HL.face, 'Head', a.boneLocal('Head').clone().add(new THREE.Vector3(0, 0.08, 0.02))); }
    if (HL.face) HL.face.visible = !!f.tapou_cara;
    // estação e comboio
    puddles.visible = l >= 4;
    swapTex(Tex.signSantaLuzia, l >= 4 ? Tex.signSantaLuziaRot : null);
    if (Tex.azPanelRot) swapTex(Tex.azPanel, l >= 4 ? Tex.azPanelRot : null); // azulejo com letras caídas (SANT  LUZ A)
    if (Tex.fachadaPodre) swapTex(Tex.fachadaSuja, l >= 4 ? Tex.fachadaPodre : null); // mais humidade e bolor
    swapTex(Tex.horario, l >= 5 ? Tex.horarioAlv : null);
    swapTex(Tex.trainSeat, l >= 4 ? Tex.trainSeatTorn : null);
    swapTex(Tex.trainGlass, l >= 5 ? Tex.trainGlassBroken : null);
    papers.visible = hand.visible = l >= 2;
    blood.visible = l >= 4;
    if (tr.aoMudarVolta) tr.aoMudarVolta(l); // bancos de napa mais gastos na V4+ (comboio_modelos.js)
    lantern.visible = l >= 2;
    soulsForLoop(l);
    for (const a of levadores) a.root.visible = false;
    ines.encolhida = false;
    goreDaVolta(l);
    if (l >= 5 && ines.st === 'aboard') { inesStand(); ines.p.x = inesSeat.x; ines.p.z = inesSeat.z > 0 ? 0.3 : -0.3; } // V5: não volta a sentar-se; encolhe-se no chão, no corredor
    if (l < 3 || f.ines_morta) { ines.st = f.ines_morta ? 'gone' : 'off'; inesA.root.visible = inesSh.visible = false; }
  }

  // P7: o gore de cada volta (sai tudo na mudança de volta)
  function goreDaVolta(l) {
    if (!gore) return;
    gore.limpar();
    K.HL.semRosto = false;
    const red = K.settings && K.settings.goreReduced, BD = STATION.building;
    M.puddle.uniforms.uColor.value.setRGB(...(l >= 4 ? [0.72, 0.34, 0.32] : [1, 1, 1])); // V4: água negra-avermelhada
    if (l >= 4) { // a estação a apodrecer: sangue a escorrer da fachada e do muro, mãos no banco, poça a crescer
      gore.parede('parede', 6.05, 0.55, BD.z1 + 0.036, 1.1, 1.3);
      if (!red) {
        gore.parede('parede', 4.25, 0.9, BD.z1 + 0.036, 0.8, 1.0);
        gore.parede('parede', -1.6, 0.45, -3.99, 1.0, 1.1);
        gore.chao('maos', -1.5, 0.466, -3.62, 0.8, 0.4, 0.1);
        gore.parede('maos', -2.3, 0.62, -3.88, 0.7, 0.35);
      }
      gore.poca(-1.1, 0, -2.95, 0.75, 25);
    }
    if (l === 3 && noTunel) { // túnel: mãos ensanguentadas nas paredes
      for (let i = 0; i < (red ? 2 : 7); i++) gore.parede('maos', -48 + i * 14 + (i % 2) * 3, STATION.track.bed + 0.9 + (i % 3) * 0.35, STATION.track.z - 3.3 + 0.04, 0.7, 0.35, 0, noTunel);
    }
    if (l >= 5 && noComboio) { // o acidente: sangue nos bancos e no chão, ferros dobrados a atravessar os bancos
      for (const [x, z, r] of [[5.2, -0.3, 0.45], [9.6, 0.25, 0.3], [24.5, -0.2, 0.5], [41.0, 0.3, 0.35]]) gore.poca(x, TRAIN.floor, z, red ? r * 0.5 : r, 0.1, noComboio);
      if (!red) for (const [x, z] of [[4.8, -0.9], [10.1, 0.9], [23.9, -0.95]]) gore.chao('parede', x, 0.56, z, 0.45, 0.45, x, noComboio);
      gore.ferros(noComboio, ferroMat, [
        [[6.4, 2.1, -1.35], [6.8, 1.3, -0.95], [7.4, 0.62, -0.7]],
        [[12.2, 2.3, 1.35], [12.0, 1.4, 0.9], [11.5, 0.6, 0.65]],
        [[25.6, 2.2, -1.35], [25.2, 1.1, -0.8], [25.9, 0.55, -0.5]],
      ]);
      if (!red) for (const so of souls) gore.ferida(so.a);
    }
  }

  function reset() {
    game.tunnelDoors = false; game.outside = false; game.saimaoAt = null;
    if (signMesh) { tr.group.remove(signMesh); signMesh = null; }
    ines.st = 'off'; ines.dark = 0; ines.talked = 0; ines.cueGone = false;
    inesA.root.visible = inesSh.visible = false;
    tr.cabDoor.visible = true;
    tr.group.rotation.set(0, 0, 0);
    st.morseT = 0; st.ring = 0; st.steps = 12; st.phoneCue = false; st.stepsCue = false;
    setLoop(1);
  }
  const st = { morseT: 0, ring: 0, steps: 12, phoneCue: false, stepsCue: false, prevTotal: 0 };

  // ---------- luz perto de um ponto do mundo (isqueiro ou lanterna na mão) ----------
  function personalLight(wx, wz, r = 3.2) {
    const d = Math.hypot(player.x - wx, player.z - wz);
    return (K.lighter.on && d < r) || (run().lantern && run().lantern.by === 'nuno' && d < r + 0.5);
  }

  // ---------- eventos da volta ----------
  function onLoopEvent(ev) {
    const r = run();
    if (ev.type === 'volta') {
      setLoop(ev.loop);
      if (ines.st === 'gone' && !ines.cueGone && game.aboard) { ines.cueGone = true; hud.say(TXT.inesGone, 2.6); }
    } else if (ev.type === 'portas_abrem' && r.loop === 3 && ines.st === 'off' && !r.flags.ines_morta) {
      // a Inês chega a correr pela estrada e entra
      ines.st = 'run';
      ines.p.x = -25.2; ines.p.z = -10; // vem a correr pela estrada
      const door = 20.0;
      setPath(ines.p, findPath(K.grids.station, ines.p.x, ines.p.z, TRAIN.dockX + door, STATION.platform.z1 - 0.3));
      ines.door = door;
      inesStand(); inesA.frozen = false;
      inesA.root.visible = inesSh.visible = true;
      if (Math.hypot(player.x - ines.p.x, player.z - ines.p.z) < 25 || game.aboard) hud.say(TXT.inesHere, 2.4);
    } else if (ev.type === 'portas_fecham' && ines.st === 'run') {
      boardInes(ines.door);
    } else if (ev.type === 'viagem') {
      const line = intercomLine(r.loop);
      if (line && game.aboard) {
        A.play('objetos/intercomunicador_aviso', { vol: 0.9 });
        if (tr.intercomLuz) { tr.intercomLuz.visible = true; setTimeout(() => { tr.intercomLuz.visible = false; }, 5500); } // a luz do intercomunicador acende enquanto fala
        setTimeout(() => hud.say(`${TXT.intercomOn} ${line}`, 4), 1300);
      }
    }
  }
  function boardInes(door) {
    ines.st = 'aboard';
    ines.p.x = door; ines.p.z = -W2 + 0.45;
    setPath(ines.p, findPath(K.trainGrid(), ines.p.x, ines.p.z, inesSeat.x, inesSeat.z > 0 ? 0.3 : -0.3));
  }

  // ---------- luzes do comboio ----------
  function trainLight(ts, t) { return trainLightK(run(), ts, t); }

  // ---------- por fotograma ----------
  function update(dt, ts, t, playing, flags) {
    const r = run(), f = r.flags, l = r.loop;
    const G = gx();
    // lanterna: onde está e a luz que dá
    if (l >= 2) {
      const L = r.lantern;
      // na mão (A05): pendurada pela asa na mão que a segura (a da animação "Lanterna", com o braço afastado do corpo)
      if (L && L.by === 'nuno') { K.nuno.maoDe('Lanterna').getWorldPosition(wrist); lantern.position.set(wrist.x, wrist.y - 0.35, wrist.z); }
      else if (L && L.by === 'ines' && inesA.root.visible) { inesA.maoDe('Lanterna').getWorldPosition(wrist); lantern.position.set(wrist.x, wrist.y - 0.35, wrist.z); }
      else if (f.lanterna_gancho) lantern.position.set(G + HOOK.x, HOOK.y, TZ + HOOK.z);
      else lantern.position.set(G + SUP.x, SUP.y, TZ + SUP.z);
      lantern.userData.glow.quaternion.copy(K.camera.quaternion);
      const glow = l >= 6 && !L ? 1.6 : 1;
      lantern.userData.glow.scale.setScalar(glow * (0.9 + 0.1 * Math.sin(t * 7)));
      lanternLight.x = lantern.position.x; lanternLight.y = lantern.position.y + 0.2; lanternLight.z = lantern.position.z;
      lanternLight.k = ts.travel && !game.aboard && !L ? 0 : 1;
      lanternLight.intensity = l >= 6 && !L ? 2.4 : 1.7;
    } else lanternLight.k = 0;

    // comboio na V5 a meio da viagem: inclina, como no acidente
    const tilt = l === 5 && ts.travel ? -0.04 : 0;
    tr.group.rotation.x += (tilt - tr.group.rotation.x) * Math.min(1, dt * 0.8);
    tr.cabDoor.visible = !f.cabine_aberta;

    // relógio da estação: na V4+ anda para trás
    if (l >= 4) { K.st.clock.minute.rotation.z = -(59 / 60) * Math.PI * 2 + t * 0.35; K.st.clock.hour.rotation.z = -((11 + 59 / 60) / 12) * Math.PI * 2 + t * 0.03; }

    if (!playing) return;
    // apitos da lanterna
    for (const ev of tickLantern(r, dt)) {
      if (ev.type === 'apito') { A.play('comboio/apito_perto', { vol: 1 }); hud.say(TXT.whistle[ev.n - 1], 2); }
      else if (ev.type === 'final') setTimeout(() => K.endGame(ev.ending), 1200);
    }
    // V6: os apitos começam sozinhos
    if (selfWhistle(r, st.prevTotal)) A.play('comboio/apito_longe', { vol: 0.85 });
    st.prevTotal = r.total;

    // V2: o candeeiro 1 pisca ALVORADA em Morse quando ficas na estação; o caderno guarda os pontos e traços
    if (morseActive(r, game.aboard)) {
      const L1 = K.lampLights.find((x) => x.id === 1);
      L1.k = morseOn(t) ? 1 : 0.03;
      if (Math.hypot(player.x - L1.x, player.z - L1.z) < 10) {
        st.morseT += dt;
        if (st.morseT > MORSE_CYCLE && !K.meta.clues.morse) { K.record('morse', { text: TXT.morseClue.replace('{m}', MORSE_TEXT), loop: l }, ['morse']); hud.say(TXT.morseNote, 2.6); }
      }
    }
    // V3: o telefone da bilheteira toca até alguém atender
    if (l === STORY.phoneLoop && !game.aboard && !f.telefone_atendido) {
      st.ring -= dt;
      if (st.ring <= 0) {
        st.ring = 4.5;
        A.play('objetos/telefone_tocar', { pos: [6.37, 1.12, -4.62], vol: 0.9, ref: 2 });
        if (!st.phoneCue && Math.hypot(player.x - 6.4, player.z + 4.6) < 18) { st.phoneCue = true; hud.say(TXT.phoneRings, 2.4); }
      }
    }
    // V2: passos na carruagem 3 sem ninguém
    if (l === 2 && game.aboard && game.car !== 0) {
      st.steps -= dt;
      if (st.steps <= 0) {
        st.steps = 8 + rnd() * 7;
        for (let i = 0; i < 4; i++) setTimeout(() => A.play('passos/metal', { pos: [G + 9, 0.2, TZ], vol: 0.8 }), i * 480);
        if (!st.stepsCue) { st.stepsCue = true; hud.say(TXT.footstepsCar3, 2.6); }
      }
    }

    // almas: só se mexem no escuro, aos solavancos; luzes em coordenadas locais do comboio
    let near = 99;
    const active = game.aboard && l >= 3 && !flags.soulsOff;
    const localLights = K.lights.filter((x) => x.k > 0.01).map((x) => ({ ...x, x: x.x - G, z: x.z - TZ }));
    const grid = K.trainGrid();
    for (const so of souls) {
      if (so.mode === 'off') continue;
      const cfg = so.read ? { ...CONFIG.soul, stepMin: CONFIG.soul.stepMin * 0.55, stepMax: CONFIG.soul.stepMax * 0.55 } : CONFIG.soul;
      const inSign = f.saimao && game.saimaoAt && Math.hypot(so.s.x - game.saimaoAt.x, so.s.z - game.saimaoAt.z) < 1.9;
      // sentada no escuro: levanta-se para o corredor (os bancos não fazem parte da grelha)
      if (so.mode === 'seat' && active && !inSign && Math.hypot(pLocal.x - so.s.x, pLocal.z - so.s.z) < 8 && lightAt(localLights, so.s.x, 1, so.s.z) <= cfg.litThreshold) {
        soulStand(so, so.s.x, Math.sign(so.s.z) * 0.3, Math.atan2(pLocal.x - so.s.x, pLocal.z - so.s.z));
        A.play('comboio/rangido_metal', { pos: [G + so.s.x, 0.8, TZ + so.s.z], vol: 0.5 });
      }
      const res = updateSoul(so.s, { grid, player: pLocal, lights: localLights, cfg, rng: rnd, active: active && !inSign }, dt);
      if (so.s.stepped) {
        if (so.mode === 'seat') so.mode = 'stand';
        if (so.a.cur !== 'ZumbiAndar') so.a.play('ZumbiAndar', 0);
        so.a.mixer.update(0.22 + rnd() * 0.12);
        placeSoul(so);
        const d = Math.hypot(so.s.x - pLocal.x, so.s.z - pLocal.z);
        if (d < 4.5 && game.approachCd <= 0) { A.play('sobrenatural/alma_aproxima', { pos: [G + so.s.x, 1.2, TZ + so.s.z] }); game.approachCd = 5; }
      }
      if (game.aboard) near = Math.min(near, Math.hypot(so.s.x - pLocal.x, so.s.z - pLocal.z));
      if (res === 'touch' && game.state === 'play') { K.die(); return near; }
    }

    // Inês
    updateInes(dt, ts, t);

    // túnel da V3: fim da paragem com as portas abertas
    if (game.tunnelDoors && !ts.stopped) {
      game.tunnelDoors = false;
      if (game.outside) {
        const inSign = f.saimao && game.saimaoAt && Math.hypot(pLocal.x - game.saimaoAt.x, pLocal.z - game.saimaoAt.z) < 1.3;
        if (inSign) {
          f.ines_tunel = ines.st === 'aboard' && ines.p.z < -W2 - 0.2;
          hud.say(`${TXT.soulsCircle} ${TXT.tunnelLeave}`, 3);
          A.play('comboio/partida', { vol: 1 });
          setTimeout(() => K.endGame(3), 2600);
        } else K.die();
      }
    }
    game.outside = game.aboard && pLocal.z < -W2 - 0.25;
    return near;
  }

  function updateInes(dt, ts, t) {
    const r = run(), f = r.flags;
    if (ines.st === 'off' || ines.st === 'gone') return;
    const G = gx();
    if (ines.st === 'levada') { levar(dt, G); return; }
    if (ines.st === 'run') {
      updatePlayer(ines.p, { x: 0, z: 0, run: true }, K.grids.station, { ...CONFIG.player, speed: 3.2, run: 3.4 }, dt);
      inesA.root.position.set(ines.p.x, 0, ines.p.z);
      inesA.root.rotation.y = ines.p.facing;
      inesA.locomote(ines.p.speed, true);
      inesA.update(dt);
      inesSh.position.set(ines.p.x, 0.012, ines.p.z);
      if (!ines.p.path && ts.doorsOpen) boardInes(ines.door);
      return;
    }
    // a bordo (coordenadas locais)
    const dN = Math.hypot(pLocal.x - ines.p.x, pLocal.z - ines.p.z);
    const follow = game.aboard && dN < 8 && !inOutage(r);
    ines.repath -= dt;
    if (follow && dN > 1.4 && ines.repath <= 0) {
      ines.repath = 0.5;
      inesStand();
      const k = 1.1 / dN;
      setPath(ines.p, findPath(K.trainGrid(), ines.p.x, ines.p.z, pLocal.x + (ines.p.x - pLocal.x) * k, pLocal.z + (ines.p.z - pLocal.z) * k));
    } else if (!follow && !ines.seated && !ines.p.path && ines.repath <= 0) {
      ines.repath = 1;
      const tz = inesSeat.z > 0 ? 0.3 : -0.3;
      if (Math.hypot(ines.p.x - inesSeat.x, ines.p.z - tz) < 0.3) { if (r.loop >= 5) { if (!ines.encolhida) inesEncolher(); } else inesSit(); }
      else setPath(ines.p, findPath(K.trainGrid(), ines.p.x, ines.p.z, inesSeat.x, tz));
    }
    if (ines.encolhida) inesA.update(dt);
    else if (!ines.seated) {
      updatePlayer(ines.p, { x: 0, z: 0 }, K.trainGrid(), CONFIG.player, dt);
      inesA.braco = r.lantern && r.lantern.by === 'ines' ? 'Lanterna' : null;
      inesA.locomote(ines.p.speed, false);
      inesA.update(dt);
    }
    const y = ines.p.z < -W2 - 0.25 ? STATION.track.bed + 0.13 : TRAIN.floor;
    if (ines.seated) sitAt(inesA, ines.sp, G + inesSeat.x, SEAT_Y, TZ + inesSeat.z, inesSeat.face > 0 ? Math.PI / 2 : -Math.PI / 2);
    else { inesA.root.position.set(G + ines.p.x, y, TZ + ines.p.z); inesA.root.rotation.y = ines.p.facing; }
    inesSh.position.set(G + ines.p.x, (ines.seated ? TRAIN.floor : y) + 0.012, TZ + ines.p.z);
    inesA.root.visible = inesSh.visible = !(ts.travel && !game.aboard);
    // V5: as luzes falham 20 s; sem luz por perto (ou um fósforo dela), as almas levam-na
    if (inOutage(r)) {
      const lit = f.ines_luz || (game.aboard && personalLight(G + ines.p.x, TZ + ines.p.z, 3.5));
      ines.dark = lit ? Math.max(0, ines.dark - dt) : ines.dark + dt;
      if (ines.dark >= STORY.inesDark) takeInes();
    }
  }
  // V5: as almas levam-na. Duas almas surgem atrás dela, agarram-na e puxam-na de costas para o escuro do fundo da
  // carruagem (2,6 s); ela estende os braços para o Nuno e abana a cabeça. Depois some e vem a imagem.
  function takeInes() {
    const r = run();
    r.flags.ines_morta = true;
    if (r.lantern && r.lantern.by === 'ines') dropLantern(r);
    inesStand();
    ines.st = 'levada'; ines.levT = 0; ines.lev0 = { x: ines.p.x, z: ines.p.z }; ines.levP = undefined;
    setPath(ines.p, null);
    inesA.frozen = false; inesA.braco = null; inesA.play('Levada', 0.2);
    for (const a of levadores) { a.root.visible = true; a.play('Agarrar', 0); }
    A.play('sobrenatural/alma_aproxima', { vol: 1 });
  }
  function levar(dt, G) {
    const DUR = 2.6, t = (ines.levT += dt), k = Math.min(1, t / DUR), e = k * k * (3 - 2 * k);
    const x = ines.lev0.x - 2.2 * e, z = ines.lev0.z, y = TRAIN.floor;
    // P7: o rasto de quem é puxado, com as unhas a riscar o chão no início, e a poça onde some
    if (gore) {
      const px = ines.levP ?? ines.lev0.x;
      if (Math.abs(px - x) > 0.2) { gore.rasto(px, z, x, z, y, ines.levP === undefined, noComboio); ines.levP = x; }
      if (k >= 1) { gore.poca(x - 0.3, y, z, 0.55, 3, noComboio); gore.poca(x - 0.2, y, z + 0.5, 0.25, 2, noComboio); }
    }
    inesA.root.position.set(G + x, y, TZ + z); inesA.root.rotation.y = Math.PI / 2; // de frente para o Nuno, puxada para trás
    inesA.update(dt);
    levadores.forEach((a, i) => {
      a.root.position.set(G + x - 0.45, y, TZ + z + (i ? 0.32 : -0.32)); a.root.rotation.y = Math.PI / 2;
      a.update(dt);
    });
    inesSh.position.set(G + x, y + 0.012, TZ + z);
    if (k < 1) return;
    ines.st = 'gone';
    inesA.root.visible = inesSh.visible = false;
    for (const a of levadores) a.root.visible = false;
    if (game.aboard) {
      A.play('sobrenatural/impacto_imagem_choque', { vary: false });
      music.shock();
      K.overlay.show({ img: 'img_ines_levada', text: TXT.inesTaken, shock: true, minTime: 2 });
    }
  }

  // ---------- objetos dinâmicos (almas e Inês) ----------
  const dyn = [
    ...souls.map((so) => ({ id: 'alma_' + so.def.id, dyn: 'soul', so, train: true, hit: [0, 0.9, 0, 0.6, 1.4, 0.6], stand: [0, 0] })),
    { id: 'ines', dyn: 'ines', train: true, hit: [0, 0.9, 0, 0.6, 1.5, 0.6], stand: [0, 0] },
  ];
  function dynActive(o) {
    if (o.dyn === 'soul') return o.so.mode !== 'off' && game.aboard;
    return ines.st === 'aboard' && game.aboard;
  }
  function dynSync(o) {
    if (o.dyn === 'soul') { const s = o.so.s; o.hit[0] = s.x; o.hit[2] = s.z; o.stand[0] = s.x + (o.so.mode === 'seat' ? 0 : 0.6); o.stand[1] = o.so.mode === 'seat' ? Math.sign(s.z) * 0.15 : s.z; }
    else { o.hit[0] = ines.p.x; o.hit[2] = ines.p.z; o.stand[0] = ines.p.x + 0.8; o.stand[1] = ines.p.z; }
  }
  // Devolve o objeto (img, texto, ações) a mostrar ao examinar.
  function dynObject(o, lit) {
    const r = run();
    if (o.dyn === 'soul') {
      const v = soulView(o.so.def, r.loop, lit);
      if (v.read) o.so.read = true; // ler é grátis, mas essa alma passa a mexer-se mais depressa no escuro
      return { id: o.id, img: o.so.def.img, text: v.text, facts: v.facts };
    }
    let text = ines.talked ? INES.souls : INES.first;
    if (inOutage(r)) text = r.flags.ines_luz ? INES.lit : INES.dark;
    else if (r.lantern && r.lantern.by === 'ines') text = INES.holding;
    ines.talked++;
    return { id: 'ines', img: r.loop >= 5 ? 'ret_ines_medo' : 'ret_ines', text, actions: INES.actions };
  }

  // ---------- efeitos das ações ----------
  async function effect(name, o, res) {
    const r = run(), f = r.flags;
    switch (name) {
      case 'lanterna_pegar': takeLantern(r); A.play('objetos/trinco_metal', { vol: 0.8 }); return { text: TXT.lanternLight };
      case 'lanterna_pousar': dropLantern(r); A.play('objetos/trinco_metal', { vol: 0.8 }); return { text: TXT.lanternBack };
      case 'lanterna_gancho':
        if (hangLanternOk(r, K.meta.facts)) { if (r.lantern) dropLantern(r); f.lanterna_gancho = true; A.play('objetos/corrente', { vol: 0.8 }); return { text: TXT.lanternHung }; }
        if (!r.lantern) takeLantern(r);
        return { text: TXT.lanternFails };
      case 'apito':
        for (let i = 0; i < 3; i++) setTimeout(() => A.play('comboio/apito_perto', { vol: 1 }), i * 1100);
        if (alvoradaReady(r, K.meta.facts)) { setTimeout(() => K.endGame(4), 3600); return { text: '', close: true }; }
        return { text: TXT.whistleNothing };
      case 'troca': giveLantern(r); return { text: res.text };
      case 'abrir_cabine': A.play('objetos/porta_abrir', { vol: 0.9 }); return { text: res.text };
      case 'abrir_tunel':
        game.tunnelDoors = true;
        A.play('objetos/alavanca_grande', { vol: 1 });
        setTimeout(() => A.play('comboio/portas_abrir', { vol: 0.9 }), 700);
        return { text: res.text, img: 'img_tunel_portas' };
      case 'decalque':
        K.record('mapa_decalque', { img: 'img_mapa_decalque', text: 'Santa Luzia — ALVORADA — Curva da Senhora — Vila Fria', loop: r.loop }, ['alvorada']);
        A.play('objetos/giz_risco', { vol: 0.8 });
        return { text: res.text, img: 'img_mapa_decalque' };
      case 'saimao': {
        const strokes = await K.draw.show(TXT.drawTip);
        if (!strokes || !strokes.length) return { text: TXT.drawFail };
        const ok = checkSaimao(strokes).ok;
        if (!ok) return { text: TXT.drawFail };
        f.saimao = true;
        placeSign(strokes, pLocal.x, pLocal.z);
        return { text: TXT.drawOk };
      }
      case 'rosto':
        if (!f.viu_rosto) { A.play('sobrenatural/susto_rosto_custodio', { vary: false }); music.shock(); }
        f.viu_rosto = true;
        K.HL.a.root.rotation.y = Math.PI;
        if (gore && !K.HL.semRosto) { K.HL.semRosto = true; gore.semRosto(K.HL.a); } // P7: pele sem rosto a rasgar, sangue pela farda
        return null;
      default: return null;
    }
  }

  return {
    ready, souls, ines, lantern, lanternLight, dyn, trocarInes,
    setLoop, reset, onLoopEvent, update, trainLight, effect, dynActive, dynSync, dynObject, personalLight,
    cond: (c) => (c === 'tunelParado' ? run().loop === 3 && K.tsNow().stopped && K.tsNow().inTunnel : c === 'apagao' ? inOutage(run()) : false),
  };
}
