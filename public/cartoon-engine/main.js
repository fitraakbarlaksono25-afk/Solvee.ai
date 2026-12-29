import * as THREE from './lib/three.module.js';
import * as T from './toon.js';
import * as P from './paint.js';
import * as STORY from './story.js';

const params = new URLSearchParams(window.location.search);
const isEmbedded = params.get('embedded') === '1';
const isHires = params.get('hires') === '1';

// Probe Software WebGL safely before creating main renderer & targets
const detectSoftwareGl = () => {
  try {
    const probeCanvas = document.createElement('canvas');
    probeCanvas.width = 4;
    probeCanvas.height = 4;
    const probeGl = probeCanvas.getContext('webgl2') || probeCanvas.getContext('webgl');
    if (!probeGl) return { isSoftware: true, isWebGL2: false, hasHalfFloat: false, maxSamples: 0 };
    const isWebGL2 = typeof WebGL2RenderingContext !== 'undefined' && probeGl instanceof WebGL2RenderingContext;
    let rendererStr = '';
    const dbg = probeGl.getExtension('WEBGL_debug_renderer_info');
    if (dbg) {
      rendererStr = String(probeGl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) || '');
    } else {
      rendererStr = String(probeGl.getParameter(probeGl.RENDERER) || '');
    }
    const isSoftware = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(rendererStr);
    const hasHalfFloat = isWebGL2
      ? Boolean(probeGl.getExtension('EXT_color_buffer_float') || probeGl.getExtension('EXT_color_buffer_half_float'))
      : Boolean(probeGl.getExtension('OES_texture_half_float') && probeGl.getExtension('EXT_color_buffer_half_float'));
    const maxSamples = isWebGL2 ? Number(probeGl.getParameter(probeGl.MAX_SAMPLES) || 0) : 0;
    probeGl.getExtension('WEBGL_lose_context')?.loseContext();
    return { isSoftware, isWebGL2, hasHalfFloat, maxSamples };
  } catch {
    return { isSoftware: true, isWebGL2: false, hasHalfFloat: false, maxSamples: 0 };
  }
};

const gpuInfo = detectSoftwareGl();
const isSoftwareGl = gpuInfo.isSoftware;
const W = isHires ? 1080 : isSoftwareGl ? 450 : 540;
const H = isHires ? 1920 : isSoftwareGl ? 800 : 960;

const canvas = document.getElementById('c');
canvas.width = W;
canvas.height = H;

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: !gpuInfo.isWebGL2 && !isSoftwareGl,
  preserveDrawingBuffer: true,
  powerPreference: 'high-performance',
});
renderer.setPixelRatio(1);
renderer.setSize(W, H, false);
renderer.shadowMap.enabled = !isSoftwareGl;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(40, W / H, 0.08, 1500);
const rx = (a) => a * Math.PI / 180;
let shadowDirty = true;

// ---------- materials (painted lazily on first stage use) ----------
const grad = (() => {
  const d = new Uint8Array([90, 90, 90, 255, 255, 255, 255, 255]);
  const t = new THREE.DataTexture(d, 2, 1);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.needsUpdate = true;
  return t;
})();
const toon = (opts) => new THREE.MeshToonMaterial({ gradientMap: grad, ...opts });
const texM = (c, rx_ = 1, ry_ = 1, color = '#ffffff') => toon({ map: P.tex(c, rx_, ry_), color });
const matCache = {};
const lazyM = (k, fn) => matCache[k] || (matCache[k] = fn());
const M = {
  get plank() { return lazyM('plank', () => texM(P.planks(1), 1, 6)); },
  get beam() { return lazyM('beam', () => texM(P.beam(2), 1, 2)); },
  get beamDark() { return lazyM('beamDark', () => texM(P.beam(3, [28, 36, 30]), 1, 2)); },
  get rot() { return lazyM('rot', () => texM(P.rotten(4), 1, 1)); },
  get rotB() { return lazyM('rotB', () => texM(P.rotten(14), 1, 1)); },
  get stone() { return lazyM('stone', () => texM(P.stone(4), 1, 1)); },
  get stoneMoss() { return lazyM('stoneMoss', () => texM(P.mossy(P.stone(4), 5, 1.2), 1, 1)); },
  get grass() { return lazyM('grass', () => texM(P.grass(6), 40, 40)); },
  get dirt() { return lazyM('dirt', () => texM(P.dirt(7), 6, 30)); },
  get plaster() { return lazyM('plaster', () => texM(P.plaster(8), 1, 1)); },
  get plaster2() { return lazyM('plaster2', () => texM(P.plaster(18, 28), 1, 1)); },
  get roof() { return lazyM('roof', () => texM(P.roof(9), 2, 2)); },
  get marble() { return lazyM('marble', () => texM(P.marble(10), 1, 1)); },
  get banner() { return lazyM('banner', () => new THREE.MeshToonMaterial({ gradientMap: grad, map: P.tex(P.banner()), alphaTest: 0.5, side: THREE.DoubleSide })); },
  get helmIn() {
    return lazyM('helmIn', () => {
      const t = P.tex(P.helmetInside());
      t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
      return new THREE.MeshToonMaterial({ gradientMap: grad, map: t, side: THREE.BackSide });
    });
  },
  helmOut: toon({ color: '#8f8a7e' }),
  marbleTop: toon({ color: '#ece2cf' }),
  trunk: toon({ color: '#6a4a32' }),
  cypress: toon({ color: '#3f6b36' }),
  pine: toon({ color: '#5c8a3c' }),
  bush: toon({ color: '#6c9a42' }),
  hill: toon({ color: '#7aa64c' }),
  hillFar: toon({ color: '#86ad60' }),
  mount: toon({ color: '#8fa7b8' }),
  snow: toon({ color: '#f4f6fa' }),
  iron: toon({ color: '#5c5a57' }),
  bronze: toon({ color: '#b08a4a' }),
  wood: toon({ color: '#7a5434' }),
  door: toon({ color: '#5a3a24' }),
  window: toon({ color: '#2b2430' }),
  windowLit: toon({ color: '#ffcf6b', emissive: '#e08b2c', emissiveIntensity: 0.75 }),
  red: toon({ color: '#b8282b' }),
  darkShip: toon({ color: '#35262e' }),
  creamShip: toon({ color: '#d9c8a9' }),
  sailWhite: toon({ color: '#f3efe4', side: THREE.DoubleSide }),
  sailDark: toon({ color: '#2b232a', side: THREE.DoubleSide }),
  oilGold: toon({ color: '#eab308' }),
  brass: toon({ color: '#d4a33b' }),
  coffin: toon({ color: '#6e452a' }),
  strataTop: toon({ color: '#5b432b' }),
  strataMid: toon({ color: '#453120' }),
  strataDeep: toon({ color: '#2e2017' }),
  chalk: toon({ color: '#234436' }),
  sand: toon({ color: '#e6be7a' }),
  sandDark: toon({ color: '#c79852' }),
  sandStone: toon({ color: '#d8ad72' }),
  cobble: toon({ color: '#8f897e' }),
  cobbleDark: toon({ color: '#6b655c' }),
  carpet: toon({ color: '#9c1f2c' }),
  gold: toon({ color: '#f2c14e', emissive: '#6e4f12', emissiveIntensity: 0.25 }),
  teal: toon({ color: '#2c7a88' }),
  cream: toon({ color: '#f5ebd6' }),
  blueprint: toon({ color: '#1b3d5c' }),
  magma: toon({ color: '#ff5d22', emissive: '#ff3b00', emissiveIntensity: 1.1 }),
  waterJet: toon({ color: '#8ad8f0', transparent: true, opacity: 0.82 }),
  flame: toon({ color: '#ffcf5c', emissive: '#ff7b1a', emissiveIntensity: 1.2 }),
  steel: toon({ color: '#8fa0b2' }),
  leather: toon({ color: '#6b4228' }),
  paper: toon({ color: '#f8f0dc' }),
  awningA: toon({ color: '#d14338' }),
  awningB: toon({ color: '#2b7a78' }),
  awningC: toon({ color: '#e8a838' }),
  leafPalm: toon({ color: '#4c8f3e' }),
  lanternGlow: toon({ color: '#ffe58a', emissive: '#ffb703', emissiveIntensity: 0.95 }),
};

// ---------- ink / normal-depth contract ----------
const ndMat = new THREE.ShaderMaterial({
  vertexShader: `varying vec3 vN; varying float vD; void main(){ vN = normalize(normalMatrix*normal); vec4 mv = modelViewMatrix*vec4(position,1.); vD = -mv.z; gl_Position = projectionMatrix*mv; }`,
  fragmentShader: `varying vec3 vN; varying float vD; void main(){ vec3 n = normalize(vN); if(!gl_FrontFacing) n = -n; gl_FragColor = vec4(n*.5+.5, vD); }`,
  side: THREE.DoubleSide,
});
const cardNd = (map) => new THREE.ShaderMaterial({
  uniforms: { map: { value: map } },
  vertexShader: `varying vec2 vUv; varying float vD; void main(){ vUv=uv; vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `uniform sampler2D map; varying vec2 vUv; varying float vD; void main(){ if(texture2D(map,vUv).a<.5) discard; gl_FragColor=vec4(0.,0.,0.,vD); }`,
  side: THREE.DoubleSide,
});
const waterNd = new THREE.ShaderMaterial({
  vertexShader: `varying float vD; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.); vD=-mv.z; gl_Position=projectionMatrix*mv; }`,
  fragmentShader: `varying float vD; void main(){ gl_FragColor=vec4(.5,1.,.5,vD); }`,
});

// ---------- helpers ----------
const add = (geo, mat, x = 0, y = 0, z = 0, parent = scene, opts = {}) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  m.castShadow = opts.cast ?? true;
  m.receiveShadow = opts.recv ?? true;
  parent.add(m);
  return m;
};
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const tbox = (w, h, d, t = 2) => {
  const g = box(w, h, d), uv = g.attributes.uv;
  const dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
  for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / t, uv.getY(i) * dims[f][1] / t); }
  return g;
};

// ---------- sky ----------
const skyU = { top: { value: new THREE.Color() }, hor: { value: new THREE.Color() }, sunDir: { value: new THREE.Vector3() }, sunCol: { value: new THREE.Color() }, sunSize: { value: 0 } };
const sky = new THREE.Mesh(new THREE.SphereGeometry(1200, 32, 16), new THREE.ShaderMaterial({
  uniforms: skyU,
  side: THREE.BackSide,
  depthWrite: false,
  fog: false,
  vertexShader: `varying vec3 vP; void main(){ vP = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
  fragmentShader: `uniform vec3 top, hor, sunDir, sunCol; uniform float sunSize; varying vec3 vP;
    void main(){ float h = clamp(vP.y,0.,1.); vec3 c = mix(hor, top, pow(h, .55)); if(vP.y<0.) c = hor;
      float s = dot(normalize(vP), normalize(sunDir)); c += sunCol * (smoothstep(1.-sunSize, 1.-sunSize*.6, s) + .35*pow(max(s,0.), 24.)*step(.001,sunSize));
      gl_FragColor = vec4(c,1.); }`,
}));
sky.userData.sky = true;
scene.add(sky);

// ---------- AI Scene SVG Artwork Plane (backdrop / full mode) ----------
const aiBackdropMat = new THREE.MeshBasicMaterial({
  map: null,
  depthWrite: false,
  depthTest: true,
  fog: false,
  side: THREE.DoubleSide,
});
const aiBackdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), aiBackdropMat);
aiBackdropMesh.userData.ndSkip = true;
aiBackdropMesh.visible = false;
aiBackdropMesh.renderOrder = -0.8;
scene.add(aiBackdropMesh);

const aiArtCache = new Map();
function getAiArtEntry(svgMarkup) {
  if (!svgMarkup || typeof svgMarkup !== 'string') return null;
  const cached = aiArtCache.get(svgMarkup);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = isHires ? 4 : 1;

  const entry = { tex, canvas: c, ready: false, promise: null };
  aiArtCache.set(svgMarkup, entry);
  const src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgMarkup);
  entry.promise = new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        g.clearRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        tex.needsUpdate = true;
        entry.ready = true;
        if (typeof scheduleRender === 'function') {
          scheduleRender(curFrame, true);
        }
      } catch {
        // ignore decode issue
      }
      resolve(entry);
    };
    img.onerror = () => resolve(entry);
    img.src = src;
  });
  return entry;
}

window.preloadAiArtworks = async (board) => {
  const shots = Array.isArray(board?.shots) ? board.shots : [];
  const tasks = shots
    .map((s) => (s?.aiArtworkSvg ? getAiArtEntry(s.aiArtworkSvg)?.promise : null))
    .filter(Boolean);
  if (tasks.length > 0) await Promise.all(tasks);
};

const aiCamFwd = new THREE.Vector3();
const aiCamRight = new THREE.Vector3();
const aiCamUp = new THREE.Vector3();
function updateAiBackdrop(ls, f) {
  const svg = ls?.aiArtworkSvg;
  if (!svg) {
    aiBackdropMesh.visible = false;
    return { hasAi: false, fullMode: false };
  }
  const entry = getAiArtEntry(svg);
  if (!entry || !entry.ready) {
    aiBackdropMesh.visible = false;
    return { hasAi: false, fullMode: false };
  }
  const fullMode = ls.aiArtworkMode === 'full';
  const dist = fullMode ? 7.5 : 36;
  const vH = 2 * Math.tan((camera.fov * Math.PI) / 360) * dist;
  const vW = vH * camera.aspect;

  aiCamFwd.set(0, 0, -1).applyQuaternion(camera.quaternion);
  aiCamRight.set(1, 0, 0).applyQuaternion(camera.quaternion);
  aiCamUp.set(0, 1, 0).applyQuaternion(camera.quaternion);

  const panX = fullMode ? Math.sin(f * 0.04) * vW * 0.025 : Math.sin(f * 0.025) * vW * 0.015;
  const panY = fullMode ? Math.cos(f * 0.03) * vH * 0.012 : 0;

  aiBackdropMesh.position
    .copy(camera.position)
    .addScaledVector(aiCamFwd, dist)
    .addScaledVector(aiCamRight, panX)
    .addScaledVector(aiCamUp, panY);
  aiBackdropMesh.quaternion.copy(camera.quaternion);

  const scaleBoost = fullMode ? 1.07 : 1.06;
  aiBackdropMesh.scale.set(vW * scaleBoost, vH * scaleBoost, 1);
  if (aiBackdropMat.map !== entry.tex) {
    aiBackdropMat.map = entry.tex;
    aiBackdropMat.needsUpdate = true;
  }
  aiBackdropMat.depthTest = !fullMode;
  aiBackdropMesh.renderOrder = fullMode ? -0.5 : -0.85;
  aiBackdropMesh.visible = true;
  return { hasAi: true, fullMode };
}

// ---------- lights ----------
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#ffffff', 2);
sun.castShadow = !isSoftwareGl;
const shadowRes = isHires ? 2048 : 1024;
sun.shadow.mapSize.set(shadowRes, shadowRes);
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.03;
sun.shadow.radius = 2;
scene.add(sun);
scene.add(sun.target);
scene.fog = new THREE.Fog('#ffffff', 40, 600);

// ---------- water ----------
const DECK = 6, HALF = 26, BW = 2.3;
const waterU = { t: { value: 0 }, deep: { value: new THREE.Color('#2f6f8f') }, shal: { value: new THREE.Color('#5fa8bf') }, glint: { value: new THREE.Color('#e9f6ff') } };
const waterMat = new THREE.ShaderMaterial({
  uniforms: { ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog), ...waterU },
  fog: true,
  vertexShader: `#include <fog_pars_vertex>
    varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.); vW = w.xyz; vec4 mvPosition = viewMatrix*w; gl_Position = projectionMatrix*mvPosition;
    #include <fog_vertex>
    }`,
  fragmentShader: `#include <fog_pars_fragment>
    uniform float t; uniform vec3 deep, shal, glint; varying vec3 vW;
    float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7)))*43758.5453); }
    float noise(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x), mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x), f.y); }
    void main(){ vec2 p = vW.xz*vec2(.35,.12) + vec2(0., -t*.25);
      float n = noise(p) * .6 + noise(p*2.3 + 7.) * .4; float edge = smoothstep(10., 17., abs(vW.x));
      vec3 c = mix(deep, shal, .35 + .4*n + .4*edge);
      float streak = smoothstep(.72, .78, noise(vW.xz*vec2(.8,.09) + vec2(0., -t*.6))) * (1.-edge*.5);
      c = mix(c, glint, streak*.75);
      gl_FragColor = vec4(c,1.);
      #include <fog_fragment>
    }`,
});
const water = new THREE.Mesh(new THREE.PlaneGeometry(460, 2300), waterMat);
water.rotation.x = -Math.PI / 2;
water.position.y = 0;
water.userData.nd = waterNd;
water.receiveShadow = false;
scene.add(water);

// ---------- shared tree builders ----------
const cypress = (x, z, h = 7, y = DECK, target = scene) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  target.add(g);
  add(new THREE.CylinderGeometry(0.15, 0.2, 1, 6), M.trunk, 0, 0.5, 0, g);
  const c = add(new THREE.SphereGeometry(1, 10, 10), M.cypress, 0, 0.9 + h / 2, 0, g);
  c.scale.set(0.95, h / 2, 0.95);
  return g;
};
const pine = (x, z, h = 6, y = DECK, target = scene) => {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  target.add(g);
  const t = add(new THREE.CylinderGeometry(0.2, 0.3, h, 6), M.trunk, 0, h / 2, 0, g);
  t.rotation.z = 0.08;
  const c = add(new THREE.SphereGeometry(1, 12, 8), M.pine, 0.3, h + 0.3, 0, g);
  c.scale.set(3.2, 1.1, 3.2);
  return g;
};

