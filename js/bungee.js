// bungee.js: hype page for bungee.
// The homepage rope hangs behind the page. At the top, a "living photo" (a CC0 photo split into layers
// that move on their own: river flows, leaves sway, jumper swings, dust floats) loops until you scroll;
// then it gets sucked into the rope, the rope braids tight and flashes, and the facts glitch in as the
// camera travels down the rope. Then Guess the Damage (plays wow.mp3), Book now, and 4 floating videos.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";

/* ---------- Facts (each checked against its source page) ---------- */
const FACTS = [
  { h: "109 METRES, THEN SPLASH", t: "Splash Bungy in Shivpuri, Rishikesh drops 109 m. On its 85 m jump, your feet skim the water.", src: "https://www.bucketlistt.com/bungee-jumping-in-rishikesh", by: "bucketlistt" },
  { h: "PICK YOUR DROP: 54–117 M", t: "Rishikesh jump heights run from 54 m to 117 m depending on the operator. Choose your fear level.", src: "https://www.bucketlistt.com/bungee-jumping-in-rishikesh", by: "bucketlistt" },
  { h: "WEIGH IN, THEN FLY", t: "Jumpers need to weigh 40–110 kg, and your cord is matched to your weight before every jump.", src: "https://www.bucketlistt.com/bungee-jumping-in-rishikesh", by: "bucketlistt" },
  { h: "THE CORD IS COLOUR-CODED", t: "Cords come in black, green and red for different weight classes, then get set for each jumper.", src: "https://www.bucketlistt.com/bungee-jumping-in-rishikesh", by: "bucketlistt" },
  { h: "ISLANDERS DID IT FIRST", t: "On Pentecost Island in Vanuatu, men dive off 20–30 m wooden towers with vines tied to their ankles.", src: "https://en.wikipedia.org/wiki/Nanggol", by: "Wikipedia" },
  { h: "APRIL FOOLS' DAY, 1979", t: "The first modern bungee jump: 1 April 1979, 76 m off Bristol's Clifton Suspension Bridge.", src: "https://www.guinnessworldrecords.com/world-records/767684-first-bungee-jump", by: "Guinness World Records" },
  { h: "QUEENSTOWN MADE IT A JOB", t: "AJ Hackett and Henry van Asch opened the world's first commercial bungy at Kawarau Bridge, NZ, in 1988.", src: "https://www.bungy.co.nz/queenstown/kawarau-bungy-centre/", by: "AJ Hackett Bungy" },
  { h: "128 KM/H OF PURE SEND", t: "At New Zealand's 134 m Nevis jump, people fall at over 128 km/h, with about 8 seconds before the first rebound.", src: "https://en.wikipedia.org/wiki/Nevis_Highwire_Platform", by: "Wikipedia" },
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
  d.innerHTML = '<p class="fn mono">FACT ' + String(i + 1).padStart(2, "0") + ' / ' + String(FACTS.length).padStart(2, "0") + '</p>' +
    '<h3></h3><p></p><a target="_blank" rel="noopener"></a>';
  d.querySelector("h3").textContent = f.h;
  d.querySelector("p:not(.fn)").textContent = f.t;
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
  if (i >= 0) { const el = factEls[i]; el.classList.remove("out"); void el.offsetWidth; el.classList.add("on"); track("fact_" + (i + 1) + "_bungee"); }
}

/* ---------- Headline letters ---------- */
const leap = $("#leap");
const chars = [];
leap.querySelectorAll(".leap-line").forEach((line) => {
  const txt = line.textContent; line.textContent = "";
  [...txt].forEach((c, i) => {
    const s = document.createElement("span"); s.className = "ch"; s.textContent = c === " " ? " " : c;
    s.dataset.k = (i - (txt.length - 1) / 2) / ((txt.length - 1) / 2); // -1 … 1 from centre
    line.appendChild(s); chars.push(s);
  });
});

