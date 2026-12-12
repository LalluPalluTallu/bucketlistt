// bungee.js: scroll story for the bungee hype page.
// Scroll drives everything: frame zooms in → he walks to the edge and jumps → falls head-first
// with the cord stretching while fact cards glitch in (right, left, right…) → cord catches him and he
// bounces → camera pulls back and the view shrinks into the real jump video.
import * as THREE from 'three';
import { FBXLoader } from 'three/addons/loaders/FBXLoader.js';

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

/* ---------- Video ---------- */
const video = $("#jumpVideo"), vframe = $("#vframe");
let videoLoading = false;
function setVideo(on) {
  if (on) {
    if (!videoLoading) { videoLoading = true; video.preload = "auto"; }
    if (video.paused) video.play().catch(() => {});
  } else if (!video.paused) video.pause();
}

/* ---------- Loader ---------- */
const loader = $("#loader"), pctEl = $("#loaderPct"), bar = $("#loaderBar");
function setLoad(f) { const p = Math.round(clamp(f) * 100); pctEl.textContent = p; bar.style.width = p + "%"; }
function hideLoader() { setLoad(1); loader.classList.add("gone"); setTimeout(() => loader.remove(), 700); }

/* ---------- No-3D fallback ---------- */
function fallback() {
  document.body.classList.add("no-3d");
  factEls.forEach((el) => el.classList.add("on"));
  video.preload = "metadata"; video.controls = false;
  new IntersectionObserver((es) => es.forEach((e) => setVideo(e.isIntersecting)), { threshold: 0.4 }).observe(vframe);
  vframe.style.opacity = 1;
  hideLoader();
}

/* =================================================================== */
/*                              3D SCENE                               */
/* =================================================================== */
const canvas = $("#scene"), stage = $("#stage"), story = $("#story"), wrap = $("#sceneWrap");
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
  if (!renderer.getContext()) throw new Error("no gl");
} catch (e) { renderer = null; }

if (!renderer) fallback(); else init3D();