// ---------- STAGE 1: Roman Bridge / Valley World (lazy) ----------
const world = new THREE.Group();
world.visible = false;
scene.add(world);
let builtBridge = false;
let gateStone = [], eagle = null, bannerG = null, bannerCloth = null;
let columns = [], entab = null, roofG = null, cella = null, braces = [];
function ensureBridgeStage() {
  if (builtBridge) return;
  builtBridge = true;
  const bankGeo = (s) => {
    const shape = new THREE.Shape();
    shape.moveTo(14.5 * s, -1.2);
    shape.lineTo(20.5 * s, DECK - 0.02);
    shape.lineTo(1150 * s, DECK - 0.02);
    shape.lineTo(1150 * s, -1.2);
    const g = new THREE.ExtrudeGeometry(shape, { depth: 2300, bevelEnabled: false });
    g.translate(0, 0, -1150);
    return g;
  };
  const bankMat = M.grass.clone();
  bankMat.map = M.grass.map.clone();
  bankMat.map.repeat.set(0.25, 0.25);
  bankMat.map.needsUpdate = true;
  for (const s of [-1, 1]) add(bankGeo(s), [M.dirt, bankMat], 0, 0, 0, world, { cast: false });
  const road = add(new THREE.PlaneGeometry(40, 4.2), M.dirt, -46, DECK + 0.01, 0, world, { cast: false });
  road.rotation.x = -Math.PI / 2;
  const road2 = add(new THREE.PlaneGeometry(40, 4.2), M.dirt, 46, DECK + 0.01, 0, world, { cast: false });
  road2.rotation.x = -Math.PI / 2;
  for (const s of [-1, 1]) add(tbox(7, DECK + 1.5, 6.4, 2.4), M.stone, s * 21.2, (DECK - 1.5) / 2 - 0.25, 0, world);
  add(tbox(HALF * 2 - 2, 0.28, BW * 2, 1), M.plank, 0, DECK - 0.14, 0, world);
  M.plank.map.rotation = Math.PI / 2;
  for (const z of [-1.6, 0, 1.6]) add(tbox(HALF * 2 - 4, 0.45, 0.35, 2), M.beam, 0, DECK - 0.5, z, world);
  const PILES_X = [-12, -6, 0, 6, 12], piles = [];
  for (const x of PILES_X) {
    add(tbox(0.5, 0.45, BW * 2 + 0.6, 2), M.beam, x, DECK - 0.95, 0, world);
    for (const z of [-1.8, 0, 1.8]) {
      const g = new THREE.CylinderGeometry(0.3, 0.34, DECK + 1.2, 12, 1);
      const pm = add(g, z === 0 ? M.rotB : M.rot, x, (DECK - 1.2) / 2 - 0.6, z, world);
      piles.push(pm);
    }
    for (const s of [-1, 1]) {
      const b = add(tbox(0.18, 6.0, 0.22, 2), M.beamDark, x + 0.32, 2.8, 0, world);
      b.rotation.x = s * Math.atan2(3.6, 5.6);
    }
  }
  for (let i = 0; i < PILES_X.length - 1; i++) {
    for (const z of [-1.8, 1.8]) {
      const x0 = PILES_X[i], x1 = PILES_X[i + 1], L = Math.hypot(6, 3.4);
      const b = add(tbox(L, 0.22, 0.18, 2), M.beamDark, (x0 + x1) / 2, 3.2, z + Math.sign(z) * 0.36, world);
      b.rotation.z = (i % 2 ? 1 : -1) * Math.atan2(3.4, 6);
      braces.push(b);
    }
  }
  const fung = toon({ color: '#e9dcb8' }), mossM = toon({ color: '#557a2e' });
  {
    const r = P.rng(31);
    for (const pm of piles) {
      for (let k = 0; k < 4; k++) {
        const y = 1 + r() * 3.5, a = r() * 6.28;
        const f = add(new THREE.SphereGeometry(0.22 + r() * 0.12, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2), fung, pm.position.x + Math.cos(a) * 0.3, y, pm.position.z + Math.sin(a) * 0.3, world);
        f.scale.set(1, 0.35, 1);
        f.rotation.y = a;
        if (k < 2) {
          const mo = add(new THREE.ConeGeometry(0.12, 0.6 + r() * 0.5, 5), mossM, pm.position.x + Math.cos(a + 2) * 0.32, DECK - 1.4 - r() * 0.4, pm.position.z + Math.sin(a + 2) * 0.32, world);
          mo.rotation.x = Math.PI;
        }
      }
    }
  }
  for (let x = -HALF + 2; x <= HALF - 2; x += 2.5) for (const z of [-BW + 0.12, BW - 0.12]) add(tbox(0.16, 1.15, 0.16, 1), M.beam, x, DECK + 0.57, z, world);
  for (const z of [-BW + 0.12, BW - 0.12]) {
    add(tbox(HALF * 2 - 4, 0.16, 0.2, 2), M.beam, 0, DECK + 1.12, z, world);
    add(tbox(HALF * 2 - 4, 0.1, 0.12, 2), M.beam, 0, DECK + 0.6, z, world);
  }
  const gate = new THREE.Group();
  world.add(gate);
  for (const z of [-2.95, 2.95]) {
    gateStone.push(add(tbox(1.1, 5.2, 1.1, 1.6), M.stone, -20.2, DECK + 2.6, z, gate));
    gateStone.push(add(tbox(1.4, 0.4, 1.4, 1.6), M.stone, -20.2, DECK + 5.3, z, gate));
  }
  gateStone.push(add(tbox(1.2, 0.9, 7.2, 1.6), M.stone, -20.2, DECK + 5.9, 0, gate));
  eagle = add(new THREE.ConeGeometry(0.35, 0.9, 4), M.bronze, -20.2, DECK + 6.8, 0, gate);
  bannerG = new THREE.Group();
  bannerG.position.set(-22.6, DECK, -3.3);
  world.add(bannerG);
  add(new THREE.CylinderGeometry(0.07, 0.07, 6.2, 8), M.wood, 0, 3.1, 0, bannerG);
  add(new THREE.CylinderGeometry(0.05, 0.05, 1.6, 8), M.wood, 0, 5.9, 0, bannerG).rotation.x = Math.PI / 2;
  bannerCloth = add(new THREE.PlaneGeometry(1.4, 2.8, 8, 8), M.banner, 0.06, 4.4, 0, bannerG);
  bannerCloth.rotation.y = Math.PI / 2;
  bannerCloth.userData.cloth = bannerCloth.geometry.attributes.position.array.slice();
  const hut = new THREE.Group();
  hut.position.set(-25.5, DECK, -6.2);
  world.add(hut);
  add(tbox(4, 3.2, 3.4, 2), M.stone, 0, 1.6, 0, hut);
  const hr = add(new THREE.ConeGeometry(3.2, 1.6, 4), M.roof, 0, 4.0, 0, hut);
  hr.rotation.y = Math.PI / 4;
  hr.scale.set(1, 1, 0.85);
  add(box(1, 1.9, 0.1), M.door, 0.6, 0.95, 1.72, hut);

  const TEMPLE = new THREE.Vector3(62, 0, -16);
  const hill = add(new THREE.SphereGeometry(30, 24, 12), M.hill, TEMPLE.x + 4, -10, TEMPLE.z - 4, world, { cast: false });
  hill.scale.set(1, 0.85, 0.8);
  const temple = new THREE.Group();
  temple.position.set(TEMPLE.x, 15.2, TEMPLE.z);
  temple.rotation.y = rx(-80);
  world.add(temple);
  add(tbox(14, 1.6, 22, 2), M.marbleTop, 0, 0.8, 0, temple);
  for (let i = 0; i < 4; i++) add(tbox(14, 0.3, 1.4, 2), M.marbleTop, 0, 0.15 + i * 0.3, 12 - i * 0.35, temple);
  cella = add(tbox(9, 7, 13, 2), M.plaster, 0, 5.1, -3.5, temple);
  const colGeo = new THREE.CylinderGeometry(0.55, 0.62, 7, 12);
  colGeo.translate(0, 3.5, 0);
  const colPos = [];
  for (let i = 0; i < 6; i++) colPos.push([-5.6 + i * 2.24, 9.5]);
  for (let i = 0; i < 5; i++) { colPos.push([-5.6, 7 - i * 3.6]); colPos.push([5.6, 7 - i * 3.6]); }
  for (const [x, z] of colPos) {
    const c = add(colGeo, M.marble, x, 1.6, z, temple);
    c.userData.base = c.position.clone();
    columns.push(c);
  }
  entab = add(tbox(13, 1.1, 21, 2), M.marbleTop, 0, 9.15, -0.5, temple);
  const pedShape = new THREE.Shape();
  pedShape.moveTo(-6.8, 0);
  pedShape.lineTo(6.8, 0);
  pedShape.lineTo(0, 2.6);
  pedShape.closePath();
  roofG = new THREE.Group();
  roofG.position.set(0, 9.7, -0.5);
  temple.add(roofG);
  add(new THREE.ExtrudeGeometry(pedShape, { depth: 21.6, bevelEnabled: false }), M.marbleTop, 0, 0, -10.8, roofG);
  for (const s of [-1, 1]) {
    const rf = add(tbox(7.4, 0.35, 22.2, 2), M.roof, s * 3.35, 1.3, 0, roofG);
    rf.rotation.z = -s * Math.atan2(2.6, 6.8);
  }
  entab.userData.base = entab.position.clone();
  roofG.userData.base = roofG.position.clone();

  const house = (x, z, w, d, h, rot, mat = M.plaster) => {
    const g = new THREE.Group();
    g.position.set(x, DECK, z);
    g.rotation.y = rot;
    world.add(g);
    add(tbox(w, h, d, 2), mat, 0, h / 2, 0, g);
    const rf = add(new THREE.ConeGeometry(Math.hypot(w, d) / 2 + 0.5, 1.8, 4), M.roof, 0, h + 0.9, 0, g);
    rf.rotation.y = Math.PI / 4;
    rf.scale.set(w / Math.hypot(w, d) * 1.414, 1, d / Math.hypot(w, d) * 1.414);
    add(box(0.9, 1.8, 0.1), M.door, 0, 0.9, d / 2 + 0.03, g, { cast: false });
    for (const s of [-1, 1]) add(box(0.6, 0.7, 0.1), M.window, s * w * 0.3, h * 0.62, d / 2 + 0.03, g, { cast: false });
  };
  const rh = P.rng(12);
  [[-34, -12], [-41, 9], [-48, -14], [-56, 6], [-63, -20], [-70, 0], [-52, 24], [-75, 18]].forEach(([x, z], i) =>
    house(x, z, 4 + rh() * 3, 4 + rh() * 2.5, 3.2 + rh() * 2.4, rh() * 0.6 - 0.3 + (z > 0 ? Math.PI : 0), i % 2 ? M.plaster : M.plaster2));
  [[34, 14], [42, 24], [36, -30], [48, 32], [30, 30]].forEach(([x, z], i) =>
    house(x, z, 4 + rh() * 3, 4 + rh() * 2, 3 + rh() * 2, rh() * 3, i % 2 ? M.plaster2 : M.plaster));
  const rt = P.rng(44);
  for (let i = 0; i < 34; i++) { const x = -(24 + rt() * 70), z = (rt() - 0.5) * 120; if (Math.abs(z) < 5 && x > -60) continue; (i % 3 ? cypress : pine)(x, z, 5 + rt() * 4, DECK, world); }
  for (let i = 0; i < 30; i++) { const x = 24 + rt() * 70, z = (rt() - 0.5) * 140; if (Math.abs(z) < 5 && x < 60) continue; if (Math.hypot(x - TEMPLE.x, z - TEMPLE.z) < 22) continue; (i % 3 ? cypress : pine)(x, z, 5 + rt() * 4, DECK, world); }
  for (let i = 0; i < 8; i++) { const a = rt() * 6.28; cypress(TEMPLE.x + Math.cos(a) * 16, TEMPLE.z + Math.sin(a) * 14, 6 + rt() * 3, 13, world); }
  for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1; if (s < 0) { rt(); rt(); rt(); continue; } add(new THREE.SphereGeometry(0.9 + rt() * 0.8, 8, 6), M.bush, s * (21.5 + rt() * 12), DECK + 0.3, (rt() - 0.5) * 60, world).scale.y = 0.7; }
  for (let i = 0; i < 16; i++) { const a = rt() * Math.PI * 2, d = 160 + rt() * 160; const h = add(new THREE.SphereGeometry(40 + rt() * 40, 16, 8), i % 2 ? M.hill : M.hillFar, Math.cos(a) * d, -12, Math.sin(a) * d, world, { cast: false }); h.scale.y = 0.5 + rt() * 0.3; }
  for (let i = 0; i < 14; i++) {
    const a = rt() * Math.PI * 2, d = 520 + rt() * 200, hh = 120 + rt() * 120, r_ = 110 + rt() * 70;
    const g = new THREE.Group();
    g.position.set(Math.cos(a) * d, -5, Math.sin(a) * d);
    world.add(g);
    add(new THREE.ConeGeometry(r_, hh, 7), M.mount, 0, hh / 2, 0, g, { cast: false });
    add(new THREE.ConeGeometry(r_ * 0.3, hh * 0.3, 7), M.snow, 0, hh * 0.86, 0, g, { cast: false });
  }
  shadowDirty = true;
}

// ---------- STAGE 2: Ocean & Ships (lazy) ----------
const seaStage = new THREE.Group();
seaStage.visible = false;
scene.add(seaStage);
let builtSea = false, heroShip = null, pirateShip = null, waveWall = null;
function ensureSeaStage() {
  if (builtSea) return;
  builtSea = true;
  heroShip = new THREE.Group();
  seaStage.add(heroShip);
  add(tbox(6.4, 1.35, 3.1, 2), M.plank, 0, 0.75, 0, heroShip);
  add(tbox(5.6, 0.35, 2.7, 2), M.wood, 0, 1.48, 0, heroShip);
  add(tbox(1.9, 1.6, 2.1, 2), M.creamShip, -1.6, 2.1, 0, heroShip);
  add(new THREE.CylinderGeometry(0.11, 0.14, 5.2, 8), M.wood, 0.35, 4.0, 0, heroShip);
  add(box(0.08, 2.8, 2.2), M.sailWhite, 0.48, 4.3, 0, heroShip);
  add(new THREE.CylinderGeometry(0.32, 0.32, 0.7, 10), M.oilGold, 2.35, 1.85, 0.4, heroShip);
  const oilSlick = add(new THREE.CircleGeometry(4.2, 24), toon({ color: '#8ad0dd', transparent: true, opacity: 0.75 }), 5.2, 0.06, 0, seaStage, { cast: false, recv: false });
  oilSlick.rotation.x = -Math.PI / 2;
  oilSlick.userData.ndSkip = true;
  pirateShip = new THREE.Group();
  pirateShip.position.set(10.5, 0, -1.5);
  seaStage.add(pirateShip);
  add(tbox(5.8, 1.5, 2.8, 2), M.darkShip, 0, 0.8, 0, pirateShip);
  add(new THREE.CylinderGeometry(0.1, 0.13, 5.5, 8), M.beamDark, 0, 3.8, 0, pirateShip);
  add(box(0.08, 3.0, 2.4), M.sailDark, -0.1, 4.2, 0, pirateShip);
  waveWall = new THREE.Group();
  waveWall.position.set(8.5, 0, 1.2);
  seaStage.add(waveWall);
  add(new THREE.CylinderGeometry(2.6, 3.2, 12, 16, 1, false, 0, Math.PI), toon({ color: '#2b6a94' }), 0, 1.8, 0, waveWall).rotation.x = Math.PI / 2;
  add(new THREE.TorusGeometry(2.6, 0.42, 8, 20, Math.PI), toon({ color: '#eff8ff' }), -1.8, 3.1, 0, waveWall);
  shadowDirty = true;
}

// ---------- STAGE 3: Cozy Lantern-Lit Village Street (lazy) ----------
const villageStage = new THREE.Group();
villageStage.visible = false;
scene.add(villageStage);
let builtVillage = false;
let villageSmoke = [];
let villageLanterns = [];
function ensureVillageStage() {
  if (builtVillage) return;
  builtVillage = true;
  add(new THREE.CylinderGeometry(42, 46, 2.0, 24), M.grass, 0, -1.0, 0, villageStage, { cast: false });
  // Cobblestone lane
  add(tbox(6.2, 0.14, 34, 2), M.cobble, 0, 0.02, -2, villageStage, { cast: false });
  for (let i = -5; i <= 5; i++) {
    add(box(0.55, 0.08, 0.55), M.cobbleDark, (i % 2 ? 1 : -1) * 1.1, 0.09, i * 2.6 - 2, villageStage, { cast: false });
  }
  // Row of charming cottages with pitched roofs & warm glowing windows
  const houseSpecs = [
    [-6.2, -5.0, 4.8, 3.8, 4.2, 0.25, M.plaster2, M.awningA],
    [6.4, -5.8, 5.2, 4.0, 4.6, -0.22, M.plaster, M.awningB],
    [-8.0, -12.5, 5.0, 4.2, 5.0, 0.12, M.cream, M.awningC],
    [7.2, -13.0, 4.6, 3.8, 4.4, -0.18, M.plaster2, M.awningA],
  ];
  houseSpecs.forEach(([hx, hz, hw, hh, hd, ry, mat, awnMat]) => {
    const g = new THREE.Group();
    g.position.set(hx, 0, hz);
    g.rotation.y = ry;
    villageStage.add(g);
    add(tbox(hw, hh, hd, 2), mat, 0, hh / 2, 0, g);
    const rf = add(new THREE.ConeGeometry(Math.hypot(hw, hd) / 2 + 0.55, 2.2, 4), M.roof, 0, hh + 1.05, 0, g);
    rf.rotation.y = Math.PI / 4;
    rf.scale.set((hw / Math.hypot(hw, hd)) * 1.414, 1, (hd / Math.hypot(hw, hd)) * 1.414);
    add(box(1.0, 1.9, 0.14), M.door, -0.7, 0.95, hd / 2 + 0.04, g, { cast: false });
    add(box(1.05, 1.0, 0.14), M.windowLit, 1.0, 2.0, hd / 2 + 0.04, g, { cast: false });
    add(box(1.05, 0.9, 0.14), M.windowLit, -0.9, hh - 0.85, hd / 2 + 0.04, g, { cast: false });
    const awn = add(box(hw * 0.72, 0.16, 1.15), awnMat, 0.1, 2.35, hd / 2 + 0.52, g);
    awn.rotation.x = 0.35;
    // Chimney + rising smoke puff
    add(box(0.6, 1.5, 0.6), M.stone, hw * 0.25, hh + 1.35, -hd * 0.15, g);
    const puff = add(new THREE.SphereGeometry(0.32, 8, 6), toon({ color: '#e8e4dd', transparent: true, opacity: 0.68 }), hw * 0.25, hh + 2.4, -hd * 0.15, g, { cast: false, recv: false });
    puff.userData.ndSkip = true;
    puff.userData.baseY = hh + 2.4;
    villageSmoke.push(puff);
  });
  // Street lanterns
  for (const [lx, lz] of [[-2.9, -1.8], [2.9, -1.8], [-2.9, -8.5], [2.9, -8.5]]) {
    const lg = new THREE.Group();
    lg.position.set(lx, 0, lz);
    villageStage.add(lg);
    add(new THREE.CylinderGeometry(0.06, 0.09, 3.0, 6), M.iron, 0, 1.5, 0, lg);
    add(box(0.55, 0.08, 0.08), M.iron, lx < 0 ? 0.22 : -0.22, 2.95, 0, lg);
    const bulb = add(new THREE.SphereGeometry(0.22, 8, 8), M.lanternGlow, lx < 0 ? 0.44 : -0.44, 2.75, 0, lg, { cast: false });
    bulb.userData.ndSkip = true;
    villageLanterns.push(bulb);
  }
  // Wooden handcart
  const cart = new THREE.Group();
  cart.position.set(-2.3, 0, -4.6);
  cart.rotation.y = 0.3;
  villageStage.add(cart);
  add(tbox(1.4, 0.45, 0.9, 1.2), M.wood, 0, 0.62, 0, cart);
  for (const wz of [-0.52, 0.52]) {
    const wh = add(new THREE.CylinderGeometry(0.36, 0.36, 0.1, 10), M.beamDark, 0, 0.36, wz, cart);
    wh.rotation.x = Math.PI / 2;
  }
  for (const [px, pz, ph] of [[-13, -10, 7.5], [13, -11, 7], [-11, -19, 8], [11, -19, 7.5]]) {
    cypress(px, pz, ph, 0, villageStage);
  }
  shadowDirty = true;
}

