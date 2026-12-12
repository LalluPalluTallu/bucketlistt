// home3d.js: the 3D homepage.
// A tall mountain (generated in code) revolves under a physical sunset sky, wrapped in clouds that
// part around the mouse. Scroll: the mountain turns first, then the 5 adventure cards pop up and orbit it.
// Needs: three.js r128 + Sky (examples/js), data.js (ACTIVITIES), track.js (track, bucketLink).

(function () {
  "use strict";

  const N = ACTIVITIES.length;
  const TAU = Math.PI * 2;
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (t) => t * t * (3 - 2 * t);
  const easeOutBack = (t) => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = () => window.innerWidth < 768;

  /* ------------------------------------------------------------------
     1. Page UI (works with or without 3D)
  ------------------------------------------------------------------ */
  const orbitSec = $("#orbit");
  const passSec = $("#parent-pass");
  const bookSec = $("#book");

  // Book now: tagged link so judges can see our click-throughs.
  try { $("#bookNow").href = bucketLink("site", "booknow"); } catch (e) {}

  // Dots on the right: tap one to scroll to that card.
  const dotsEl = $("#orbitDots");
  ACTIVITIES.forEach((a, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.setAttribute("aria-label", a.name);
    b.addEventListener("click", () => {
      const top = orbitSec.offsetTop + (orbitSec.offsetHeight - window.innerHeight) * (i / (N - 1));
      window.scrollTo({ top: top + 2, behavior: reduceMotion ? "auto" : "smooth" });
    });
    dotsEl.appendChild(b);
  });

  // Flat fallback grid (only visible when WebGL is missing).
  const grid = $("#fallbackGrid");
  ACTIVITIES.forEach((a) => {
    const link = document.createElement("a");
    link.href = "activity.html?a=" + a.id;
    link.setAttribute("data-track", "hype_open_" + a.id);
    link.innerHTML = '<img src="assets/card-' + a.id + '.jpg" alt="' + a.name + ' poster" loading="lazy"><span>' + a.name + " →</span>";
    grid.appendChild(link);
  });

  // Info panel for the card in front.
  let active = -1;
  function setActive(i) {
    if (i === active) return;
    active = i;
    const a = ACTIVITIES[i];
    $("#cpIndex").textContent = String(i + 1).padStart(2, "0") + " / " + String(N).padStart(2, "0");
    $("#cpName").textContent = a.name;
    $("#cpCities").textContent = a.cities;
    $("#cpTag").textContent = a.tagline;
    let fear = "Fear meter ";
    for (let k = 1; k <= 5; k++) fear += '<i class="' + (k <= a.intensity ? "on" : "") + '">🔥</i>';
    $("#cpFear").innerHTML = fear;
    const btn = $("#cpBtn");
    btn.href = "activity.html?a=" + a.id;
    btn.setAttribute("data-track", "hype_open_" + a.id);
    const panel = $("#cardPanel");
    panel.classList.remove("in");
    void panel.offsetWidth; // restart the animation
    panel.classList.add("in");
    dotsEl.querySelectorAll("button").forEach((d, k) => d.classList.toggle("on", k === i));
  }
  setActive(0);

  // Share button: native share sheet on phones, WhatsApp otherwise.
  $("#shareBtn").addEventListener("click", async () => {
    const base = (typeof SITE_URL === "string" && SITE_URL.indexOf("YOUR-SITE") === -1) ? SITE_URL : location.origin + location.pathname;
    const url = base + (base.indexOf("?") === -1 ? "?" : "&") + "ref=share";
    const text = "Bro adventure trip plan karte hain? 🔥 Pick one here 👇";
    if (navigator.share) {
      try { await navigator.share({ title: "Pick our adventure", text: text, url: url }); track("share_native_home"); return; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    track("share_whatsapp_home");
    window.open("https://wa.me/?text=" + encodeURIComponent(text + " " + url), "_blank", "noopener");
  });

  // Fade-in for blocks further down.
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("shown"); io.unobserve(en.target); } });
  }, { threshold: 0.2 });
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));

  /* ---------- Background music ----------
     Browsers only allow sound after the visitor taps/clicks/presses a key,
     so the music starts on the first interaction (and the 🔊 button toggles it). */
  const audio = $("#bgm");
  const soundBtn = $("#soundBtn");
  let wantSound = true;
  let playing = false;
  let fadeTimer = null;
  try { if (localStorage.getItem("pp_sound") === "off") wantSound = false; } catch (e) {}

  function paintSoundBtn() {
    soundBtn.textContent = playing ? "🔊" : "🔇";
    soundBtn.setAttribute("aria-pressed", playing ? "true" : "false");
    soundBtn.setAttribute("aria-label", playing ? "Mute music" : "Play music");
  }
  function fadeTo(target, done) {
    clearInterval(fadeTimer);
    fadeTimer = setInterval(() => {
      const v = audio.volume + (target > audio.volume ? 0.03 : -0.05);
      if ((target > audio.volume && v >= target) || (target <= audio.volume && v <= target)) {
        audio.volume = clamp(target, 0, 1);
        clearInterval(fadeTimer);
        if (done) done();
      } else {
        audio.volume = clamp(v, 0, 1);
      }
    }, 60);
  }
  function startMusic() {
    if (!audio) return;
    audio.volume = 0;
    const p = audio.play();
    if (p && p.then) {
      p.then(() => { playing = true; paintSoundBtn(); fadeTo(0.35); }).catch(() => { playing = false; paintSoundBtn(); });
    }
  }
  function stopMusic() {
    playing = false;
    paintSoundBtn();
    fadeTo(0, () => audio.pause());
  }
  paintSoundBtn();
  soundBtn.addEventListener("click", () => {
    if (playing) { stopMusic(); wantSound = false; track("sound_off"); }
    else { wantSound = true; startMusic(); track("sound_on"); }
    try { localStorage.setItem("pp_sound", wantSound ? "on" : "off"); } catch (e) {}
  });
  function firstGesture(e) {
    if (e.target && e.target.closest && e.target.closest("#soundBtn")) return; // the button handles itself
    ["pointerdown", "keydown", "touchstart"].forEach((t) => window.removeEventListener(t, firstGesture));
    if (wantSound && !playing) startMusic();
  }
  ["pointerdown", "keydown", "touchstart"].forEach((t) => window.addEventListener(t, firstGesture, { passive: true }));
  document.addEventListener("visibilitychange", () => {
    if (!audio) return;
    if (document.hidden) audio.pause();
    else if (playing) audio.play().catch(() => {});
  });

  // Scroll progress helpers.
  function orbitProgress() {
    const r = orbitSec.getBoundingClientRect();
    return clamp(-r.top / (r.height - window.innerHeight), 0, 1);
  }
  // 0 when the section's top is at the bottom of the screen, 1 when it reaches the top.
  function enterProgress(el) {
    const r = el.getBoundingClientRect();
    return clamp(1 - r.top / window.innerHeight, 0, 1);
  }

  /* ------------------------------------------------------------------
     2. 3D scene (skipped if WebGL is not available)
  ------------------------------------------------------------------ */
  function webglAvailable() {
    try {
      const c = document.createElement("canvas");
      return !!(window.WebGLRenderingContext && (c.getContext("webgl") || c.getContext("experimental-webgl")));
    } catch (e) { return false; }
  }
  if (!window.THREE || !webglAvailable()) {
    document.body.classList.add("no-webgl");
    window.addEventListener("scroll", () => setActive(Math.round(orbitProgress() * (N - 1))), { passive: true });
    return;
  }

  const canvas = $("#scene");
  const renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile() ? 1.5 : 2));
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.42;
  document.body.classList.add("has-3d");

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(0xa86d6a, 26, 85);
  const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);

  /* ---------- Realistic sunset sky (physical atmosphere model) ---------- */
  const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 1.2), THREE.MathUtils.degToRad(155));
  let sky = null;
  if (THREE.Sky) {
    sky = new THREE.Sky();
    sky.scale.setScalar(100);
    const u = sky.material.uniforms;
    u.turbidity.value = 10;
    u.rayleigh.value = 3.2;
    u.mieCoefficient.value = 0.006;
    u.mieDirectionalG.value = 0.85;
    u.sunPosition.value.copy(sunDir);
    scene.add(sky);
    // Use the sky to light the scene too (realistic reflections/ambient on the rock).
    try {
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envScene = new THREE.Scene();
      const skyCopy = new THREE.Mesh(sky.geometry, sky.material);
      skyCopy.scale.setScalar(100);
      envScene.add(skyCopy);
      scene.environment = pmrem.fromScene(envScene).texture;
    } catch (e) { /* lighting still works without it */ }
  } else {
    scene.background = new THREE.Color(0x3a2a4a);
  }

  // Lights: low warm sun from behind-right, soft warm fill from the camera side, sky/ground bounce.
  const sun = new THREE.DirectionalLight(0xffa86a, 2.6);
  sun.position.set(14, 7, -6);           // low sun from the right: lights one side of each ridge (alpenglow)
  scene.add(sun);
  const fill = new THREE.DirectionalLight(0xffd2b8, 0.45);
  fill.position.set(-6, 4, 12);
  scene.add(fill);
  scene.add(new THREE.HemisphereLight(0xffd7b5, 0x2b1f33, 0.3));

  // Seeded random so the scene looks the same every visit.
  function rng(seed) {
    return function () {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ---------- The mountain (generated in code: no model file needed) ----------
     A height map shaped like a tall Himalayan peak: a steep cone profile, sharp ridges
     from "ridged" noise, fine rock detail, snow on high gentle slopes, rock on steep faces. */
  const BASE_Y = -2.6;           // the mountain's foot (hidden in the cloud sea)
  const MR = 6.8;                // base radius
  const MH = 15;                 // height: the summit goes off the top of the screen until the end

  // Small 2D simplex noise (seeded) for natural-looking terrain.
  const noise2 = (function () {
    const grad = [[1, 1], [-1, 1], [1, -1], [-1, -1], [1, 0], [-1, 0], [0, 1], [0, -1]];
    const r = rng(1234), p = [];
    for (let i = 0; i < 256; i++) p[i] = i;
    for (let i = 255; i > 0; i--) { const j = Math.floor(r() * (i + 1)); const t = p[i]; p[i] = p[j]; p[j] = t; }
    const perm = new Uint8Array(512);
    for (let i = 0; i < 512; i++) perm[i] = p[i & 255];
    const F2 = 0.5 * (Math.sqrt(3) - 1), G2 = (3 - Math.sqrt(3)) / 6;
    return function (xin, yin) {
      const s = (xin + yin) * F2, i = Math.floor(xin + s), j = Math.floor(yin + s), t = (i + j) * G2;
      const x0 = xin - (i - t), y0 = yin - (j - t);
      const i1 = x0 > y0 ? 1 : 0, j1 = x0 > y0 ? 0 : 1;
      const x1 = x0 - i1 + G2, y1 = y0 - j1 + G2, x2 = x0 - 1 + 2 * G2, y2 = y0 - 1 + 2 * G2;
      const ii = i & 255, jj = j & 255;
      let n = 0, tt, g;
      tt = 0.5 - x0 * x0 - y0 * y0; if (tt > 0) { g = grad[perm[ii + perm[jj]] & 7]; tt *= tt; n += tt * tt * (g[0] * x0 + g[1] * y0); }
      tt = 0.5 - x1 * x1 - y1 * y1; if (tt > 0) { g = grad[perm[ii + i1 + perm[jj + j1]] & 7]; tt *= tt; n += tt * tt * (g[0] * x1 + g[1] * y1); }
      tt = 0.5 - x2 * x2 - y2 * y2; if (tt > 0) { g = grad[perm[ii + 1 + perm[jj + 1]] & 7]; tt *= tt; n += tt * tt * (g[0] * x2 + g[1] * y2); }
      return 70 * n; // about -1..1
    };
  })();
  function fbm(x, z, oct) {
    let sum = 0, amp = 0.5, f = 1;
    for (let o = 0; o < oct; o++) { sum += amp * noise2(x * f, z * f); f *= 2.03; amp *= 0.5; }
    return sum;
  }
  function ridged(x, z, oct) {      // sharp crests, like mountain ridgelines
    let sum = 0, amp = 0.55, f = 1, w = 1;
    for (let o = 0; o < oct; o++) {
      let n = 1 - Math.abs(noise2(x * f + 31.7, z * f - 12.3));
      n = n * n * w;
      w = clamp(n * 1.6, 0, 1);
      sum += n * amp; f *= 2.1; amp *= 0.5;
    }
    return sum;
  }
  function heightAt(x, z) {
    const ang = Math.atan2(z, x);
    const wobble = 1 + 0.18 * noise2(Math.cos(ang) * 1.3 + 5, Math.sin(ang) * 1.3 + 5);
    const d = Math.hypot(x, z) / (MR * wobble);
    const detail = fbm(x * 0.9, z * 0.9, 4);
    // Outside the base the ground keeps falling smoothly into the clouds (no edge, no step).
    if (d >= 1) return detail * 0.45 * 0.35 - Math.pow(d - 1, 1.3) * 9;
    const prof = Math.pow(1 - d, 1.35);
    const ridge = ridged(x * 0.2, z * 0.2, 5);
    return MH * prof * (0.6 + 0.55 * ridge) + detail * 0.45 * (0.35 + prof);
  }

  function buildMountain() {
    const SEG = isMobile() ? 190 : 300;
    const SIZE = MR * 4.2;            // wide enough that its edges are far below, lost in haze
    const g = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    let maxH = 0;
    for (let i = 0; i < pos.count; i++) {
      const h = heightAt(pos.getX(i), pos.getZ(i));
      pos.setY(i, h);
      if (h > maxH) maxH = h;
    }
    const fix = MH / maxH;                     // make the summit exactly MH tall
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) * fix);
    g.computeVertexNormals();

    // Colours: forest at the foot → warm and dark rock → snow on high, gentle slopes.
    const nrm = g.attributes.normal;
    const col = new Float32Array(pos.count * 3);
    const forest = new THREE.Color(0x2b2a25), rockDark = new THREE.Color(0x2a2328), rockWarm = new THREE.Color(0x5e4c44),
      rockLight = new THREE.Color(0x7d6d67), snow = new THREE.Color(0xf7f3f8);
    const c = new THREE.Color(), c2 = new THREE.Color();
    const ss = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i);
      const t = pos.getY(i) / MH;               // 0 foot … 1 summit
      const flat = nrm.getY(i);                 // 1 = flat, 0 = vertical cliff
      const n = fbm(x * 0.6, z * 0.6, 3);
      c.copy(rockDark).lerp(rockWarm, clamp(0.5 + n, 0, 1));
      c.lerp(rockLight, ss(0.35, 0.7, t) * 0.5);
      c.lerp(forest, 1 - ss(0.04, 0.16, t + n * 0.05));
      const snowLine = 0.36 + n * 0.1;
      const snowAmt = ss(snowLine, snowLine + 0.12, t) * ss(0.0, 0.22, flat + n * 0.1);
      c2.copy(c).lerp(snow, snowAmt);
      col[i * 3] = c2.r; col[i * 3 + 1] = c2.g; col[i * 3 + 2] = c2.b;
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.55 });
    const mesh = new THREE.Mesh(g, mat);
    mesh.position.y = BASE_Y;
    return mesh;
  }
  const mountain = new THREE.Group();
  mountain.add(buildMountain());
  scene.add(mountain);

  /* ---------- The 5 poster cards ---------- */
  const loader = new THREE.TextureLoader();
  const maxAniso = renderer.capabilities.getMaxAnisotropy();
  const CARD_W = 1.5, CARD_H = 2.25;
  const baseY = [0.9, 1.5, 0.6, 1.8, 1.1];
  const cards = [];
  const hitMeshes = [];
  ACTIVITIES.forEach((a, i) => {
    const tex = loader.load("assets/card-" + a.id + ".jpg");
    tex.encoding = THREE.sRGBEncoding;
    tex.anisotropy = maxAniso;
    const group = new THREE.Group();
    // toneMapped:false keeps the posters' real colours under the cinematic sky lighting.
    const frameMat = new THREE.MeshBasicMaterial({ color: 0xfff4de, transparent: true, toneMapped: false, fog: false });
    const imgMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, toneMapped: false, fog: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    const frame = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W + 0.1, CARD_H + 0.1), frameMat);
    const img = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W, CARD_H), imgMat);
    img.position.z = 0.01;
    img.userData.index = i;
    frame.userData.index = i;
    group.add(frame, img);
    group.userData = { mats: [frameMat, imgMat] };
    group.visible = false;
    scene.add(group);
    cards.push(group);
    hitMeshes.push(img, frame);
  });

  /* ---------- Clouds ----------
     Soft cloud puffs drawn once on small canvases, used as camera-facing sprites.
     Layer 1: a "sea of clouds" around the mountain's foot. Layer 2: puffs drifting around the peak.
     Each puff is pushed away from the mouse ray and springs back. */
  function makeCloudTexture(seed) {
    const r = rng(seed);
    const size = 256;
    const cv = document.createElement("canvas");
    cv.width = cv.height = size;
    const ctx = cv.getContext("2d");
    const gauss = () => (r() + r() + r() - 1.5) / 1.5;
    for (let k = 0; k < 34; k++) {
      const x = size / 2 + gauss() * size * 0.24;
      const y = size * 0.55 + gauss() * size * 0.12 - (k / 34) * size * 0.08;
      const rad = size * (0.1 + r() * 0.2);
      const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
      g.addColorStop(0, "rgba(255,255,255," + (0.1 + r() * 0.08).toFixed(3) + ")");
      g.addColorStop(0.6, "rgba(255,255,255," + (0.05 + r() * 0.04).toFixed(3) + ")");
      g.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, TAU); ctx.fill();
    }
    const t = new THREE.CanvasTexture(cv);
    t.encoding = THREE.sRGBEncoding;
    return t;
  }
  const cloudTextures = [11, 29, 47, 83].map(makeCloudTexture);
  const cr = rng(5);
  const clouds = [];
  function addCloud(home, scale, opacity, tint, orbitSpeed) {
    const mat = new THREE.SpriteMaterial({
      map: cloudTextures[clouds.length % cloudTextures.length], color: tint, transparent: true,
      opacity: opacity, depthWrite: false, toneMapped: false, fog: true,
    });
    const sp = new THREE.Sprite(mat);
    sp.scale.set(scale, scale * 0.6, 1);
    sp.material.rotation = (cr() - 0.5) * 0.3;
    scene.add(sp);
    clouds.push({
      sprite: sp, home: home, angle: Math.atan2(home.z, home.x), radius: Math.hypot(home.x, home.z),
      off: new THREE.Vector3(), vel: new THREE.Vector3(), base: opacity, fade: 1, speed: orbitSpeed, scale: scale,
    });
  }
  const seaCount = isMobile() ? 34 : 48;
  const puffCount = isMobile() ? 10 : 20;
  const warm = new THREE.Color(0xe8b49a), pink = new THREE.Color(0xc98f93), lilac = new THREE.Color(0x9c88a6);
  for (let i = 0; i < seaCount; i++) {
    const a = cr() * TAU, rad = 5.5 + Math.sqrt(cr()) * 8;
    const tint = (i % 3 === 0 ? pink : i % 3 === 1 ? warm : lilac).clone();
    addCloud(new THREE.Vector3(Math.cos(a) * rad, BASE_Y + 0.2 + cr() * 0.9, Math.sin(a) * rad), 3.5 + cr() * 3.5, 0.45 + cr() * 0.3, tint, 0.01 + cr() * 0.015);
  }
  for (let i = 0; i < puffCount; i++) {
    const a = cr() * TAU, rad = 5.8 + cr() * 3;
    addCloud(new THREE.Vector3(Math.cos(a) * rad, BASE_Y + 2.4 + cr() * 4, Math.sin(a) * rad), 1.6 + cr() * 2, 0.22 + cr() * 0.25, warm.clone(), 0.02 + cr() * 0.03);
  }

  // Tiny glowing embers / dust in the air.
  const P = isMobile() ? 220 : 480;
  const pPos = new Float32Array(P * 3), pSpeed = new Float32Array(P);
  const pr = rng(7);
  for (let i = 0; i < P; i++) {
    pPos[i * 3] = (pr() - 0.5) * 26;
    pPos[i * 3 + 1] = pr() * 13 - 4;
    pPos[i * 3 + 2] = (pr() - 0.5) * 20 - 2;
    pSpeed[i] = 0.1 + pr() * 0.3;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const dctx = dot.getContext("2d");
  const grd = dctx.createRadialGradient(16, 16, 0, 16, 16, 16);
  grd.addColorStop(0, "rgba(255,230,190,1)"); grd.addColorStop(1, "rgba(255,230,190,0)");
  dctx.fillStyle = grd; dctx.fillRect(0, 0, 32, 32);
  const particles = new THREE.Points(pGeo, new THREE.PointsMaterial({
    size: 0.07, map: new THREE.CanvasTexture(dot), transparent: true, opacity: 0.7,
    depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
  }));
  scene.add(particles);

  // Sizing.
  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  window.addEventListener("resize", resize);
  resize();

  // Pointer: parallax on desktop, pushes clouds, tap/click a card to open its hype page.
  const pointer = new THREE.Vector2(0, 0);
  let pointerActive = false;
  let lastMove = -10;
  window.addEventListener("pointermove", (e) => {
    pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
    pointer.y = -(e.clientY / window.innerHeight) * 2 + 1;
    pointerActive = true;
    lastMove = performance.now() / 1000;
  }, { passive: true });

  const raycaster = new THREE.Raycaster();
  function cardUnder(clientX, clientY) {
    const v = new THREE.Vector2((clientX / window.innerWidth) * 2 - 1, -(clientY / window.innerHeight) * 2 + 1);
    raycaster.setFromCamera(v, camera);
    const hits = raycaster.intersectObjects(hitMeshes, false);
    for (const h of hits) {
      const i = h.object.userData.index;
      if (cards[i].visible && cards[i].userData.mats[1].opacity > 0.5) return i;
    }
    return -1;
  }
  // Only taps on empty space (not on buttons/text) can hit a card.
  document.addEventListener("click", (e) => {
    if (e.target.closest("a, button, .glass, .card-panel, .phone")) return;
    const i = cardUnder(e.clientX, e.clientY);
    if (i < 0) return;
    const a = ACTIVITIES[i];
    track("hype_open_" + a.id);
    setTimeout(() => { window.location.href = "activity.html?a=" + a.id; }, 160);
  });

  /* ------------------------------------------------------------------
     3. Animation loop: everything follows scroll, smoothed.
  ------------------------------------------------------------------ */
  const camPos = new THREE.Vector3(0, 1.6, 13);
  const camLook = new THREE.Vector3(0, 1.0, 0);
  const tmpPos = new THREE.Vector3(), tmpLook = new THREE.Vector3();
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const ray = new THREE.Ray();
  const tmpV = new THREE.Vector3(), closest = new THREE.Vector3(), push = new THREE.Vector3();
  let ring = 0;
  let last = performance.now();
  let time = 0;
  let hoverCheck = 0;

  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    time += dt;
    const mobile = isMobile();

    const heroT = enterProgress(orbitSec);          // 0 at the top of the page → 1 when the orbit starts
    const orbitP = orbitProgress();
    const passT = smooth(enterProgress(passSec));
    const bookT = smooth(enterProgress(bookSec));
    setActive(clamp(Math.round(orbitP * (N - 1)), 0, N - 1));

    // Ring angle: each card comes to the front in turn.
    const ringTarget = -orbitP * (N - 1) * (TAU / N);
    ring = lerp(ring, ringTarget, reduceMotion ? 1 : 1 - Math.pow(0.0015, dt));

    // Camera path: hero → orbit (centred) → Parent Pass (rise, shift) → Book (centre).
    const zoom = mobile ? 6.5 : 0;
    const inOrbit = smooth(clamp(heroT * 1.15, 0, 1));
    tmpPos.set(mobile ? 0 : -9.5, 1.2, 19 + zoom);
    tmpLook.set(mobile ? 0 : -6.8, mobile ? 3.0 : 2.0, 0);
    tmpPos.lerp(V(0, 1.6, 12 + zoom), inOrbit);
    tmpLook.lerp(V(0, mobile ? -0.8 : 0.9, 0), inOrbit);
    tmpPos.lerp(V(mobile ? 0 : -3.2, 4.4, 13.5 + zoom), passT);
    tmpLook.lerp(V(mobile ? 0 : -1.6, 0.8, 0), passT);
    tmpPos.lerp(V(0, 5.0, 25 + zoom * 2.5), bookT);   // pull back: the whole peak is finally revealed
    tmpLook.lerp(V(0, 5.8, 0), bookT);
    if (pointerActive && !mobile && !reduceMotion) {
      tmpPos.x += pointer.x * 0.5;
      tmpPos.y += pointer.y * 0.3;
    }
    const k = reduceMotion ? 1 : 1 - Math.pow(0.02, dt);
    camPos.lerp(tmpPos, k);
    camLook.lerp(tmpLook, k);
    camera.position.copy(camPos);
    camera.lookAt(camLook);

    // Mountain revolves: slow constant spin + a half turn while you scroll the hero + more during the orbit.
    mountain.rotation.y = (reduceMotion ? 0 : time * 0.05) + heroT * Math.PI + orbitP * 1.2 + passT * 0.6;

    // Cards: hidden in the hero, pop up as the orbit section arrives, fly out after it.
    const pop = clamp((heroT - 0.55) / 0.45, 0, 1);
    const exit = clamp(passT * 1.4, 0, 1);
    const R = (mobile ? 6.4 : 5.6) + exit * 4;
    for (let i = 0; i < N; i++) {
      const g = cards[i];
      const stagger = clamp(pop * 1.6 - i * 0.12, 0, 1);   // cards pop one after another
      const sc = stagger <= 0 ? 0 : easeOutBack(stagger);
      const a = i * (TAU / N) + ring;
      const front = (Math.cos(a) + 1) / 2;
      const bob = reduceMotion ? 0 : Math.sin(time * 0.9 + i * 1.7) * 0.08;
      g.position.set(Math.sin(a) * R, baseY[i] - 0.4 + bob + exit * 2 - (1 - stagger) * 1.2, Math.cos(a) * R);
      g.lookAt(camera.position);
      g.rotation.z += reduceMotion ? 0 : Math.sin(time * 0.6 + i) * 0.03;
      g.scale.setScalar((0.75 + 0.3 * Math.pow(front, 3)) * sc);
      const op = (0.35 + 0.65 * front) * (1 - exit) * stagger;
      g.userData.mats[0].opacity = op;
      g.userData.mats[1].opacity = op;
      g.visible = op > 0.01 && sc > 0.01;
    }

    // Clouds: slow swirl around the mountain + pushed aside by the mouse, then spring back home.
    const mouseLive = pointerActive && (now / 1000 - lastMove) < 1.2;
    if (mouseLive) {
      raycaster.setFromCamera(pointer, camera);
      ray.copy(raycaster.ray);
    }
    for (const c of clouds) {
      if (!reduceMotion) c.angle -= c.speed * dt;   // drift the same way the mountain turns
      const ca = c.angle - mountain.rotation.y;   // clouds turn together with the mountain
      const hx = Math.cos(ca) * c.radius, hz = Math.sin(ca) * c.radius;
      tmpV.set(hx + c.off.x, c.home.y + c.off.y, hz + c.off.z);
      let targetFade = 1;
      if (mouseLive && !reduceMotion) {
        ray.closestPointToPoint(tmpV, closest);
        push.subVectors(tmpV, closest);
        const dist = push.length();
        const reach = c.scale * 0.45 + 0.8;
        if (dist < reach) {
          const f = 1 - dist / reach;
          push.normalize().multiplyScalar(f * 14 * dt);
          c.vel.add(push);
          targetFade = 1 - f * 0.65;   // thin out where the mouse passes
        }
      }
      // spring back + damping
      c.vel.addScaledVector(c.off, -1.6 * dt);
      c.vel.multiplyScalar(Math.pow(0.12, dt));
      c.off.addScaledVector(c.vel, dt * 6);
      c.fade = lerp(c.fade, targetFade, 1 - Math.pow(0.05, dt));
      c.sprite.position.set(hx + c.off.x, c.home.y + c.off.y + (reduceMotion ? 0 : Math.sin(time * 0.3 + c.radius) * 0.06), hz + c.off.z);
      // clouds thin out a little while the cards orbit so the posters stay readable
      const orbitThin = c.home.y > BASE_Y + 1.6 ? 1 - 0.5 * inOrbit * (1 - passT) : 1;
      c.sprite.material.opacity = c.base * c.fade * orbitThin;
    }

    // Embers drift upward and wrap around.
    if (!reduceMotion) {
      const arr = pGeo.attributes.position.array;
      for (let i = 0; i < P; i++) {
        arr[i * 3 + 1] += pSpeed[i] * dt;
        arr[i * 3] += Math.sin(time * 0.5 + i) * 0.002;
        if (arr[i * 3 + 1] > 9) arr[i * 3 + 1] = -4;
      }
      pGeo.attributes.position.needsUpdate = true;
    }

    // Pointer cursor over cards (desktop), checked a few times per second.
    hoverCheck += dt;
    if (!mobile && pointerActive && hoverCheck > 0.12) {
      hoverCheck = 0;
      const cx = (pointer.x + 1) / 2 * window.innerWidth, cy = (1 - pointer.y) / 2 * window.innerHeight;
      const el = document.elementFromPoint(cx, cy);
      const overUI = el && el.closest && el.closest("a, button, .glass, .card-panel, .phone");
      document.body.style.cursor = !overUI && cardUnder(cx, cy) >= 0 ? "pointer" : "";
    }

    renderer.render(scene, camera);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
})();
