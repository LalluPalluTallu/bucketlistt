// paragliding.js: hype page for paragliding (same build as the bungee page).
// The homepage rope hangs behind the page. At the top a landscape paragliding video loops until you scroll;
// then the playing video gets sucked into the rope, the rope braids tight and flashes, and the facts
// glitch in as the camera travels down the rope. Then Guess the Damage (plays wow.mp3), 4 floating
// videos, and Book now.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/* ---------- Facts (each checked against its source page) ---------- */
const FACTS = [
  { h: "TAKE-OFF AT 7,000 FEET", t: "The Mussoorie flights launch from 6,700 to 7,000 ft, and it's a tandem, so a certified pilot does the flying.", src: "https://www.bucketlistt.com/mussoorie/paragliding-with-skywing-adventure/paragliding-short-fly-1-3-mins", by: "bucketlistt" },
  { h: "NAMED AFTER A FRENCH SLOPE", t: "In 1978 three friends ran off a slope in Mieussy, France. The sport got its first name, parapente: \"pente\" is French for slope.", src: "https://en.wikipedia.org/wiki/Paragliding", by: "Wikipedia" },
  { h: "609.9 KM. ONE FLIGHT.", t: "The world record for free distance: Sebastien Kayrouz flew a paraglider 609.9 km across Texas in 2021, with no engine.", src: "https://en.wikipedia.org/wiki/Paragliding", by: "Wikipedia" },
];

const $ = (s) => document.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
const track = (n) => { try { window.track && window.track(n); } catch (e) {} };
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---------- Facts DOM ---------- */
const factsEl = $("#facts");
const factEls = FACTS.map((f, i) => {
  const d = document.createElement("div");
  d.className = "fact " + (i % 2 === 0 ? "r" : "l");
  const n = String(i + 1).padStart(2, "0");
  d.innerHTML = '<span class="f-num" aria-hidden="true">' + n + '</span>' +
    '<p class="fn mono">FACT ' + n + ' / ' + String(FACTS.length).padStart(2, "0") + '</p>' +
    '<h3 class="fh"></h3><p class="ft"></p><a target="_blank" rel="noopener"></a>' +
    '<i class="streak" style="--t:18%"></i><i class="streak" style="--t:52%;--d:.05s"></i><i class="streak" style="--t:84%;--d:.1s"></i>';
  const h = d.querySelector("h3"); h.textContent = f.h; h.dataset.text = f.h;
  d.querySelector(".ft").textContent = f.t;
  const a = d.querySelector("a"); a.href = f.src; a.textContent = "Source: " + f.by + " ↗";
  factsEl.appendChild(d);
  return d;
});
// Sources list in the footer
const srcSpan = $("#factSources");
[...new Map(FACTS.map((f) => [f.src, f.by])).entries()].forEach(([href, by]) => {
  const a = document.createElement("a"); a.href = href; a.target = "_blank"; a.rel = "noopener"; a.textContent = by;
  srcSpan.appendChild(a);
});
let activeFact = -1;
function showFact(i) {
  if (i === activeFact) return;
  if (activeFact >= 0) {
    const old = factEls[activeFact];
    old.classList.remove("on"); old.classList.add("out");
    setTimeout(() => old.classList.remove("out"), 360);
  }
  activeFact = i;
  if (i >= 0) { const el = factEls[i]; el.classList.remove("out"); void el.offsetWidth; el.classList.add("on"); track("fact_" + (i + 1) + "_paragliding"); }
}

/* ---------- Guess the Damage ---------- */
const act = (typeof ACTIVITIES !== "undefined" && ACTIVITIES.find((a) => a.id === "paragliding")) || {};
const PRICE = act.priceFrom || 1500;
const fmt = (n) => "₹" + n.toLocaleString("en-IN");
const wow = new Audio("assets/bungee/wow.mp3"); wow.preload = "auto";
const guess = $("#guess"), guessVal = $("#guessVal");
guess.addEventListener("input", () => { guessVal.textContent = fmt(+guess.value); });
$("#revealBtn").addEventListener("click", () => {
  const g = +guess.value, diff = g - PRICE, box = $("#reveal");
  let msg;
  if (Math.abs(diff) <= 250) msg = "Bang on! 🎯 You were within ₹250.";
  else if (diff > 0) msg = "You guessed " + fmt(diff) + " too high. It's cheaper than you thought 🎉";
  else msg = "You guessed " + fmt(-diff) + " too low. Still worth every rupee 😅";
  $("#revealDiff").textContent = msg;
  box.querySelector(".reveal-price strong").textContent = fmt(PRICE);
  box.querySelector(".reveal-dep").textContent = "Book your slot by paying 10% now (" + fmt(Math.round(PRICE * 0.1)) + "), the rest on arrival.";
  box.hidden = false; box.style.animation = "none"; void box.offsetWidth; box.style.animation = "";
  try { wow.currentTime = 0; wow.play().catch(() => {}); } catch (e) {}
  track("guess_reveal_paragliding");
});