// ---------- STAGE 3B: Graveyard Sub-Set (only when narration mentions makam/kubur/peti) ----------
const graveStage = new THREE.Group();
graveStage.visible = false;
scene.add(graveStage);
let builtGrave = false, safetyBell = null;
function ensureGraveStage() {
  if (builtGrave) return;
  builtGrave = true;
  add(new THREE.CylinderGeometry(36, 40, 2.4, 24), M.grass, 0, -1.2, 0, graveStage, { cast: false });
  add(tbox(14, 0.55, 8, 2), M.strataTop, 0, -0.25, -2.2, graveStage, { cast: false });
  add(tbox(14, 2.4, 7.8, 2), M.strataMid, 0, -1.7, -2.2, graveStage, { cast: false });
  add(tbox(14, 2.2, 7.6, 2), M.strataDeep, 0, -4.0, -2.2, graveStage, { cast: false });
  add(tbox(2.8, 0.9, 1.3, 2), M.coffin, 0, -2.2, 0.6, graveStage);
  add(tbox(1.4, 2.2, 0.45, 2), M.stone, -1.6, 1.1, -1.3, graveStage);
  add(new THREE.CylinderGeometry(0.06, 0.08, 2.6, 8), M.iron, 1.6, 1.3, -0.9, graveStage);
  add(box(0.8, 0.08, 0.08), M.iron, 1.3, 2.5, -0.9, graveStage);
  safetyBell = add(new THREE.ConeGeometry(0.32, 0.48, 12), M.brass, 1.05, 2.25, -0.9, graveStage);
  add(new THREE.CylinderGeometry(0.025, 0.025, 4.4, 6), M.red, 1.05, 0.0, -0.9, graveStage);
  const cottage = new THREE.Group();
  cottage.position.set(-7.5, 0, -7.2);
  cottage.rotation.y = 0.35;
  graveStage.add(cottage);
  add(tbox(5.2, 3.8, 4.2, 2), M.plaster2, 0, 1.9, 0, cottage);
  const cotRoof = add(new THREE.ConeGeometry(4.1, 2.2, 4), M.roof, 0, 4.8, 0, cottage);
  cotRoof.rotation.y = Math.PI / 4;
  add(box(1.0, 1.1, 0.12), M.windowLit, 1.1, 2.1, 2.12, cottage, { cast: false });
  add(box(1.0, 2.0, 0.12), M.door, -1.0, 1.0, 2.12, cottage, { cast: false });
  for (const [px, pz, ph] of [[-12, -14, 7], [-4, -18, 6.5], [7, -15, 7.5], [14, -11, 6]]) {
    cypress(px, pz, ph, 0, graveStage);
  }
  shadowDirty = true;
}

// ---------- STAGE 4: Rich Workshop / Office / Lab (lazy) ----------
const workshopStage = new THREE.Group();
workshopStage.visible = false;
scene.add(workshopStage);
let builtWorkshop = false;
let wsHourHand = null, wsMinHand = null, wsBubbles = [], wsGearA = null, wsGearB = null;
function ensureWorkshopStage() {
  if (builtWorkshop) return;
  builtWorkshop = true;
  // Wood plank floor + paneled walls
  add(tbox(20, 0.5, 18, 2), M.plank, 0, -0.25, 0, workshopStage, { cast: false });
  add(tbox(20, 9.5, 0.6, 2), M.cream, 0, 4.75, -5.8, workshopStage);
  add(tbox(20, 1.6, 0.72, 2), M.wood, 0, 0.8, -5.75, workshopStage, { cast: false });
  add(tbox(0.6, 9.5, 18, 2), M.plaster2, -8.5, 4.75, 0, workshopStage);
  add(tbox(0.6, 9.5, 18, 2), M.plaster2, 8.5, 4.75, 0, workshopStage);
  // Framed chalkboard
  add(tbox(4.6, 2.5, 0.22, 2), M.wood, 0, 3.6, -5.45, workshopStage);
  add(tbox(4.2, 2.1, 0.12, 2), M.chalk, 0, 3.6, -5.32, workshopStage, { cast: false });
  // Big animated analog wall clock
  const clk = new THREE.Group();
  clk.position.set(4.1, 4.8, -5.36);
  workshopStage.add(clk);
  const rim = add(new THREE.CylinderGeometry(0.88, 0.88, 0.14, 20), M.brass, 0, 0, 0, clk);
  rim.rotation.x = Math.PI / 2;
  const face = add(new THREE.CylinderGeometry(0.76, 0.76, 0.16, 20), M.paper, 0, 0, 0.01, clk, { cast: false });
  face.rotation.x = Math.PI / 2;
  wsHourHand = new THREE.Group();
  wsHourHand.position.z = 0.11;
  clk.add(wsHourHand);
  add(box(0.08, 0.42, 0.04), M.iron, 0, 0.18, 0, wsHourHand, { cast: false });
  wsMinHand = new THREE.Group();
  wsMinHand.position.z = 0.13;
  clk.add(wsMinHand);
  add(box(0.05, 0.62, 0.04), M.red, 0, 0.28, 0, wsMinHand, { cast: false });
  // Arched glowing window
  add(tbox(2.2, 3.2, 0.16, 2), M.wood, -4.4, 3.7, -5.44, workshopStage, { cast: false });
  add(tbox(1.8, 2.8, 0.12, 2), M.windowLit, -4.4, 3.7, -5.38, workshopStage, { cast: false });
  // Bookshelf with colorful spines
  add(tbox(2.6, 4.6, 0.85, 2), M.wood, -7.8, 2.3, -2.5, workshopStage);
  const bookCols = [M.red, M.teal, M.oilGold, M.chalk, M.awningA];
  for (let row = 0; row < 4; row++) {
    for (let bi = 0; bi < 4; bi++) {
      add(box(0.55, 0.58, 0.22), bookCols[(row + bi) % bookCols.length], -7.4, 0.9 + row * 0.95, -3.1 + bi * 0.4, workshopStage, { cast: false });
    }
  }
  // Workbench + glowing desk lamp + bubbling flasks + turning gears
  add(tbox(4.4, 1.05, 1.8, 2), M.wood, 0, 0.52, -2.0, workshopStage);
  add(new THREE.CylinderGeometry(0.18, 0.24, 0.52, 8), M.windowLit, 1.6, 1.32, -1.9, workshopStage);
  const flask = add(new THREE.ConeGeometry(0.28, 0.65, 10), M.waterJet, -1.25, 1.38, -1.85, workshopStage, { cast: false });
  flask.userData.ndSkip = true;
  for (let i = 0; i < 3; i++) {
    const b = add(new THREE.SphereGeometry(0.08 + i * 0.02, 8, 6), M.waterJet, -1.25 + (i - 1) * 0.1, 1.85 + i * 0.22, -1.85, workshopStage, { cast: false });
    b.userData.ndSkip = true;
    b.userData.phase = i * 2.1;
    wsBubbles.push(b);
  }
  wsGearA = add(new THREE.CylinderGeometry(0.55, 0.55, 0.16, 10), M.brass, 2.9, 2.4, -5.25, workshopStage);
  wsGearA.rotation.x = Math.PI / 2;
  wsGearB = add(new THREE.CylinderGeometry(0.38, 0.38, 0.16, 8), M.steel, 3.65, 1.95, -5.25, workshopStage);
  wsGearB.rotation.x = Math.PI / 2;
  shadowDirty = true;
}

// ---------- STAGE 5: Grand Palace Hall (lazy) ----------
const palaceStage = new THREE.Group();
palaceStage.visible = false;
scene.add(palaceStage);
let builtPalace = false, palaceBanners = [], palaceFlames = [];
function ensurePalaceStage() {
  if (builtPalace) return;
  builtPalace = true;
  // Marble floor + red royal carpet runner
  add(tbox(24, 0.6, 26, 2), M.marbleTop, 0, -0.3, -4, palaceStage, { cast: false });
  add(tbox(3.8, 0.08, 22, 2), M.carpet, 0, 0.04, -3.5, palaceStage, { cast: false });
  add(tbox(4.2, 0.04, 22, 2), M.gold, 0, 0.02, -3.5, palaceStage, { cast: false });
  // Elevated dais & golden throne
  add(tbox(6.4, 0.65, 4.6, 2), M.marbleTop, 0, 0.32, -8.5, palaceStage);
  add(tbox(1.9, 0.9, 1.6, 1.5), M.gold, 0, 1.08, -8.6, palaceStage);
  add(tbox(1.9, 2.8, 0.38, 1.5), M.gold, 0, 2.3, -9.25, palaceStage);
  add(box(1.3, 1.9, 0.44), M.carpet, 0, 2.1, -9.05, palaceStage, { cast: false });
  // Back palace wall & grand arch
  add(tbox(24, 11, 0.8, 2), M.marble, 0, 5.5, -11.5, palaceStage);
  add(tbox(6.6, 8.2, 0.9, 2), M.carpet, 0, 4.1, -11.2, palaceStage, { cast: false });
  // Colonnade & swaying royal banners + flickering braziers
  const colGeo = new THREE.CylinderGeometry(0.55, 0.65, 9.5, 12);
  for (const sx of [-5.8, 5.8]) {
    for (const sz of [-2.0, -6.5, -10.0]) {
      add(colGeo, M.marble, sx, 4.75, sz, palaceStage);
      add(tbox(1.5, 0.6, 1.5, 1), M.gold, sx, 9.5, sz, palaceStage);
    }
    const ban = add(box(1.25, 3.8, 0.08), M.red, sx * 0.72, 6.2, -9.8, palaceStage, { cast: false });
    palaceBanners.push(ban);
    // Brazier tripod
    add(new THREE.CylinderGeometry(0.18, 0.42, 1.4, 8), M.bronze, sx * 0.62, 0.7, -5.2, palaceStage);
    const fl = add(new THREE.ConeGeometry(0.32, 0.85, 7), M.flame, sx * 0.62, 1.75, -5.2, palaceStage, { cast: false });
    fl.userData.ndSkip = true;
    palaceFlames.push(fl);
  }
  shadowDirty = true;
}

// ---------- STAGE 6: Fortress City Gate (lazy) ----------
const cityGateStage = new THREE.Group();
cityGateStage.visible = false;
scene.add(cityGateStage);
let builtCityGate = false, gatePennants = [];
function ensureCityGateStage() {
  if (builtCityGate) return;
  builtCityGate = true;
  add(new THREE.CylinderGeometry(44, 48, 2.0, 24), M.dirt, 0, -1.0, 0, cityGateStage, { cast: false });
  add(tbox(6.5, 0.14, 34, 2), M.cobble, 0, 0.03, -1, cityGateStage, { cast: false });
  // Fortress wall & crenellations
  add(tbox(26, 7.2, 2.8, 2), M.stone, 0, 3.6, -7.2, cityGateStage);
  add(tbox(4.8, 5.2, 3.0, 2), M.window, 0, 2.6, -7.2, cityGateStage, { cast: false });
  // Portcullis iron bars
  for (let bx = -1.8; bx <= 1.8; bx += 0.6) {
    add(new THREE.CylinderGeometry(0.06, 0.06, 5.0, 6), M.iron, bx, 2.7, -5.75, cityGateStage, { cast: false });
  }
  // Twin watchtowers + waving pennants
  for (const sx of [-5.8, 5.8]) {
    add(tbox(4.2, 10.6, 4.2, 2), M.stone, sx, 5.3, -6.5, cityGateStage);
    add(new THREE.ConeGeometry(3.2, 2.4, 4), M.roof, sx, 11.8, -6.5, cityGateStage).rotation.y = Math.PI / 4;
    add(new THREE.CylinderGeometry(0.06, 0.06, 2.4, 6), M.wood, sx, 13.8, -6.5, cityGateStage);
    const pen = add(box(1.9, 0.72, 0.06), M.red, sx + 0.95, 14.5, -6.5, cityGateStage, { cast: false });
    gatePennants.push(pen);
    // Brazier
    add(new THREE.CylinderGeometry(0.2, 0.4, 1.1, 8), M.iron, sx * 0.52, 0.55, -4.6, cityGateStage);
    const fl = add(new THREE.ConeGeometry(0.26, 0.7, 7), M.flame, sx * 0.52, 1.38, -4.6, cityGateStage, { cast: false });
    fl.userData.ndSkip = true;
  }
  for (let i = -11; i <= 11; i += 2.2) {
    if (Math.abs(i) < 4) continue;
    add(tbox(1.2, 1.1, 2.8, 1.5), M.stone, i, 7.75, -7.2, cityGateStage);
  }
  shadowDirty = true;
}

// ---------- STAGE 7: Sunny Town Courtyard / Plaza (lazy) ----------
const courtyardStage = new THREE.Group();
courtyardStage.visible = false;
scene.add(courtyardStage);
let builtCourtyard = false, fountainRing = null, fountainSpout = null;
function ensureCourtyardStage() {
  if (builtCourtyard) return;
  builtCourtyard = true;
  add(new THREE.CylinderGeometry(42, 46, 2.0, 24), M.cobble, 0, -1.0, 0, courtyardStage, { cast: false });
  // Tiered central stone fountain
  add(new THREE.CylinderGeometry(2.6, 2.9, 0.75, 18), M.stone, 0, 0.37, -4.8, courtyardStage);
  const basinWater = add(new THREE.CylinderGeometry(2.25, 2.25, 0.14, 18), M.waterJet, 0, 0.72, -4.8, courtyardStage, { cast: false });
  basinWater.userData.ndSkip = true;
  add(new THREE.CylinderGeometry(0.45, 0.6, 1.9, 12), M.stone, 0, 1.25, -4.8, courtyardStage);
  fountainRing = add(new THREE.TorusGeometry(1.15, 0.08, 6, 16), M.waterJet, 0, 1.85, -4.8, courtyardStage, { cast: false });
  fountainRing.rotation.x = Math.PI / 2;
  fountainRing.userData.ndSkip = true;
  fountainSpout = add(new THREE.ConeGeometry(0.32, 1.1, 8), M.waterJet, 0, 2.55, -4.8, courtyardStage, { cast: false });
  fountainSpout.userData.ndSkip = true;
  // Market stalls with bright striped awnings
  const stalls = [
    [-6.6, -5.8, 0.55, M.awningA],
    [6.6, -5.8, -0.55, M.awningB],
    [-4.8, -11.5, 0.25, M.awningC],
    [5.0, -11.5, -0.25, M.awningA],
  ];
  stalls.forEach(([sx, sz, ry, mat]) => {
    const sg = new THREE.Group();
    sg.position.set(sx, 0, sz);
    sg.rotation.y = ry;
    courtyardStage.add(sg);
    add(tbox(3.4, 1.0, 1.5, 1.5), M.wood, 0, 0.5, 0, sg);
    for (const px of [-1.5, 1.5]) add(new THREE.CylinderGeometry(0.08, 0.08, 2.8, 6), M.wood, px, 1.4, -0.6, sg);
    const roof = add(tbox(3.8, 0.18, 2.1, 1), mat, 0, 2.85, 0.05, sg);
    roof.rotation.x = 0.25;
  });
  // Stone benches & potted trees
  for (const bx of [-3.4, 3.4]) {
    add(tbox(2.0, 0.45, 0.65, 1), M.marbleTop, bx, 0.24, -1.8, courtyardStage);
  }
  cypress(-9.2, -2.5, 6.2, 0, courtyardStage);
  cypress(9.2, -2.5, 6.2, 0, courtyardStage);
  shadowDirty = true;
}

// ---------- STAGE 8: Sweeping Hilltop Sunset Lookout (lazy) ----------
const hillStage = new THREE.Group();
hillStage.visible = false;
scene.add(hillStage);
let builtHill = false, hillCanopy = null, hillBirds = [];
function ensureHillStage() {
  if (builtHill) return;
  builtHill = true;
  // Rolling hillside plateau
  const crest = add(new THREE.SphereGeometry(24, 24, 14), M.hill, 0, -23.9, -2, hillStage, { cast: false });
  crest.scale.set(1.25, 1.0, 0.9);
  add(new THREE.SphereGeometry(32, 20, 12), M.hillFar, -26, -24, -28, hillStage, { cast: false }).scale.y = 0.65;
  add(new THREE.SphereGeometry(38, 20, 12), M.hillFar, 30, -26, -34, hillStage, { cast: false }).scale.y = 0.6;
  // Dirt ridge trail
  add(tbox(2.4, 0.08, 20, 2), M.dirt, 0, 0.04, -3, hillStage, { cast: false });
  // Hero windswept tree
  const tree = new THREE.Group();
  tree.position.set(-4.2, 0, -5.2);
  hillStage.add(tree);
  const tr = add(new THREE.CylinderGeometry(0.28, 0.5, 5.2, 8), M.trunk, 0, 2.5, 0, tree);
  tr.rotation.z = -0.14;
  hillCanopy = new THREE.Group();
  hillCanopy.position.set(0.5, 5.2, 0);
  tree.add(hillCanopy);
  add(new THREE.SphereGeometry(2.4, 12, 10), M.pine, 0, 0, 0, hillCanopy).scale.set(1.45, 0.72, 1.15);
  add(new THREE.SphereGeometry(1.7, 10, 8), M.cypress, 1.6, 0.2, 0.4, hillCanopy).scale.set(1.2, 0.65, 1.0);
  // Wooden fence rail
  for (let fx = 2.6; fx <= 8.6; fx += 2.0) add(box(0.16, 1.2, 0.16), M.wood, fx, 0.55, -5.4, hillStage);
  add(box(6.4, 0.12, 0.12), M.wood, 5.6, 1.0, -5.4, hillStage);
  // Distant circling bird silhouettes
  for (let i = 0; i < 5; i++) {
    const bg = new THREE.Group();
    bg.userData.ang = i * 1.25;
    bg.userData.rad = 12 + i * 2.5;
    bg.userData.h = 7.5 + (i % 3) * 1.6;
    const wL = add(box(0.65, 0.06, 0.2), M.iron, -0.32, 0, 0, bg, { cast: false });
    wL.rotation.z = 0.25;
    const wR = add(box(0.65, 0.06, 0.2), M.iron, 0.32, 0, 0, bg, { cast: false });
    wR.rotation.z = -0.25;
    hillStage.add(bg);
    hillBirds.push(bg);
  }
  shadowDirty = true;
}

