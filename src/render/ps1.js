// Luz Gouraud por vértice e nevoeiro por vértice nos dois looks. L1 (protótipo, ?look=L1): salto de vértices,
// texturas afins, resolução interna baixa e cor de 15 bits com Bayer 4x4. L3 (produto): sem esses efeitos, à resolução
// do ecrã em meia precisão, gradação de cor que mantém o tom dos materiais, grão de ruído azul e SMAA (ou FXAA).
import * as THREE from 'three';
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js';
import { SMAAPass } from 'three/addons/postprocessing/SMAAPass.js';

THREE.ColorManagement.enabled = false;

export const MAXL = 8;
export const U = {
  uLightPos: { value: Array.from({ length: MAXL }, () => new THREE.Vector3()) },
  uLightCol: { value: Array.from({ length: MAXL }, () => new THREE.Vector3()) },
  uLightRange: { value: new Array(MAXL).fill(1) },
  uLightCount: { value: 0 },
  uAmbient: { value: new THREE.Vector3(0.08, 0.09, 0.09) },
  uMoonDir: { value: new THREE.Vector3(0, 1, 0) },
  uMoonCol: { value: new THREE.Vector3(0.05, 0.05, 0.06) },
  uFogColor: { value: new THREE.Vector3(0.1, 0.12, 0.11) },
  uFogNear: { value: 12 },
  uFogFar: { value: 26 },
  uSnap: { value: new THREE.Vector2(200, 112) },
  // L3: nevoeiro de altura (queda por metro, força) e força do brilho molhado (0 no protótipo)
  uFogHK: { value: new THREE.Vector2(0, 0) },
  uWetK: { value: 0 },
  uTempo: { value: 0 }, // segundos, para a ondulação das poças
  // texturas afins do PS1 (1 no L1; 0 no L3: perspetiva correta). O salto de vértices desliga-se com uSnap = (0, 0).
  uAfim: { value: 1 },
};

const BAYER = /* glsl */ `
float bayer2(vec2 a){ a = floor(a); return fract(dot(a, vec2(0.5, a.y * 0.75))); }
float bayer4(vec2 a){ return bayer2(0.5 * a) * 0.25 + bayer2(a); }
`;

// Gradação comum ao 3D e às imagens (verde-azulado, pretos esmagados). Igual a gradeRGB() em src/ui/imagefx.js.
export const GRADE_K = { lift: [0.012, 0.02, 0.022], crush: 0.035, tint: [0.84, 0.99, 0.96], shadow: [-0.012, 0.018, 0.024], contrast: 1.1 };
const GRADE = /* glsl */ `
vec3 grade(vec3 c) {
  c = max(c - ${GRADE_K.crush}, 0.0) / ${(1 - GRADE_K.crush).toFixed(3)};
  c *= vec3(${GRADE_K.tint.join(', ')});
  float l = dot(c, vec3(0.299, 0.587, 0.114));
  c += (1.0 - l) * (1.0 - l) * vec3(${GRADE_K.shadow.join(', ')});
  c = (c - 0.5) * ${GRADE_K.contrast} + 0.5;
  c = clamp(c, 0.0, 1.0);
  return c * (1.0 - vec3(${GRADE_K.lift.join(', ')})) + vec3(${GRADE_K.lift.join(', ')}); // escuro sim, preto não
}`;