/* ---------- Guess the Damage ---------- */
const bungee = (typeof ACTIVITIES !== "undefined" && ACTIVITIES.find((a) => a.id === "bungee")) || { priceFrom: 3600 };
const PRICE = bungee.priceFrom || 3600;
const fmt = (n) => "₹" + n.toLocaleString("en-IN");
const wow = new Audio("assets/bungee/wow.mp3"); wow.preload = "auto";
const guess = $("#guess"), guessVal = $("#guessVal");
guess.addEventListener("input", () => { guessVal.textContent = fmt(+guess.value); });
$("#revealBtn").addEventListener("click", () => {
  const g = +guess.value, diff = g - PRICE, box = $("#reveal");
  let msg;
  if (Math.abs(diff) <= 200) msg = "Bang on! 🎯 You were within ₹200.";
  else if (diff > 0) msg = "You guessed " + fmt(diff) + " too high. It's cheaper than you thought 🎉";
  else msg = "You guessed " + fmt(-diff) + " too low. Still worth every rupee 😅";
  $("#revealDiff").textContent = msg;
  box.querySelector(".reveal-price strong").textContent = fmt(PRICE);
  box.querySelector(".reveal-dep").textContent = "Book your slot by paying 10% now (" + fmt(Math.round(PRICE * 0.1)) + "), the rest on arrival.";
  box.hidden = false; box.style.animation = "none"; void box.offsetWidth; box.style.animation = "";
  try { wow.currentTime = 0; wow.play().catch(() => {}); } catch (e) {}
  track("guess_reveal_bungee");
});