// ---------- STAGE 9: Sun-Baked Desert & Ancient Ruins (lazy) ----------
const desertStage = new THREE.Group();
desertStage.visible = false;
scene.add(desertStage);
let builtDesert = false, palmFronds = [];
function ensureDesertStage() {
  if (builtDesert) return;
  builtDesert = true;
  // Golden sand floor & rolling dunes
  add(new THREE.CylinderGeometry(58, 62, 2.0, 28), M.sand, 0, -1.0, 0, desertStage, { cast: false });
  for (const [dx, dz, dr] of [[-22, -24, 18], [26, -28, 22], [0, -42, 28], [-38, -10, 16]]) {
    const dune = add(new THREE.SphereGeometry(dr, 18, 10), M.sandDark, dx, -dr * 0.62, dz, desertStage, { cast: false });
    dune.scale.set(1.6, 0.55, 1.0);
  }
  // Stepped pyramid landmark
  const pyr = new THREE.Group();
  pyr.position.set(10, 0, -24);
  pyr.rotation.y = 0.35;
  desertStage.add(pyr);
  add(new THREE.ConeGeometry(14, 13, 4), M.sandStone, 0, 6.5, 0, pyr);
  // Broken temple ruins & obelisk
  const ob = add(new THREE.CylinderGeometry(0.45, 0.85, 7.6, 4), M.sandStone, -7.2, 3.8, -9.5, desertStage);
  ob.rotation.y = Math.PI / 4;
  for (const [cx, cz, ch] of [[-3.6, -5.5, 4.4], [-1.4, -6.4, 2.6], [3.5, -5.8, 3.8], [5.8, -7.2, 5.2]]) {
    add(new THREE.CylinderGeometry(0.48, 0.56, ch, 10), M.sandStone, cx, ch / 2, cz, desertStage);
  }
  // Swaying oasis palm tree
  const pg = new THREE.Group();
  pg.position.set(-6.2, 0, -3.5);
  desertStage.add(pg);
  const pt = add(new THREE.CylinderGeometry(0.18, 0.32, 5.4, 7), M.trunk, 0, 2.6, 0, pg);
  pt.rotation.z = -0.1;
  const crown = new THREE.Group();
  crown.position.set(0.28, 5.3, 0);
  pg.add(crown);
  for (let i = 0; i < 6; i++) {
    const fr = add(box(2.2, 0.1, 0.48), M.leafPalm, 0.9, 0, 0, crown);
    fr.rotation.y = (i / 6) * Math.PI * 2;
    fr.rotation.z = -0.35;
  }
  palmFronds.push(crown);
  shadowDirty = true;
}

// ---------- STAGE 10: Subterranean Mountain Cross-Section (lazy) ----------
const mountainCrossStage = new THREE.Group();
mountainCrossStage.visible = false;
scene.add(mountainCrossStage);
let builtMountainCross = false, mcFaultGlow = null;
function ensureMountainCrossStage() {
  if (builtMountainCross) return;
  builtMountainCross = true;
  // Ground + stepped rock strata cutaway block behind actors
  add(new THREE.CylinderGeometry(42, 46, 1.4, 24), M.grass, 0, -0.7, 0, mountainCrossStage, { cast: false });
  add(tbox(18, 1.1, 6, 2), M.strataTop, 0, -0.55, -3.5, mountainCrossStage, { cast: false });
  add(tbox(18, 2.2, 5.8, 2), M.strataMid, 0, -2.2, -3.5, mountainCrossStage, { cast: false });
  add(tbox(18, 2.6, 5.6, 2), M.strataDeep, 0, -4.6, -3.5, mountainCrossStage, { cast: false });
  // Towering sliced mountain crest behind
  const mtn = add(new THREE.ConeGeometry(13, 12, 5), M.mount, 0, 5.8, -10.5, mountainCrossStage);
  mtn.scale.set(1.4, 1.0, 0.65);
  add(new THREE.ConeGeometry(4.2, 3.8, 5), M.snow, 0, 10.2, -10.5, mountainCrossStage).scale.set(1.4, 1.0, 0.65);
  // Glowing tectonic fault fissure that pulses during twist/rumble/crack
  mcFaultGlow = add(box(0.45, 5.4, 0.4), M.magma, 0.15, -2.4, -0.45, mountainCrossStage, { cast: false });
  mcFaultGlow.rotation.z = 0.22;
  mcFaultGlow.userData.ndSkip = true;
  // Side rocks framing the cutaway
  add(new THREE.DodecahedronGeometry(1.1, 0), M.stone, -4.8, 0.65, -3.2, mountainCrossStage);
  add(new THREE.DodecahedronGeometry(0.95, 0), M.stone, 5.0, 0.55, -3.5, mountainCrossStage);
  shadowDirty = true;
}

// ---------- STAGE 11: Engineering Cutaway Chamber (lazy) ----------
const cutawayStage = new THREE.Group();
cutawayStage.visible = false;
scene.add(cutawayStage);
let builtCutaway = false, cutGearA = null, cutGearB = null, cutPendulum = null, cutPiston = null;
function ensureCutawayStage() {
  if (builtCutaway) return;
  builtCutaway = true;
  // Blueprint steel diorama frame & cutaway walls
  add(tbox(14, 0.45, 10, 2), M.blueprint, 0, -0.22, -1.5, cutawayStage, { cast: false });
  add(tbox(14, 7.6, 0.45, 2), M.blueprint, 0, 3.8, -5.8, cutawayStage, { cast: false });
  add(tbox(0.45, 7.6, 10, 2), M.steel, -6.8, 3.8, -1.5, cutawayStage);
  add(tbox(0.45, 7.6, 10, 2), M.steel, 6.8, 3.8, -1.5, cutawayStage);
  add(tbox(14, 0.45, 10, 2), M.steel, 0, 7.6, -1.5, cutawayStage);
  // Central brass cutaway mechanism: gears + swinging pendulum + piston
  cutGearA = add(new THREE.CylinderGeometry(1.35, 1.35, 0.28, 14), M.brass, -2.4, 3.6, -4.6, cutawayStage);
  cutGearA.rotation.x = Math.PI / 2;
  cutGearB = add(new THREE.CylinderGeometry(0.95, 0.95, 0.28, 10), M.gold, -0.25, 2.7, -4.6, cutawayStage);
  cutGearB.rotation.x = Math.PI / 2;
  // Pendulum rig
  cutPendulum = new THREE.Group();
  cutPendulum.position.set(2.3, 6.1, -4.2);
  cutawayStage.add(cutPendulum);
  add(new THREE.CylinderGeometry(0.06, 0.06, 3.2, 6), M.brass, 0, -1.6, 0, cutPendulum);
  add(new THREE.SphereGeometry(0.55, 14, 12), M.oilGold, 0, -3.2, 0, cutPendulum);
  // Steam pipe & vertical piston
  add(new THREE.CylinderGeometry(0.26, 0.26, 5.2, 10), M.bronze, 4.8, 2.6, -4.4, cutawayStage);
  cutPiston = add(new THREE.CylinderGeometry(0.42, 0.42, 1.1, 10), M.red, 4.8, 2.2, -4.4, cutawayStage);
  // Pressure gauge ring
  const gauge = add(new THREE.CylinderGeometry(0.72, 0.72, 0.22, 16), M.cream, 0.1, 5.4, -5.3, cutawayStage);
  gauge.rotation.x = Math.PI / 2;
  shadowDirty = true;
}