/* ---------- Share ---------- */
$("#shareBtn").addEventListener("click", async () => {
  const base = (typeof SITE_URL === "string") ? SITE_URL : location.origin + location.pathname.replace(/[^/]*$/, "");
  const url = base + "paragliding.html?ref=share";
  const text = "Paragliding over Mussoorie at 7,000 ft? 🪂 Scroll this and tell me you're not in 👇";
  if (navigator.share) { try { await navigator.share({ title: "Paragliding in Mussoorie", text, url }); track("share_native_paragliding"); return; } catch (e) { return; } }
  window.open("https://wa.me/?text=" + encodeURIComponent(text + " " + url), "_blank", "noopener");
  track("share_whatsapp_paragliding");
});

/* =================================================================== */
/*          REAL JUMPS: 4 floating videos, liquid feel, unmute          */
/* =================================================================== */
const reels = [...document.querySelectorAll(".reel")].map((fig) => ({ fig, blob: fig.querySelector(".reel-blob"), v: fig.querySelector("video"), btn: fig.querySelector(".unmute") }));
function setSound(r, on) {
  r.v.muted = !on; r.btn.setAttribute("aria-pressed", on); r.btn.textContent = on ? "🔊 MUTE" : "🔇 UNMUTE";
}
reels.forEach((r, i) => {
  r.btn.addEventListener("click", () => {
    const on = r.v.muted;                                  // tap = turn this one's sound on (or off)
    reels.forEach((o) => { if (o !== r) setSound(o, false); });
    setSound(r, on);
    if (on) { r.v.volume = 1; r.v.play().catch(() => {}); track("reel_unmute_" + (i + 1) + "_paragliding"); }
  });
  // Mouse tilt: the blob leans towards the cursor
  r.blob.addEventListener("pointermove", (e) => {
    const b = r.blob.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - .5, y = (e.clientY - b.top) / b.height - .5;
    r.blob.style.setProperty("--ry", (x * 14).toFixed(2) + "deg"); r.blob.style.setProperty("--rx", (-y * 10).toFixed(2) + "deg");
  });
  r.blob.addEventListener("pointerleave", () => { r.blob.style.setProperty("--ry", "0deg"); r.blob.style.setProperty("--rx", "0deg"); });
});
// Only play the ones on screen
const reelIO = new IntersectionObserver((es) => es.forEach((e) => {
  const v = e.target.querySelector("video");
  if (e.isIntersecting) { v.preload = "auto"; v.play().catch(() => {}); } else v.pause();
}), { threshold: .35 });
reels.forEach((r) => reelIO.observe(r.fig));
// "Jelly": the blobs skew and stretch with scroll speed, then wobble back (CSS transition does the spring)
(() => {
  if (reduceMotion) return;
  let lastY = window.scrollY, lastT = performance.now(), vel = 0, raf = 0;
  function tick(now) {
    const dt = Math.max(16, now - lastT), y = window.scrollY;
    vel = lerp(vel, (y - lastY) / dt * 16, .35); lastY = y; lastT = now;
    reels.forEach((r, i) => {
      const k = vel * (1 + i * .12);
      r.blob.style.setProperty("--sk", clamp(k * .06, -7, 7).toFixed(2) + "deg");
      r.blob.style.setProperty("--sy", (1 + Math.min(Math.abs(k) * .0025, .07)).toFixed(3));
    });
    raf = Math.abs(vel) > .05 ? requestAnimationFrame(tick) : 0;
    if (!raf) reels.forEach((r) => { r.blob.style.setProperty("--sk", "0deg"); r.blob.style.setProperty("--sy", "1"); });
  }
  window.addEventListener("scroll", () => { if (!raf) { lastT = performance.now(); raf = requestAnimationFrame(tick); } }, { passive: true });
})();