const VERT = /* glsl */ `
uniform vec3 uLightPos[${MAXL}];
uniform vec3 uLightCol[${MAXL}];
uniform float uLightRange[${MAXL}];
uniform int uLightCount;
uniform vec3 uAmbient, uMoonDir, uMoonCol;
uniform float uFogNear, uFogFar, uUnlit, uWrap, uSemLuz, uAfim;
uniform vec2 uSnap, uScroll;
uniform vec3 uRim;
uniform vec2 uFogHK;
varying vec3 vLight;
varying vec3 vWP;
varying vec3 vN;
varying vec2 vUvA;
varying float vW;
varying float vFog;
#include <skinning_pars_vertex>
void main() {
  vec3 objectNormal = normal;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  vec4 wp = modelMatrix * vec4(transformed, 1.0);
  vec3 n = normalize(mat3(modelMatrix) * objectNormal);
  vec3 L = vec3(1.0);
  if (uUnlit < 0.5) {
    L = uAmbient + uMoonCol * max(dot(n, uMoonDir), 0.0);
    for (int i = 0; i < ${MAXL}; i++) {
      if (i >= uLightCount) break;
      if (float(i) == uSemLuz) continue; // uma luz que não chega a esta superfície (ex.: o candeeiro ao topo do telhado)
      vec3 d = uLightPos[i] - wp.xyz;
      float dist = length(d);
      float a = clamp(1.0 - dist / uLightRange[i], 0.0, 1.0);
      float ndl = mix(max(dot(n, d / max(dist, 0.001)), 0.0), 1.0, uWrap);
      L += uLightCol[i] * (a * a) * ndl;
    }
  }
  #ifdef USE_COLOR
  L *= color;
  #endif
  // contorno subtil (luar a recortar a figura): lê-se sempre, mesmo no escuro
  float rim = 1.0 - max(dot(n, normalize(cameraPosition - wp.xyz)), 0.0);
  L += uRim * rim * rim;
  vLight = L;
  vWP = wp.xyz;
  vN = n;
  vec4 mv = viewMatrix * wp;
  vec4 cp = projectionMatrix * mv;
  if (cp.w > 0.0 && uSnap.x > 0.0) {
    vec2 s = cp.xy / cp.w;
    s = floor(s * uSnap + 0.5) / uSnap;
    cp.xy = s * cp.w;
  }
  float wa = mix(1.0, cp.w, uAfim); // afim (PS1) ou com perspetiva
  vUvA = (uv + uScroll) * wa;
  vW = wa;
  float dcam = length(mv.xyz);
  vFog = clamp((dcam - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  // L3: nevoeiro de altura (mais denso junto ao chão), a crescer com a distância
  if (uFogHK.y > 0.0) vFog = clamp(vFog + exp(-max(wp.y, 0.0) * uFogHK.x) * uFogHK.y * smoothstep(uFogNear * 0.25, uFogFar, dcam), 0.0, 1.0);
  gl_Position = cp;
}`;

const FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform float uHasMap, uAlpha, uAlphaTest, uFogMode, uBlend;
uniform vec3 uColor, uEmissive, uFogColor;
// corte por planos (comboio): acima de uma altura, por faixas de z e dentro de um intervalo de x
// uClipSoft > 0: o primeiro corte esbate-se ao longo de z (de uClip.x a uClip.x + uClipSoft), com ruído, sem grelha
uniform vec4 uClip;
uniform vec2 uClipX;
uniform float uClipSoft;
// recorte por caixa (em mundo): o que fica dentro não se desenha (ex.: o casaco do Custódio por baixo do assento)
uniform vec3 uCaixaMin, uCaixaMax;
// L3: brilho molhado por píxel (as superfícies com uWet refletem as luzes, sobretudo a âmbar). Só as poças (uPoca)
// espelham as luzes: reflexo curto, partido em traços e a ondular; o resto do chão molhado tem um brilho largo e fraco.
uniform vec3 uLightPos[${MAXL}];
uniform vec3 uLightCol[${MAXL}];
uniform float uLightRange[${MAXL}];
uniform int uLightCount;
uniform float uWet, uWetK, uUnlit, uAdd, uPoca, uTempo, uSemLuz;
varying vec3 vN;
varying vec3 vWP;
varying vec3 vLight;
varying vec2 vUvA;
varying float vW;
varying float vFog;
${BAYER}
void main() {
  if (vWP.x > uClipX.x && vWP.x < uClipX.y) {
    float f1 = vWP.y > uClip.y ? smoothstep(uClip.x, uClip.x + max(uClipSoft, 0.0001), vWP.z) : 0.0;
    if (vWP.z > uClip.z && vWP.y > uClip.w) discard;
    if (f1 > fract(sin(dot(floor(gl_FragCoord.xy), vec2(12.9898, 78.233))) * 43758.5453)) discard;
  }
  if (all(greaterThan(vWP, uCaixaMin)) && all(lessThan(vWP, uCaixaMax))) discard;
  vec2 uv = vUvA / vW;
  vec4 t = vec4(1.0);
  if (uHasMap > 0.5) t = texture2D(uMap, uv);
  if (t.a < uAlphaTest) discard;
  vec3 c = t.rgb * uColor * vLight + uEmissive * t.rgb;
  vec3 lc = vLight + uEmissive; // a luz que chega, sem a cor da textura (para o âmbar do L3)
  float wet = uWet * uWetK;
  if (wet > 0.01) {
    vec3 V = normalize(cameraPosition - vWP), N = normalize(vN), S = vec3(0.0);
    vec3 toP = normalize(vWP - cameraPosition);
    for (int i = 0; i < ${MAXL}; i++) {
      if (i >= uLightCount) break;
      if (float(i) == uSemLuz) continue;
      vec3 d = uLightPos[i] - vWP;
      float dist = length(d);
      float a = clamp(1.0 - dist / (uLightRange[i] * 2.2), 0.0, 1.0);
      if (N.y > 0.6 && uPoca > 0.5) {
        // poça: a imagem da luz espelhada na água, curta, a ondular e partida em traços (as rugas da água)
        vec3 Lm = vec3(uLightPos[i].x, 2.0 * vWP.y - uLightPos[i].y, uLightPos[i].z);
        vec3 toL = normalize(Lm - cameraPosition);
        float dAz = atan(toP.z, toP.x) - atan(toL.z, toL.x);
        dAz = mod(dAz + 3.14159265, 6.2831853) - 3.14159265;
        float dEl = asin(clamp(toP.y, -1.0, 1.0)) - asin(clamp(toL.y, -1.0, 1.0));
        float onda = sin(vWP.x * 23.0 + vWP.z * 9.0 + uTempo * 1.7) * 0.6 + sin(vWP.z * 31.0 - vWP.x * 7.0 - uTempo * 2.3) * 0.4;
        dAz += onda * 0.012;
        dEl += sin(vWP.x * 17.0 - uTempo * 1.3) * 0.006;
        float tracos = smoothstep(-0.2, 0.5, sin(dEl * 260.0 + onda * 2.5 + uTempo * 2.0)); // partido em traços
        float sa = 0.022, se = 0.05;
        S += uLightCol[i] * exp(-dAz * dAz / (sa * sa) - dEl * dEl / (se * se)) * tracos * clamp(1.0 - dist / (uLightRange[i] * 1.4), 0.0, 1.0) * 1.3;
        // poca 2 (sangue, mais espesso): também um lustro largo perto da luz
        vec3 H = normalize(d / max(dist, 0.001) + V);
        S += uLightCol[i] * pow(max(dot(N, H), 0.0), 10.0) * a * 0.3 * clamp(uPoca - 1.0, 0.0, 1.0);
      } else if (N.y > 0.6) {
        // chão húmido: brilho largo e fraco, sem riscos
        vec3 H = normalize(d / max(dist, 0.001) + V);
        S += uLightCol[i] * pow(max(dot(N, H), 0.0), 16.0) * a * 0.12;
      } else {
        vec3 H = normalize(d / max(dist, 0.001) + V);
        S += uLightCol[i] * pow(max(dot(N, H), 0.0), 60.0) * a;
      }
    }
    c = c * (1.0 - 0.3 * wet) + S * wet * (0.35 + t.rgb) * 0.8;
    lc += S * wet * 0.8;
  }
  float a = uAlpha * t.a;
  if (uBlend < 0.5) {
    if (uAlpha < 0.999 && uAlpha <= bayer4(gl_FragCoord.xy)) discard;
    a = 1.0;
  }
  if (uFogMode < 0.5) c = mix(c, uFogColor, vFog);
  else c *= 1.0 - vFog;
  // L3: quanto da luz é âmbar (0 fria, 1 âmbar), no alfa do alvo de render, invertido (o fundo limpo fica frio).
  // Assim o passe final mantém o âmbar onde a luz quente toca e não nas texturas castanhas ou laranja.
  if (uUnlit > 0.5) lc = c;
  // quantidade de luz quente (vermelho acima do azul): perto do candeeiro e nas faces viradas para ele; cai depressa
  float lw = smoothstep(0.15, 0.55, lc.r - lc.b) * (1.0 - vFog);
  if (uBlend < 0.5) gl_FragColor = vec4(c, 1.0 - lw);
  else if (uAdd > 0.5) gl_FragColor = vec4(c * a, lw * a); // mistura própria: soma a cor, subtrai ao alfa
  else gl_FragColor = vec4(c, a); // transparente: o alfa do alvo fica como está
}`;

// opts: map, color, emissive, alpha, alphaTest, unlit, wrap, transparent (mistura), additive, side, fogMode,
//       wet (brilho molhado), poca (espelha as luzes), semLuz (índice de uma luz que não a ilumina), rim
export function ps1Mat(opts = {}) {
  const blend = !!(opts.transparent || opts.additive);
  const m = new THREE.ShaderMaterial({
    uniforms: {
      ...U,
      uMap: { value: opts.map || null },
      uHasMap: { value: opts.map ? 1 : 0 },
      uColor: { value: new THREE.Color(opts.color ?? 0xffffff) },
      uEmissive: { value: new THREE.Color(opts.emissive ?? 0x000000) },
      uAlpha: { value: opts.alpha ?? 1 },
      uAlphaTest: { value: opts.alphaTest ?? (opts.map && !blend ? 0.5 : 0.0) },
      uUnlit: { value: opts.unlit ? 1 : 0 },
      uWrap: { value: opts.wrap ?? 0.3 },
      uWet: { value: opts.wet ?? 0 },
      uPoca: { value: +(opts.poca || 0) }, // 1 água, 2 sangue
      uSemLuz: { value: opts.semLuz ?? -1 },
      uClipSoft: { value: 0 },
      uCaixaMin: { value: new THREE.Vector3(1e9, 1e9, 1e9) }, uCaixaMax: { value: new THREE.Vector3(1e9, 1e9, 1e9) },
      uScroll: { value: new THREE.Vector2() },
      uRim: { value: new THREE.Vector3(...(opts.rim || [0, 0, 0])) },
      uFogMode: { value: opts.fogMode ?? (opts.additive ? 1 : 0) },
      uBlend: { value: blend ? 1 : 0 },
      uAdd: { value: opts.additive ? 1 : 0 },
      uClip: { value: new THREE.Vector4(1e9, 0, 1e9, 0) },
      uClipX: { value: new THREE.Vector2(-1e9, 1e9) },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    vertexColors: true,
    transparent: blend,
    depthWrite: opts.depthWrite ?? !blend,
    side: opts.side ?? THREE.FrontSide,
    blending: opts.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  // Misturas próprias com o alfa do alvo de render a guardar o âmbar do L3 (ver o fim de FRAG).
  // A cor sai igual à de antes: aditivo = cor × alfa + destino; transparente = mistura normal.
  if (opts.additive) Object.assign(m, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    blendEquationAlpha: THREE.ReverseSubtractEquation, blendSrcAlpha: THREE.OneFactor, blendDstAlpha: THREE.OneFactor });
  else if (blend) Object.assign(m, { blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.SrcAlphaFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    blendEquationAlpha: THREE.AddEquation, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor });
  m.userData.opts = opts;
  return m;
}

export function cloneMat(m) {
  const c = ps1Mat(m.userData.opts);
  return c;
}

// L3: filtragem anisotrópica no máximo que a GPU dá, em todas as texturas dos materiais da cena (chão e paredes
// vistos de lado ficam nítidos). Devolve o máximo.
export function anisotropia(scene, renderer) {
  const max = renderer.capabilities.getMaxAnisotropy(), vistas = new Set();
  scene.traverse((o) => {
    const t = o.material && o.material.uniforms && o.material.uniforms.uMap && o.material.uniforms.uMap.value;
    if (!t || vistas.has(t)) return;
    vistas.add(t);
    if (t.anisotropy !== max) { t.anisotropy = max; t.needsUpdate = true; }
  });
  return max;
}

// ---------- Renderizador: L1 com resolução interna baixa; L3 à resolução do ecrã com antialiasing ----------
const POST_FRAG = /* glsl */ `
uniform sampler2D tScene;
uniform float uTime, uTear, uFade, uDither, uVig, uNoise, uGrade;
uniform vec3 uFadeColor;
// L3 "Pintura fotográfica" (PLANO_PRODUTO.md): o filtro das imagens (tools/filtro_imagens.mjs) em shader
uniform float uLook, uBlack, uGamma, uLevels, uGrain, uExposure, uWarmK, uCA, uRedK, uWhite, uHi, uDitherK, uDitherMode, uScale;
uniform float uMediana, uSatS, uSatM;
uniform vec3 uTomS, uTomM, uTomH, uLift;
uniform vec2 uTexel;
uniform sampler2D uBlue;
varying vec2 vUv;
${BAYER}
float hash(float n){ return fract(sin(n) * 43758.5453); }
${GRADE}
#define S2(a, b) { vec3 tt = a; a = min(tt, b); b = max(tt, b); }
vec3 median9(vec2 uv) {
  vec3 p0 = texture2D(tScene, uv + uTexel * vec2(-1.0, -1.0)).rgb, p1 = texture2D(tScene, uv + uTexel * vec2(0.0, -1.0)).rgb, p2 = texture2D(tScene, uv + uTexel * vec2(1.0, -1.0)).rgb;
  vec3 p3 = texture2D(tScene, uv + uTexel * vec2(-1.0, 0.0)).rgb, p4 = texture2D(tScene, uv).rgb, p5 = texture2D(tScene, uv + uTexel * vec2(1.0, 0.0)).rgb;
  vec3 p6 = texture2D(tScene, uv + uTexel * vec2(-1.0, 1.0)).rgb, p7 = texture2D(tScene, uv + uTexel * vec2(0.0, 1.0)).rgb, p8 = texture2D(tScene, uv + uTexel * vec2(1.0, 1.0)).rgb;
  S2(p1, p2); S2(p4, p5); S2(p7, p8); S2(p0, p1); S2(p3, p4); S2(p6, p7); S2(p1, p2); S2(p4, p5); S2(p7, p8);
  S2(p0, p3); S2(p5, p8); S2(p4, p7); S2(p3, p6); S2(p1, p4); S2(p2, p5); S2(p4, p7); S2(p4, p2); S2(p6, p4); S2(p4, p2);
  return p4;
}
float luma(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
// L3: gradação de cor que mantém o tom e a saturação de cada material (madeira, estuque, ferro, pele) e só os empurra
// para o verde-água por zonas (sombras, meios-tons, altas luzes); o âmbar fica onde a luz é quente e o sangue fica
// vermelho. Sem median9 (uMediana 0), posterização subtil (uLevels ≥ 16 ou 0) e grão de ruído azul.
vec3 lookL3(vec2 uv, vec3 cc) {
  vec3 c = uMediana > 0.5 ? median9(uv) : texture2D(tScene, uv).rgb;
  // aberração cromática leve, só para as bordas
  vec2 q = uv - 0.5;
  float e = dot(q, q) * 4.0 * uCA;
  if (e > 0.001) { vec2 o = q * uTexel * 6.0; c = mix(c, vec3(texture2D(tScene, uv + o).r, c.g, texture2D(tScene, uv - o).b), min(e, 1.0)); }
  c *= uExposure;
  // âmbar: onde a luz que chega é quente (as luzes âmbar e o que elas tocam), escrito pelos materiais no alfa
  // (invertido); média em cruz para suavizar a borda. Não depende da cor das texturas.
  float A = texture2D(tScene, uv).a + texture2D(tScene, uv + vec2(uTexel.x, 0.0)).a + texture2D(tScene, uv - vec2(uTexel.x, 0.0)).a
    + texture2D(tScene, uv + vec2(0.0, uTexel.y)).a + texture2D(tScene, uv - vec2(0.0, uTexel.y)).a;
  float warm = clamp(1.0 - A / 5.0, 0.0, 1.0) * uWarmK;
  // sangue: vermelho puro (verde e azul muito abaixo do vermelho); fica fora do empurrão para o verde-água
  float red = step(c.g, c.r) * step(c.b, c.r) * (1.0 - smoothstep(0.22, 0.42, max(c.g, c.b) / max(c.r, 0.0001))) * smoothstep(0.04, 0.12, c.r) * uRedK;
  // tone mapping (Reinhard estendido) com teto aos brilhos, ponto preto e gama, todos na luminância:
  // a cor escala por igual nos três canais, por isso o tom e a saturação ficam
  float L = luma(c);
  float Lt = min(L * (1.0 + L / (uWhite * uWhite)) / (1.0 + L), uHi);
  Lt = pow(max(0.0, (Lt - uBlack) / (1.0 - uBlack)), uGamma);
  c *= Lt / max(L, 0.0001);
  // tons divididos: sombras e meios-tons para o verde-água, altas luzes quase neutras
  float wS = 1.0 - smoothstep(0.02, 0.35, Lt), wH = smoothstep(0.5, 0.95, Lt), wM = max(0.0, 1.0 - wS - wH);
  float k = (1.0 - warm) * (1.0 - red);
  c *= mix(vec3(1.0), wS * uTomS + wM * uTomM + wH * uTomH, k);
  c += uLift * (1.0 - smoothstep(0.0, 0.2, Lt)) * k; // o fundo das sombras é verde-água escuro, não preto puro
  // saturação: um pouco menos nas sombras, como nos alvos
  c = mix(vec3(luma(c)), c, mix(uSatS, uSatM, smoothstep(0.03, 0.35, Lt)));
  // âmbar: onde há luz quente, mais quente e mais saturado (luz de sódio); o sangue não
  float wa = warm * (1.0 - red);
  c = mix(c, c * vec3(1.22, 0.92, 0.55), wa);
  c = mix(vec3(luma(c)), c, 1.0 + 0.25 * wa);
  // sangue: o mesmo de antes (vermelho escuro a vermelho, pela luminância), agora com a forma nítida
  c = mix(c, mix(vec3(0.09, 0.012, 0.012), vec3(0.62, 0.07, 0.055), clamp(Lt, 0.0, 1.0)), red);
  c *= 1.0 - uVig * dot(q, q) * 2.2;
  // grão de ruído azul (muda a cada fotograma) e posterização subtil com o mesmo ruído como dither
  float f = floor(uTime * 24.0);
  float bn = texture2D(uBlue, (gl_FragCoord.xy + vec2(fract(f * 0.618), fract(f * 0.382)) * 64.0) / 64.0).r - 0.5;
  c += bn * 2.0 * uGrain;
  if (uLevels > 1.5) { float lv = uLevels - 1.0; c = floor(c * lv + 0.5 + bn * uDitherK) / lv; }
  return clamp(c, 0.0, 1.0);
}
void main() {
  vec2 uv = vUv;
  if (uTear > 0.0) {
    float row = floor(gl_FragCoord.y / 3.0);
    float h = hash(row * 13.17 + floor(uTime * 26.0));
    uv.x += (h - 0.5) * uTear * 0.3 * step(0.55 - uTear * 0.5, h);
  }
  vec3 c = texture2D(tScene, uv).rgb;
  if (uTear > 0.0) {
    c.r = texture2D(tScene, uv + vec2(uTear * 0.015, 0.0)).r;
    c = mix(c, vec3(c.r * 1.3, c.g * 0.4, c.b * 0.4), uTear * 0.7);
  }
  if (uLook > 0.5 && uGrade > 0.5) {
    if (uTear <= 0.0) c = lookL3(uv, c);
    else c = mix(lookL3(uv, c), c, 0.5); // no rasgão (sustos) fica parte do vermelho
    gl_FragColor = vec4(clamp(mix(c, uFadeColor, uFade), 0.0, 1.0), 1.0);
    return;
  }
  vec2 q = vUv - 0.5;
  c *= 1.0 - uVig * dot(q, q) * 1.8;
  if (uGrade > 0.5) c = grade(c);
  if (uNoise > 0.0) c += (hash(gl_FragCoord.x * 0.71 + gl_FragCoord.y * 113.3 + fract(uTime) * 917.0) - 0.5) * uNoise;
  c = mix(c, uFadeColor, uFade);
  if (uDither > 0.5) {
    c += (bayer4(gl_FragCoord.xy) - 0.5) / 31.0;
    c = floor(clamp(c, 0.0, 1.0) * 31.0 + 0.5) / 31.0;
  }
  gl_FragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}`;

// textura de ruído azul 64×64 (assets/texturas/ruido_azul.png), para o dither do passe final
function blueNoise() {
  const t = new THREE.TextureLoader().load(new URL('../../assets/texturas/ruido_azul.png', import.meta.url).href);
  t.magFilter = t.minFilter = THREE.NearestFilter; t.generateMipmaps = false; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.NoColorSpace;
  return t;
}
export function createRenderer(canvas, cfg) {
  const L3 = cfg.look !== 'L1';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  // L1 (protótipo): cena à resolução interna baixa, píxeis grandes. L3: cena à resolução do ecrã, em meia precisão
  // (sem degraus nos escuros depois da exposição do passe final), com filtro linear.
  const rt = new THREE.WebGLRenderTarget(4, 4, L3
    ? { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, type: THREE.HalfFloatType, depthBuffer: true, generateMipmaps: false }
    : { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false });
  // L3: a cor sai para um alvo intermédio e o antialiasing (SMAA ou FXAA) passa-a para o ecrã
  const rtCor = L3 ? new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }) : null;
  const post = {
    uniforms: {
      tScene: { value: rt.texture },
      uTime: { value: 0 }, uTear: { value: 0 }, uFade: { value: 0 }, uDither: { value: 1 },
      uVig: { value: 0.55 }, uNoise: { value: 0.016 }, uGrade: { value: 1 }, uFadeColor: { value: new THREE.Color(0, 0, 0) },
      // L3 (uExposure compensa a cena 3D ser mais escura que as fotografias)
      uLook: { value: L3 ? 1 : 0 }, uTexel: { value: new THREE.Vector2(0.25, 0.25) },
      uBlack: { value: 0.06 }, uGamma: { value: 0.92 }, uLevels: { value: 32 }, uGrain: { value: 0.022 },
      uExposure: { value: 2.6 }, uWarmK: { value: 1 }, uCA: { value: 0.35 }, uRedK: { value: 1 },
      // tone mapping (ponto branco) e teto dos brilhos; dither e grão de ruído azul no ecrã (tools/pipeline/ruido_azul.mjs)
      uWhite: { value: 2.2 }, uHi: { value: 0.9 }, uDitherK: { value: 1 }, uDitherMode: { value: 2 }, uScale: { value: 1 },
      uBlue: { value: blueNoise() },
      // gradação por zonas (multiplicadores RGB de sombras, meios-tons e altas luzes; levantamento das sombras;
      // saturação nas sombras e nos meios-tons) e median9 desligado
      uMediana: { value: 0 },
      uTomS: { value: new THREE.Vector3(0.72, 1.06, 1.04) }, uTomM: { value: new THREE.Vector3(0.86, 1.04, 1.02) }, uTomH: { value: new THREE.Vector3(1.0, 1.0, 0.97) },
      uLift: { value: new THREE.Vector3(0.006, 0.02, 0.019) }, uSatS: { value: 0.8 }, uSatM: { value: 1.0 },
    },
  };
  const postMat = new THREE.ShaderMaterial({
    uniforms: post.uniforms,
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: POST_FRAG,
    depthTest: false,
    depthWrite: false,
  });
  const postScene = new THREE.Scene();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), postMat);
  quad.frustumCulled = false;
  postScene.add(quad);
  const postCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);

  // antialiasing do L3: 'smaa' (predefinido: bordas limpas sem desfocar o grão nem as texturas), 'fxaa' (mais barato,
  // amacia um pouco o pormenor) ou 'nenhum'. O SMAA só se cria se for usado (texturas de área e de procura).
  let aa = L3 ? cfg.aa || 'smaa' : 'nenhum', smaa = null;
  const fxaaMat = new THREE.ShaderMaterial({ ...FXAAShader, uniforms: THREE.UniformsUtils.clone(FXAAShader.uniforms), depthTest: false, depthWrite: false });
  const fxaaScene = new THREE.Scene();
  const fxQuad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fxaaMat);
  fxQuad.frustumCulled = false;
  fxaaScene.add(fxQuad);

  const size = { w: 4, h: 4, scale: 1 };
  function resize(camera) {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    if (L3) {
      // L3: à resolução do ecrã, com o DPR até 2 (computador); no telemóvel cfg.escala adapta-se entre 0,75 e 1.
      // Sem salto de vértices e sem texturas afins.
      const pr = Math.min(dpr, cfg.prMax || 2) * (cfg.escala || 1);
      const W = Math.max(1, Math.round(window.innerWidth * pr)), H = Math.max(1, Math.round(window.innerHeight * pr));
      renderer.setSize(W, H, false);
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      rt.setSize(W, H); rtCor.setSize(W, H);
      if (smaa) smaa.setSize(W, H);
      fxaaMat.uniforms.resolution.value.set(1 / W, 1 / H);
      post.uniforms.uTexel.value.set(1 / W, 1 / H);
      post.uniforms.uScale.value = 1;
      U.uSnap.value.set(0, 0); U.uAfim.value = 0;
      size.w = W; size.h = H; size.scale = 1;
      if (camera) { camera.aspect = W / H; camera.updateProjectionMatrix(); }
      return;
    }
    const W = Math.max(1, Math.round(window.innerWidth * dpr));
    const H = Math.max(1, Math.round(window.innerHeight * dpr));
    const s = Math.max(1, Math.round(Math.sqrt((W * H) / cfg.internalPixels)));
    const iw = Math.ceil(W / s), ih = Math.ceil(H / s);
    size.w = iw; size.h = ih; size.scale = s;
    renderer.setSize(iw, ih, false);
    canvas.style.width = (iw * s) / dpr + 'px';
    canvas.style.height = (ih * s) / dpr + 'px';
    rt.setSize(iw, ih);
    post.uniforms.uTexel.value.set(1 / iw, 1 / ih);
    U.uSnap.value.set(iw * 0.5 * cfg.snap, ih * 0.5 * cfg.snap); U.uAfim.value = 1;
    if (camera) { camera.aspect = iw / ih; camera.updateProjectionMatrix(); }
  }
  function render(scene, camera) {
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    if (!L3 || aa === 'nenhum') { renderer.setRenderTarget(null); renderer.render(postScene, postCam); return; }
    renderer.setRenderTarget(rtCor);
    renderer.render(postScene, postCam);
    if (aa === 'smaa') {
      if (!smaa) { smaa = new SMAAPass(); smaa.renderToScreen = true; smaa.setSize(rt.width, rt.height); }
      smaa.render(renderer, null, rtCor);
    } else {
      fxaaMat.uniforms.tDiffuse.value = rtCor.texture;
      renderer.setRenderTarget(null);
      renderer.render(fxaaScene, postCam);
    }
  }
  const setAA = (nome) => { aa = L3 ? nome : 'nenhum'; };
  return { renderer, resize, render, post: post.uniforms, size, setAA, get aa() { return aa; } };
}