// ---------- DYNAMIC NARRATIVE 3D HERO PROPS (lazy built per propFocus/narration) ----------
const propRoot = new THREE.Group();
scene.add(propRoot);
const propBuilders = {
  'guci-naga': () => {
    const g = new THREE.Group();
    add(new THREE.CylinderGeometry(0.52, 0.65, 1.15, 12), M.bronze, 0, 0.58, 0, g);
    add(new THREE.SphereGeometry(0.62, 12, 10), M.gold, 0, 0.9, 0, g).scale.set(1, 0.85, 1);
    add(new THREE.CylinderGeometry(0.32, 0.36, 0.38, 10), M.bronze, 0, 1.48, 0, g);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      add(new THREE.ConeGeometry(0.12, 0.38, 6), M.oilGold, Math.cos(a) * 0.68, 1.05, Math.sin(a) * 0.68, g).rotation.z = -Math.PI / 2;
      add(new THREE.SphereGeometry(0.09, 8, 8), M.red, Math.cos(a) * 0.82, 0.78, Math.sin(a) * 0.82, g);
    }
    return g;
  },
  'bandul-dalam': () => {
    const g = new THREE.Group();
    add(tbox(1.5, 0.16, 0.7, 1), M.wood, 0, 0.08, 0, g);
    add(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), M.brass, -0.58, 1.0, 0, g);
    add(new THREE.CylinderGeometry(0.06, 0.06, 1.9, 6), M.brass, 0.58, 1.0, 0, g);
    add(box(1.3, 0.12, 0.14), M.brass, 0, 1.9, 0, g);
    const arm = new THREE.Group();
    arm.position.set(0, 1.9, 0);
    arm.name = 'swing';
    add(new THREE.CylinderGeometry(0.04, 0.04, 1.25, 6), M.steel, 0, -0.62, 0, arm);
    add(new THREE.SphereGeometry(0.24, 12, 10), M.gold, 0, -1.25, 0, arm);
    g.add(arm);
    return g;
  },
  lonceng: () => {
    const g = new THREE.Group();
    add(new THREE.CylinderGeometry(0.06, 0.06, 2.0, 6), M.wood, 0, 1.0, 0, g);
    add(box(0.85, 0.1, 0.1), M.wood, 0.35, 1.92, 0, g);
    const bell = new THREE.Group();
    bell.position.set(0.68, 1.9, 0);
    bell.name = 'swing';
    add(new THREE.ConeGeometry(0.32, 0.5, 12), M.brass, 0, -0.28, 0, bell);
    add(new THREE.SphereGeometry(0.09, 8, 8), M.iron, 0, -0.54, 0, bell);
    g.add(bell);
    return g;
  },
  gulungan: () => {
    const g = new THREE.Group();
    const body = new THREE.Group();
    body.name = 'float';
    add(tbox(1.05, 1.35, 0.06, 1), M.paper, 0, 1.1, 0, body);
    for (const ry of [0.42, 1.78]) {
      const rod = add(new THREE.CylinderGeometry(0.09, 0.09, 1.25, 10), M.gold, 0, ry, 0, body);
      rod.rotation.z = Math.PI / 2;
    }
    add(new THREE.CylinderGeometry(0.12, 0.12, 0.08, 10), M.red, 0.25, 0.72, 0.06, body).rotation.x = Math.PI / 2;
    g.add(body);
    return g;
  },
  koran: () => {
    const g = new THREE.Group();
    const body = new THREE.Group();
    body.name = 'float';
    add(tbox(1.15, 1.4, 0.08, 1), M.cream, 0, 1.1, 0, body);
    add(box(0.92, 0.22, 0.1), M.iron, 0, 1.5, 0.01, body, { cast: false });
    add(box(0.42, 0.42, 0.1), M.teal, -0.24, 1.05, 0.01, body, { cast: false });
    for (let i = 0; i < 4; i++) add(box(0.42, 0.07, 0.1), M.cobbleDark, 0.24, 1.22 - i * 0.14, 0.01, body, { cast: false });
    g.add(body);
    return g;
  },
  sertifikat: () => {
    const g = new THREE.Group();
    const body = new THREE.Group();
    body.name = 'float';
    add(tbox(1.35, 1.0, 0.08, 1), M.gold, 0, 1.15, 0, body);
    add(tbox(1.18, 0.84, 0.1, 1), M.paper, 0, 1.15, 0.01, body, { cast: false });
    add(new THREE.CylinderGeometry(0.14, 0.14, 0.12, 12), M.red, 0.35, 0.9, 0.03, body).rotation.x = Math.PI / 2;
    g.add(body);
    return g;
  },
  'mesin-uap': () => {
    const g = new THREE.Group();
    add(tbox(1.3, 0.72, 0.88, 1), M.bronze, 0, 0.36, 0, g);
    add(new THREE.CylinderGeometry(0.28, 0.32, 0.95, 10), M.iron, -0.32, 1.12, 0, g);
    const wheel = add(new THREE.TorusGeometry(0.42, 0.08, 8, 16), M.brass, 0.35, 0.92, 0.48, g);
    wheel.name = 'spin';
    return g;
  },
  'panel-saklar': () => {
    const g = new THREE.Group();
    add(tbox(1.2, 1.65, 0.48, 1), M.steel, 0, 0.82, 0, g);
    const l1 = add(new THREE.SphereGeometry(0.11, 8, 8), M.red, -0.3, 1.32, 0.28, g, { cast: false });
    l1.name = 'blink';
    const l2 = add(new THREE.SphereGeometry(0.11, 8, 8), M.lanternGlow, 0.0, 1.32, 0.28, g, { cast: false });
    const l3 = add(new THREE.SphereGeometry(0.11, 8, 8), M.leafPalm, 0.3, 1.32, 0.28, g, { cast: false });
    const lev = add(box(0.1, 0.48, 0.1), M.red, 0.25, 0.85, 0.32, g);
    lev.rotation.x = 0.45;
    lev.name = 'swing';
    void l2; void l3;
    return g;
  },
  timbangan: () => {
    const g = new THREE.Group();
    add(new THREE.CylinderGeometry(0.42, 0.48, 0.18, 12), M.bronze, 0, 0.09, 0, g);
    add(new THREE.CylinderGeometry(0.08, 0.09, 1.6, 8), M.gold, 0, 0.9, 0, g);
    const beam = new THREE.Group();
    beam.position.set(0, 1.65, 0);
    beam.name = 'swing';
    add(box(1.5, 0.1, 0.1), M.gold, 0, 0, 0, beam);
    for (const sx of [-0.68, 0.68]) {
      add(new THREE.CylinderGeometry(0.28, 0.18, 0.16, 12), M.brass, sx, -0.32, 0, beam);
      add(new THREE.CylinderGeometry(0.02, 0.02, 0.32, 6), M.steel, sx, -0.16, 0, beam);
    }
    g.add(beam);
    return g;
  },
  menara: () => {
    const g = new THREE.Group();
    add(new THREE.CylinderGeometry(0.32, 0.62, 2.1, 8), M.stone, 0, 1.05, 0, g);
    const beacon = add(new THREE.SphereGeometry(0.22, 10, 10), M.lanternGlow, 0, 2.25, 0, g, { cast: false });
    beacon.name = 'blink';
    add(new THREE.ConeGeometry(0.48, 0.48, 8), M.roof, 0, 2.6, 0, g);
    return g;
  },
  koper: () => {
    const g = new THREE.Group();
    const body = new THREE.Group();
    body.name = 'float';
    add(tbox(1.08, 0.72, 0.34, 1), M.leather, 0, 0.65, 0, body);
    add(box(0.4, 0.14, 0.1), M.brass, 0, 1.08, 0, body);
    add(box(0.14, 0.12, 0.38), M.gold, -0.32, 0.85, 0, body, { cast: false });
    add(box(0.14, 0.12, 0.38), M.gold, 0.32, 0.85, 0, body, { cast: false });
    g.add(body);
    return g;
  },
  'minyak-badai': () => {
    const g = new THREE.Group();
    add(new THREE.CylinderGeometry(0.42, 0.42, 1.05, 12), M.oilGold, 0, 0.55, 0, g);
    add(new THREE.TorusGeometry(0.43, 0.05, 6, 14), M.iron, 0, 0.32, 0, g).rotation.x = Math.PI / 2;
    add(new THREE.TorusGeometry(0.43, 0.05, 6, 14), M.iron, 0, 0.82, 0, g).rotation.x = Math.PI / 2;
    const drop = add(new THREE.SphereGeometry(0.15, 8, 8), M.lanternGlow, 0.35, 1.25, 0, g, { cast: false });
    drop.name = 'float';
    return g;
  },
  'papan-tanda': () => {
    const g = new THREE.Group();
    add(new THREE.CylinderGeometry(0.08, 0.1, 1.65, 6), M.wood, 0, 0.82, 0, g);
    add(tbox(1.5, 0.68, 0.14, 1), M.cream, 0, 1.48, 0.08, g);
    add(box(1.4, 0.12, 0.16), M.oilGold, 0, 1.78, 0.08, g, { cast: false });
    return g;
  },
  pohon: () => {
    const g = new THREE.Group();
    add(new THREE.CylinderGeometry(0.18, 0.28, 1.45, 8), M.wood, 0, 0.72, 0, g);
    const c1 = add(new THREE.SphereGeometry(0.72, 10, 8), M.leafPalm, 0, 1.75, 0, g);
    const c2 = add(new THREE.SphereGeometry(0.5, 9, 8), M.leafPalm, -0.45, 1.5, 0.15, g);
    const c3 = add(new THREE.SphereGeometry(0.5, 9, 8), M.leafPalm, 0.45, 1.5, -0.1, g);
    c1.name = c2.name = c3.name = 'canopy';
    return g;
  },
  'panah-neon': () => {
    const g = new THREE.Group();
    add(new THREE.CylinderGeometry(0.08, 0.1, 1.35, 6), M.steel, 0, 0.68, 0, g);
    const arc = add(new THREE.TorusGeometry(0.58, 0.14, 8, 18, Math.PI * 1.35), M.red, 0, 1.65, 0, g);
    arc.rotation.z = Math.PI * 0.65;
    const tip = add(new THREE.ConeGeometry(0.24, 0.42, 6), M.lanternGlow, 0.12, 1.05, 0.04, g, { cast: false });
    tip.rotation.z = Math.PI * 0.62;
    tip.name = 'blink';
    for (let i = 0; i < 6; i++) {
      const a = Math.PI * (0.65 + i * 0.22);
      const b = add(new THREE.SphereGeometry(0.06, 6, 6), M.lanternGlow, Math.cos(a) * 0.58, 1.65 + Math.sin(a) * 0.58, 0.16, g, { cast: false });
      if (i % 2 === 0) b.name = 'blink';
    }
    return g;
  },
  mobil: () => {
    const g = new THREE.Group();
    add(tbox(1.9, 0.52, 0.96, 1), M.cream, 0, 0.48, 0, g);
    add(tbox(1.05, 0.42, 0.88, 1), M.steel, -0.1, 0.9, 0, g);
    const siren = add(box(0.32, 0.14, 0.22), M.red, -0.1, 1.18, 0, g, { cast: false });
    siren.name = 'blink';
    for (const wx of [-0.62, 0.62]) {
      for (const wz of [-0.48, 0.48]) {
        const w = add(new THREE.CylinderGeometry(0.24, 0.24, 0.16, 12), M.iron, wx, 0.24, wz, g);
        w.rotation.x = Math.PI / 2;
      }
    }
    return g;
  },
  'peti-mati': () => {
    const g = new THREE.Group();
    add(tbox(0.95, 1.55, 0.52, 1), M.wood, 0, 0.78, 0, g);
    add(box(0.1, 0.95, 0.08), M.gold, 0, 0.86, 0.28, g, { cast: false });
    add(box(0.55, 0.1, 0.08), M.gold, 0, 1.05, 0.28, g, { cast: false });
    return g;
  },
  'buku-utang': () => {
    const g = new THREE.Group();
    const body = new THREE.Group();
    body.name = 'float';
    add(tbox(0.98, 1.28, 0.24, 1), M.red, 0, 1.05, 0, body);
    add(box(0.86, 1.16, 0.22), M.paper, 0.06, 1.05, 0, body, { cast: false });
    add(box(0.68, 0.14, 0.28), M.gold, 0, 1.32, 0.02, body, { cast: false });
    g.add(body);
    return g;
  },
  'rel-kereta': () => {
    const g = new THREE.Group();
    for (let i = -2; i <= 2; i++) add(box(0.18, 0.09, 1.25), M.wood, i * 0.42, 0.05, 0, g);
    for (const rz of [-0.36, 0.36]) {
      add(box(0.95, 0.12, 0.1), M.red, -0.58, 0.15, rz, g);
      add(box(0.95, 0.12, 0.1), M.red, 0.58, 0.15, rz, g);
    }
    return g;
  },
  termometer: () => {
    const g = new THREE.Group();
    add(new THREE.CylinderGeometry(0.14, 0.14, 1.55, 10), M.cream, 0, 1.0, 0, g);
    add(new THREE.SphereGeometry(0.28, 12, 10), M.red, 0, 0.32, 0, g);
    const bar = add(new THREE.CylinderGeometry(0.06, 0.06, 1.0, 8), M.red, 0, 0.9, 0.12, g, { cast: false });
    bar.name = 'float';
    return g;
  },
  uang: () => {
    const g = new THREE.Group();
    const body = new THREE.Group();
    body.name = 'float';
    for (let i = 0; i < 3; i++) add(tbox(1.0, 0.2, 0.52, 1), M.leafPalm, i * 0.08 - 0.08, 0.45 + i * 0.22, 0, body);
    for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(0.22, 0.22, 0.07, 12), M.gold, 0.58, 0.25 + i * 0.08, 0.12, body);
    g.add(body);
    return g;
  },
  jam: () => {
    const g = new THREE.Group();
    const rim = add(new THREE.CylinderGeometry(0.68, 0.68, 0.18, 18), M.gold, 0, 1.25, 0, g);
    rim.rotation.x = Math.PI / 2;
    const face = add(new THREE.CylinderGeometry(0.58, 0.58, 0.2, 18), M.cream, 0, 1.25, 0.01, g, { cast: false });
    face.rotation.x = Math.PI / 2;
    const hand = add(box(0.07, 0.46, 0.06), M.iron, 0, 1.25, 0.14, g, { cast: false });
    hand.name = 'spin';
    return g;
  },
  'api-ledakan': () => {
    const g = new THREE.Group();
    const f1 = add(new THREE.ConeGeometry(0.55, 1.35, 8), M.red, 0, 0.85, 0, g, { cast: false });
    f1.name = 'float';
    const f2 = add(new THREE.SphereGeometry(0.42, 10, 8), M.lanternGlow, 0, 0.65, 0.08, g, { cast: false });
    f2.name = 'blink';
    return g;
  },
};
const propCache = {};
let activePropName = '';
function inferPropFocus(S) {
  if (!S) return 'none';
  const txt = `${S.title || ''} ${S.narration || ''} ${S.diegeticText || ''}`.toLowerCase();
  const raw = String(S.propFocus || '').toLowerCase().trim();

  const isAllowedRaw = (p) => {
    if (!p || p === 'none' || !propBuilders[p]) return false;
    if (p === 'guci-naga') return /(guci|naga|seism|gempa|bola perunggu|katak)/.test(txt);
    if (p === 'bandul-dalam') return /(bandul|pendulum|tuas|mekanisme|guci)/.test(txt);
    if (p === 'minyak-badai') return /(minyak|oli|badai|sup|panci|tuang)/.test(txt);
    if (p === 'peti-mati') return /(peti|kubur|makam|terkubur|mayat|nisan)/.test(txt);
    if (p === 'lonceng') return /(lonceng|bel|dering)/.test(txt);
    if (p === 'koran') return /(koran|berita|headline|media|surat kabar)/.test(txt);
    if (p === 'buku-utang') return /(buku|utang|tagihan|debt|catatan|teh)/.test(txt);
    if (p === 'sertifikat') return /(sertifikat|surat kematian|akta|ijazah|kontrak|resmi)/.test(txt);
    if (p === 'timbangan') return /(timbang|adil|hukum|banding|keseimbangan|seimbang)/.test(txt);
    if (p === 'panah-neon') return /(neon|panah|jangan tabrak|rambu|fiksasi)/.test(txt);
    if (p === 'pohon') return /(pohon|tunggul|kayu|ditebang|tebang|kapak|batang|ranting)/.test(txt);
    if (p === 'mobil') return /(mobil|setir|sheriff|polisi|derek|tabrak|pengemudi|roda)/.test(txt);
    if (p === 'rel-kereta') return /(rel|kereta|lokomotif|celah|baja|jembatan)/.test(txt);
    if (p === 'termometer') return /(panas|suhu|termometer|musim panas|juli|memuai)/.test(txt);
    if (p === 'uang') return /(uang|duit|koin|gaji|modal|bayar|kaya|cash|untung|rugi|laba)/.test(txt);
    if (p === 'jam') return /(jam|waktu|pukul|menit|kalender|malam|detik)/.test(txt);
    if (p === 'api-ledakan') return /(api|ledak|bakar|bom|lava|panas|meledak)/.test(txt);
    return true;
  };
  if (isAllowedRaw(raw)) return raw;

  if (/(peti mati|terkubur|di dalam peti)/.test(txt)) return 'peti-mati';
  if (/(panah neon|jangan tabrak|fiksasi target|papan neon)/.test(txt)) return 'panah-neon';
  if (/(tunggul|menanam pohon|pohon tunggal|pohon|kapak|menebang)/.test(txt)) return 'pohon';
  if (/(guci naga|guci|seism|bola perunggu|mulut naga)/.test(txt)) return 'guci-naga';
  if (/(bandul|pendulum|tuas)/.test(txt)) return 'bandul-dalam';
  if (/(lonceng|berdering|tali lonceng)/.test(txt)) return 'lonceng';
  if (/(buku besar|buku utang|utang|tagihan|debt)/.test(txt)) return 'buku-utang';
  if (/(sertifikat|surat kematian|kontrak|akta|ijazah)/.test(txt)) return 'sertifikat';
  if (/(koran|berita|headline|media)/.test(txt)) return 'koran';
  if (/(gulungan|naskah|perkamen|morse|sandi|surat)/.test(txt)) return 'gulungan';
  if (/(minyak|oli|panci minyak|sup berminyak)/.test(txt)) return 'minyak-badai';
  if (/(rel kereta|celah|rel besi|lokomotif|kereta)/.test(txt)) return 'rel-kereta';
  if (/(mobil|setir|sheriff|polisi|derek|menabrak|pengemudi)/.test(txt)) return 'mobil';
  if (/(termometer|musim panas|suhu|memuai)/.test(txt)) return 'termometer';
  if (/(uang|koin|cash|gaji|untung|rugi|laba|harga|mahal|murah)/.test(txt)) return 'uang';
  if (/(meledak|ledakan|api|terbakar|bom|lava)/.test(txt)) return 'api-ledakan';
  if (/(mesin uap|mesin|pabrik|gear|roda gigi)/.test(txt)) return 'mesin-uap';
  if (/(saklar|listrik|panel|tombol|server)/.test(txt)) return 'panel-saklar';
  if (/(timbang|hukum|adil|banding)/.test(txt)) return 'timbangan';
  if (/(menara|mercusuar|sinyal|tower)/.test(txt)) return 'menara';
  if (/(koper|tas|modal|bisnis|kantor)/.test(txt)) return 'koper';
  if (/(pukul|jam |kalender|02:00)/.test(txt)) return 'jam';
  if (/(papan|tanda|label|rambu|warning|awas)/.test(txt)) return 'papan-tanda';
  return 'none';
}
function updateHeroProp(S, anchor, f) {
  const name = inferPropFocus(S);
  if (name !== activePropName) {
    activePropName = name;
    while (propRoot.children.length) propRoot.remove(propRoot.children[0]);
    if (name !== 'none' && propBuilders[name]) {
      const mesh = propCache[name] || (propCache[name] = propBuilders[name]());
      propRoot.add(mesh);
      shadowDirty = true;
    }
  }
  propRoot.visible = name !== 'none' && propRoot.children.length > 0;
  if (!propRoot.visible) return;
  const sideOffset = (S.shotSize === 'closeup-prop' || S.shotSize === 'cutaway') ? 0.0 : 1.55;
  propRoot.position.set(anchor[0] + sideOffset, anchor[1], anchor[2] - 0.55);
  propRoot.rotation.y = Math.sin(f * 0.03) * 0.28;
  const child = propRoot.children[0];
  if (child) {
    const isStump = name === 'pohon' && /(tunggul|ditebang|tebang|sisa)/.test(`${S.title || ''} ${S.narration || ''}`.toLowerCase());
    child.traverse((o) => {
      if (o.name === 'canopy') o.visible = !isStump;
      else if (o.name === 'swing') o.rotation.z = Math.sin(f * 0.14) * 0.35;
      else if (o.name === 'spin') o.rotation.z = f * 0.12;
      else if (o.name === 'float') o.position.y = Math.sin(f * 0.1) * 0.12;
      else if (o.name === 'blink') o.visible = Math.floor(f / 8) % 2 === 0;
    });
  }
}

// ---------- DYNAMIC WEATHER & ATMOSPHERE PARTICLES ----------
const WX_COUNT = isSoftwareGl ? 90 : 180;
const wxPositions = new Float32Array(WX_COUNT * 3);
const wxSeeds = new Float32Array(WX_COUNT);
for (let i = 0; i < WX_COUNT; i++) {
  wxSeeds[i] = Math.random();
  wxPositions[i * 3] = (Math.random() - 0.5) * 16;
  wxPositions[i * 3 + 1] = Math.random() * 10;
  wxPositions[i * 3 + 2] = (Math.random() - 0.5) * 12;
}
const wxGeo = new THREE.BufferGeometry();
wxGeo.setAttribute('position', new THREE.BufferAttribute(wxPositions, 3));
const wxMat = new THREE.PointsMaterial({ color: '#dbeeff', size: 0.18, transparent: true, opacity: 0.85, depthWrite: false, fog: false });
const wxPoints = new THREE.Points(wxGeo, wxMat);
wxPoints.userData.ndSkip = true;
wxPoints.visible = false;
wxPoints.renderOrder = 6;
scene.add(wxPoints);

function inferWeatherMode(S) {
  if (!S) return 'none';
  const txt = `${S.narration || ''} ${S.title || ''}`.toLowerCase();
  if (S.lighting === 'rain' || S.fx === 'rain' || /(hujan|badai|gerimis|topan|petir)/.test(txt)) return 'rain';
  if (/(salju|beku|es |dingin sekali|musim dingin)/.test(txt)) return 'snow';
  if (/(api|bakar|ledak|lava|gunung berapi|kebakaran)/.test(txt) || S.lighting === 'dramatic') return 'embers';
  if (S.lighting === 'night' || S.lighting === 'twilight' || S.setting === 'lab-workshop' || S.setting === 'palace-hall') return 'fireflies';
  return 'none';
}
function updateWeather(mode, anchor, f) {
  wxPoints.visible = mode !== 'none';
  if (mode === 'none') return;
  if (mode === 'rain') { wxMat.color.set('#cde6ff'); wxMat.size = 0.22; wxMat.opacity = 0.78; }
  else if (mode === 'snow') { wxMat.color.set('#ffffff'); wxMat.size = 0.26; wxMat.opacity = 0.9; }
  else if (mode === 'embers') { wxMat.color.set('#ff9b3d'); wxMat.size = 0.2; wxMat.opacity = 0.92; }
  else { wxMat.color.set('#ffe98a'); wxMat.size = 0.16; wxMat.opacity = 0.72; }
  const arr = wxGeo.attributes.position.array;
  for (let i = 0; i < WX_COUNT; i++) {
    const sd = wxSeeds[i];
    const i3 = i * 3;
    if (mode === 'rain') {
      arr[i3] = anchor[0] + ((sd * 19.3) % 16) - 8 + Math.sin(f * 0.05) * 0.4;
      arr[i3 + 1] = anchor[1] + 9 - (((f * 0.42 + sd * 20) % 10));
      arr[i3 + 2] = anchor[2] + ((sd * 31.7) % 12) - 6;
    } else if (mode === 'snow') {
      arr[i3] = anchor[0] + ((sd * 19.3) % 16) - 8 + Math.sin(f * 0.04 + sd * 12) * 0.7;
      arr[i3 + 1] = anchor[1] + 9 - (((f * 0.08 + sd * 14) % 10));
      arr[i3 + 2] = anchor[2] + ((sd * 31.7) % 12) - 6;
    } else if (mode === 'embers') {
      arr[i3] = anchor[0] + ((sd * 17.1) % 14) - 7 + Math.sin(f * 0.09 + sd * 15) * 0.8;
      arr[i3 + 1] = anchor[1] + ((f * 0.11 + sd * 10) % 7.5);
      arr[i3 + 2] = anchor[2] + ((sd * 29.3) % 10) - 5;
    } else {
      arr[i3] = anchor[0] + ((sd * 15.7) % 12) - 6 + Math.sin(f * 0.03 + sd * 20) * 1.1;
      arr[i3 + 1] = anchor[1] + 0.8 + ((sd * 4.5 + Math.cos(f * 0.04 + sd * 10) * 0.6) % 4.6);
      arr[i3 + 2] = anchor[2] + ((sd * 23.1) % 9) - 4.5;
    }
  }
  wxGeo.attributes.position.needsUpdate = true;
}

// ---------- clouds (reuse 3 painted textures across 14 distant billboards) ----------
const clouds = [];
const cloudMats = [];
{
  const r = P.rng(90);
  const cloudGeo = new THREE.PlaneGeometry(1, 0.667);
  for (let v = 0; v < 3; v++) {
    const c = document.createElement('canvas');
    c.width = 420;
    c.height = 280;
    const pen = new T.Pen(c.getContext('2d'));
    pen.ol = 0;
    pen.g.translate(210, 140);
    pen.g.scale(0.98, 0.84);
    pen.g.translate(-300, -200);
    T.fxCloud(pen, v + 1);
    const t = P.tex(c);
    t.anisotropy = 1;
    cloudMats.push(new THREE.MeshBasicMaterial({ map: t, transparent: true, fog: false, depthWrite: false }));
  }
  for (let i = 0; i < 14; i++) {
    const m = new THREE.Mesh(cloudGeo, cloudMats[i % cloudMats.length]);
    const a = r() * Math.PI * 2, d = 650 + r() * 250;
    m.position.set(Math.cos(a) * d, 120 + r() * 160, Math.sin(a) * d);
    m.scale.setScalar(160 + r() * 140);
    m.userData.ndSkip = true;
    m.renderOrder = -1;
    scene.add(m);
    clouds.push(m);
  }
}

// ---------- helmet prop (3D, lazy) ----------
const helmet = new THREE.Group();
scene.add(helmet);
helmet.visible = false;
let builtHelmet = false;
function ensureHelmet() {
  if (builtHelmet) return;
  builtHelmet = true;
  const inGeo = new THREE.SphereGeometry(0.98, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  const uv = inGeo.attributes.uv, pos = inGeo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 - pos.getX(i) / 2.1, 0.5 - pos.getZ(i) / 2.1);
  add(inGeo, M.helmIn, 0, 0, 0, helmet);
  add(new THREE.SphereGeometry(1.0, 36, 18, 0, Math.PI * 2, 0, Math.PI / 2), M.helmOut, 0, 0, 0, helmet);
  const band = add(new THREE.TorusGeometry(1.0, 0.07, 8, 36), toon({ color: '#a88a4a' }), 0, 0.02, 0, helmet);
  band.rotation.x = Math.PI / 2;
  const crest = add(new THREE.CylinderGeometry(1.3, 1.3, 0.22, 24, 1, false, 0, Math.PI), toon({ color: '#8d4b3f' }), 0, 0.95, 0, helmet);
  crest.rotation.z = Math.PI / 2;
  crest.rotation.y = Math.PI / 2;
  crest.scale.set(1, 1, 0.6);
}

// ---------- 2D cards in 3D ----------
const CW = isHires ? 900 : isSoftwareGl ? 420 : 540;
const CH = isHires ? 1500 : isSoftwareGl ? 700 : 900;
const CM = 2.25;
const cardGeo = new THREE.PlaneGeometry(CM * 0.6, CM);
cardGeo.translate(0, CM / 2 - CM * 0.025, 0);
const blobTex = P.tex(P.radial('20,14,30', 0.6));

