// Aspeto PS1: luz Gouraud por vértice, salto de vértices, texturas afins, nevoeiro por vértice,
// transparência por "screen-door" (Bayer). Passo final: cor de 15 bits com dithering Bayer 4x4.
import * as THREE from 'three';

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
uniform float uFogNear, uFogFar, uUnlit, uWrap, uSemLuz;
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
  if (cp.w > 0.0) {
    vec2 s = cp.xy / cp.w;
    s = floor(s * uSnap + 0.5) / uSnap;
    cp.xy = s * cp.w;
  }
  vUvA = (uv + uScroll) * cp.w;
  vW = cp.w;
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

// ---------- Renderizador com resolução interna baixa ----------
const POST_FRAG = /* glsl */ `
uniform sampler2D tScene;
uniform float uTime, uTear, uFade, uDither, uVig, uNoise, uGrade;
uniform vec3 uFadeColor;
// L3 "Pintura fotográfica" (PLANO_PRODUTO.md): o filtro das imagens (tools/filtro_imagens.mjs) em shader
uniform float uLook, uBlack, uGamma, uLevels, uGrain, uExposure, uWarmK, uCA, uRedK, uWhite, uHi, uDitherK, uDitherMode, uScale;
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
// paleta verde-água do quase preto ao claro, e a rampa âmbar (iguais às do filtro das imagens)
vec3 rampPal(float t) {
  t = clamp(t, 0.0, 1.0);
  if (t < 0.18) return mix(vec3(4.0, 9.0, 8.0), vec3(10.0, 26.0, 24.0), t / 0.18) / 255.0;
  if (t < 0.38) return mix(vec3(10.0, 26.0, 24.0), vec3(22.0, 54.0, 50.0), (t - 0.18) / 0.2) / 255.0;
  if (t < 0.58) return mix(vec3(22.0, 54.0, 50.0), vec3(52.0, 96.0, 88.0), (t - 0.38) / 0.2) / 255.0;
  if (t < 0.78) return mix(vec3(52.0, 96.0, 88.0), vec3(110.0, 156.0, 142.0), (t - 0.58) / 0.2) / 255.0;
  return mix(vec3(110.0, 156.0, 142.0), vec3(206.0, 230.0, 214.0), (t - 0.78) / 0.22) / 255.0;
}
vec3 rampAmb(float t) {
  t = clamp(t, 0.0, 1.0);
  return (t < 0.5 ? mix(vec3(40.0, 18.0, 4.0), vec3(176.0, 92.0, 24.0), t * 2.0) : mix(vec3(176.0, 92.0, 24.0), vec3(240.0, 158.0, 64.0), t * 2.0 - 1.0)) / 255.0; // topo laranja, não branco
}
vec3 lookL3(vec2 uv, vec3 cc) {
  vec3 c = median9(uv);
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
  // luminância: tone mapping (Reinhard estendido) e limite aos brilhos ANTES da posterização (sem discos estourados),
  // depois pretos esmagados, gama, vinheta e grão
  float L = dot(c, vec3(0.299, 0.587, 0.114));
  L = min(L * (1.0 + L / (uWhite * uWhite)) / (1.0 + L), uHi);
  L = pow(max(0.0, (L - uBlack) / (1.0 - uBlack)), uGamma);
  L *= 1.0 - uVig * dot(q, q) * 2.2;
  L += (hash(gl_FragCoord.x * 0.71 + gl_FragCoord.y * 113.3 + fract(uTime * 0.37) * 917.0) - 0.5) * 2.0 * uGrain;
  // dither da posterização: 0 = Bayer na resolução interna (protótipo), 1 = Bayer no ecrã, 2 = ruído azul no ecrã
  float dth = uDitherMode > 1.5 ? texture2D(uBlue, gl_FragCoord.xy / 64.0).r
    : bayer4(uDitherMode > 0.5 ? gl_FragCoord.xy : floor(gl_FragCoord.xy / uScale));
  float lv = uLevels - 1.0;
  float p = clamp(floor(L * lv + 0.5 + (dth - 0.5) * uDitherK), 0.0, lv) / lv;
  vec3 o = mix(rampPal(p), rampAmb(min(1.0, p * 1.12 + 0.06)), warm); // o âmbar fica mais claro, como nas imagens
  // sangue: vermelho puro (verde e azul muito abaixo do vermelho) fica vermelho escuro; o âmbar e os castanhos não
  float red = step(c.g, c.r) * step(c.b, c.r) * (1.0 - smoothstep(0.22, 0.42, max(c.g, c.b) / max(c.r, 0.0001))) * smoothstep(0.04, 0.12, c.r);
  return mix(o, mix(vec3(0.09, 0.012, 0.012), vec3(0.62, 0.07, 0.055), p), red * uRedK);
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
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false, stencil: false });
  renderer.setPixelRatio(1);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const rt = new THREE.WebGLRenderTarget(4, 4, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, depthBuffer: true, generateMipmaps: false });
  const post = {
    uniforms: {
      tScene: { value: rt.texture },
      uTime: { value: 0 }, uTear: { value: 0 }, uFade: { value: 0 }, uDither: { value: 1 },
      uVig: { value: 0.55 }, uNoise: { value: 0.016 }, uGrade: { value: 1 }, uFadeColor: { value: new THREE.Color(0, 0, 0) },
      // L3 (valores do filtro das imagens; uExposure compensa a cena 3D ser mais escura que as fotografias)
      uLook: { value: cfg.look === 'L1' ? 0 : 1 }, uTexel: { value: new THREE.Vector2(0.25, 0.25) },
      uBlack: { value: 0.14 }, uGamma: { value: 1.0 }, uLevels: { value: 8 }, uGrain: { value: 0.03 },
      uExposure: { value: 2.6 }, uWarmK: { value: 1 }, uCA: { value: 0.35 }, uRedK: { value: 1 },
      // tone mapping (ponto branco) e teto dos brilhos; dither fino de ruído azul no ecrã (tools/pipeline/ruido_azul.mjs)
      uWhite: { value: 2.2 }, uHi: { value: 0.88 }, uDitherK: { value: 0.9 }, uDitherMode: { value: 2 }, uScale: { value: 1 },
      uBlue: { value: blueNoise() },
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

  const size = { w: 4, h: 4, scale: 1 };
  function resize(camera) {
    const dpr = Math.min(window.devicePixelRatio || 1, 3);
    const W = Math.max(1, Math.round(window.innerWidth * dpr));
    const H = Math.max(1, Math.round(window.innerHeight * dpr));
    const s = Math.max(1, Math.round(Math.sqrt((W * H) / cfg.internalPixels)));
    const iw = Math.ceil(W / s), ih = Math.ceil(H / s);
    size.w = iw; size.h = ih; size.scale = s;
    if (cfg.look === 'L1') {
      renderer.setSize(iw, ih, false);
      canvas.style.width = (iw * s) / dpr + 'px';
      canvas.style.height = (ih * s) / dpr + 'px';
    } else {
      // L3: o passe final (dither e grão) corre à resolução do ecrã, no máximo 2×, para não se ver grelha;
      // a cena continua à resolução interna (píxeis grandes, quadrados)
      const k = Math.min(dpr, 2) / dpr;
      renderer.setSize(Math.round(W * k), Math.round(H * k), false);
      canvas.style.width = window.innerWidth + 'px';
      canvas.style.height = window.innerHeight + 'px';
      post.uniforms.uScale.value = (W * k) / iw;
    }
    rt.setSize(iw, ih);
    post.uniforms.uTexel.value.set(1 / iw, 1 / ih);
    // L3: o salto de vértices fica numa grelha fixa (~640×360), não na resolução de render
    const sw = cfg.look === 'L1' ? iw : Math.min(iw, 640);
    U.uSnap.value.set(sw * 0.5 * cfg.snap, sw * (ih / iw) * 0.5 * cfg.snap);
    if (camera) { camera.aspect = iw / ih; camera.updateProjectionMatrix(); }
  }
  function render(scene, camera) {
    renderer.setRenderTarget(rt);
    renderer.render(scene, camera);
    renderer.setRenderTarget(null);
    renderer.render(postScene, postCam);
  }
  return { renderer, resize, render, post: post.uniforms, size };
}
