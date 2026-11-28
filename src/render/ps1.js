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
uniform float uFogNear, uFogFar, uUnlit, uWrap;
uniform vec2 uSnap, uScroll;
uniform vec3 uRim;
varying vec3 vLight;
varying vec3 vWP;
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
  vec4 mv = viewMatrix * wp;
  vec4 cp = projectionMatrix * mv;
  if (cp.w > 0.0) {
    vec2 s = cp.xy / cp.w;
    s = floor(s * uSnap + 0.5) / uSnap;
    cp.xy = s * cp.w;
  }
  vUvA = (uv + uScroll) * cp.w;
  vW = cp.w;
  vFog = clamp((length(mv.xyz) - uFogNear) / (uFogFar - uFogNear), 0.0, 1.0);
  gl_Position = cp;
}`;

const FRAG = /* glsl */ `
uniform sampler2D uMap;
uniform float uHasMap, uAlpha, uAlphaTest, uFogMode, uBlend;
uniform vec3 uColor, uEmissive, uFogColor;
// corte por planos (comboio): acima de uma altura, por faixas de z e dentro de um intervalo de x
uniform vec4 uClip;
uniform vec2 uClipX;
varying vec3 vWP;
varying vec3 vLight;
varying vec2 vUvA;
varying float vW;
varying float vFog;
${BAYER}
void main() {
  if (vWP.x > uClipX.x && vWP.x < uClipX.y && ((vWP.z > uClip.x && vWP.y > uClip.y) || (vWP.z > uClip.z && vWP.y > uClip.w))) discard;
  vec2 uv = vUvA / vW;
  vec4 t = vec4(1.0);
  if (uHasMap > 0.5) t = texture2D(uMap, uv);
  if (t.a < uAlphaTest) discard;
  vec3 c = t.rgb * uColor * vLight + uEmissive * t.rgb;
  float a = uAlpha * t.a;
  if (uBlend < 0.5) {
    if (uAlpha < 0.999 && uAlpha <= bayer4(gl_FragCoord.xy)) discard;
    a = 1.0;
  }
  if (uFogMode < 0.5) c = mix(c, uFogColor, vFog);
  else c *= 1.0 - vFog;
  gl_FragColor = vec4(c, a);
}`;

// opts: map, color, emissive, alpha, alphaTest, unlit, wrap, transparent (mistura), additive, side, fogMode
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
      uScroll: { value: new THREE.Vector2() },
      uRim: { value: new THREE.Vector3(...(opts.rim || [0, 0, 0])) },
      uFogMode: { value: opts.fogMode ?? (opts.additive ? 1 : 0) },
      uBlend: { value: blend ? 1 : 0 },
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
varying vec2 vUv;
${BAYER}
float hash(float n){ return fract(sin(n) * 43758.5453); }
${GRADE}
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
    renderer.setSize(iw, ih, false);
    canvas.style.width = (iw * s) / dpr + 'px';
    canvas.style.height = (ih * s) / dpr + 'px';
    rt.setSize(iw, ih);
    U.uSnap.value.set(iw * 0.5 * cfg.snap, ih * 0.5 * cfg.snap);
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