class Card {
  constructor() {
    const c = document.createElement('canvas');
    c.width = CW;
    c.height = CH;
    this.c = c;
    this.g = c.getContext('2d');
    this.t = new THREE.CanvasTexture(this.c);
    this.t.colorSpace = THREE.SRGBColorSpace;
    this.t.anisotropy = isHires ? 4 : 1;
    this.mat = new THREE.MeshBasicMaterial({ map: this.t, transparent: true, alphaTest: 0.02, side: THREE.DoubleSide, fog: true });
    this.mesh = new THREE.Mesh(cardGeo, this.mat);
    this.mesh.userData.nd = cardNd(this.t);
    this.mesh.castShadow = true;
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: this.t, alphaTest: 0.5 });
    this.blob = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, fog: true }));
    this.blob.rotation.x = -Math.PI / 2;
    this.blob.userData.ndSkip = true;
    this.blob.renderOrder = 1;
    scene.add(this.mesh);
    scene.add(this.blob);
    this.key = '';
    this.mesh.visible = this.blob.visible = false;
  }
  draw(key, fn) {
    if (key === this.key) return;
    this.key = key;
    const g = this.g;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, CW, CH);
    g.setTransform(CW / 600, 0, 0, CH / 1000, 0, 0);
    const p = new T.Pen(g);
    fn(p);
    this.t.needsUpdate = true;
  }
}
const cards = [];
const getCard = (i) => cards[i] || (cards[i] = new Card());

// ---------- render targets & post ----------
const rtType = gpuInfo.hasHalfFloat ? THREE.HalfFloatType : THREE.UnsignedByteType;
const msaaSamples = renderer.capabilities.isWebGL2 && !isSoftwareGl
  ? Math.min(4, Number(renderer.capabilities.maxSamples || 0))
  : 0;
const rtColor = new THREE.WebGLRenderTarget(W, H, { samples: msaaSamples, type: rtType });
const rtNd = new THREE.WebGLRenderTarget(W, H, { type: rtType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter });
const rtInk = new THREE.WebGLRenderTarget(W, H, { type: rtType });

const fsCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
const fsGeo = new THREE.PlaneGeometry(2, 2);
const fs = (mat) => { const s = new THREE.Scene(); s.add(new THREE.Mesh(fsGeo, mat)); return s; };

const inkU = {
  col: { value: rtColor.texture },
  nd: { value: rtNd.texture },
  res: { value: new THREE.Vector2(W, H) },
  px: { value: isHires ? 2.5 : 1.5 },
  fogCol: { value: new THREE.Color() },
  sat: { value: 1.08 },
  lift: { value: new THREE.Color(0, 0, 0) },
  gain: { value: new THREE.Color(1, 1, 1) },
  vig: { value: 0.22 },
  flash: { value: 0 },
};
const inkScene = fs(new THREE.ShaderMaterial({
  uniforms: inkU,
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: isHires
    ? `uniform sampler2D col, nd; uniform vec2 res; uniform float px, sat, vig, flash; uniform vec3 fogCol, lift, gain; varying vec2 vUv;
  float edgeAt(vec2 uv, float r){
    vec4 c = texture2D(nd, uv); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = max(c.a, 0.01); vec3 n = c.rgb*2.-1.;
    float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
    for (int i=0;i<16;i++){ float a = float(i)*.785398 + (i>7 ? .39 : 0.); float k = i>7 ? .5 : 1.;
      vec2 o = vec2(cos(a), sin(a))*rr*k/res; vec4 s = texture2D(nd, uv+o);
      float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
      if (card && ds > 0.) continue;
      if (card) ds = 1e4;
      vec3 ns = s.rgb*2.-1.;
      e = max(e, smoothstep(.006, .02, (ds - d)/d));
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, ns)) * .9);
    }
    return e * (1. - smoothstep(140., 520., d)*.8);
  }
  void main(){
    vec3 c = texture2D(col, vUv).rgb;
    float e = edgeAt(vUv, px);
    c = mix(c, vec3(.012,.01,.014), e);
    if (flash < -0.5) c = vec3(e);
    float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, sat);
    c = c*gain + lift;
    vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
    c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c,1.); }`
    : `uniform sampler2D col, nd; uniform vec2 res; uniform float px, sat, vig, flash; uniform vec3 fogCol, lift, gain; varying vec2 vUv;
  float edgeAt(vec2 uv, float r){
    vec4 c = texture2D(nd, uv); if (dot(c.rgb,c.rgb) < .01) return 0.; float d = max(c.a, 0.01); vec3 n = c.rgb*2.-1.;
    float e = 0.; float rr = r * clamp(7./d, .62, 1.25);
    for (int i=0;i<8;i++){ float a = float(i)*.785398;
      vec2 o = vec2(cos(a), sin(a))*rr/res; vec4 s = texture2D(nd, uv+o);
      float ds = s.a; bool card = dot(s.rgb,s.rgb) < .01;
      if (card && ds > 0.) continue;
      if (card) ds = 1e4;
      vec3 ns = s.rgb*2.-1.;
      e = max(e, smoothstep(.006, .02, (ds - d)/d));
      if (!card && abs(ds-d)/d < .06) e = max(e, smoothstep(.88, .72, dot(n, ns)) * .9);
    }
    return e * (1. - smoothstep(140., 520., d)*.8);
  }
  void main(){
    vec3 c = texture2D(col, vUv).rgb;
    float e = edgeAt(vUv, px);
    c = mix(c, vec3(.012,.01,.014), e);
    if (flash < -0.5) c = vec3(e);
    float l = dot(c, vec3(.299,.587,.114)); c = mix(vec3(l), c, sat);
    c = c*gain + lift;
    vec2 q = vUv-.5; c *= 1. - vig*dot(q*vec2(1.,.75), q*vec2(1.,.75))*2.2;
    c = mix(c, vec3(1.), flash);
    gl_FragColor = vec4(c,1.); }`,
}));