function init3D() {
  const mobile = window.matchMedia("(max-width: 720px)").matches;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const FOG = new THREE.Color("#132226");
  scene.fog = new THREE.Fog(FOG, 30, 150);

  // Dusk sky gradient (screen-space background)
  const sky = document.createElement("canvas"); sky.width = 4; sky.height = 256;
  const g = sky.getContext("2d"), gr = g.createLinearGradient(0, 0, 0, 256);
  gr.addColorStop(0, "#0d1530"); gr.addColorStop(.45, "#3b2a40"); gr.addColorStop(.62, "#c2643a"); gr.addColorStop(.7, "#2a2a2a"); gr.addColorStop(1, "#0c1414");
  g.fillStyle = gr; g.fillRect(0, 0, 4, 256);
  const skyTex = new THREE.CanvasTexture(sky); skyTex.colorSpace = THREE.SRGBColorSpace;
  scene.background = skyTex;

  const camera = new THREE.PerspectiveCamera(mobile ? 52 : 38, 1, 0.1, 400);

  // Lights
  scene.add(new THREE.HemisphereLight(0xbcd4ff, 0x2b3a22, 1.5));
  const sun = new THREE.DirectionalLight(0xffcf9a, 2.6); sun.position.set(8, 12, 10); scene.add(sun);
  const rim = new THREE.DirectionalLight(0x86b8ff, 1.6); rim.position.set(-6, 4, -10); scene.add(rim);

  /* ----- Gorge: two cliff walls + back wall + river ----- */
  const rnd = (x, y) => Math.sin(x * 12.9898 + y * 78.233) * 43758.5453 % 1;
  function rockWall(w, h, seg, amp, seed) {
    const geo = new THREE.PlaneGeometry(w, h, seg, Math.round(seg * h / w));
    const pos = geo.attributes.position, col = [];
    const c1 = new THREE.Color("#1d3a22"), c2 = new THREE.Color("#3b6a30"), c3 = new THREE.Color("#4a4438"), tmp = new THREE.Color();
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const n = Math.sin(x * .13 + seed) * Math.cos(y * .11 + seed * 2) + .5 * Math.sin(x * .41 + y * .27 + seed) + .25 * Math.abs(rnd(x + seed, y));
      pos.setZ(i, n * amp);
      tmp.copy(c1).lerp(c2, clamp(.5 + .5 * Math.sin(x * .3 + y * .2 + seed) + .2 * rnd(x, y)));
      if (n < -.6) tmp.lerp(c3, .6);                         // bare rock patches
      tmp.multiplyScalar(lerp(.55, 1.05, clamp((y + h / 2) / h)));   // darker lower down
      col.push(tmp.r, tmp.g, tmp.b);
    }
    geo.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    geo.computeVertexNormals();
    return new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  }
  const left = rockWall(160, 170, mobile ? 50 : 80, 3.2, 1.7); left.rotation.y = Math.PI / 2; left.position.set(-17, -60, -10); scene.add(left);
  const right = rockWall(160, 170, mobile ? 50 : 80, 3.2, 4.1); right.rotation.y = -Math.PI / 2; right.position.set(19, -60, -10); scene.add(right);
  const back = rockWall(90, 170, mobile ? 40 : 60, 4, 7.3); back.position.set(0, -60, -38); scene.add(back);
  const river = new THREE.Mesh(new THREE.PlaneGeometry(60, 200), new THREE.MeshLambertMaterial({ color: "#2f7d86", emissive: "#0d3a40" }));
  river.rotation.x = -Math.PI / 2; river.position.set(0, -100, 0); scene.add(river);

  /* ----- Platform: deck, rails and a steel tower ----- */
  const steel = new THREE.MeshStandardMaterial({ color: "#c9d0d6", metalness: .6, roughness: .35 });
  const red = new THREE.MeshStandardMaterial({ color: "#EE3124", metalness: .2, roughness: .45 });
  const deckMat = new THREE.MeshStandardMaterial({ color: "#3d8a3a", roughness: .9 });  // green turf deck
  const plat = new THREE.Group(); scene.add(plat);
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); plat.add(b); return b; };
  box(3, .16, 3.4, deckMat, 0, -.08, -.1);
  box(3.1, .1, .12, red, 0, -.05, 1.62);                         // red jump edge
  [-1.5, 1.5].forEach((x) => {
    box(.08, 1.1, .08, steel, x, .55, -1.7); box(.08, 1.1, .08, steel, x, .55, .4); box(.08, 1.1, .08, steel, x, .55, 1.55);
    box(.06, .06, 3.3, steel, x, 1.08, -.08); box(.06, .06, 3.3, steel, x, .6, -.08);
  });
  box(3.06, .06, .06, steel, 0, 1.08, -1.7);
  // Tower legs + cross braces down into the gorge
  [[-1.4, -1.6], [1.4, -1.6], [-1.4, .9], [1.4, .9]].forEach(([x, z]) => box(.18, 100, .18, steel, x, -50.2, z));
  for (let y = -3; y > -98; y -= 6) {
    box(2.9, .08, .08, steel, 0, y, -1.6); box(2.9, .08, .08, steel, 0, y, .9);
    box(.08, .08, 2.6, steel, -1.4, y, -.35); box(.08, .08, 2.6, steel, 1.4, y, -.35);
  }
  // Overhead arm the cord hangs from
  box(.14, 3.2, .14, steel, -1.3, 1.6, 1.3); box(.14, 3.2, .14, steel, 1.3, 1.6, 1.3); box(2.8, .16, .16, red, 0, 3.2, 1.3);
  const ANCHOR = new THREE.Vector3(0, -.05, 1.68);   // cord is tied off at the jump edge

  /* ----- Speed streaks around the jumper ----- */
  const NS = reduceMotion ? 0 : (mobile ? 140 : 260);
  const sPos = new Float32Array(NS * 6), sData = [];
  for (let i = 0; i < NS; i++) { const a = Math.random() * Math.PI * 2, r = 2.5 + Math.random() * 12; sData.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: (Math.random() - .5) * 60 }); }
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute("position", new THREE.BufferAttribute(sPos, 3));
  const sMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false });
  const streaks = new THREE.LineSegments(sGeo, sMat); streaks.frustumCulled = false; scene.add(streaks);

  /* ----- Cord ----- */
  const cordMat = new THREE.MeshStandardMaterial({ color: "#e0262b", roughness: .5, emissive: "#3a0606" });
  let cord = null;
  const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3());
  function updateCord(foot, sag) {
    curve.v0.copy(ANCHOR); curve.v2.copy(foot);
    curve.v1.copy(ANCHOR).lerp(foot, .5); curve.v1.y -= sag; curve.v1.z += .6 + sag * .12;
    const geo = new THREE.TubeGeometry(curve, 40, .07, 6, false);
    if (cord) { cord.geometry.dispose(); cord.geometry = geo; } else { cord = new THREE.Mesh(geo, cordMat); scene.add(cord); }
  }

  /* ----- Jumper ----- */
  const jumper = new THREE.Group(); scene.add(jumper);   // world position (hips)
  const pivot = new THREE.Group(); jumper.add(pivot);    // rotates about the hips
  let model = null, mixer = null, action = null, hipsY = 1, bones = {};

  const mgr = new THREE.LoadingManager();
  mgr.onError = () => {};
  new FBXLoader(mgr).load("assets/bungee/jumper.fbx", (o) => {
    model = o; o.scale.setScalar(0.01);
    const clip = o.animations.find((a) => a.duration > 0.5) || o.animations[0];
    clip.tracks = clip.tracks.filter((t) => !/Hips\.position$/.test(t.name));   // we move him ourselves
    mixer = new THREE.AnimationMixer(o); action = mixer.clipAction(clip); action.play(); action.paused = true;
    o.traverse((c) => {
      if (c.isMesh) {
        if (/Hat/i.test(c.name)) c.visible = false;
        (Array.isArray(c.material) ? c.material : [c.material]).forEach((m) => { if (m.shininess !== undefined) m.shininess = 18; });
      }
      if (c.isBone) bones[c.name.replace("mixamorig", "")] = c;
    });
    addGear();
    action.time = 0; mixer.update(0); o.updateMatrixWorld(true);
    const hp = new THREE.Vector3(); bones.Hips.getWorldPosition(hp); hipsY = hp.y;
    o.position.y = -hipsY; pivot.add(o);
    start();
  }, (e) => { if (e.total) setLoad(e.loaded / e.total * .95); }, () => fallback());

  // Helmet, harness, leg loops, ankle cuffs (all in the bone's cm space)
  function addGear() {
    const helmetMat = new THREE.MeshStandardMaterial({ color: "#EE3124", roughness: .3, metalness: .1 });
    const webMat = new THREE.MeshStandardMaterial({ color: "#F5B301", roughness: .6 });
    const cuffMat = new THREE.MeshStandardMaterial({ color: "#1b1b1b", roughness: .7 });
    const add = (bone, mesh, p, r) => { if (!bone) return; mesh.position.set(...p); if (r) mesh.rotation.set(...r); bone.add(mesh); };
    add(bones.Head, new THREE.Mesh(new THREE.SphereGeometry(11.5, 24, 14, 0, Math.PI * 2, 0, Math.PI * .55), helmetMat), [0, 9, 1]);
    add(bones.Head, new THREE.Mesh(new THREE.TorusGeometry(11.3, 1, 8, 28), helmetMat), [0, 7.4, 1], [Math.PI / 2, 0, 0]);
    add(bones.Hips, new THREE.Mesh(new THREE.TorusGeometry(15.5, 2.2, 8, 28), webMat), [0, 6, 0], [Math.PI / 2, 0, 0]);
    add(bones.Spine2, new THREE.Mesh(new THREE.TorusGeometry(16.5, 1.6, 8, 28), webMat), [0, 2, 1], [Math.PI / 2, 0, 0]);
    ["LeftUpLeg", "RightUpLeg"].forEach((n) => add(bones[n], new THREE.Mesh(new THREE.TorusGeometry(9.5, 1.8, 8, 22), webMat), [0, 10, 0], [Math.PI / 2, 0, 0]));
    ["LeftLeg", "RightLeg"].forEach((n) => {
      const foot = bones[n.replace("Leg", "Foot")]; const y = foot ? foot.position.length() * .9 : 40;
      add(bones[n], new THREE.Mesh(new THREE.CylinderGeometry(6.2, 6.2, 8, 16, 1, true), cuffMat), [0, y, 0]);
    });
  }

  /* ----- Layout ----- */
  let W = 1, H = 1, frame = { t: 0, l: 0, b: 0, r: 0 };
  function resize() {
    W = stage.clientWidth; H = stage.clientHeight;
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    const vr = vframe.getBoundingClientRect(), sr = stage.getBoundingClientRect();
    frame = { t: vr.top - sr.top, l: vr.left - sr.left, b: sr.bottom - vr.bottom, r: sr.right - vr.right };
  }
  window.addEventListener("resize", resize);

  function progress() {
    const r = story.getBoundingClientRect();
    return clamp(-r.top / (r.height - window.innerHeight));
  }

  /* ----- Frame loop ----- */
  const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), tmpA = new THREE.Vector3(), tmpB = new THREE.Vector3();
  const footL = new THREE.Vector3(), footR = new THREE.Vector3(), foot = new THREE.Vector3();
  let last = performance.now(), prevY = 0, speed = 0, sp = 0;

  function fallY(p) {
    if (p < .22) return 0;
    if (p < .74) return -58 * Math.pow((p - .22) / .52, 1.7);
    const b = clamp((p - .74) / .1);
    return -50 - 8 * Math.cos(b * Math.PI * 2.5) * Math.exp(-2.4 * b);
  }

  function frameLoop(now) {
    requestAnimationFrame(frameLoop);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    const sr = story.getBoundingClientRect();
    if (sr.bottom < 0) { setVideo(false); return; }   // story scrolled away: stop rendering
    const target = progress();
    sp += (target - sp) * (reduceMotion ? 1 : 1 - Math.pow(.0009, dt)); // smoothed scroll
    const p = sp, time = now / 1000;

    /* jumper */
    const walk = smooth(.08, .2, p), tilt = smooth(.21, .34, p), fallStart = smooth(.22, .27, p);
    const flutter = 1.15 + .1 * Math.sin(time * 2.2);
    action.time = lerp(lerp(0, .95, smooth(.1, .22, p)), flutter, fallStart);
    mixer.update(0);
    const y = fallY(p) + (p > .84 ? .6 * Math.sin(time * 1.3) : 0);
    jumper.position.set(0, hipsY + y, lerp(0, 1.25, walk) + tilt * .9 + 4.5 * smooth(.22, .42, p));   // arcs out, away from the tower
    const bounceSwing = p > .74 ? .3 * Math.sin((p - .74) * 60) * Math.exp(-(p - .74) * 25) : 0;
    pivot.rotation.x = Math.PI * tilt + bounceSwing;
    pivot.rotation.y = .4 * Math.sin(time * .5) * smooth(.3, .5, p);
    jumper.updateMatrixWorld(true);

    /* speed for streaks */
    const vy = dt > 0 ? (prevY - y) / dt : 0; prevY = y;
    speed += (Math.abs(vy) - speed) * .15;

    /* cord: anchor → between the ankles */
    bones.LeftFoot.getWorldPosition(footL); bones.RightFoot.getWorldPosition(footR); foot.copy(footL).add(footR).multiplyScalar(.5);
    const dist = foot.distanceTo(ANCHOR), slack = Math.max(0, 25 - dist);
    updateCord(foot, Math.min(slack * .55, 12));

    /* camera */
    const jp = jumper.position;
    const A = tmpA.set(6.5, 2.4, 9.5), Al = tmpB.set(0, 1.1, .6);
    camPos.copy(A).lerp(new THREE.Vector3(3.4, 1.5, 6), smooth(.06, .2, p));
    camLook.copy(Al).lerp(new THREE.Vector3(0, 1.3, 1.4), smooth(.06, .2, p));
    const follow = smooth(.2, .3, p);
    camPos.lerp(new THREE.Vector3(mobile ? 3.6 : 4.4, jp.y - 2.6, jp.z + (mobile ? 7.2 : 5.8)), follow);
    camLook.lerp(new THREE.Vector3(0, jp.y + .9, jp.z + .2), follow);
    const out = smooth(.84, .93, p);
    camPos.lerp(new THREE.Vector3(16, jp.y + 14, jp.z + 56), out);
    camLook.lerp(new THREE.Vector3(0, jp.y + 10, jp.z * .5), out);
    camera.position.copy(camPos); camera.lookAt(camLook);

    /* streaks */
    if (NS) {
      const k = clamp(speed / 60);
      sMat.opacity = k * .55 * (1 - out);
      const len = .2 + k * 4, move = speed * dt * 1.2;
      for (let i = 0; i < NS; i++) {
        const s = sData[i]; s.y += move; if (s.y > 30) s.y -= 60;
        const o = i * 6, x = jp.x + s.x, z = jp.z + s.z, yy = jp.y + s.y;
        sPos[o] = x; sPos[o + 1] = yy; sPos[o + 2] = z; sPos[o + 3] = x; sPos[o + 4] = yy + len; sPos[o + 5] = z;
      }
      sGeo.attributes.position.needsUpdate = true;
    }

    /* the frame: small → full screen (start), full → small video frame (end) */
    const kf = Math.max(1 - smooth(0, .08, p), out);
    wrap.style.clipPath = kf > 0.001
      ? "inset(" + (frame.t * kf).toFixed(1) + "px " + (frame.r * kf).toFixed(1) + "px " + (frame.b * kf).toFixed(1) + "px " + (frame.l * kf).toFixed(1) + "px round " + (22 * kf).toFixed(1) + "px)"
      : "none";
    $("#introCopy").style.opacity = 1 - smooth(0, .05, p);
    $("#introCopy").style.visibility = p > .06 ? "hidden" : "visible";

    /* headline: fades in, then letters fly apart as he leaps */
    const hIn = smooth(.06, .1, p), hOut = smooth(.15, .23, p), spread = smooth(.11, .23, p);
    leap.style.opacity = (hIn * (1 - hOut)).toFixed(3);
    leap.style.transform = "scale(" + (1 + spread * 1.6).toFixed(3) + ")";
    for (const c of chars) {
      const kk = +c.dataset.k;
      c.style.transform = "translate(" + (kk * spread * 55).toFixed(2) + "vw," + (Math.abs(kk) * spread * -6).toFixed(2) + "vh)";
    }

    /* facts: 8 windows across the fall, alternating right / left */
    const fi = Math.floor((p - .26) / .06);
    showFact(p >= .26 && fi < FACTS.length ? fi : -1);

    /* the real video takes over inside the frame */
    const v = smooth(.92, .95, p);
    vframe.style.opacity = v.toFixed(3);
    wrap.style.opacity = (1 - smooth(.94, .97, p)).toFixed(3);
    if (p > .7) video.preload = "auto";
    setVideo(v > .5);

    renderer.render(scene, camera);
  }

  function start() {
    resize();
    renderer.compile(scene, camera);
    hideLoader();
    requestAnimationFrame(frameLoop);
  }
}