/* ---------- Share ---------- */
$("#shareBtn").addEventListener("click", async () => {
  const base = (typeof SITE_URL === "string") ? SITE_URL : location.origin + location.pathname.replace(/[^/]*$/, "");
  const url = base + "bungee.html?ref=share";
  const text = "Bro bungee in Rishikesh? 🪂 Scroll this and tell me you're not in 👇";
  if (navigator.share) { try { await navigator.share({ title: "Bungee in Rishikesh", text, url }); track("share_native_bungee"); return; } catch (e) { return; } }
  window.open("https://wa.me/?text=" + encodeURIComponent(text + " " + url), "_blank", "noopener");
  track("share_whatsapp_bungee");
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
    if (on) { r.v.volume = 1; r.v.play().catch(() => {}); track("reel_unmute_" + (i + 1) + "_bungee"); }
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



  /* ---------- Living photo ---------- */
  // Layers cut from the CC0 photo: background (jumper painted out), jumper + cord cut-out, and an
  // effects map (red = water, green = leaves). Each moves on its own so the still photo feels filmed.
  const mgr = new THREE.LoadingManager();
  mgr.onProgress = (u, l, t) => setLoad(l / t * .95);
  const tl = new THREE.TextureLoader(mgr);
  const tex = (url, srgb = true) => { const t = tl.load(url); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; return t; };
  const tBg = tex("assets/bungee/hero/bg.jpg"), tFg = tex("assets/bungee/hero/fg.webp"), tFx = tex("assets/bungee/hero/fx.png", false);
  // where the cut-out sits inside the 1920×1280 photo (pixels → 0…1, y down)
  const FG = [110 / 1920, -8 / 1280, 1015 / 1920, 1197 / 1280];
  const ZP = 1.6;                                            // photo plane sits just in front of the rope
  const photoU = {
    tBg: { value: tBg }, tFg: { value: tFg }, tFx: { value: tFx },
    uFg: { value: new THREE.Vector4(...FG) }, uTime: { value: 0 }, uSuck: { value: 0 },
    uSize: { value: new THREE.Vector2(1, 1) }, uCenter: { value: new THREE.Vector2() }, uPx: { value: new THREE.Vector2(1, 1) },
    uPar: { value: new THREE.Vector2() }, uZ: { value: ZP }, uGain: { value: 1.32 },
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
        q.y = mix(p.y, p.y * 0.55 - 3.0 * k, k);                            // and gets pulled down into it
        vK = k;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(q, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform sampler2D tBg, tFg, tFx; uniform vec4 uFg; uniform vec2 uPx, uPar; uniform float uTime, uSuck, uGain;
      varying vec2 vUv; varying float vK;
      const float IMG = 1.5;                                               // photo is 3:2
      float h21(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h21(i), h21(i + vec2(1, 0)), f.x), mix(h21(i + vec2(0, 1)), h21(i + vec2(1, 1)), f.x), f.y); }
      vec3 bgAt(vec2 u) { return texture2D(tBg, vec2(u.x, 1.0 - u.y)).rgb; }
      // frame uv → photo uv (y down), "cover" fit around a focus point, with zoom
      vec2 cover(vec2 uv, vec2 focus, float zoom) {
        float a = uPx.x / uPx.y;
        vec2 sc = a > IMG ? vec2(1.0, IMG / a) : vec2(a / IMG, 1.0);
        vec2 hw = sc / zoom * 0.5;
        focus = clamp(focus, hw, 1.0 - hw);
        return focus + (vec2(uv.x, 1.0 - uv.y) - 0.5) * sc / zoom;
      }
      float sdBox(vec2 p, vec2 b, float r) { vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
      void main() {
        float t = uTime;
        float zoom = 1.04 + 0.025 * sin(t * 0.21);                         // slow drone push-in and back
        vec2 drift = vec2(sin(t * 0.13), cos(t * 0.17)) * 0.006 + uPar * 0.012;
        vec2 focus = vec2(0.42, 0.42);
        // background: leaves sway, river flows
        vec2 ub = cover(vUv, focus + drift * 0.55, zoom);
        vec4 fx = texture2D(tFx, vec2(ub.x, 1.0 - ub.y));
        ub += fx.g * 0.0022 * vec2(sin(t * 1.7 + ub.y * 60.0), cos(t * 1.3 + ub.x * 50.0));
        vec2 dir = vec2(0.012, 0.004);
        float p1 = fract(t * 0.07), p2 = fract(t * 0.07 + 0.5);
        vec2 n = vec2(vn(ub * 34.0 + t * 0.25), vn(ub * 34.0 + 9.0 - t * 0.25)) - 0.5;
        vec3 c1 = bgAt(ub + (dir * p1 + n * 0.004) * fx.r), c2 = bgAt(ub + (dir * p2 + n * 0.004) * fx.r);
        vec3 col = mix(c1, c2, abs(1.0 - 2.0 * p1));
        float spark = pow(vn(ub * vec2(320.0, 170.0) + vec2(t * 1.6, t * 0.3)), 40.0) * fx.r;
        col += spark * 0.6;
        // jumper layer: more parallax (closer), swings a touch on the cord, breathes with the bounce
        vec2 uf = cover(vUv, focus + drift * 1.5, zoom);
        vec2 piv = vec2(0.6, -0.35);
        float ang = 0.014 * sin(t * 0.85) + 0.006 * sin(t * 2.1);
        vec2 rel = uf - piv; rel = mat2(cos(ang), sin(ang), -sin(ang), cos(ang)) * rel;
        rel /= 1.0 + 0.01 * sin(t * 1.6);
        uf = piv + rel;
        vec2 fu = (uf - uFg.xy) / uFg.zw;
        if (fu.x > 0.0 && fu.x < 1.0 && fu.y > 0.0 && fu.y < 1.0) {
          vec4 f = texture2D(tFg, vec2(fu.x, 1.0 - fu.y));
          col = mix(col, f.rgb, f.a);
        }
        // light: warm sun leaking from the top right, floating dust, vignette, grain
        float a = uPx.x / uPx.y;
        vec2 sv = (vUv - vec2(0.95, 1.08)) * vec2(a, 1.0);
        col += vec3(1.0, 0.78, 0.45) * exp(-length(sv) * 2.6) * (0.32 + 0.06 * sin(t * 0.7));
        for (int L = 0; L < 3; L++) {
          float fl = float(L);
          vec2 g = vUv * vec2(a, 1.0) * (9.0 + fl * 6.0) + vec2(-t * (0.12 + fl * 0.07), t * (0.05 + fl * 0.03));
          vec2 id = floor(g), fp = fract(g) - 0.5;
          vec2 o = vec2(h21(id), h21(id + 3.1)) - 0.5;
          float on = step(0.9, h21(id + 7.7));
          col += vec3(1.0, 0.93, 0.8) * on * smoothstep(0.045 - fl * 0.01, 0.0, length(fp - o * 0.7)) * (0.25 + 0.2 * sin(t * 2.0 + id.x));
        }
        col *= uGain;
        col *= mix(1.0, 0.72, smoothstep(0.45, 0.95, length((vUv - 0.5) * vec2(1.0, 1.15))));
        col += (h21(vUv * uPx + fract(t) * 100.0) - 0.5) * 0.035;
        // sucked in: turns into hot red light as it disappears into the rope
        col = mix(col, vec3(1.6, 0.32, 0.16), smoothstep(0.25, 0.85, vK));
        float alpha = 1.0 - smoothstep(-1.0, 1.0, sdBox((vUv - 0.5) * uPx, uPx * 0.5, 22.0 * (1.0 - uSuck)));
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
    const spreadTxt = smooth(0.04, 0.2, p);
    leap.style.opacity = (1 - smooth(0.12, 0.22, p)).toFixed(3);
    for (const ch of chars) { const kk = +ch.dataset.k; ch.style.transform = "translate(" + (kk * spreadTxt * 60).toFixed(2) + "vw," + (Math.abs(kk) * spreadTxt * -8).toFixed(2) + "vh) rotate(" + (kk * spreadTxt * 25).toFixed(1) + "deg)"; }
    const fi = Math.floor((p - 0.34) / 0.075);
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

  mgr.onLoad = () => { resize(); hideLoader(); requestAnimationFrame(frame); };
}