const useFullDof = isHires && !isSoftwareGl;
const dofU = {
  src: { value: rtInk.texture },
  nd: { value: rtNd.texture },
  res: { value: new THREE.Vector2(W, H) },
  focus: { value: 5 },
  cinf: { value: 0 },
  near: { value: 1 },
  bypass: { value: useFullDof ? 0 : 1 },
};
const dofMat = new THREE.ShaderMaterial({
  uniforms: dofU,
  vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }`,
  fragmentShader: useFullDof
    ? `uniform sampler2D src, nd; uniform vec2 res; uniform float focus, cinf, near, bypass; varying vec2 vUv;
  float coc(vec2 uv){ float d = texture2D(nd, uv).a; if (d <= 0.) d = 2000.; float k = 1. - focus/d; return k > 0. ? cinf*k : min(-k*cinf*near, cinf*1.4); }
  void main(){
    if (bypass > 0.5 || cinf < .5) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
    float c0 = coc(vUv);
    if (c0 < .6) { gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); return; }
    vec3 acc = vec3(0.); float wsum = 0.;
    for (int i=0;i<48;i++){ float fi = float(i); float r = sqrt((fi+.5)/48.); float a = fi*2.39996;
      vec2 o = vec2(cos(a), sin(a))*r*c0/res; float cs = coc(vUv+o);
      float w = smoothstep(r*c0-1.5, r*c0+.5, cs + .5);
      acc += texture2D(src, vUv+o).rgb*w; wsum += w; }
    gl_FragColor = linearToOutputTexel(vec4(acc/max(wsum,1e-3), 1.)); }`
    : `uniform sampler2D src; varying vec2 vUv;
  void main(){ gl_FragColor = linearToOutputTexel(vec4(texture2D(src, vUv).rgb, 1.)); }`,
});
dofMat.toneMapped = false;
const dofScene = fs(dofMat);

// ---------- live storyboard adapter (bridges Studio storyboard -> Three.js 3D world) ----------
const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const smooth = (t) => { t = clamp(t); return t * t * t * (t * (t * 6 - 15) + 10); };
const lerp = (a, b, t) => a + (b - a) * t;
const lerp3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
const LIVE_LIGHTS = {
  morning: { az: 115, el: 34, sky: '#dce8ff', ground: '#948b6c', hemi: 1.2, sun: '#fff4dc', sunI: 2.35, fog: '#d7e6f8', fogNear: 65, fogFar: 860,
    skyTop: '#5690e0', skyHor: '#d6e6fa', sat: 1.08, waterDeep: '#2e7294', waterShal: '#66b8cc', glint: '#ffffff', vig: 0.16, shadowExt: 22 },
  daylight: { az: 140, el: 46, sky: '#c4d6f2', ground: '#8a8262', hemi: 1.15, sun: '#fff1dc', sunI: 2.5, fog: '#cadcf0', fogNear: 70, fogFar: 900,
    skyTop: '#3f80d4', skyHor: '#c3daf2', sat: 1.1, waterDeep: '#2c6c8c', waterShal: '#5aaec4', glint: '#effaff', vig: 0.2, shadowExt: 22 },
  'golden-hour': { az: 8, el: 9, sky: '#9a90c8', ground: '#6a4c40', hemi: 1.0, sun: '#ffb46c', sunI: 2.9, fog: '#f0b88c', fogNear: 60, fogFar: 760,
    skyTop: '#6f6eb0', skyHor: '#ffc27e', sunDisc: '#fff0c8', sunSize: 0.0035, sat: 1.15, gain: '#fff2e2', waterDeep: '#3d5a86', waterShal: '#d99a6e',
    glint: '#ffe2a8', vig: 0.26, shadowExt: 22 },
  twilight: { az: 350, el: 14, sky: '#8076b8', ground: '#4a3d5a', hemi: 0.9, sun: '#ff9678', sunI: 2.1, fog: '#8e74a8', fogNear: 45, fogFar: 620,
    skyTop: '#2e2a5e', skyHor: '#c77c94', sat: 1.12, gain: '#f4e6ff', waterDeep: '#23365a', waterShal: '#5f6896', glint: '#ffd5b8', vig: 0.3, shadowExt: 22 },
  night: { az: 220, el: 28, sky: '#49639c', ground: '#212638', hemi: 0.72, sun: '#9cbdff', sunI: 1.45, fog: '#202b47', fogNear: 32, fogFar: 480,
    skyTop: '#0d152a', skyHor: '#253960', sat: 0.92, gain: '#dce8ff', waterDeep: '#13253e', waterShal: '#28466e', glint: '#b7d4ff', vig: 0.36, shadowExt: 22 },
  rain: { az: 165, el: 38, sky: '#6f87a6', ground: '#3e4d59', hemi: 0.95, sun: '#b9cfe6', sunI: 1.4, fog: '#4e637a', fogNear: 28, fogFar: 420,
    skyTop: '#2e3e54', skyHor: '#677f99', sat: 0.88, gain: '#e3edf7', waterDeep: '#1c405c', waterShal: '#3a6f8c', glint: '#d4ebff', vig: 0.32, shadowExt: 22 },
  dramatic: { az: 18, el: 16, sky: '#c97856', ground: '#4a2926', hemi: 0.95, sun: '#ff904f', sunI: 3.1, fog: '#d98862', fogNear: 40, fogFar: 600,
    skyTop: '#2f1a38', skyHor: '#eb7a54', sunDisc: '#fff0bd', sunSize: 0.004, sat: 1.24, gain: '#ffeede', waterDeep: '#2b3254', waterShal: '#a85e58',
    glint: '#ffdf9e', vig: 0.34, shadowExt: 24 },
};

let liveBoard = null;
const anchorForSetting = (setting) => {
  if (setting === 'ocean-ship') return [0, 1.45, 0];
  if (setting === 'bridge-river') return [-21.5, DECK, 0];
  return [0, 0.0, 0];
};
const liveShotIndexAt = (f) => {
  if (!liveBoard || !liveBoard.shots || liveBoard.shots.length === 0) return -1;
  const sec = f / 30;
  const idx = liveBoard.shots.findIndex((s) => sec >= s.startSec && sec < s.endSec);
  return idx >= 0 ? idx : liveBoard.shots.length - 1;
};
const liveShotAt = (f) => {
  const idx = liveShotIndexAt(f);
  return idx >= 0 ? liveBoard.shots[idx] : null;
};
const drawDiegeticSign = (p, label, accent = '#eab308') => {
  const g = p.g;
  g.save();
  g.fillStyle = '#fef6e4';
  g.strokeStyle = '#241726';
  g.lineWidth = 14;
  g.beginPath();
  g.roundRect(70, 260, 460, 180, 28);
  g.fill();
  g.stroke();
  g.fillStyle = accent;
  g.fillRect(92, 282, 416, 30);
  g.fillStyle = '#241726';
  g.font = 'bold 46px sans-serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(label || '').slice(0, 18).toUpperCase(), 300, 368);
  g.restore();
};

const roleToWho = (role, idx, label = '') => {
  const l = String(label || '').toLowerCase();
  if (/(raja|kaisar|sultan|bos|direktur|presiden)/.test(l) || role === 'emperor') return 'toga';
  if (/(kapten|penjaga|tentara|prajurit|polisi|kesatria|pelaut)/.test(l) || role === 'guard' || role === 'explorer') return 'legion';
  if (/(ilmuwan|dokter|prof|guru|ahli|hakim|sarjana)/.test(l) || role === 'scientist' || role === 'scholar') return 'civB';
  if (/(koki|montir|pekerja|penemu|teknisi|tukang|pedagang)/.test(l) || role === 'merchant' || role === 'inventor') return idx % 2 === 0 ? 'workA' : 'workB';
  return idx % 2 === 0 ? 'civA' : 'civC';
};
const exprMap = (expr) => ({ determined: 'stern', smug: 'grin', angry: 'stubborn', sly: 'squint', sad: 'nervous' }[expr] || expr || 'neutral');
const armPair = (pose) => {
  if (pose === 'point') return ['hang', 'point'];
  if (pose === 'present') return ['hip', 'point'];
  if (pose === 'wave') return ['hang', 'wave'];
  if (pose === 'arms-up') return ['up', 'up'];
  if (pose === 'shock') return ['cheek', 'cheek'];
  if (pose === 'think') return ['cross', 'temple'];
  if (pose === 'laugh') return ['belly', 'belly'];
  return ['hang', 'hang'];
};
const blinkAt = (f, seed) => {
  const per = 38 + (seed * 17) % 31;
  const ph = (f + seed * 13) % per;
  return ph < 2 ? 0.5 : ph < 4 ? 1 : 0;
};

function getLiveCam(S, f, shotIdx = 0) {
  const a = anchorForSetting(S.setting);
  const f0 = S.startSec * 30;
  const f1 = Math.max(f0 + 1, S.endSec * 30);
  const t = smooth((f - f0) / (f1 - f0));
  const zScale = S.shotSize === 'hook-mcu' || S.shotSize === 'reaction'
    ? 0.72
    : S.shotSize === 'closeup-prop' || S.shotSize === 'cutaway'
      ? 0.80
      : S.shotSize === 'payoff-wide' || S.shotSize === 'wide'
        ? 1.38
        : 1.0;

  // Alternate azimuth & elevation per shot index so consecutive shots never repeat the same framing
  const sideFlip = shotIdx % 2 === 0 ? 1 : -1;
  const elevBump = (shotIdx % 3 === 1) ? 0.35 : (shotIdx % 3 === 2) ? -0.18 : 0.05;
  const targetOffsetX = 0;

  let p0 = [a[0] + sideFlip * 2.4 * zScale, a[1] + 1.45 + elevBump, a[2] + 2.8 * zScale];
  let p1 = [a[0] + sideFlip * 1.8 * zScale, a[1] + 1.38 + elevBump * 0.7, a[2] + 2.2 * zScale];
  let l0 = [a[0] + targetOffsetX, a[1] + 1.2, a[2] - 0.15];
  let l1 = [a[0] + targetOffsetX, a[1] + 1.2, a[2] - 0.15];
  let fov0 = 38, fov1 = 34, roll0 = 0, roll1 = 0;

  switch (S.camera) {
    case 'push-in':
      p0 = [a[0] + sideFlip * 3.1 * zScale, a[1] + 1.65 + elevBump, a[2] + 3.2 * zScale];
      p1 = [a[0] + sideFlip * 1.25 * zScale, a[1] + 1.32, a[2] + 1.85 * zScale];
      fov0 = 40; fov1 = 30;
      break;
    case 'pull-out':
      p0 = [a[0] + sideFlip * 1.5 * zScale, a[1] + 1.35, a[2] + 1.9 * zScale];
      p1 = [a[0] + sideFlip * 4.2 * zScale, a[1] + 2.35, a[2] + 4.3 * zScale];
      fov0 = 31; fov1 = 46;
      break;
    case 'crane-up':
      p0 = [a[0] + sideFlip * 2.3 * zScale, a[1] + 1.2, a[2] + 2.6 * zScale];
      p1 = [a[0] + sideFlip * 4.6 * zScale, a[1] + 4.7, a[2] + 5.2 * zScale];
      l1 = [a[0], a[1] + 0.65, a[2] - 0.8];
      fov0 = 38; fov1 = 47;
      break;
    case 'pan-left':
      p0 = [a[0] + 3.8, a[1] + 1.5, a[2] + 3.4];
      p1 = [a[0] - 2.1, a[1] + 1.48, a[2] + 3.2];
      l0 = [a[0] + 0.9, a[1] + 1.25, a[2] - 0.2];
      l1 = [a[0] - 0.9, a[1] + 1.25, a[2] - 0.2];
      break;
    case 'pan-right':
      p0 = [a[0] - 2.1, a[1] + 1.48, a[2] + 3.2];
      p1 = [a[0] + 3.8, a[1] + 1.5, a[2] + 3.4];
      l0 = [a[0] - 0.9, a[1] + 1.25, a[2] - 0.2];
      l1 = [a[0] + 0.9, a[1] + 1.25, a[2] - 0.2];
      break;
    case 'dutch-roll':
      roll0 = -5.5 * sideFlip; roll1 = 6.0 * sideFlip;
      break;
    case 'shake':
      fov0 = 34; fov1 = 31;
      roll0 = Math.sin(f * 1.15) * 3.4;
      roll1 = Math.sin(f * 1.15) * 3.4;
      break;
    case 'creep':
      p0 = [a[0] + sideFlip * 2.2 * zScale, a[1] + 1.38, a[2] + 2.9 * zScale];
      p1 = [a[0] + sideFlip * 1.4 * zScale, a[1] + 1.36, a[2] + 2.2 * zScale];
      fov0 = 36; fov1 = 32;
      break;
  }

  // Subtle organic camera breathing so the shot never looks frozen
  const breathY = Math.sin(f * 0.045 + shotIdx) * 0.035;
  const pos = lerp3(p0, p1, t);
  pos[1] += breathY;
  const stormFlash = S.lighting === 'rain' && S.setting === 'ocean-ship' && (f % 97 === 0 || f % 97 === 2) ? 0.45 : 0;

  return {
    pos,
    look: lerp3(l0, l1, t),
    fov: lerp(fov0, fov1, t),
    roll: lerp(roll0, roll1, t),
    shadowAt: a,
    flash: Math.max(S.flashIn && (f - f0) < 5 ? (1 - (f - f0) / 5) * 0.72 : 0, stormFlash),
  };
}

function computeLiveMouthOpen(narration, u, f) {
  const txt = String(narration || '').trim();
  if (!txt) return 0;
  const clamped = Math.max(0, Math.min(0.999, u));
  const charIdx = Math.floor(clamped * txt.length);
  const ch = txt[charIdx] || ' ';
  if (/[.!?,;:—–\n]/.test(ch)) return 0;
  const wordStart = Math.max(0, txt.lastIndexOf(' ', charIdx) + 1);
  const nextSpace = txt.indexOf(' ', charIdx);
  const word = txt.slice(wordStart, nextSpace === -1 ? txt.length : nextSpace).toLowerCase();
  const vowelOpen = /[aoe]/.test(ch) ? 1.0 : /[iu]/.test(ch) ? 0.68 : /[a-z0-9]/.test(ch) ? 0.42 : 0.12;
  const tSec = f / 30;
  const syllable = 0.55 + 0.45 * Math.abs(Math.sin(tSec * (11.5 + (word.length % 4) * 1.6)));
  const emphasis = /[!]|(tidak|jangan|tiba|ledak|jatuh|ternyata|twist|gila|besar)/.test(word) ? 1.15 : 1;
  const raw = Math.max(0, Math.min(1, vowelOpen * syllable * emphasis));
  // Quantize to 4 discrete levels so Card cache stays fast while lip-sync reads cleanly
  if (raw < 0.16) return 0;
  if (raw < 0.48) return 0.35;
  if (raw < 0.78) return 0.7;
  return 1.0;
}

function getLiveActors(S, f) {
  if (S.aiArtworkSvg && S.aiArtworkMode === 'full') return [];
  const out = [];
  const a = anchorForSetting(S.setting);
  const f0 = S.startSec * 30;
  const f1 = Math.max(f0 + 1, S.endSec * 30);
  const u = clamp((f - f0) / (f1 - f0));
  const tint = S.lighting === 'night' ? '#c8dbff' : S.lighting === 'golden-hour' ? '#ffd9b3' : S.lighting === 'dramatic' ? '#ffd0b8' : '#ffffff';
  const hasNarration = Boolean(S.narration && String(S.narration).trim().length > 0);
  const activeActors = S.actors || [];
  const speakerIdx = activeActors.length >= 2 && u > 0.56 ? 1 : 0;
  const mouthOpen = hasNarration ? computeLiveMouthOpen(S.narration, u, f) : 0;
  const propName = inferPropFocus(S);
  const hasProp = propName !== 'none' && Boolean(propBuilders[propName]);
  const propSide = (S.shotSize === 'closeup-prop' || S.shotSize === 'cutaway') ? 0.0 : 1.55;

  activeActors.forEach((act, idx) => {
    const who = roleToWho(act.role, idx, act.label);
    let [L, R] = armPair(act.pose);
    const seed = 10 + idx * 7;
    const isSpeaking = hasNarration && idx === speakerIdx;
    const isListener = hasNarration && idx !== speakerIdx;

    // Expressive talking gesture alternation for communicative delivery
    if (isSpeaking && (act.pose === 'present' || act.pose === 'point' || act.pose === 'idle' || !act.pose)) {
      const gPhase = Math.floor((f + seed * 3) / 18) % 4;
      if (gPhase === 1) { L = 'hip'; R = 'point'; }
      else if (gPhase === 2) { L = 'hang'; R = 'wave'; }
      else if (gPhase === 3 && act.pose !== 'point') { L = 'point'; R = 'hip'; }
    } else if (isListener && (!act.pose || act.pose === 'idle' || act.pose === 'present')) {
      L = 'hang';
      R = 'hip';
    }

    // Animate entrance glide for secondary actors + reactive jump on shock/twist/laugh
    const enterT = idx === 0 ? smooth(clamp(u / 0.14)) : smooth(clamp((u - 0.05) / 0.22));
    const slideFrom = (Number(act.x) || 0) >= 0 ? 0.65 : -0.65;
    let baseX = a[0] + (Number(act.x) || 0) * 1.65;
    if (hasProp && Math.abs((baseX - a[0]) - propSide) < 0.78) {
      baseX += (baseX - a[0]) <= propSide ? -0.72 : 0.72;
    }
    const px = baseX + (1 - enterT) * slideFrom * 0.5;
    const pz = a[2] + ((Number(act.depth) || 0.35) - 0.35) * 1.65;
    const isShockOrTwist = act.expr === 'shock' || act.pose === 'shock' || act.pose === 'arms-up' || Boolean(S.isTwist);
    const hop = isShockOrTwist
      ? Math.max(0, Math.sin(Math.min(1, u * 4.5) * Math.PI)) * 0.28
      : act.pose === 'laugh'
        ? Math.abs(Math.sin(f * 0.36 + idx)) * 0.11
        : act.pose === 'run'
          ? Math.abs(Math.sin(f * 0.44 + idx)) * 0.15
          : 0;
    const py = a[1] + hop;
    const talkPulse = isSpeaking ? mouthOpen * 0.032 : 0;
    const bodyRoll = (act.pose === 'laugh' ? Math.sin(f * 0.32 + idx) * 0.07 : Math.sin(f * 0.06 + seed) * 0.022) + (isSpeaking ? Math.sin(f * 0.18 + seed) * 0.025 : isListener ? Math.sin(f * 0.1 + seed) * 0.012 : 0);

    // Quantized integer tilts & coarse motion steps for smooth animation + Card cache efficiency
    const headTilt = isSpeaking
      ? Math.round(Math.sin(f * 0.24 + seed) * 5)
      : isListener
        ? Math.round(Math.sin(f * 0.12 + seed) * 3)
        : Math.round(Math.sin(f * 0.08 + seed) * 1.5);
    const tilt = act.pose === 'laugh'
      ? Math.round(Math.sin(f * 0.32 + idx) * 6)
      : isSpeaking
        ? Math.round(Math.sin(f * 0.16 + seed) * 3)
        : 0;
    const wv = (act.pose === 'wave' || R === 'wave') ? Number((Math.round(f * 0.35 * 2) / 2).toFixed(1)) : 0;
    const step = (act.pose === 'run' || enterT < 0.92) ? Number(((f * 0.08) % 1).toFixed(1)) : 0;
    const swirl = act.pose === 'think' ? Number(((f * 0.25) % 6.28).toFixed(1)) : 0;
    const eyeDrift = Math.round(Math.sin(f * 0.06 + seed) * 2) * 0.15;

    const opts = {
      seed,
      L,
      R,
      expr: exprMap(act.expr),
      facing: act.facing || (idx === 0 ? 0.1 : -0.15),
      look: Number(((act.facing || 0) * 0.45 + eyeDrift).toFixed(2)),
      blink: act.expr === 'shock' ? 0 : blinkAt(f, seed),
      bob: Number((talkPulse * 0.9 + (act.pose === 'run' || act.pose === 'laugh' ? Math.abs(Math.sin(f * 0.35 + idx)) * 0.03 : 0)).toFixed(3)),
      talk: isSpeaking ? mouthOpen : 0,
      headTilt,
      tilt,
      wv,
      step,
      swirl,
    };
    out.push({
      key: who + JSON.stringify(opts),
      draw: (p) => T.romanFront(p, who, opts),
      x: px,
      y: py,
      z: pz,
      s: 1.0 + talkPulse,
      roll: bodyRoll,
      ground: a[1],
      tint,
      order: 3,
    });
  });

  if (S.diegeticText) {
    out.push({
      key: 'sign_' + S.diegeticText + '_' + S.propFocus,
      draw: (p) => drawDiegeticSign(p, S.diegeticText, S.isTwist ? '#e11d48' : '#eab308'),
      x: a[0] + (activeActors.length > 0 ? 0.05 : 0),
      y: a[1] + 2.68 + Math.sin(f * 0.09) * 0.035,
      z: a[2] - 1.25,
      s: 0.56,
      blob: false,
      shadow: false,
      order: 4,
    });
  }

  const k = ((f % 28) / 28);
  const ks = k.toFixed(2);
  if (S.fx === 'zzz' && T.fxZ) {
    out.push({ key: 'lz' + ks, draw: (p) => T.fxZ(p, k), x: a[0] + 0.2, y: a[1] + 1.5, z: a[2] + 0.2, s: 0.55, blob: false, shadow: false, order: 5 });
  } else if ((S.fx === 'dust' || S.fx === 'crack' || S.fx === 'rumble') && T.fxDust) {
    out.push({ key: 'ld' + ks, draw: (p) => T.fxDust(p, k), x: a[0], y: a[1] + 0.15, z: a[2] + 0.4, s: 2.0, blob: false, shadow: false, order: 5 });
  } else if (S.fx === 'steam' && T.fxPuff) {
    out.push({ key: 'lp' + ks, draw: (p) => { p.g.translate(150, 500); T.fxPuff(p, k); }, x: a[0], y: a[1] + 1.15, z: a[2] + 0.25, s: 0.72, blob: false, shadow: false, order: 5 });
  } else if (S.fx === 'sparkle' && T.fxStars) {
    out.push({ key: 'ls' + ks, draw: (p) => T.fxStars(p, k), x: a[0], y: a[1] + 1.55, z: a[2] + 0.25, s: 0.82, blob: false, shadow: false, order: 5 });
  }
  return out;
}

// ---------- per-frame state (zero GC allocations) ----------
const tmpV = new THREE.Vector3();
const tmpFocus = new THREE.Vector3();

function applyLight(L) {
  hemi.color.set(L.sky);
  hemi.groundColor.set(L.ground);
  hemi.intensity = L.hemi;
  sun.color.set(L.sun);
  sun.intensity = L.sunI;
  scene.fog.color.set(L.fog);
  scene.fog.near = L.fogNear;
  scene.fog.far = L.fogFar;
  skyU.top.value.set(L.skyTop);
  skyU.hor.value.set(L.skyHor);
  skyU.sunCol.value.set(L.sunDisc || '#000');
  skyU.sunSize.value = L.sunSize || 0;
  inkU.sat.value = L.sat;
  inkU.gain.value.set(L.gain || '#ffffff');
  inkU.lift.value.set(L.lift || '#000000');
  waterU.deep.value.set(L.waterDeep);
  waterU.shal.value.set(L.waterShal);
  waterU.glint.value.set(L.glint);
}

let lastSunKey = '';
function placeSun(L, fx, fy, fz) {
  const key = `${L.az}|${L.el}|${L.shadowExt || 30}|${fx.toFixed(1)}|${fy.toFixed(1)}|${fz.toFixed(1)}`;
  if (key === lastSunKey) return;
  lastSunKey = key;
  const az = rx(L.az), el = rx(L.el);
  tmpV.set(Math.cos(el) * Math.cos(az), Math.sin(el), Math.cos(el) * Math.sin(az));
  skyU.sunDir.value.copy(tmpV);
  tmpFocus.set(fx, fy, fz);
  sun.position.copy(tmpFocus).addScaledVector(tmpV, 80);
  sun.target.position.copy(tmpFocus);
  const ext = L.shadowExt || 30, sc = sun.shadow.camera;
  sc.left = -ext; sc.right = ext; sc.top = ext; sc.bottom = -ext;
  sc.near = 1; sc.far = 200;
  sc.updateProjectionMatrix();
  shadowDirty = true;
}

let lastStageKey = '';
function worldState(S, f) {
  const setting = S.setting || 'bridge-river';
  const narTxt = `${S.title || ''} ${S.narration || ''}`.toLowerCase();
  const isGraveStory = setting === 'village-street' && /(kubur|makam|peti|hantu|mayat|nisan)/.test(narTxt);

  const showSea = setting === 'ocean-ship';
  const showGrave = isGraveStory;
  const showVillage = setting === 'village-street' && !isGraveStory;
  const showWorkshop = setting === 'lab-workshop';
  const showPalace = setting === 'palace-hall';
  const showCityGate = setting === 'city-gate';
  const showCourtyard = setting === 'courtyard';
  const showHill = setting === 'hill-sunset';
  const showDesert = setting === 'desert-ruins';
  const showMtnCross = setting === 'mountain-cross';
  const showCutaway = setting === 'cutaway-chamber';
  const showBridge = !showSea && !showGrave && !showVillage && !showWorkshop && !showPalace && !showCityGate && !showCourtyard && !showHill && !showDesert && !showMtnCross && !showCutaway;

  if (showSea) ensureSeaStage();
  if (showGrave) ensureGraveStage();
  if (showVillage) ensureVillageStage();
  if (showWorkshop) ensureWorkshopStage();
  if (showPalace) ensurePalaceStage();
  if (showCityGate) ensureCityGateStage();
  if (showCourtyard) ensureCourtyardStage();
  if (showHill) ensureHillStage();
  if (showDesert) ensureDesertStage();
  if (showMtnCross) ensureMountainCrossStage();
  if (showCutaway) ensureCutawayStage();
  if (showBridge) ensureBridgeStage();

  const stageKey = showSea ? 'sea' : showGrave ? 'grave' : showVillage ? 'village' : showWorkshop ? 'workshop' : showPalace ? 'palace' : showCityGate ? 'citygate' : showCourtyard ? 'courtyard' : showHill ? 'hill' : showDesert ? 'desert' : showMtnCross ? 'mtncross' : showCutaway ? 'cutaway' : 'bridge';
  if (stageKey !== lastStageKey) {
    lastStageKey = stageKey;
    shadowDirty = true;
  }

  world.visible = showBridge;
  water.visible = showBridge || showSea;
  seaStage.visible = showSea;
  graveStage.visible = showGrave;
  villageStage.visible = showVillage;
  workshopStage.visible = showWorkshop;
  palaceStage.visible = showPalace;
  cityGateStage.visible = showCityGate;
  courtyardStage.visible = showCourtyard;
  hillStage.visible = showHill;
  desertStage.visible = showDesert;
  mountainCrossStage.visible = showMtnCross;
  cutawayStage.visible = showCutaway;

  // Dynamic live stage animations
  if (showSea && heroShip) {
    heroShip.position.y = Math.sin(f * 0.09) * 0.16;
    heroShip.rotation.z = Math.sin(f * 0.07) * 0.05;
    pirateShip.position.y = Math.sin(f * 0.12 + 1.2) * 0.28;
    pirateShip.rotation.z = Math.sin(f * 0.1 + 0.5) * 0.11;
    waveWall.position.x = 9.8 - ((f % 150) / 150) * 4.8;
  }
  if (showGrave && safetyBell) {
    safetyBell.rotation.z = Math.sin(f * 0.35) * 0.28;
  }
  if (showVillage) {
    villageSmoke.forEach((pf, i) => {
      const ph = ((f * 0.04 + i * 0.33) % 1);
      pf.position.y = pf.userData.baseY + ph * 2.2;
      pf.scale.setScalar(0.65 + ph * 1.15);
    });
    villageLanterns.forEach((lb, i) => {
      lb.scale.setScalar(0.92 + Math.sin(f * 0.2 + i) * 0.08);
    });
  }
  if (showWorkshop && wsHourHand) {
    wsHourHand.rotation.z = -(f * 0.004);
    wsMinHand.rotation.z = -(f * 0.045);
    wsGearA.rotation.y = f * 0.06;
    wsGearB.rotation.y = -f * 0.09;
    wsBubbles.forEach((b) => {
      const ph = ((f * 0.05 + b.userData.phase) % 1);
      b.position.y = 1.72 + ph * 0.95;
      b.scale.setScalar(1 - ph * 0.45);
    });
  }
  if (showPalace) {
    palaceBanners.forEach((b, i) => { b.rotation.x = Math.sin(f * 0.07 + i) * 0.08; });
    palaceFlames.forEach((fl, i) => { fl.scale.set(1, 0.85 + Math.sin(f * 0.35 + i * 2) * 0.22, 1); });
  }
  if (showCityGate) {
    gatePennants.forEach((p, i) => { p.rotation.y = Math.sin(f * 0.14 + i) * 0.28; });
  }
  if (showCourtyard && fountainRing) {
    const ph = ((f * 0.06) % 1);
    fountainRing.scale.setScalar(0.55 + ph * 1.15);
    fountainSpout.scale.y = 0.85 + Math.sin(f * 0.25) * 0.2;
  }
  if (showHill && hillCanopy) {
    hillCanopy.rotation.z = Math.sin(f * 0.05) * 0.045;
    hillBirds.forEach((b) => {
      const a = b.userData.ang + f * 0.018;
      b.position.set(Math.cos(a) * b.userData.rad, b.userData.h + Math.sin(f * 0.1 + b.userData.ang) * 0.35, -14 + Math.sin(a) * b.userData.rad * 0.5);
      b.rotation.y = -a;
      b.rotation.z = Math.sin(f * 0.3 + b.userData.ang) * 0.18;
    });
  }
  if (showDesert && palmFronds.length > 0) {
    palmFronds.forEach((c, i) => { c.rotation.z = Math.sin(f * 0.05 + i) * 0.07; });
  }
  if (showMtnCross && mcFaultGlow) {
    const pulse = (S.fx === 'rumble' || S.fx === 'crack' || S.isTwist) ? 1.0 + Math.sin(f * 0.55) * 0.55 : 0.65 + Math.sin(f * 0.12) * 0.2;
    mcFaultGlow.scale.x = pulse;
  }
  if (showCutaway && cutGearA) {
    cutGearA.rotation.y = f * 0.07;
    cutGearB.rotation.y = -f * 0.1;
    cutPendulum.rotation.z = Math.sin(f * 0.11) * 0.42;
    cutPiston.position.y = 2.6 + Math.sin(f * 0.16) * 1.1;
  }

  // Gentle cloud drift across sky for all exterior shots
  for (let i = 0; i < clouds.length; i++) {
    clouds[i].visible = !showWorkshop && !showPalace && !showCutaway;
  }

  if (showBridge && bannerCloth) {
    const k = S.collapse || 0;
    columns.forEach((c, i) => {
      const ord = (i * 7) % columns.length;
      const t = Math.min(1, Math.max(0, (k * 1.6 - ord / columns.length * 0.6)));
      const e = t * t;
      c.rotation.set(0, 0, 0);
      c.position.copy(c.userData.base);
      if (t > 0) {
        const dir = (i % 3) - 1 || 1;
        c.rotation.z = dir * e * 1.45;
        c.rotation.x = ((i % 2) * 2 - 1) * e * 0.35;
        c.position.y -= e * 0.4;
      }
    });
    const kr = Math.min(1, Math.max(0, k * 1.4 - 0.15)), er = kr * kr;
    entab.position.copy(entab.userData.base);
    entab.position.y -= er * 7.6;
    entab.rotation.set(er * 0.1, 0, er * 0.22);
    roofG.position.copy(roofG.userData.base);
    roofG.position.y -= er * 8.2;
    roofG.rotation.set(-er * 0.12, 0, -er * 0.38);
    cella.scale.y = 1 - er * 0.45;
    cella.position.y = 5.1 - er * 1.6;
    bannerG.visible = S.banner !== 'gone';
    bannerG.rotation.x = S.banner === 'fall' ? -Math.min(1.45, Math.pow(Math.max(0, S.bannerFall || 0), 2) * 1.45) : 0;
    const pa = bannerCloth.geometry.attributes.position, base = bannerCloth.userData.cloth;
    for (let i = 0; i < pa.count; i++) {
      const x = base[i * 3], y = base[i * 3 + 1];
      pa.setZ(i, Math.sin(f * 0.18 + x * 3.2 + y * 1.3) * 0.08 * (x + 0.7));
    }
    pa.needsUpdate = true;
    for (const m of gateStone) m.material = S.old ? M.stoneMoss : M.stone;
    eagle.visible = !S.old;
    const br = braces[2];
    br.userData.p0 = br.userData.p0 || br.position.clone();
    br.userData.r0 = br.userData.r0 ?? br.rotation.z;
    br.position.copy(br.userData.p0);
    br.rotation.set(0, 0, br.userData.r0);
    if ((S.braceFall || 0) > 0) {
      const t = S.braceFall;
      br.position.y -= 0.5 * 9.8 * t * t * 0.55;
      br.position.x += t * 0.6;
      br.rotation.z = br.userData.r0 + t * 1.3;
      br.rotation.x = t * 0.5;
      br.visible = br.position.y > -0.4;
    } else {
      br.visible = true;
    }
  }
  waterU.t.value = f / 30;
}

function drawActors(list, cam) {
  cards.forEach((c) => { c.mesh.visible = c.blob.visible = false; });
  list.forEach((a, i) => {
    const c = getCard(i);
    c.draw(a.key, a.draw);
    c.mesh.visible = true;
    c.mesh.position.set(a.x, a.y, a.z);
    const s = a.s || 1;
    c.mesh.scale.set(s * (a.flip ? -1 : 1), s, s);
    c.mesh.rotation.set(0, Math.atan2(cam.position.x - a.x, cam.position.z - a.z) + (a.yaw || 0), a.roll || 0);
    c.mat.color.set(a.tint || '#ffffff');
    c.mat.opacity = a.alpha ?? 1;
    c.mesh.castShadow = a.shadow !== false;
    c.mesh.renderOrder = a.order || 2;
    const gnd = a.ground ?? DECK;
    if (a.blob !== false && a.y < gnd + 0.5) {
      c.blob.visible = true;
      c.blob.position.set(a.x, gnd + 0.02, a.z);
      c.blob.scale.set(0.95 * s, 0.6 * s, 1);
    }
  });
}

const helmetState = (h) => {
  if (!h) {
    helmet.visible = false;
    return;
  }
  ensureHelmet();
  helmet.visible = true;
  helmet.position.set(h.x, h.y, h.z);
  helmet.rotation.set(h.rx || 0, h.ry || 0, h.rz || 0);
  helmet.scale.setScalar(h.s || 0.17);
};

const swapNodeNd = (o, on) => {
  if (on && !o.visible) return;
  if (o.isMesh) {
    if (on) {
      o.userData.mat0 = o.material;
      if (o.userData.ndSkip || o === sky || o.userData.sky) {
        o.userData.vis0 = o.visible;
        o.visible = false;
        return;
      }
      o.material = o.userData.nd || ndMat;
    } else if (o.userData.mat0 !== undefined) {
      o.material = o.userData.mat0;
      delete o.userData.mat0;
      if (o.userData.vis0 !== undefined) {
        o.visible = o.userData.vis0;
        delete o.userData.vis0;
      }
    }
  }
  const ch = o.children;
  for (let i = 0; i < ch.length; i++) swapNodeNd(ch[i], on);
};
const swapForNd = (on) => swapNodeNd(scene, on);

const activeTotal = () => liveBoard ? Math.max(30, Math.round((liveBoard.totalDurationSec || 24) * 30)) : STORY.TOTAL;

window.renderFrame = (f) => {
  const frame = Math.max(0, Math.min(activeTotal() - 1, Math.round(f)));
  const lsIdx = liveShotIndexAt(frame);
  const ls = lsIdx >= 0 ? liveBoard.shots[lsIdx] : null;

  let L, C, W_, D, actorList;
  if (ls) {
    L = LIVE_LIGHTS[ls.lighting] || LIVE_LIGHTS.daylight;
    C = getLiveCam(ls, frame, lsIdx);
    W_ = { setting: ls.setting, title: ls.title, narration: ls.narration, fx: ls.fx, isTwist: ls.isTwist, collapse: 0, banner: 'stay', old: false, braceFall: 0, helmet: null };
    D = { focus: 6, cinf: ls.shotSize === 'wide' ? 3 : 6, near: 1 };
    actorList = getLiveActors(ls, frame);
  } else {
    const S = STORY.shotAt(frame);
    L = STORY.lightFor(S, frame);
    C = STORY.camAt(frame);
    W_ = STORY.worldAt(frame);
    D = STORY.dofAt(frame);
    actorList = [...STORY.actorsAt(frame, T), ...STORY.fxAt(frame, T)];
  }

  applyLight(L);
  camera.position.set(C.pos[0], C.pos[1], C.pos[2]);
  camera.up.set(0, 1, 0);
  camera.lookAt(C.look[0], C.look[1], C.look[2]);
  camera.rotateZ(rx(C.roll || 0));
  camera.fov = C.fov;
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld();

  worldState(W_, frame);
  const sAt = C.shadowAt || C.look;
  placeSun(L, sAt[0], sAt[1], sAt[2]);
  const aiInfo = ls ? updateAiBackdrop(ls, frame) : { hasAi: false, fullMode: false };

  if (aiInfo.fullMode) {
    world.visible = false;
    water.visible = false;
    seaStage.visible = false;
    graveStage.visible = false;
    villageStage.visible = false;
    workshopStage.visible = false;
    palaceStage.visible = false;
    cityGateStage.visible = false;
    courtyardStage.visible = false;
    hillStage.visible = false;
    desertStage.visible = false;
    mountainCrossStage.visible = false;
    cutawayStage.visible = false;
    propRoot.visible = false;
    updateWeather(inferWeatherMode(ls), sAt, frame);
    drawActors([], camera);
    helmetState(null);
  } else {
    if (ls) {
      updateHeroProp(ls, sAt, frame);
      updateWeather(inferWeatherMode(ls), sAt, frame);
    } else {
      propRoot.visible = false;
      wxPoints.visible = false;
    }
    drawActors(actorList, camera);
    helmetState(W_.helmet);
  }

  sky.visible = !aiInfo.hasAi;
  sky.position.copy(camera.position);
  for (let i = 0; i < clouds.length; i++) {
    if (aiInfo.hasAi) clouds[i].visible = false;
    clouds[i].quaternion.copy(camera.quaternion);
    clouds[i].position.x += Math.sin(frame * 0.002 + i) * 0.05;
  }

  if (typeof updateStandaloneSubtitle === 'function') {
    updateStandaloneSubtitle(ls, frame);
  }

  // Pass A: cel-shaded colour (only re-render shadow map when scene/sun changed)
  if (!isSoftwareGl && shadowDirty) {
    renderer.shadowMap.needsUpdate = true;
    shadowDirty = false;
  }
  renderer.setRenderTarget(rtColor);
  renderer.setClearColor(0x000000, 1);
  renderer.clear();
  renderer.render(scene, camera);

  // Pass B: normal + depth buffer for crisp toon ink lines
  const fog = scene.fog;
  scene.fog = null;
  const sm = renderer.shadowMap.enabled;
  renderer.shadowMap.enabled = false;
  swapForNd(true);
  renderer.setRenderTarget(rtNd);
  renderer.setClearColor(0x000000, 0);
  renderer.clear();
  renderer.render(scene, camera);
  swapForNd(false);
  scene.fog = fog;
  renderer.shadowMap.enabled = sm;

  // Pass C: Ink outlines & grading
  inkU.px.value = isHires ? 2.5 : 1.5;
  inkU.flash.value = window.DEBUG_E ? -1 : (C.flash || 0);
  inkU.vig.value = L.vig ?? 0.22;
  renderer.setRenderTarget(rtInk);
  renderer.render(inkScene, fsCam);

  // Pass D: Lens DOF (full 48-tap on ?hires=1 GPU, zero-loop blit in preview)
  dofU.focus.value = D.focus;
  dofU.cinf.value = useFullDof ? D.cinf : 0;
  dofU.near.value = D.near ?? 1;
  renderer.setRenderTarget(null);
  renderer.render(dofScene, fsCam);
  return true;
};

// ---------- GPU pacing helper (prevents SwiftShader command-queue stall) ----------
const gl = renderer.getContext();
function afterDraw(cb) {
  if (!isSoftwareGl || !renderer.capabilities.isWebGL2 || typeof gl.fenceSync !== 'function') {
    return requestAnimationFrame(cb);
  }
  const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  gl.flush();
  const poll = () => {
    const s = gl.clientWaitSync(sync, 0, 0);
    if (s === gl.TIMEOUT_EXPIRED) {
      setTimeout(poll, 16);
      return;
    }
    gl.deleteSync(sync);
    requestAnimationFrame(cb);
  };
  setTimeout(poll, 0);
}

// ---------- Standalone HUD & Studio Bridge ----------
const hudEl = document.getElementById('hud');
const hudTitle = document.getElementById('hudTitle');
const hudTime = document.getElementById('hudTime');
const hudToggle = document.getElementById('hudToggle');
const btnPlay = document.getElementById('btnPlay');
const btnRestart = document.getElementById('btnRestart');
const scrub = document.getElementById('scrub');
const subOverlay = document.getElementById('subOverlay');

let liveSubConfig = { enabled: true, style: 'shorts-karaoke' };
function updateStandaloneSubtitle(ls, frame) {
  if (!subOverlay) return;
  if (isEmbedded || !liveSubConfig.enabled || !ls?.narration) {
    subOverlay.style.display = 'none';
    subOverlay.textContent = '';
    return;
  }
  const words = String(ls.narration).trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) {
    subOverlay.style.display = 'none';
    return;
  }
  const dur = Math.max(0.1, (ls.endSec || 0) - (ls.startSec || 0));
  const localP = clamp((frame / 30 - (ls.startSec || 0)) / dur);
  const idx = Math.min(words.length - 1, Math.floor(Math.min(0.9999, localP) * words.length));
  const chunkSize = 4;
  const chunkIdx = Math.floor(idx / chunkSize);
  const startIdx = chunkIdx * chunkSize;
  const slice = words.slice(startIdx, startIdx + chunkSize);
  const activeInChunk = idx - startIdx;

  subOverlay.className = liveSubConfig.style === 'classic-bar'
    ? 'classic-bar'
    : liveSubConfig.style === 'bold-yellow'
      ? 'bold-yellow'
      : '';
  subOverlay.textContent = '';
  slice.forEach((wd, wi) => {
    const sp = document.createElement('span');
    sp.className = 'sub-word' + (wi === activeInChunk && liveSubConfig.style !== 'bold-yellow' ? ' active' : '');
    sp.textContent = wd;
    subOverlay.appendChild(sp);
  });
  subOverlay.style.display = 'block';
}

let curFrame = 0;
let isPlaying = false;
let playStartWall = 0;
let playStartFrame = 0;
let boardVersion = 0;
let lastRenderedFrame = -1;
let lastRenderedVersion = -1;
let pendingRenderRaf = null;
let pendingFrame = 0;
let hasInitialized = false;
let fallbackTimer = null;

function showEngineError(err) {
  const b = document.getElementById('errBanner');
  if (b) {
    b.style.display = 'block';
    b.textContent = 'WebGL/Engine: ' + String(err?.message || err);
  }
}

function syncHud() {
  const total = activeTotal();
  if (scrub) {
    scrub.max = String(total - 1);
    scrub.value = String(curFrame);
  }
  if (hudTime) {
    hudTime.textContent = `${(curFrame / 30).toFixed(1)}s / F ${curFrame}`;
  }
  if (btnPlay) {
    btnPlay.textContent = isPlaying ? 'Jeda' : 'Putar';
  }
  if (hudTitle) {
    hudTitle.textContent = liveBoard?.title || 'Engine 3D Cartoon Kit';
  }
}

function renderAndNotify(frame, force = false) {
  const clamped = Math.max(0, Math.min(activeTotal() - 1, Math.round(frame)));
  curFrame = clamped;
  if (!force && clamped === lastRenderedFrame && boardVersion === lastRenderedVersion) {
    syncHud();
    return;
  }
  try {
    window.renderFrame(clamped);
    lastRenderedFrame = clamped;
    lastRenderedVersion = boardVersion;
    syncHud();
  } catch (err) {
    showEngineError(err);
  }
}

function scheduleRender(frame, force = false) {
  pendingFrame = Math.max(0, Math.min(activeTotal() - 1, Math.round(frame)));
  if (force) lastRenderedVersion = -1;
  if (pendingRenderRaf !== null) return;
  pendingRenderRaf = requestAnimationFrame(() => {
    pendingRenderRaf = null;
    renderAndNotify(pendingFrame, false);
  });
}

function tick() {
  if (!isPlaying) return;
  const elapsedFrames = ((performance.now() - playStartWall) / 1000) * 30;
  const next = Math.round(playStartFrame + elapsedFrames);
  const total = activeTotal();
  if (next >= total - 1) {
    renderAndNotify(isEmbedded ? total - 1 : 0);
    if (isEmbedded) {
      isPlaying = false;
      syncHud();
      return;
    }
    playStartWall = performance.now();
    playStartFrame = 0;
  } else {
    renderAndNotify(next);
  }
  afterDraw(tick);
}

function setPlaying(nextPlay) {
  if (nextPlay && !isPlaying) {
    isPlaying = true;
    playStartWall = performance.now();
    playStartFrame = curFrame >= activeTotal() - 2 ? 0 : curFrame;
    syncHud();
    afterDraw(tick);
  } else if (!nextPlay && isPlaying) {
    isPlaying = false;
    syncHud();
  }
}

if (!isEmbedded && hudEl) {
  hudEl.classList.remove('hidden');
  hudToggle?.addEventListener('click', () => {
    const col = hudEl.classList.toggle('collapsed');
    hudToggle.textContent = col ? '▴' : '▾';
  });
  btnPlay?.addEventListener('click', () => setPlaying(!isPlaying));
  btnRestart?.addEventListener('click', () => {
    setPlaying(false);
    renderAndNotify(0);
  });
  scrub?.addEventListener('input', () => {
    setPlaying(false);
    scheduleRender(Number(scrub.value || 0));
  });
}

window.addEventListener('message', (ev) => {
  const data = ev?.data;
  if (!data || typeof data !== 'object') return;
  if (data.type === 'kit3d:init') {
    hasInitialized = true;
    if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
    if (data.captions) {
      liveSubConfig = {
        enabled: data.captions.enabled !== false,
        style: data.captions.style || 'shorts-karaoke',
      };
    }
    if (data.storyboard) {
      liveBoard = data.storyboard;
      boardVersion++;
      window.TOTAL = activeTotal();
      window.preloadAiArtworks(liveBoard).catch(() => {});
    }
    shadowDirty = true;
    renderAndNotify(Number(data.frame) || 0, true);
  } else if (data.type === 'kit3d:setStoryboard' && data.storyboard) {
    hasInitialized = true;
    if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
    liveBoard = data.storyboard;
    boardVersion++;
    shadowDirty = true;
    window.TOTAL = activeTotal();
    window.preloadAiArtworks(liveBoard).catch(() => {});
    scheduleRender(curFrame, true);
  } else if (data.type === 'kit3d:setFrame') {
    setPlaying(false);
    scheduleRender(Number(data.frame) || 0);
  } else if (data.type === 'kit3d:setPlaying') {
    setPlaying(Boolean(data.playing));
  } else if (data.type === 'kit3d:setCaptions') {
    liveSubConfig = {
      enabled: data.enabled !== false,
      style: data.style || 'shorts-karaoke',
    };
    scheduleRender(curFrame, true);
  }
});

// Dispose targets & geometries when leaving
window.addEventListener('pagehide', () => {
  setPlaying(false);
  if (fallbackTimer) { clearTimeout(fallbackTimer); fallbackTimer = null; }
  if (pendingRenderRaf !== null) { cancelAnimationFrame(pendingRenderRaf); pendingRenderRaf = null; }
  rtColor.dispose();
  rtNd.dispose();
  rtInk.dispose();
  fsGeo.dispose();
  cardGeo.dispose();
  aiBackdropMesh.geometry.dispose();
  aiBackdropMat.dispose();
  aiArtCache.forEach((entry) => entry.tex?.dispose());
  cloudMats.forEach((m) => { m.map?.dispose(); m.dispose(); });
  cards.forEach((c) => {
    c.t.dispose();
    c.mat.dispose();
    c.mesh.customDepthMaterial?.dispose();
  });
});

window.TOTAL = activeTotal();
window.ready = true;

if (isEmbedded && window.parent && window.parent !== window) {
  // Handshake immediately so Studio sends the active storyboard before we waste time building an unused stage
  window.parent.postMessage({ type: 'kit3d:ready', total: activeTotal() }, '*');
  fallbackTimer = setTimeout(() => {
    fallbackTimer = null;
    if (!hasInitialized) renderAndNotify(0, true);
  }, 80);
} else {
  renderAndNotify(0, true);
  if (!isEmbedded && !isHires) {
    setPlaying(true);
  }
}
