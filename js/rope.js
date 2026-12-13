// rope.js: the 3D scene for the homepage (ES module, three.js r160).
// A glossy braided climbing rope with chrome carabiners runs top to bottom and rotates with scroll.
// The 5 poster cards orbit it as holographic panels that glitch in when they reach the front.
// Page text/menu/music live in js/rope-ui.js; we talk to it through window.RopeUI.

import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

const UI = window.RopeUI;
const TAU = Math.PI * 2;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => t * t * (3 - 2 * t);
const easeOutBack = (t) => { const c = 1.7; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };

function webglOK() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); }
  catch (e) { return false; }
}

if (UI && !document.body.classList.contains("no-webgl")) {
  if (!webglOK()) UI.fallback();
  else { UI.started(); start(); }
}

function start() {
  const N = UI.N;
  const reduce = UI.reduceMotion;
  const mobile = window.innerWidth < 900;
  const orbitSec = document.getElementById("orbit");
  const passSec = document.getElementById("parent-pass");
  const bookSec = document.getElementById("book");

  /* ---------- Renderer, scene, camera ---------- */
  const canvas = document.getElementById("scene");
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: !mobile, powerPreference: "high-performance" });
  // Sharpness: capped at 1.5x (looks the same, far less work than full retina with the glow on top).
  // If frames get slow, it steps down further on its own (see the frame loop).
  let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
  renderer.setPixelRatio(pixelRatio);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;
  document.body.classList.add("has-3d");

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0a10);
  scene.fog = new THREE.FogExp2(0x0b0a10, 0.05);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);

  // Studio reflections so chrome and gloss look real.
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  // Coloured lights: Bucketlistt orange-red, sun gold, and a violet rim like the reference's mood.
  const key = new THREE.PointLight(0xff5a2a, 22, 40); key.position.set(4, 3, 5); scene.add(key);
  const gold = new THREE.PointLight(0xffb83a, 14, 40); gold.position.set(-4, -2, 4); scene.add(gold);
  const rim = new THREE.PointLight(0x9a5bff, 18, 40); rim.position.set(0, 5, -6); scene.add(rim);

  /* ---------- The rope & carabiner column ---------- */
  const column = new THREE.Group();
  scene.add(column);
  const Y0 = -46, Y1 = 16, LEN = Y1 - Y0;       // long enough that its ends are never on screen

  // Zig-zag centre line: the rope snakes left/right (and a little front/back) as it goes up.
  const cx = (y) => 0.55 * Math.sin(y * 0.9) + 0.18 * Math.sin(y * 2.1 + 1.3);
  const cz = (y) => 0.3 * Math.sin(y * 0.37 + 2.1);
  const dcx = (y) => 0.495 * Math.cos(y * 0.9) + 0.378 * Math.cos(y * 2.1 + 1.3);
  const dcz = (y) => 0.111 * Math.cos(y * 0.37 + 2.1);

  class Helix extends THREE.Curve {
    constructor(r, period, phase) { super(); this.r = r; this.p = period; this.ph = phase; }
    getPoint(t, target = new THREE.Vector3()) {
      const y = Y0 + t * LEN;
      const a = (y / this.p) * TAU + this.ph;
      return target.set(cx(y) + Math.cos(a) * this.r, y, cz(y) + Math.sin(a) * this.r);
    }
  }
  // Shared by the glass strands and the fibres: time, and how "frayed open" the rope is (0 = tight braid).
  // uFl / uRes: where Parent Pass's liquid surface is on screen (from js/rope-ui.js); below it the rope turns green.
  const ropeU = { uTime: { value: 0 }, uSpread: { value: 1 }, uFl: { value: new THREE.Vector4() }, uRes: { value: new THREE.Vector3(1, 1, 1) } };
  const ROPE_GLSL = /* glsl */`
    uniform float uTime, uSpread;
    uniform vec4 uFl; uniform vec3 uRes;
    float rh(float n) { return fract(sin(n) * 43758.5453); }
    vec2 ctr(float y) { return vec2(0.55 * sin(y * 0.9) + 0.18 * sin(y * 2.1 + 1.3), 0.3 * sin(y * 0.37 + 2.1)); }
    // Light pulses travelling UP the rope: a bright head with a fading tail. Red, white or yellow;
    // all greens in Parent Pass (g = 1).
    vec3 pulse(float y, float seed, float speed, float g) {
      float ph = y * 0.22 - uTime * speed + seed * 7.31;
      float idx = floor(ph), f = fract(ph);
      float on = step(0.3, rh(idx * 1.7 + seed * 3.1));
      float k = rh(idx * 5.3 + seed);
      vec3 cr = k < 0.34 ? vec3(1.0, 0.16, 0.08) : (k < 0.67 ? vec3(1.0, 0.96, 0.9) : vec3(1.0, 0.72, 0.08));
      vec3 cg = k < 0.34 ? vec3(0.1, 1.0, 0.4) : (k < 0.67 ? vec3(0.75, 1.0, 0.85) : vec3(0.3, 1.0, 0.7));
      return mix(cr, cg, g) * on * (pow(f, 14.0) * 2.6 + pow(f, 3.0) * 0.22);
    }`;
  // Fragment shaders only: is this pixel below Parent Pass's liquid surface? (same wave as js/rope-ui.js)
  const GREEN_GLSL = /* glsl */`
    float greenAt() {
      if (uFl.w < 0.5) return 0.0;
      if (uFl.w > 1.5) return 1.0;
      vec2 p = gl_FragCoord.xy / uRes.z; p.y = uRes.y - p.y;
      float u = p.x / uRes.x * 6.2831853;
      float s = uFl.y + uFl.x * (0.55 * sin(u * 1.2 + uFl.z * 1.7) + 0.3 * sin(u * 2.9 - uFl.z * 2.4) + 0.25 * sin(u * 0.6 + uFl.z * 0.8 + 1.3));
      return smoothstep(-4.0, 4.0, p.y - s);
    }`;
  const strandGreen = [0x1e9e5a, 0x6fe0a3, 0xd9ffe9];

  // 1) Glass strands: see-through, bright only at the edges, with the pulses glowing inside.
  //    They fade away when the rope frays open (start & end of the page), leaving just fibres.
  const strandColors = [0xee3124, 0xf5b301, 0xfff4de];
  const SEGS = mobile ? 900 : 1800;
  for (let k = 0; k < 3; k++) {
    const tube = new THREE.TubeGeometry(new Helix(0.19, 1.1, (k * TAU) / 3), SEGS, 0.16, mobile ? 8 : 14, false);
    const mat = new THREE.ShaderMaterial({
      uniforms: Object.assign({ uCol: { value: new THREE.Color(strandColors[k]) }, uColG: { value: new THREE.Color(strandGreen[k]) }, uSeed: { value: k * 1.37 } }, ropeU),
      vertexShader: /* glsl */`
        varying vec3 vN, vV; varying float vY;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = position.y;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: ROPE_GLSL + GREEN_GLSL + /* glsl */`
        uniform vec3 uCol, uColG; uniform float uSeed;
        varying vec3 vN, vV; varying float vY;
        void main() {
          float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
          float hide = 1.0 - uSpread;
          float g = greenAt();
          vec3 glow = pulse(vY, uSeed, 0.5, g) + pulse(vY + 2.1, uSeed + 4.0, 0.38, g) * 0.6;
          vec3 col = mix(uCol, uColG, g) * (0.18 + fres * 0.9) + glow * 0.55;
          float a = (0.08 + fres * 0.5 + dot(glow, vec3(0.2))) * hide;
          if (a < 0.003) discard;
          gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
        }`,
      transparent: true, depthWrite: false,
    });
    const strand = new THREE.Mesh(tube, mat); strand.layers.enable(1);
    column.add(strand);
  }

  // 2) Fibres: lots of hair-thin threads inside each strand that carry the light pulses.
  //    When the rope frays open they fan out wide, like the end of a rope coming apart.
  const FPS = mobile ? 14 : 42, FM = mobile ? 800 : 900;   // fibres per strand, points per fibre
  const FN = FPS * 3, segCount = FN * (FM - 1);
  const fPos = new Float32Array(segCount * 6), fSeed = new Float32Array(segCount * 2),
        fAmt = new Float32Array(segCount * 2), fCol = new Float32Array(segCount * 6);
  let w = 0;
  const tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  for (let k = 0; k < 3; k++) {
    const c = new THREE.Color(strandColors[k]);
    for (let n = 0; n < FPS; n++) {
      const h = new Helix(0.19 + (Math.random() - 0.5) * 0.24, 1.1, (k * TAU) / 3 + (Math.random() - 0.5) * 0.7);
      const seed = Math.random() * 100, amt = 2 + Math.random() * 5.5;
      for (let m = 0; m < FM - 1; m++) {
        h.getPoint(m / (FM - 1), tmpA); h.getPoint((m + 1) / (FM - 1), tmpB);
        fPos.set([tmpA.x, tmpA.y, tmpA.z, tmpB.x, tmpB.y, tmpB.z], w * 6);
        fCol.set([c.r, c.g, c.b, c.r, c.g, c.b], w * 6);
        fSeed[w * 2] = fSeed[w * 2 + 1] = seed;
        fAmt[w * 2] = fAmt[w * 2 + 1] = amt;
        w++;
      }
    }
  }
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute("position", new THREE.BufferAttribute(fPos, 3));
  fGeo.setAttribute("seed", new THREE.BufferAttribute(fSeed, 1));
  fGeo.setAttribute("amt", new THREE.BufferAttribute(fAmt, 1));
  fGeo.setAttribute("color", new THREE.BufferAttribute(fCol, 3));
  const fibres = new THREE.LineSegments(fGeo, new THREE.ShaderMaterial({
    uniforms: ropeU,
    vertexShader: ROPE_GLSL + /* glsl */`
      attribute float seed, amt; attribute vec3 color;
      varying float vY, vSeed; varying vec3 vCol;
      void main() {
        vec3 p = position;
        vec2 c = ctr(p.y), d = p.xz - c;
        float wave = 0.55 + 0.45 * sin(p.y * 0.5 + seed * 6.2831);
        p.xz = c + d * (1.0 + uSpread * amt * wave)
             + uSpread * vec2(sin(p.y * 1.1 + seed * 9.0), cos(p.y * 0.9 + seed * 7.0)) * 0.2 * wave;
        vY = position.y; vSeed = seed; vCol = color;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: ROPE_GLSL + GREEN_GLSL + /* glsl */`
      varying float vY, vSeed; varying vec3 vCol;
      void main() {
        float g = greenAt();
        vec3 col = mix(vCol, vec3(0.3, 0.9, 0.55), g) * (0.14 - 0.05 * uSpread) + pulse(vY, vSeed, 0.42 + rh(vSeed) * 0.4, g) * (1.0 - 0.35 * uSpread);
        gl_FragColor = vec4(col, 1.0);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  fibres.frustumCulled = false;
  column.add(fibres);

  // 3) Soft glowing haze hugging the rope (the misty light in the reference).
  const hz = document.createElement("canvas"); hz.width = hz.height = 64;
  const hctx = hz.getContext("2d");
  const hg = hctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  hg.addColorStop(0, "rgba(255,170,90,0.55)"); hg.addColorStop(0.4, "rgba(238,70,36,0.18)"); hg.addColorStop(1, "rgba(238,49,36,0)");
  hctx.fillStyle = hg; hctx.fillRect(0, 0, 64, 64);
  const HZ = mobile ? 40 : 90, hzPos = new Float32Array(HZ * 3);
  for (let i = 0; i < HZ; i++) {
    const y = Y0 + Math.random() * LEN;
    hzPos[i * 3] = cx(y) + (Math.random() - 0.5) * 1.2; hzPos[i * 3 + 1] = y; hzPos[i * 3 + 2] = cz(y) + (Math.random() - 0.5) * 1.2;
  }
  const hzGeo = new THREE.BufferGeometry();
  hzGeo.setAttribute("position", new THREE.BufferAttribute(hzPos, 3));
  const hazeMat = new THREE.PointsMaterial({
    size: 3.2, map: new THREE.CanvasTexture(hz), transparent: true, opacity: 0.35,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  column.add(new THREE.Points(hzGeo, hazeMat));

  // Chrome carabiners clipped along the rope like vertebrae, each turned a little more (a spiral).
  // They shrink away while the rope is frayed open and clip back on as it braids together.
  const chrome = new THREE.MeshPhysicalMaterial({
    color: 0xd9c8b8, metalness: 1, roughness: 0.12, clearcoat: 1,
    iridescence: 0.75, iridescenceIOR: 1.8, iridescenceThicknessRange: [300, 750],
  });
  const ringGeo = new THREE.TorusGeometry(0.55, 0.095, mobile ? 10 : 16, mobile ? 40 : 72);
  ringGeo.rotateX(Math.PI / 2);         // lie flat so the rope passes through the hole
  ringGeo.scale(1.75, 1, 1);            // long oval = carabiner shape
  const sleeveGeo = new THREE.CylinderGeometry(0.1, 0.1, 0.46, mobile ? 12 : 20);
  sleeveGeo.rotateZ(Math.PI / 2);       // screw-gate sleeve along the long side
  const SP = 1.7, clips = [];
  for (let y = Y0 + 1, n = 0; y < Y1; y += SP, n++) {
    const g = new THREE.Group();
    const ring = new THREE.Mesh(ringGeo, chrome);
    ring.position.x = 0.45;
    const sleeve = new THREE.Mesh(sleeveGeo, chrome);
    sleeve.position.set(0.55, 0, 0.5);
    ring.layers.enable(1); sleeve.layers.enable(1);
    g.add(ring, sleeve);
    g.position.set(cx(y), y, cz(y));
    // Spin around the rope first, then lean with the bend of the zig-zag.
    g.rotation.order = "ZXY";
    g.rotation.y = n * 1.2;
    g.rotation.z = -Math.atan(dcx(y)) + 0.12 * Math.sin(n * 0.9);
    g.rotation.x = Math.atan(dcz(y));
    g.userData.lag = Math.random() * 0.35;
    column.add(g);
    clips.push(g);
  }

  /* ---------- Glitch particles around the rope ----------
     Little pixel blocks and bars (red / cyan / cream) that blink on and off and jump to a new
     spot a few times a second, like a broken screen around the rope. They ride with the column. */
  const GP = reduce ? 0 : (mobile ? 260 : 620);
  const gPos = new Float32Array(GP * 3), gSeed = new Float32Array(GP);
  for (let i = 0; i < GP; i++) {
    const y = Y0 + Math.random() * LEN;
    const a = Math.random() * TAU, r = 0.35 + Math.pow(Math.random(), 1.6) * 1.5;
    gPos[i * 3] = cx(y) + Math.cos(a) * r; gPos[i * 3 + 1] = y; gPos[i * 3 + 2] = cz(y) + Math.sin(a) * r;
    gSeed[i] = Math.random() * 1000;
  }
  const gGeo = new THREE.BufferGeometry();
  gGeo.setAttribute("position", new THREE.BufferAttribute(gPos, 3));
  gGeo.setAttribute("seed", new THREE.BufferAttribute(gSeed, 1));
  const glitchMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uBurst: { value: 0 }, uG: { value: 0 } },
    vertexShader: /* glsl */`
      attribute float seed;
      uniform float uTime, uScale, uBurst;
      varying float vSeed, vOn, vBar;
      float h(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        float rate = 3.0 + h(seed) * 7.0;              // how often this one jumps
        float st = floor(uTime * rate + h(seed * 1.3) * 10.0);
        float k = seed + st * 17.13;
        vOn = step(0.62 - 0.45 * uBurst, h(k));         // blink: on ~38% of the time (more during a burst)
        vec3 p = position + vec3(h(k + 1.0) - 0.5, (h(k + 2.0) - 0.5) * 0.6, h(k + 3.0) - 0.5) * 0.35;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        vSeed = seed; vBar = h(k + 4.0);
        gl_PointSize = (4.0 + h(k + 5.0) * 12.0) * (1.0 + uBurst) * uScale / -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: /* glsl */`
      uniform float uG;
      varying float vSeed, vOn, vBar;
      float h(float n) { return fract(sin(n) * 43758.5453); }
      void main() {
        if (vOn < 0.5) discard;
        vec2 c = gl_PointCoord - 0.5;
        // Mostly thin horizontal bars, some small squares.
        float hh = vBar < 0.8 ? 0.05 + vBar * 0.08 : 0.26;
        if (abs(c.y) > hh) discard;
        float pick = h(vSeed * 3.7);
        vec3 col = pick < 0.45 ? vec3(0.93, 0.19, 0.14) : (pick < 0.78 ? vec3(0.2, 0.9, 1.0) : vec3(1.0, 0.95, 0.85));
        vec3 colG = pick < 0.45 ? vec3(0.15, 1.0, 0.45) : (pick < 0.78 ? vec3(0.2, 0.95, 0.8) : vec3(0.8, 1.0, 0.88));
        col = mix(col, colG, uG);
        gl_FragColor = vec4(col * 1.15, 0.85);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const glitchPts = new THREE.Points(gGeo, glitchMat);
  glitchPts.frustumCulled = false;
  if (GP) column.add(glitchPts);

  /* ---------- Holographic glitch cards ---------- */
  const VS = /* glsl */`
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vV;
    void main() {
      vUv = uv;
      vec4 mv = modelViewMatrix * vec4(position, 1.0);
      vN = normalize(normalMatrix * normal);
      vV = normalize(-mv.xyz);
      gl_Position = projectionMatrix * mv;
    }`;
  const FS = /* glsl */`
    uniform sampler2D uMap;
    uniform float uTime, uGlitch, uOpacity, uHover, uSheen, uDim, uAlpha, uPlain;
    uniform vec2 uMouse;
    varying vec2 vUv;
    varying vec3 vN;
    varying vec3 vV;
    float hash(float n) { return fract(sin(n) * 43758.5453); }
    float hash2(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      // Rounded corners (card is 9:16, corner radius ~7% of the width).
      vec2 px = (vUv - 0.5) * vec2(1.5, 2.667);
      vec2 q = abs(px) - vec2(0.75, 1.3335) + 0.11;
      float sd = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.11;
      float cornerA = 1.0 - smoothstep(-0.006, 0.0, sd);
      if (cornerA <= 0.0) discard;
      // Parent Pass reels (uPlain = 1): the plain video, just faded in and out.
      if (uPlain > 0.5) {
        gl_FragColor = vec4(texture2D(uMap, vUv).rgb, uOpacity * cornerA);
        return;
      }
      // Pixel dissolve when the card leaves.
      if (hash2(floor(vUv * vec2(45.0, 80.0))) > uOpacity) discard;
      vec2 uv = vUv;
      // Glitch: horizontal slices jump sideways.
      if (uGlitch > 0.001) {
        float band = floor(uv.y * 26.0);
        float t = floor(uTime * 24.0);
        if (hash(band + t * 1.7) < uGlitch * 0.65) uv.x += (hash(band * 3.1 + t) - 0.5) * 0.22 * uGlitch;
      }
      // Mouse ripple + colour split around the cursor.
      vec2 d = uv - uMouse;
      float dist = length(d);
      uv += normalize(d + 1e-4) * uHover * 0.018 * exp(-dist * 7.0) * sin(dist * 42.0 - uTime * 7.0);
      uv = clamp(uv, 0.0, 1.0);
      float split = 0.007 * uGlitch + uHover * 0.006 * exp(-dist * 5.0);
      vec3 col;
      col.r = texture2D(uMap, uv + vec2(split, 0.0)).r;
      col.g = texture2D(uMap, uv).g;
      col.b = texture2D(uMap, uv - vec2(split, 0.0)).b;
      // Faint holographic tint only (no glow), plus fine scanlines.
      vec3 holo = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + uv.x * 0.6 + uv.y * 0.4 + uSheen * 0.35));
      float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
      col += holo * 0.06 * fres;
      col *= 0.95 + 0.05 * sin(uv.y * 820.0 + uTime * 3.0);
      col *= uDim;
      // Keep the video under the bloom threshold so it never glows.
      col = min(col, vec3(0.88));
      gl_FragColor = vec4(col, uAlpha * cornerA);
    }`;

  const texLoader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const CW = 1.5, CH = 2.667;                     // 9:16, same shape as the videos
  const cardGeo = new THREE.PlaneGeometry(CW, CH);
  let loaded = 0;
  const onTex = () => { loaded++; UI.loadProgress(loaded / N); if (loaded >= N) UI.loadDone(); };

  // One muted, looping video per card. The file has no sound track at all; muted is set as well
  // because phones only autoplay silent videos. Until a video is playing, its first frame (jpg) shows.
  const vids = ACTIVITIES.map((a) => {
    const v = document.createElement("video");
    v.muted = true; v.defaultMuted = true; v.setAttribute("muted", "");
    v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
    v.loop = true; v.preload = "metadata";
    v.src = "assets/vid-" + a.id + ".mp4";
    return v;
  });

  const cards = ACTIVITIES.map((a, i) => {
    const tex = texLoader.load("assets/vid-" + a.id + ".jpg", onTex, undefined, onTex);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tex }, uTime: { value: 0 }, uGlitch: { value: 0 }, uOpacity: { value: 0 },
        uHover: { value: 0 }, uSheen: { value: i }, uDim: { value: 1 }, uAlpha: { value: 0.4 }, uMouse: { value: new THREE.Vector2(0.5, 0.5) }, uPlain: { value: 0 },
      },
      vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, transparent: true,
    });
    const m = new THREE.Mesh(cardGeo, mat);
    m.userData = { i: i, glitch: 0, hover: 0, playing: false, alpha: 0.4 };
    m.visible = false;
    scene.add(m);
    // Swap the still frame for the live video the first time it actually plays.
    vids[i].addEventListener("playing", () => {
      if (mat.uniforms.uMap.value.isVideoTexture) return;
      const vt = new THREE.VideoTexture(vids[i]);
      vt.colorSpace = THREE.SRGBColorSpace;
      mat.uniforms.uMap.value = vt;
    });
    return m;
  });
  function setPlaying(i, on) {
    const ud = cards[i].userData;
    if (ud.playing === on) return;
    ud.playing = on;
    if (on) { const p = vids[i].play(); if (p && p.catch) p.catch(() => { ud.playing = false; }); }
    else vids[i].pause();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) cards.forEach((c, i) => setPlaying(i, false));
  });
  UI.onActive = (i) => { if (!reduce && cards[i]) cards[i].userData.glitch = 1; };

  /* ---------- Parent Pass reels ----------
     The 5 answer reels orbit the rope the other way round. The front one plays (muted until the
     visitor turns sound on in the info box, or taps the reel). */
  const NR = 5, PP = UI.pp;
  const rVids = [1, 2, 3, 4, 5].map((n) => {
    const v = document.createElement("video");
    v.muted = true; v.defaultMuted = true; v.setAttribute("muted", "");
    v.playsInline = true; v.setAttribute("playsinline", ""); v.setAttribute("webkit-playsinline", "");
    v.loop = true; v.preload = "none";
    v.src = "assets/parent/q" + n + ".mp4?v=2";
    return v;
  });
  // The reels live in their own scene, drawn after the glow and colour grading so they show the
  // video exactly as filmed (no tone mapping, bloom, fog or tint).
  const reelScene = new THREE.Scene();
  const depthOnly = new THREE.MeshBasicMaterial({ colorWrite: false });
  const reels = rVids.map((v, i) => {
    const tex = texLoader.load("assets/parent/q" + (i + 1) + ".jpg?v=2");
    tex.colorSpace = THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    const mat = new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: tex }, uTime: { value: 0 }, uGlitch: { value: 0 }, uOpacity: { value: 0 }, uPlain: { value: 1 },
        uHover: { value: 0 }, uSheen: { value: i }, uDim: { value: 1 }, uAlpha: { value: 0.4 }, uMouse: { value: new THREE.Vector2(0.5, 0.5) },
      },
      vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, transparent: true,
    });
    const m = new THREE.Mesh(cardGeo, mat);
    m.userData = { i: i, glitch: 0, hover: 0, live: false, alpha: 0.4 };
    m.visible = false;
    reelScene.add(m);
    v.addEventListener("playing", () => {
      if (mat.uniforms.uMap.value.isVideoTexture) return;
      const vt = new THREE.VideoTexture(v);
      vt.colorSpace = THREE.NoColorSpace;
      mat.uniforms.uMap.value = vt;
    });
    return m;
  });
  // Start downloading a reel before it reaches the front, so it plays straight away.
  function warmReel(i) {
    const v = rVids[i];
    if (!v || v.dataset.warm) return;
    v.dataset.warm = "1"; v.preload = "auto";
    if (v.readyState === 0) v.load();
  }
  function setReelLive(i, on) {
    const ud = reels[i].userData, v = rVids[i];
    if (ud.live === on) return;
    ud.live = on;
    if (on) {
      ud.glitch = reduce ? 0 : 1;
      try { v.currentTime = 0; } catch (e) {}
      v.muted = !PP.sound;
      const p = v.play();
      if (p && p.catch) p.catch(() => { v.muted = true; v.play().catch(() => { ud.live = false; }); });
    } else v.pause();
  }
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) reels.forEach((r, i) => setReelLive(i, false));
  });
  // Opened from a shared link (?pp=N#parent-pass): jump to that reel once the section has its full length.
  if (PP.pick > 0 && location.hash === "#parent-pass") {
    setTimeout(() => window.scrollTo(0, passSec.offsetTop + PP.pick * 0.75 * window.innerHeight), 700);
  }

  /* ---------- Floating embers ---------- */
  const P = mobile ? 260 : 650;
  const pPos = new Float32Array(P * 3), pSpd = new Float32Array(P);
  for (let i = 0; i < P; i++) {
    const a = Math.random() * TAU, r = 1.5 + Math.random() * 9;
    pPos[i * 3] = Math.cos(a) * r; pPos[i * 3 + 1] = (Math.random() - 0.5) * 18; pPos[i * 3 + 2] = Math.sin(a) * r - 1;
    pSpd[i] = 0.1 + Math.random() * 0.35;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const dot = document.createElement("canvas"); dot.width = dot.height = 32;
  const dctx = dot.getContext("2d");
  const grd = dctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, "rgba(255,200,140,1)"); grd.addColorStop(1, "rgba(255,120,60,0)");
  dctx.fillStyle = grd; dctx.fillRect(0, 0, 32, 32);
  const embers = new THREE.Points(pGeo, new THREE.PointsMaterial({
    size: 0.06, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.9,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  scene.add(embers);

  /* ---------- Glow (bloom) ---------- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), mobile ? 0.28 : 0.38, 0.5, 0.93);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize(w, h);
    glitchMat.uniforms.uScale.value = renderer.domElement.height / 80;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  /* ---------- Pointer: parallax, card hover ripple, tap to open ---------- */
  const pointer = new THREE.Vector2();
  let pointerActive = false;
  window.addEventListener("pointermove", (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    pointerActive = true;
  }, { passive: true });
  const raycaster = new THREE.Raycaster();
  function hit(x, y, list) {
    raycaster.setFromCamera(new THREE.Vector2(x, y), camera);
    const hits = raycaster.intersectObjects((list || cards).filter((c) => c.visible), false);
    return hits.length ? hits[0] : null;
  }
  document.addEventListener("click", (e) => {
    if (e.target.closest("a, button, .glass, .info, .phone, .menu, .chip, .pp-info, .pp-head, .pp-foot")) return;
    const nx = (e.clientX / window.innerWidth) * 2 - 1, ny = -(e.clientY / window.innerHeight) * 2 + 1;
    // Parent Pass: tapping the playing reel turns its sound on / off
    const rh = hit(nx, ny, reels);
    if (rh && rh.object.userData.live) { PP.toggleSound(); return; }
    const h = hit(nx, ny);
    if (!h || h.object.material.uniforms.uOpacity.value < 0.5) return;
    const a = ACTIVITIES[h.object.userData.i];
    track("hype_open_" + a.id + "_card");
    zoomInto(h.object.userData.i);
  });

  /* ---------- Zoom into a card, then its hype page loads in ---------- */
  let zoom = null;
  const zFromP = new THREE.Vector3(), zFromL = new THREE.Vector3(), zCard = new THREE.Vector3(), zDir = new THREE.Vector3(), zTo = new THREE.Vector3();
  function zoomInto(i) {
    if (zoom) return;
    const a = ACTIVITIES[i], url = hypeUrl(a);
    if (reduce) { window.location.href = url; return; }
    zoom = { i: i, t0: performance.now(), url: url, gone: false };
    zFromP.copy(camera.position); zFromL.copy(camLook);
    setPlaying(i, true);
    document.body.classList.add("zooming");
    try { sessionStorage.setItem("zoomIn", a.id); } catch (e) {}
  }
  // The "TAP TO SEE IT" link in the info box does the same zoom.
  document.addEventListener("click", (e) => {
    const l = e.target.closest && e.target.closest("#capLink");
    if (!l || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault();
    zoomInto(UI.getActive());
  });
  // Back button (page restored from cache): undo the zoom.
  window.addEventListener("pageshow", (e) => {
    if (!e.persisted || !zoom) return;
    zoom = null; document.body.classList.remove("zooming");
  });

  /* ---------- Animation loop ---------- */
  const camPos = new THREE.Vector3(0, 0.4, 6.5), camLook = new THREE.Vector3(0, 0.3, 0);
  const tP = new THREE.Vector3(), tL = new THREE.Vector3();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  let ring = 0, spin = 0, time = 0, settled = 0, spread = 1, last = performance.now();
  let ring2 = 0, settled2 = 0, audible = false;
  const cRed = { key: new THREE.Color(0xff5a2a), gold: new THREE.Color(0xffb83a), rim: new THREE.Color(0x9a5bff), bg: new THREE.Color(0x0b0a10) };
  const cGrn = { key: new THREE.Color(0x2aff8a), gold: new THREE.Color(0xa8ff5a), rim: new THREE.Color(0x1fc9b0), bg: new THREE.Color(0x07110c) };
  const white = new THREE.Color(1, 1, 1), mint = new THREE.Color(0.45, 1, 0.65);
  const anchor = new THREE.Vector3();

  // Auto quality: average the frame time over ~2 s; if it is slow, drop the sharpness a step (down to 0.75x).
  let qSum = 0, qN = 0, qWarm = 0;
  function autoQuality(ms) {
    if (ms > 200) return;                                  // tab was hidden / paused: ignore
    qWarm += ms; if (qWarm < 3000) return;                 // let the page settle first
    qSum += ms; qN++;
    if (qSum < 2000) return;
    const avg = qSum / qN; qSum = 0; qN = 0;
    if (avg > 21 && pixelRatio > 0.75) {
      pixelRatio = Math.max(0.75, pixelRatio - 0.25);
      renderer.setPixelRatio(pixelRatio);
      resize();
    }
  }

  function frame(now) {
    autoQuality(now - last);
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    // Phone layout (box above the card) only when the screen is narrow AND tall enough;
    // a phone held sideways is short, so it gets the side-by-side layout.
    const narrow = window.innerWidth < 900 && window.innerHeight >= 500;

    const heroT = UI.enterProgress(orbitSec);
    const orbitP = UI.orbitProgress();
    const passT = smooth(UI.enterProgress(passSec));
    const bookT = smooth(UI.enterProgress(bookSec));
    const active = UI.getActive();

    // Parent Pass's liquid: how far it has risen (0..1), and where its surface is, for the green rope.
    const fl = UI.fluid || { t: 0, A: 0, base: 0, time: 0 }, flT = fl.t, gG = smooth(flT);
    ropeU.uFl.value.set(fl.A, fl.base, fl.time, flT <= 0 ? 0 : (flT >= 1 ? 2 : 1));
    ropeU.uRes.value.set(window.innerWidth, window.innerHeight, renderer.getPixelRatio());
    key.color.lerpColors(cRed.key, cGrn.key, gG); gold.color.lerpColors(cRed.gold, cGrn.gold, gG); rim.color.lerpColors(cRed.rim, cGrn.rim, gG);
    scene.background.lerpColors(cRed.bg, cGrn.bg, gG); scene.fog.color.copy(scene.background);
    hazeMat.color.lerpColors(white, mint, gG); embers.material.color.lerpColors(white, mint, gG);
    glitchMat.uniforms.uG.value = gG;

    // Column: constant slow spin + scroll-driven turn, and it slides up as you scroll (feels endless).
    // From Parent Pass on, it turns the other way.
    spin += (reduce ? 0 : 0.22) * (1 - 2 * gG) * dt;
    const sPass = passSec.offsetTop - window.innerHeight, sy = window.scrollY;
    column.rotation.y = spin + (sy < sPass ? sy : 2 * sPass - sy) * 0.0016;
    column.position.y = window.scrollY * 0.0019;
    // The split into Book now: the rope glitches out (flickers, jumps sideways, splits colour) and is gone by the end.
    const sT = UI.splitT || 0, cv = renderer.domElement;
    if (sT > 0.01 && !reduce) {
      const g = Math.min(1, sT * 1.3);
      column.visible = sT < 0.96 && Math.random() > g * 0.5;
      column.position.x = (Math.random() - 0.5) * g * 1.1;
      column.scale.set(1 + (Math.random() - 0.5) * g * 0.6, 1 + (Math.random() - 0.5) * g * 0.2, 1);
      if (Math.random() < 0.35 + g * 0.4) {
        const o = (Math.random() * 10 + 2) * g;
        cv.style.filter = "drop-shadow(" + -o + "px 0 0 rgba(0,229,255,.7)) drop-shadow(" + o + "px 0 0 rgba(255,31,75,.7))";
        cv.style.clipPath = "inset(" + (Math.random() * 60) + "% 0 " + (Math.random() * 30) + "% 0)";
      } else { cv.style.filter = ""; cv.style.clipPath = ""; }
    } else if (column.position.x !== 0 || !column.visible || cv.style.filter) {
      column.visible = sT < 0.96; column.position.x = 0; column.scale.set(1, 1, 1); cv.style.filter = ""; cv.style.clipPath = "";
    }

    // Camera: close on the rope → orbit view → rope moves aside for Parent Pass → wide for Book now.
    const mz = narrow ? 3.6 : 0;
    const inOrbit = smooth(clamp(heroT * 1.15, 0, 1));
    tP.set(narrow ? 0 : 0.6, 0.4, 6.2 + mz * 0.6);
    tL.set(narrow ? 0 : 0.6, 0.3, 0);
    tP.lerp(V(0, 0.3, 9.5 + mz), inOrbit);
    tL.lerp(V(0, narrow ? 1.1 : 0.1, 0), inOrbit);   // phones: cards sit lower, leaving room for the info box above
    tP.lerp(V(0, 0, 13 + mz), bookT);
    tL.lerp(V(0, 0.6, 0), bookT);
    if (pointerActive && !narrow && !reduce) { tP.x += pointer.x * 0.45; tP.y += pointer.y * 0.3; }
    const k = reduce ? 1 : 1 - Math.pow(0.02, dt);
    camPos.lerp(tP, k); camLook.lerp(tL, k);
    camera.position.copy(camPos);
    camera.lookAt(camLook);
    if (zoom) {
      // Fly the camera into the clicked card until its video fills the screen, then open the page.
      const c = cards[zoom.i];
      const zt = clamp((now - zoom.t0) / 1100, 0, 1), ze = zt < 0.5 ? 4 * zt * zt * zt : 1 - Math.pow(-2 * zt + 2, 3) / 2;
      c.updateMatrixWorld(); c.getWorldPosition(zCard); c.getWorldDirection(zDir);
      zTo.copy(zCard).addScaledVector(zDir, 0.9 * c.scale.x);
      camera.position.lerpVectors(zFromP, zTo, ze);
      camLook.lerpVectors(zFromL, zCard, Math.min(1, ze * 1.6));
      camera.lookAt(camLook);
      if (zt >= 1 && !zoom.gone) { zoom.gone = true; window.location.href = zoom.url; }
    }

    // Cards orbit the column; each comes to the front in turn and "parks" there for a while of scrolling
    // (so the info box has time to show), then slides on to the next.
    const x = orbitP * (N - 1), base = Math.floor(x), f = x - base;
    const step = base + smooth(clamp((f - 0.3) / 0.4, 0, 1));
    ring = lerp(ring, -step * (TAU / N), reduce ? 1 : 1 - Math.pow(0.0015, dt));
    const pop = clamp((heroT - 0.45) / 0.55, 0, 1);
    const exit = clamp(passT * 1.5, 0, 1);
    const R = narrow ? 2.7 : 3.4;
    // Spiral staircase: every card sits one level below the one before it, and as you scroll the
    // spiral turns and climbs, so the next card rises up into the front spot.
    const DY = narrow ? 0.95 : 1.25;
    const turned = -ring / (TAU / N);                // how far the spiral has turned, in cards
    let frontHit = null;
    if (pointerActive && !narrow) frontHit = hit(pointer.x, pointer.y);
    for (let i = 0; i < N; i++) {
      const c = cards[i], u = c.material.uniforms, ud = c.userData;
      const stag = clamp(pop * 1.7 - i * 0.14, 0, 1);
      const a = i * (TAU / N) + ring;
      const front = (Math.cos(a) + 1) / 2;
      const bob = reduce ? 0 : Math.sin(time * 0.8 + i * 1.9) * 0.07;
      const lvl = -(i - turned) * DY;                // front card at 0, earlier ones above, later ones below
      c.position.set(Math.sin(a) * (R + exit * 3), lvl + bob - (1 - stag) * 1.5 + exit * 1.5, Math.cos(a) * (R + exit * 3));
      c.lookAt(camera.position);
      c.rotateY(Math.atan2(Math.sin(a), Math.cos(a)) * 0.55);   // side cards angle round the spiral instead of facing you flat
      const sc = stag <= 0 ? 0 : easeOutBack(stag) * (0.78 + 0.32 * Math.pow(front, 3));
      c.scale.setScalar(Math.max(sc, 0.0001));
      // Glitch decays; the front card gets a small random glitch now and then.
      ud.glitch = Math.max(0, ud.glitch - dt * 2.2);
      if (!reduce && i === active && Math.random() < 0.004) ud.glitch = Math.max(ud.glitch, 0.35);
      // Hover ripple only on the front card under the mouse.
      const hovering = frontHit && frontHit.object === c && i === active;
      ud.hover = lerp(ud.hover, hovering && !reduce ? 1 : 0, 1 - Math.pow(0.01, dt));
      if (hovering) u.uMouse.value.copy(frontHit.uv);
      u.uTime.value = time;
      u.uGlitch.value = reduce ? 0 : ud.glitch;
      u.uHover.value = ud.hover;
      u.uSheen.value = a;
      u.uDim.value = 0.55 + 0.45 * front;
      u.uOpacity.value = stag * (1 - exit);
      c.visible = stag > 0.001 && exit < 0.999;
      // Only the card at the front plays its video; the rest wait on a still frame.
      const live = c.visible && i === active && front > 0.85 && exit < 0.5;
      setPlaying(i, live || !!(zoom && zoom.i === i));
      // Playing card: solid. Waiting cards: see-through glass.
      const zoomed = zoom && zoom.i === i;
      ud.alpha = lerp(ud.alpha, live || zoomed ? 1 : 0.32, reduce ? 1 : 1 - Math.pow(0.004, dt));
      u.uAlpha.value = ud.alpha;
      c.renderOrder = live || zoomed ? 2 : 1;
    }

    // Info box: pops (with a glitch) only once the active card has slid into the middle and stopped.
    const ac = cards[active];
    const acFront = (Math.cos(active * (TAU / N) + ring) + 1) / 2;
    const parked = inOrbit > 0.97 && exit < 0.02 && ac.material.uniforms.uOpacity.value > 0.98 && acFront > 0.993;
    settled = parked ? settled + dt : 0;
    UI.infoShow(settled > 0.12, active);
    if (settled > 0.12) {
      // Anchor: right edge of the card on wide screens, top centre on phones.
      ac.updateMatrixWorld();
      anchor.set(narrow ? 0 : CW / 2 - 0.12, narrow ? CH / 2 : CH * 0.22, 0);
      ac.localToWorld(anchor).project(camera);
      UI.infoPlace((anchor.x + 1) / 2 * window.innerWidth, (1 - anchor.y) / 2 * window.innerHeight, narrow);
    }
    if (!narrow) document.body.style.cursor = frontHit && frontHit.object.material.uniforms.uOpacity.value > 0.5 ? "pointer" : "";

    // Parent Pass reels: same spiral staircase as the adventure cards, but turning the other way
    // (the next reel comes down from above into the front spot).
    const pp = UI.passProgress();
    const x2 = pp * (NR - 1), b2 = Math.floor(x2), f2 = x2 - b2;
    const step2 = b2 + smooth(clamp((f2 - 0.3) / 0.4, 0, 1));
    ring2 = lerp(ring2, step2 * (TAU / NR), reduce ? 1 : 1 - Math.pow(0.0015, dt));
    const ppActive = clamp(Math.round(x2), 0, NR - 1);
    if (flT > 0) { warmReel(ppActive); if (flT > 0.6) warmReel(ppActive + 1); }
    const pop2 = clamp((flT - 0.5) / 0.5, 0, 1), exit2 = clamp(bookT * 1.5, 0, 1);
    const turned2 = ring2 / (TAU / NR);
    let reelHit = null;
    if (pointerActive && !narrow && pop2 > 0) reelHit = hit(pointer.x, pointer.y, reels);
    let anyAudible = false;
    for (let i = 0; i < NR; i++) {
      const c = reels[i], u = c.material.uniforms, ud = c.userData;
      const stag = clamp(pop2 * 1.7 - i * 0.14, 0, 1);
      const a = -i * (TAU / NR) + ring2;
      const front = (Math.cos(a) + 1) / 2;
      const bob = reduce ? 0 : Math.sin(time * 0.8 + i * 1.7 + 1) * 0.07;
      const lvl = (i - turned2) * DY;
      c.position.set(Math.sin(a) * (R + exit2 * 3), lvl + bob - (1 - stag) * 1.5 + exit2 * 1.5, Math.cos(a) * (R + exit2 * 3));
      c.lookAt(camera.position);
      c.rotateY(Math.atan2(Math.sin(a), Math.cos(a)) * 0.55);
      const sc = stag <= 0 ? 0 : easeOutBack(stag) * (0.78 + 0.32 * Math.pow(front, 3));
      c.scale.setScalar(Math.max(sc, 0.0001));
      ud.glitch = Math.max(0, ud.glitch - dt * 2.2);
      if (!reduce && i === ppActive && Math.random() < 0.004) ud.glitch = Math.max(ud.glitch, 0.35);
      const hovering = reelHit && reelHit.object === c && ud.live;
      ud.hover = lerp(ud.hover, hovering && !reduce ? 1 : 0, 1 - Math.pow(0.01, dt));
      if (hovering) u.uMouse.value.copy(reelHit.uv);
      u.uTime.value = time; u.uGlitch.value = reduce ? 0 : ud.glitch; u.uHover.value = ud.hover;
      u.uSheen.value = a; u.uDim.value = 0.55 + 0.45 * front;
      u.uOpacity.value = stag * (1 - exit2);
      c.visible = stag > 0.001 && exit2 < 0.999;
      const live = c.visible && i === ppActive && front > 0.85 && exit2 < 0.5 && flT > 0.9;
      setReelLive(i, live);
      if (live) { rVids[i].muted = !PP.sound; if (PP.sound && !rVids[i].paused) anyAudible = true; }
      ud.alpha = lerp(ud.alpha, live ? 1 : 0.32, reduce ? 1 : 1 - Math.pow(0.004, dt));
      u.uAlpha.value = ud.alpha;
      c.renderOrder = live ? 2 : 1;
    }
    if (anyAudible !== audible) { audible = anyAudible; PP.audio(audible); }
    // Info box for the front reel: question, Bucketlistt line, sound + send buttons.
    const rc = reels[ppActive];
    const rcFront = (Math.cos(-ppActive * (TAU / NR) + ring2) + 1) / 2;
    const parked2 = flT >= 0.99 && exit2 < 0.02 && rc.material.uniforms.uOpacity.value > 0.98 && rcFront > 0.993;
    settled2 = parked2 ? settled2 + dt : 0;
    PP.infoShow(settled2 > 0.12, ppActive);
    if (settled2 > 0.12) {
      rc.updateMatrixWorld();
      anchor.set(narrow ? 0 : CW / 2 - 0.12, narrow ? CH / 2 : CH * 0.1, 0);
      rc.localToWorld(anchor).project(camera);
      PP.infoPlace((anchor.x + 1) / 2 * window.innerWidth, (1 - anchor.y) / 2 * window.innerHeight, narrow);
    }
    if (!narrow && reelHit && reelHit.object.userData.live) document.body.style.cursor = "pointer";

    // Embers drift upward.
    if (!reduce) {
      const arr = pGeo.attributes.position.array;
      for (let i = 0; i < P; i++) {
        arr[i * 3 + 1] += pSpd[i] * dt;
        if (arr[i * 3 + 1] > 9) arr[i * 3 + 1] = -9;
      }
      pGeo.attributes.position.needsUpdate = true;
    }

    glitchMat.uniforms.uTime.value = time;
    glitchMat.uniforms.uBurst.value = UI.burstAt ? Math.exp(-(now - UI.burstAt) / 450) : 0;
    ropeU.uTime.value = time;
    // Fray open at the top of the page and again at Book now; tight braid in between.
    const spreadT = Math.max(1 - smooth(clamp(heroT * 1.35, 0, 1)), bookT);
    spread = reduce ? spreadT : lerp(spread, spreadT, 1 - Math.pow(0.05, dt));
    ropeU.uSpread.value = spread;
    for (const g of clips) g.scale.setScalar(Math.max(0.0001, smooth(clamp((1 - spread) * 1.4 - g.userData.lag, 0, 1))));
    hazeMat.opacity = 0.22 + 0.25 * spread + 0.06 * Math.sin(time * 1.3);
    // Book now's scene covers the whole screen once it has landed: no need to draw the 3D behind it.
    if ((UI.splitT || 0) < 0.999) {
      composer.render();
      if (reels.some((c) => c.visible)) {
        // Rope depth first (so reels behind the rope are hidden by it), then the reels on top.
        renderer.autoClear = false;
        renderer.clearDepth();
        const bg = scene.background; scene.background = null; scene.overrideMaterial = depthOnly; camera.layers.set(1);
        renderer.render(scene, camera);
        scene.background = bg; scene.overrideMaterial = null; camera.layers.set(0);
        renderer.render(reelScene, camera);
        renderer.autoClear = true;
      }
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