/* ---------- Loader ---------- */
const loader = $("#loader"), pctEl = $("#loaderPct"), bar = $("#loaderBar");
function setLoad(f) { const p = Math.round(clamp(f) * 100); pctEl.textContent = p; bar.style.width = p + "%"; }
function hideLoader() { setLoad(1); loader.classList.add("gone"); setTimeout(() => loader.remove(), 700); }

/* ---------- No-3D fallback ---------- */
function fallback() {
  document.body.classList.add("no-3d");
  factEls.forEach((el) => el.classList.add("on"));
  hideLoader();
}

function webglOK() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; }
}
if (!webglOK()) fallback(); else init3D();

/* =================================================================== */
/*     3D: the homepage rope + a "living photo" that it swallows        */
/* =================================================================== */
function init3D() {
  const TAU = Math.PI * 2;
  const reduce = reduceMotion;
  const mobile = window.innerWidth < 900;
  const story = $("#story"), frameEl = $("#heroFrame"), cue = $("#scrollCue");

  const canvas = $("#scene");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: !mobile, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.8;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0a10);
  scene.fog = new THREE.FogExp2(0x0b0a10, 0.05);
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  const key = new THREE.PointLight(0xff5a2a, 22, 40); key.position.set(4, 3, 5); scene.add(key);
  const gold = new THREE.PointLight(0xffb83a, 14, 40); gold.position.set(-4, -2, 4); scene.add(gold);
  const rim = new THREE.PointLight(0x9a5bff, 18, 40); rim.position.set(0, 5, -6); scene.add(rim);

  /* ---------- The rope & carabiner column ---------- */
  const column = new THREE.Group();
  scene.add(column);
  const Y0 = -40, Y1 = 8, LEN = Y1 - Y0;       // long enough that its ends are never on screen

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
  const ropeU = { uTime: { value: 0 }, uSpread: { value: 1 }, uFlash: { value: 0 } };
  const ROPE_GLSL = /* glsl */`
    uniform float uTime, uSpread, uFlash;
    float rh(float n) { return fract(sin(n) * 43758.5453); }
    vec2 ctr(float y) { return vec2(0.55 * sin(y * 0.9) + 0.18 * sin(y * 2.1 + 1.3), 0.3 * sin(y * 0.37 + 2.1)); }
    // Light pulses travelling UP the rope: a bright head with a fading tail. Red, white or yellow.
    vec3 pulse(float y, float seed, float speed) {
      float ph = y * 0.22 - uTime * speed + seed * 7.31;
      float idx = floor(ph), f = fract(ph);
      float on = step(0.3, rh(idx * 1.7 + seed * 3.1));
      float k = rh(idx * 5.3 + seed);
      vec3 col = k < 0.34 ? vec3(1.0, 0.16, 0.08) : (k < 0.67 ? vec3(1.0, 0.96, 0.9) : vec3(1.0, 0.72, 0.08));
      return col * on * (pow(f, 14.0) * 2.6 + pow(f, 3.0) * 0.22);
    }`;

  // 1) Glass strands: see-through, bright only at the edges, with the pulses glowing inside.
  //    They fade away when the rope frays open (start & end of the page), leaving just fibres.
  const strandColors = [0xee3124, 0xf5b301, 0xfff4de];
  const SEGS = mobile ? 900 : 1800;
  for (let k = 0; k < 3; k++) {
    const tube = new THREE.TubeGeometry(new Helix(0.19, 1.1, (k * TAU) / 3), SEGS, 0.16, mobile ? 8 : 14, false);
    const mat = new THREE.ShaderMaterial({
      uniforms: Object.assign({ uCol: { value: new THREE.Color(strandColors[k]) }, uSeed: { value: k * 1.37 } }, ropeU),
      vertexShader: /* glsl */`
        varying vec3 vN, vV; varying float vY;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); vY = position.y;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: ROPE_GLSL + /* glsl */`
        uniform vec3 uCol; uniform float uSeed;
        varying vec3 vN, vV; varying float vY;
        void main() {
          float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.2);
          float hide = 1.0 - uSpread;
          vec3 glow = pulse(vY, uSeed, 0.5) + pulse(vY + 2.1, uSeed + 4.0, 0.38) * 0.6;
          vec3 col = uCol * (0.18 + fres * 0.9) + glow * 0.55 + vec3(1.0, 0.3, 0.15) * uFlash * 1.6;
          float a = (0.08 + fres * 0.5 + dot(glow, vec3(0.2))) * hide + uFlash * 0.5;
          if (a < 0.003) discard;
          gl_FragColor = vec4(col, clamp(a, 0.0, 1.0));
        }`,
      transparent: true, depthWrite: false,
    });
    column.add(new THREE.Mesh(tube, mat));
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
    fragmentShader: ROPE_GLSL + /* glsl */`
      varying float vY, vSeed; varying vec3 vCol;
      void main() {
        vec3 col = vCol * (0.14 - 0.05 * uSpread + uFlash * 0.9) + pulse(vY, vSeed, 0.42 + rh(vSeed) * 0.4) * (1.0 - 0.35 * uSpread);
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
    uniforms: { uTime: { value: 0 }, uScale: { value: 1 }, uBurst: { value: 0 } },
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
        gl_FragColor = vec4(col * 1.15, 0.85);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const glitchPts = new THREE.Points(gGeo, glitchMat);
  glitchPts.frustumCulled = false;
  if (GP) column.add(glitchPts);



  /* ---------- Hero video ---------- */
  // The landscape video plays (muted, looping) on a 3D plane fitted to #heroFrame, so it can bend and
  // get swallowed by the rope while it keeps playing.
  const vid = $("#heroVideo");
  const vtex = new THREE.VideoTexture(vid);
  vtex.colorSpace = THREE.SRGBColorSpace; vtex.minFilter = THREE.LinearFilter; vtex.generateMipmaps = false;
  const ZP = 1.6;                                            // video plane sits just in front of the rope
  const photoU = {
    tVid: { value: vtex }, uVA: { value: 16 / 9 }, uTime: { value: 0 }, uSuck: { value: 0 },
    uSize: { value: new THREE.Vector2(1, 1) }, uCenter: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2(1, 1) },
    uPar: { value: new THREE.Vector2() }, uZ: { value: ZP }, uRad: { value: 20 },
    uCon: { value: 1.3 }, uSat: { value: 1.18 }, uSharp: { value: 0.7 }, uGain: { value: 1.0 },
  };
  const photo = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, mobile ? 90 : 160, mobile ? 110 : 100), new THREE.ShaderMaterial({
    uniforms: photoU, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: /* glsl */`
      uniform vec2 uSize, uCenter; uniform float uSuck, uZ, uTime;
      varying vec2 vUv; varying float vK;
      void main() {
        vUv = uv;
        vec2 p = position.xy * uSize + uCenter;
        float d = clamp(abs(p.x) / (uSize.x * 0.5 + 1e-3), 0.0, 1.0);       // 0 at the rope … 1 at the far edge
        float dy = abs(uv.y - 0.5) * 2.0;
        float k = clamp(uSuck * 2.3 - d * 0.95 - dy * 0.35, 0.0, 1.0);
        k = k * k * (3.0 - 2.0 * k);
        float s = p.x < 0.0 ? -1.0 : 1.0;
        float r = mix(abs(p.x), 0.06, smoothstep(0.0, 0.55, k));
        float phi = k * (3.0 + d * 5.0) + p.y * 2.2 * k;                   // wraps round the rope like a ribbon
        vec3 q;
        q.x = s * r * cos(phi);
        q.z = mix(0.0, -uZ, k) + s * r * sin(phi) * 0.9;
        q.y = mix(p.y, p.y * 0.55 - 3.0 * k, k);                           // and gets pulled down into it
        vK = k;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tVid; uniform vec2 uPx, uPar; uniform float uTime, uSuck, uGain, uVA, uRad, uCon, uSat, uSharp;
      varying vec2 vUv; varying float vK;
      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float sdBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      void main() {
        float a = uPx.x / uPx.y;
        vec2 sc = a > uVA ? vec2(1.0, uVA / a) : vec2(a / uVA, 1.0);          // "cover" fit
        float zoom = 1.03 + 0.012 * sin(uTime * 0.2);
        vec2 uv = 0.5 + (vUv - 0.5) * sc / zoom + uPar * 0.008;
        // Grade: sharpen, then saturation and an S-curve for contrast, so the footage reads crisp and punchy
        vec2 tx = 1.0 / vec2(1920.0, 1080.0);
        vec3 c0 = texture2D(tVid, uv).rgb;
        vec3 bl = (texture2D(tVid, uv + vec2(tx.x, 0.0)).rgb + texture2D(tVid, uv - vec2(tx.x, 0.0)).rgb
                 + texture2D(tVid, uv + vec2(0.0, tx.y)).rgb + texture2D(tVid, uv - vec2(0.0, tx.y)).rgb) * 0.25;
        vec3 col = clamp(c0 + (c0 - bl) * uSharp, 0.0, 1.0);
        col = mix(vec3(dot(col, vec3(0.2126, 0.7152, 0.0722))), col, uSat);
        col = clamp((col - 0.5) * uCon + 0.5, 0.0, 1.0);
        col = mix(col, col * col * (3.0 - 2.0 * col), 0.45);
        col *= uGain;
        col *= mix(1.0, 0.85, smoothstep(0.55, 1.0, length((vUv - 0.5) * vec2(1.0, 1.15))));
        col += (h21(vUv * uPx + fract(uTime) * 100.0) - 0.5) * 0.015;
        col = mix(col, vec3(1.6, 0.32, 0.16), smoothstep(0.25, 0.85, vK));  // turns to hot light as it goes in
        // Living border: a hot gradient that flows round the frame, two bright comets chasing each other
        vec2 pp = (vUv - 0.5) * uPx;
        float sd = sdBox(pp, uPx * 0.5, uRad * (1.0 - uSuck));
        float ang = atan(pp.y * uPx.x / uPx.y, pp.x);
        float hue = fract(ang / 6.28318 + uTime * 0.09);
        vec3 bc = mix(vec3(1.0, 0.3, 0.03), vec3(1.0, 0.68, 0.12), smoothstep(0.0, 0.5, hue) - smoothstep(0.5, 1.0, hue));
        bc = mix(bc, vec3(1.0, 0.1, 0.36), smoothstep(0.62, 0.8, hue) * (1.0 - smoothstep(0.8, 0.98, hue)));
        float comet = pow(max(cos(ang - uTime * 1.1), 0.0), 40.0) + pow(max(cos(ang - uTime * 1.1 + 3.14159), 0.0), 40.0);
        float bw = 5.0 + 2.0 * sin(uTime * 2.0 + ang * 3.0);
        float ring = smoothstep(-bw - 1.0, -bw, sd);
        float pulse = 0.85 + 0.15 * sin(uTime * 3.0);
        col += bc * exp(sd / 16.0) * (0.1 + comet * 0.45) * (1.0 - ring);     // soft inner glow
        col = mix(col, bc * (0.85 + comet * 1.4) * pulse, ring);                 // the rim itself (bright, so it blooms)
        float alpha = 1.0 - smoothstep(-1.0, 1.0, sd);
        alpha *= 1.0 - smoothstep(0.7, 1.0, vK);
        if (alpha < 0.005) discard;
        gl_FragColor = vec4(col, alpha);
      }`,
  }));
  photo.position.z = ZP;
  photo.frustumCulled = false;
  photo.renderOrder = 5;
  scene.add(photo);

  /* ---------- Floating embers (as on the homepage) ---------- */
  const P = mobile ? 200 : 520;
  const pPos = new Float32Array(P * 3), pSpd = new Float32Array(P);
  for (let i = 0; i < P; i++) {
    const a = Math.random() * TAU, r = 1.5 + Math.random() * 9;
    pPos[i * 3] = Math.cos(a) * r; pPos[i * 3 + 1] = (Math.random() - 0.5) * 18; pPos[i * 3 + 2] = Math.sin(a) * r - 1;
    pSpd[i] = 0.1 + Math.random() * 0.35;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const dot = document.createElement("canvas"); dot.width = dot.height = 32;
  const dctx = dot.getContext("2d"), grd = dctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, "rgba(255,200,140,1)"); grd.addColorStop(1, "rgba(255,120,60,0)");
  dctx.fillStyle = grd; dctx.fillRect(0, 0, 32, 32);
  const embers = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.06, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(embers);

  /* ---------- Glow ---------- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), mobile ? 0.28 : 0.38, 0.5, 0.93);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  /* ---------- Layout: fit the photo plane exactly over #heroFrame ---------- */
  const CAM_Z = 9;
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h);
    glitchMat.uniforms.uScale.value = renderer.domElement.height / 80;
    camera.aspect = w / h; camera.updateProjectionMatrix();
    const r = frameEl.getBoundingClientRect(), st = $("#stage").getBoundingClientRect();   // frame position inside the (sticky) stage
    const upp = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * (CAM_Z - ZP) / h;   // world units per px
    const cxp = r.left + r.width / 2 - w / 2, cyp = (r.top - st.top) + r.height / 2 - h / 2;
    photoU.uSize.value.set(r.width * upp, r.height * upp);
    photoU.uCenter.value.set(cxp * upp, -cyp * upp);
    photoU.uPx.value.set(r.width, r.height);
  }
  window.addEventListener("resize", resize);

  /* ---------- Pointer parallax ---------- */
  const pointer = new THREE.Vector2(), par = new THREE.Vector2();
  window.addEventListener("pointermove", (e) => { pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1); }, { passive: true });

  /* ---------- Loop ---------- */
  const camPos = new THREE.Vector3(0, 0, CAM_Z), camLook = new THREE.Vector3();
  let time = 0, spin = 0, last = performance.now(), sp = 0, spread = 1, flash = 0, lastSuck = 0;
  const storyP = () => { const r = story.getBoundingClientRect(); return clamp(-r.top / (r.height - window.innerHeight)); };

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, 0.05); last = now;
    time += reduce ? 0 : dt;
    const target = storyP();
    sp = reduce ? target : lerp(sp, target, 1 - Math.pow(0.0015, dt));
    const p = sp;

    // 1) photo gets sucked into the rope (p .05 → .3)
    const suck = smooth(0.05, 0.3, p);
    photoU.uSuck.value = suck; photoU.uTime.value = time;
    photo.visible = suck < 0.999;
    par.lerp(pointer, 1 - Math.pow(0.05, dt)); photoU.uPar.value.copy(par);
    // rope flashes as it swallows the last of it
    if (suck > 0.85 && lastSuck <= 0.85) flash = 1;
    lastSuck = suck;
    flash = Math.max(0, flash - dt * 1.6);
    ropeU.uFlash.value = 0.55 * flash + 0.15 * smooth(0.12, 0.3, p) * (1 - smooth(0.3, 0.42, p));

    // rope: frayed fibres behind the photo, braiding tight as it swallows it
    spread = reduce ? 1 - suck : lerp(spread, 1 - smooth(0.08, 0.3, p), 1 - Math.pow(0.05, dt));
    ropeU.uSpread.value = spread;
    for (const g of clips) g.scale.setScalar(Math.max(0.0001, smooth(0, 1, clamp((1 - spread) * 1.4 - g.userData.lag, 0, 1))));
    hazeMat.opacity = 0.22 + 0.25 * spread + 0.06 * Math.sin(time * 1.3);

    spin += (reduce ? 0 : 0.22) * dt;
    column.rotation.y = spin + window.scrollY * 0.0016;

    // camera: still while the photo is up, then travels down the rope for the rest of the page
    const sr = story.getBoundingClientRect();
    const past = Math.max(0, -sr.top - 0.3 * (sr.height - window.innerHeight));
    const camY = -past / window.innerHeight * 1.5;
    const mx = mobile ? 0 : par.x * 0.35, my = mobile ? 0 : par.y * 0.2;
    camPos.set(mx * (1 - photo.visible * 0.7), camY + my * (1 - photo.visible * 0.7), CAM_Z);
    camera.position.copy(camPos); camLook.set(0, camY, 0); camera.lookAt(camLook);

    // text
    cue.style.visibility = p > 0.025 ? "hidden" : "visible";
    if (photo.visible && vid.paused) vid.play().catch(() => {});
    if (!photo.visible && !vid.paused) vid.pause();
    const fi = Math.floor((p - 0.34) / (0.6 / FACTS.length));   // the facts share p = .34 … .94
    showFact(p >= 0.34 && fi < FACTS.length ? fi : -1);

    // embers drift up
    if (!reduce) {
      const arr = pGeo.attributes.position.array;
      for (let i = 0; i < P; i++) { arr[i * 3 + 1] += pSpd[i] * dt; if (arr[i * 3 + 1] > camY + 9) arr[i * 3 + 1] = camY - 9; if (arr[i * 3 + 1] < camY - 9) arr[i * 3 + 1] = camY + 9; }
      pGeo.attributes.position.needsUpdate = true;
    }
    glitchMat.uniforms.uTime.value = time;
    glitchMat.uniforms.uBurst.value = flash;
    ropeU.uTime.value = time;
    composer.render();
  }

  let started = false;
  function go() {
    if (started) return; started = true;
    if (vid.videoWidth) photoU.uVA.value = vid.videoWidth / vid.videoHeight;
    resize(); hideLoader(); requestAnimationFrame(frame);
  }
  vid.addEventListener("loadeddata", go);
  vid.addEventListener("progress", () => { try { if (vid.duration) setLoad(vid.buffered.end(0) / vid.duration); } catch (e) {} });
  vid.play().catch(() => {});
  if (vid.readyState >= 2) go();
  setTimeout(go, 9000);                                     // never keep people stuck on the loader
}
