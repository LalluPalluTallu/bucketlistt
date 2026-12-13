// rope-ui.js: everything on the homepage that is NOT 3D.
// Loader, left menu, << 01 · BUNGEE >> chip, caption with scrambling text, share, music, reveals.
// Works on its own (flat poster grid) if the 3D scene can't start.
// The 3D scene (js/rope.js) talks to this file through window.RopeUI.

(function () {
  "use strict";

  const N = ACTIVITIES.length;
  const $ = (s) => document.querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const orbitSec = $("#orbit");

  // Book now: tagged link so judges can see our click-throughs.
  try { $("#bookNow").href = bucketLink("site", "booknow"); } catch (e) {}

  /* ---------- Loader ---------- */
  const loader = $("#loader"), pctEl = $("#loaderPct"), bar = $("#loaderBar");
  let pct = 0, target = 25, finished = false, started3d = false;
  const loaderTimer = setInterval(() => {
    pct += Math.max(0.6, (target - pct) * 0.12);
    if (pct > target) pct = target;
    pctEl.textContent = Math.floor(pct);
    bar.style.width = pct + "%";
    if (finished && pct >= 99.5) {
      clearInterval(loaderTimer);
      pctEl.textContent = "100";
      loader.classList.add("gone");
      document.body.classList.add("ready");      // starts the slogan animation
      // Glitch-bar bursts around the rope when each slogan line lands.
      setTimeout(() => { window.RopeUI.burstAt = performance.now(); }, 1600);
      setTimeout(() => { window.RopeUI.burstAt = performance.now(); }, 2650);
      setTimeout(() => loader.remove(), 900);
    }
  }, 40);
  function loadProgress(p) { target = Math.max(target, 25 + clamp(p, 0, 1) * 74); }
  function loadDone() { target = 100; finished = true; }
  // If the 3D code never starts (old phone, blocked CDN), show the flat version.
  setTimeout(() => {
    if (!started3d) fallback();
  }, 9000);
  // Absolute safety net: never keep the loader up more than 14 s.
  setTimeout(loadDone, 14000);

  /* ---------- Text scramble (letters decode from random glyphs) ---------- */
  const glyphs = "!<>-_/[]{}=+*^?#01ABCDEFXYZ";
  const esc = (c) => c === "<" ? "&lt;" : c === ">" ? "&gt;" : c === "&" ? "&amp;" : c;
  function scramble(el, text) {
    if (reduceMotion) { el.textContent = text; return; }
    const old = el.textContent;
    const len = Math.max(old.length, text.length);
    const q = [];
    for (let i = 0; i < len; i++) {
      const start = Math.floor(Math.random() * 10);
      q.push({ from: old[i] || "", to: text[i] || "", start: start, end: start + 6 + Math.floor(Math.random() * 12), ch: "" });
    }
    let f = 0;
    cancelAnimationFrame(el._raf);
    const step = () => {
      let out = "", done = 0;
      for (const it of q) {
        if (f >= it.end) { done++; out += esc(it.to); }
        else if (f >= it.start) {
          if (!it.ch || Math.random() < 0.3) it.ch = glyphs[Math.floor(Math.random() * glyphs.length)];
          out += '<span class="gl">' + esc(it.ch) + "</span>";
        } else out += esc(it.from);
      }
      el.innerHTML = out;
      if (done < q.length) { f++; el._raf = requestAnimationFrame(step); }
    };
    step();
  }

  /* ---------- Menu, chip, caption ---------- */
  const menuList = $("#menuList");
  ACTIVITIES.forEach((a, i) => {
    const li = document.createElement("li");
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = "-> " + a.name.toUpperCase();
    b.addEventListener("click", () => { track("menu_" + a.id); scrollToCard(i); });
    li.appendChild(b);
    menuList.appendChild(li);
  });

  function scrollToCard(i) {
    i = (i + N) % N;
    const top = orbitSec.offsetTop + (orbitSec.offsetHeight - window.innerHeight) * (i / (N - 1));
    window.scrollTo({ top: top + 2, behavior: reduceMotion ? "auto" : "smooth" });
  }
  let active = -1;
  $("#chipPrev").addEventListener("click", () => scrollToCard(Math.max(active, 0) - 1));
  $("#chipNext").addEventListener("click", () => scrollToCard(Math.max(active, 0) + 1));

  const pad = (n) => String(n).padStart(2, "0");
  function setActive(i) {
    if (i === active) return;
    active = i;
    const a = ACTIVITIES[i];
    scramble($("#chipLabel"), pad(i + 1) + " · " + a.name.toUpperCase());
    // Info box text (the box itself is hidden while cards move; infoShow() pops it).
    $("#capTitle").textContent = a.name.toUpperCase();
    $("#capIndex").textContent = pad(i + 1) + " / " + pad(N);
    $("#capTag").textContent = a.tagline;
    $("#capCity").textContent = "📍 " + a.cities;
    const link = $("#capLink");
    link.href = hypeUrl(a);
    link.setAttribute("data-track", "hype_open_" + a.id);
    menuList.querySelectorAll("button").forEach((b, k) => b.classList.toggle("on", k === i));
    if (window.RopeUI.onActive) window.RopeUI.onActive(i);
  }

  /* ---------- Info box: glitch in / out, follows the card, red pointer line ---------- */
  const info = $("#info"), infoLine = $("#infoLine"), infoPath = $("#infoPath"), infoDot = $("#infoDot");
  let infoOn = false, infoIdx = -1, bw = 340, bh = 200;
  function measure() { bw = info.offsetWidth; bh = info.offsetHeight; }
  window.addEventListener("resize", () => { if (infoOn) measure(); });
  function infoShow(on, i) {
    if (on && infoOn && i === infoIdx) return;
    if (!on && !infoOn) return;
    if (on) {
      infoOn = true; infoIdx = i;
      info.classList.remove("out", "on");
      infoLine.classList.remove("on");
      void info.offsetWidth;                 // restart the CSS glitch animation
      info.classList.add("on");
      infoLine.classList.add("on");
      measure();
      const a = ACTIVITIES[i];
      scramble($("#capTitle"), a.name.toUpperCase());
      scramble($("#capIndex"), pad(i + 1) + " / " + pad(N));
    } else {
      infoOn = false; infoIdx = -1;
      info.classList.remove("on");
      info.classList.add("out");
      infoLine.classList.remove("on");
    }
  }
  // ax, ay = the point on the card (screen pixels) the red line starts from.
  function infoPlace(ax, ay, narrow) {
    const W = window.innerWidth, H = window.innerHeight;
    let bx, by, pts;
    if (narrow) {
      bx = (W - bw) / 2;
      by = Math.max(ay - 34 - bh, 112);
      pts = ax + "," + ay + " " + ax + "," + Math.min(by + bh, ay);
    } else {
      bx = Math.min(ax + (H < 500 ? 40 : 130), W - bw - (H < 500 ? 16 : 28));
      by = H < 500 ? clamp(ay - bh / 2, 58, H - bh - 10) : clamp(ay - 130, 90, H - bh - 24);
      const ey = by + 30;
      pts = ax + "," + ay + " " + (ax + 46) + "," + ey + " " + bx + "," + ey;
    }
    info.style.left = bx + "px";
    info.style.top = by + "px";
    infoPath.setAttribute("points", pts);
    infoDot.setAttribute("cx", ax);
    infoDot.setAttribute("cy", ay);
  }

  // Flat fallback grid (only visible when 3D is off): the same muted videos, looping.
  const grid = $("#fallbackGrid");
  ACTIVITIES.forEach((a) => {
    const link = document.createElement("a");
    link.href = hypeUrl(a);
    link.setAttribute("data-track", "hype_open_" + a.id);
    link.innerHTML = '<video src="assets/vid-' + a.id + '.mp4" poster="assets/vid-' + a.id + '.jpg" muted loop playsinline preload="none" aria-label="' + a.name + ' video"></video><span>' + a.name.toUpperCase() + " →</span>";
    grid.appendChild(link);
  });

  // Switch to the flat grid and start its videos (only then, so they never download in the 3D version).
  function fallback() {
    document.body.classList.add("no-webgl");
    grid.querySelectorAll("video").forEach((v) => { v.muted = true; v.play().catch(() => {}); });
    loadDone();
  }

  /* ---------- Scroll progress ---------- */
  function orbitProgress() {
    const r = orbitSec.getBoundingClientRect();
    return clamp(-r.top / (r.height - window.innerHeight), 0, 1);
  }
  function enterProgress(el) {          // 0 when el's top is at the bottom of the screen, 1 at the top
    const r = el.getBoundingClientRect();
    return clamp(1 - r.top / window.innerHeight, 0, 1);
  }
  let ticking = false;
  window.addEventListener("scroll", () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { ticking = false; setActive(Math.round(orbitProgress() * (N - 1))); });
  }, { passive: true });

  /* ---------- Share ---------- */
  async function share(where) {
    const base = (typeof SITE_URL === "string" && SITE_URL.indexOf("YOUR-SITE") === -1) ? SITE_URL : location.origin + location.pathname;
    const url = base + (base.indexOf("?") === -1 ? "?" : "&") + "ref=share";
    const text = "Bro adventure trip plan karte hain? 🔥 Pick one here 👇";
    if (navigator.share) {
      try { await navigator.share({ title: "Pick our adventure", text: text, url: url }); track("share_native_" + where); return; }
      catch (e) { if (e && e.name === "AbortError") return; }
    }
    track("share_whatsapp_" + where);
    window.open("https://wa.me/?text=" + encodeURIComponent(text + " " + url), "_blank", "noopener");
  }
  $("#shareBtn").addEventListener("click", () => share("home"));
  $("#sharePill").addEventListener("click", () => share("pill"));

  /* ---------- Music (starts on the first tap; browsers block sound before that) ---------- */
  const audio = $("#bgm"), soundBtn = $("#soundBtn");
  let wantSound = true, playing = false, fadeTimer = null;
  try { if (localStorage.getItem("pp_sound") === "off") wantSound = false; } catch (e) {}
  function paintSound() {
    soundBtn.textContent = playing ? "🔊" : "🔇";
    soundBtn.setAttribute("aria-pressed", playing ? "true" : "false");
    soundBtn.setAttribute("aria-label", playing ? "Mute music" : "Play music");
  }
  function fadeTo(v, done) {
    clearInterval(fadeTimer);
    fadeTimer = setInterval(() => {
      const up = v > audio.volume;
      const next = audio.volume + (up ? 0.03 : -0.05);
      if ((up && next >= v) || (!up && next <= v)) { audio.volume = clamp(v, 0, 1); clearInterval(fadeTimer); if (done) done(); }
      else audio.volume = clamp(next, 0, 1);
    }, 60);
  }
  let reelHold = false;                 // a Parent Pass answer is playing: keep the music quiet
  function startMusic() {
    if (reelHold) return;
    audio.volume = 0;
    const p = audio.play();
    if (p && p.then) p.then(() => { if (reelHold) { audio.pause(); return; } playing = true; paintSound(); fadeTo(0.35); }).catch(() => { playing = false; paintSound(); });
  }
  function stopMusic() { playing = false; paintSound(); fadeTo(0, () => audio.pause()); }
  paintSound();
  soundBtn.addEventListener("click", () => {
    if (playing) { stopMusic(); wantSound = false; track("sound_off"); }
    else { wantSound = true; startMusic(); track("sound_on"); }
    try { localStorage.setItem("pp_sound", wantSound ? "on" : "off"); } catch (e) {}
  });
  function firstGesture(e) {
    if (e.target && e.target.closest && e.target.closest("#soundBtn")) return;
    ["pointerdown", "keydown", "touchstart"].forEach((t) => window.removeEventListener(t, firstGesture));
    if (wantSound && !playing) startMusic();
  }
  ["pointerdown", "keydown", "touchstart"].forEach((t) => window.addEventListener(t, firstGesture, { passive: true }));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) audio.pause();
    else if (playing) audio.play().catch(() => {});
  });

  /* ---------- Reveals ---------- */
  const io = new IntersectionObserver((entries) => {
    entries.forEach((en) => { if (en.isIntersecting) { en.target.classList.add("shown"); io.unobserve(en.target); } });
  }, { threshold: 0.2 });
  document.querySelectorAll(".reveal").forEach((el) => { if (!el.closest(".split-layer")) io.observe(el); });   // split layers reveal themselves
  /* ---------- Book now: diagonal banners of adventure words that scroll and glitch ---------- */
  const SCR = "ABCDEFGHIJKLMNOPQRSTUVWXYZ#%&*/<>0123456789";
  document.querySelectorAll(".tape-track").forEach((track) => {
    const words = track.dataset.words.split("|");
    const html = words.map((w) => '<span class="tape-w" data-w="' + w + '">' + w + "</span>").join("");
    track.innerHTML = html + html + html + html;             // repeated so the loop never shows a gap (it moves by half)
  });
  const tapeWords = [...document.querySelectorAll(".tape-w")];
  if (!reduceMotion && tapeWords.length) {
    const bookSecEl = document.getElementById("book");
    let tapesOn = false;
    new IntersectionObserver((en) => { tapesOn = en[0].isIntersecting; }).observe(bookSecEl);
    setInterval(() => {
      if (!tapesOn || document.hidden) return;
      for (let n = 0; n < 3; n++) {
        const el = tapeWords[(Math.random() * tapeWords.length) | 0], word = el.dataset.w;
        el.classList.remove("glitch"); void el.offsetWidth; el.classList.add("glitch");
        let t = 0;
        const iv = setInterval(() => {                          // letters scramble, then settle left to right
          t++;
          el.textContent = word.split("").map((ch, k) => (ch === " " || k < t * 2 ? ch : SCR[(Math.random() * SCR.length) | 0])).join("");
          if (t * 2 >= word.length) { clearInterval(iv); el.textContent = word; }
        }, 45);
      }
    }, 650);
  }

  /* ---------- The fluid split into Parent Pass ----------
     A liquid surface (wavy, sloshing, throwing droplets) rises up the screen as #parent-pass scrolls in.
     Below it: the Parent Pass layer. Above it: the adventure cards and rope. */
  const PP_LEN = 4.5;                                      // section height in screens (3D mode): rise in + 4 reel steps + a pause on the last
  const fluidState = { t: 0, A: 0, base: 0, time: 0 };
  function passProgress() {                                // 0 when Parent Pass has just landed, 1 when the last reel is at the front
    const sec = document.getElementById("parent-pass"); if (!sec) return 0;
    return clamp(-sec.getBoundingClientRect().top / (window.innerHeight * (PP_LEN - 1.5)), 0, 1);
  }
  const fpSec = document.getElementById("parent-pass"), fpLayer = document.getElementById("passLayer"), fpCan = document.getElementById("fluidEdge");
  if (fpSec && fpLayer && fpCan) {
    const fctx = fpCan.getContext("2d"), fpReveals = [...fpLayer.querySelectorAll(".reveal")], fpGrid = fpLayer.querySelector(".pass-grid");
    const fpPadY = 150;                                     // top + bottom padding of the layer
    let fpT = -1, fTime = 0, fLast = performance.now(), drops = [], landed = false;
    const PTS = 48;
    const surf = (x, W, H, t, time) => {                   // y of the liquid surface at x
      const A = H * (W < 720 ? 0.045 : 0.06) * (0.3 + 0.7 * Math.sin(Math.PI * t));
      const base = (1 - t) * (H + 2.2 * A) - 1.1 * A;
      const u = x / W * Math.PI * 2;
      return base + A * (0.55 * Math.sin(u * 1.2 + time * 1.7) + 0.3 * Math.sin(u * 2.9 - time * 2.4) + 0.25 * Math.sin(u * 0.6 + time * 0.8 + 1.3));
    };
    function fpDraw(now) {
      const dt = Math.min((now - fLast) / 1000, 0.05); fLast = now; fTime += reduceMotion ? 0 : dt;
      let t = enterProgress(fpSec);
      if (reduceMotion) t = t > 0.5 ? 1 : 0;
      const W = window.innerWidth, H = window.innerHeight;
      const on = t > 0 && t < 1;
      fpLayer.style.visibility = t > 0 ? "visible" : "hidden";
      fpLayer.classList.toggle("full", t > 0.9);
      // Tall content (phones): the section gets longer and the content scrolls up inside the layer once it has landed
      // 3D mode: the section is long, so the 5 reels can orbit the rope while you scroll (js/rope.js).
      // Without 3D, tall content (phones) scrolls up inside the layer once it has landed.
      const has3d = document.body.classList.contains("has-3d");
      const over = has3d ? 0 : Math.max(0, fpGrid.offsetHeight + fpPadY - H);
      const wantH = Math.round(has3d ? H * PP_LEN : H * 1.7 + over);
      if (fpSec.offsetHeight !== wantH) fpSec.style.height = wantH + "px";
      fpLayer.classList.toggle("tall", over > 0);
      const rTop = fpSec.getBoundingClientRect().top;
      fpGrid.style.transform = over > 0 ? "translateY(" + (-Math.min(over, Math.max(0, -rTop))) + "px)" : "";
      const push = Math.min(0, fpSec.getBoundingClientRect().bottom - H);      // Book now's split pushes it up later
      fpLayer.style.transform = push ? "translateY(" + push + "px)" : "";
      // Tell the 3D rope where the liquid surface is: its pulses turn green below it.
      { const A = H * (W < 720 ? 0.045 : 0.06) * (0.3 + 0.7 * Math.sin(Math.PI * t)); fluidState.t = t; fluidState.A = A; fluidState.base = (1 - t) * (H + 2.2 * A) - 1.1 * A; fluidState.time = fTime; }
      if (t > 0.72 !== landed) { landed = t > 0.72; fpReveals.forEach((el) => el.classList.toggle("shown", landed)); }
      if (!on) {
        if (fpT !== t) { fpLayer.style.clipPath = t >= 1 ? "none" : "inset(100% 0 0 0)"; fpCan.style.visibility = "hidden"; drops = []; }
        fpT = t; return;
      }
      fpT = t;
      // clip the layer to everything below the surface
      const pts = [];
      for (let i = 0; i <= PTS; i++) { const x = i / PTS * W; pts.push(x.toFixed(1) + "px " + surf(x, W, H, t, fTime).toFixed(1) + "px"); }
      fpLayer.style.clipPath = "polygon(" + pts.join(",") + "," + W + "px " + H + "px,0px " + H + "px)";
      // draw the surface: a glowing double line, a sheen just under it, and droplets thrown up
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      if (fpCan.width !== Math.round(W * dpr) || fpCan.height !== Math.round(H * dpr)) { fpCan.width = Math.round(W * dpr); fpCan.height = Math.round(H * dpr); }
      fpCan.style.visibility = "visible";
      fctx.setTransform(dpr, 0, 0, dpr, 0, 0); fctx.clearRect(0, 0, W, H);
      const path = (off, t2) => { fctx.beginPath(); for (let i = 0; i <= PTS; i++) { const x = i / PTS * W, y = surf(x, W, H, t2, fTime + off) ; i ? fctx.lineTo(x, y) : fctx.moveTo(x, y); } };
      path(0, t); fctx.lineTo(W, H); fctx.lineTo(0, H); fctx.closePath();
      const yMid = surf(W / 2, W, H, t, fTime), sheen = fctx.createLinearGradient(0, yMid - 40, 0, yMid + 120);
      sheen.addColorStop(0, "rgba(111,224,163,0)"); sheen.addColorStop(0.3, "rgba(111,224,163,.22)"); sheen.addColorStop(1, "rgba(111,224,163,0)");
      fctx.fillStyle = sheen; fctx.fill();
      fctx.lineJoin = "round"; fctx.lineCap = "round";
      path(0.9, Math.min(1, t + 0.025)); fctx.strokeStyle = "rgba(15,160,140,.45)"; fctx.lineWidth = 2; fctx.stroke();      // a second, lagging ripple
      path(0, t); fctx.shadowColor = "rgba(111,224,163,.9)"; fctx.shadowBlur = 22; fctx.strokeStyle = "rgba(111,224,163,.85)"; fctx.lineWidth = 5; fctx.stroke();
      fctx.shadowBlur = 0; fctx.strokeStyle = "#EFFFF5"; fctx.lineWidth = 1.6; fctx.stroke();
      // droplets
      const amp = Math.sin(Math.PI * t);
      if (!reduceMotion && Math.random() < dt * (10 + 30 * amp)) {
        const x = Math.random() * W, y = surf(x, W, H, t, fTime);
        drops.push({ x: x, y: y, vx: (Math.random() - 0.5) * 80, vy: -(120 + Math.random() * 260) * (0.5 + amp), r: 2 + Math.random() * 4.5, c: Math.random() < 0.75 ? "111,224,163" : "255,210,122" });
      }
      fctx.shadowColor = "rgba(111,224,163,.8)"; fctx.shadowBlur = 12;
      drops = drops.filter((d) => {
        d.vy += 620 * dt; d.x += d.vx * dt; d.y += d.vy * dt;
        if (d.vy > 0 && d.y > surf(d.x, W, H, t, fTime)) return false;   // fell back into the liquid
        fctx.fillStyle = "rgba(" + d.c + ",.9)"; fctx.beginPath(); fctx.ellipse(d.x, d.y, d.r * 0.8, d.r * (1 + Math.min(Math.abs(d.vy) / 600, 0.8)), 0, 0, Math.PI * 2); fctx.fill();
        return true;
      });
      fctx.shadowBlur = 0;
    }
    (function fpLoop(now) { requestAnimationFrame(fpLoop); if (!document.hidden) fpDraw(now); })(performance.now());
  }

  /* ---------- The split into Book now ----------
     A slanted cut line sweeps up the screen as #book scrolls in. Below the line: the Book now layer
     (fixed, so it stays put while the Parent Pass block scrolls away above the line). */
  const splitBook = document.getElementById("book"), splitLayer = document.getElementById("splitLayer"), splitEdge = document.getElementById("splitEdge");
  const splitLines = splitEdge ? [...splitEdge.querySelectorAll("line")] : [];
  let splitT = 0;
  function updSplit() {
    if (!splitLayer) return;
    let t = enterProgress(splitBook);
    if (reduceMotion) t = t > 0.5 ? 1 : 0;
    splitT = t;
    const W = window.innerWidth, H = window.innerHeight, narrow = W < 720;
    const drop = narrow ? 12 : 30;                         // how much higher the right end of the line is (% of height)
    const yl = (100 + drop) - (100 + drop) * t, yr = yl - drop;
    splitLayer.style.visibility = t > 0 ? "visible" : "hidden";
    splitLayer.style.clipPath = t >= 1 ? "none" : "polygon(0 " + yl + "%, 100% " + yr + "%, 100% 100%, 0 100%)";
    const push = Math.min(0, splitBook.getBoundingClientRect().bottom - H);   // the footer pushes the layer up at the end
    splitLayer.style.transform = push ? "translateY(" + push + "px)" : "";
    splitLayer.classList.toggle("full", t > 0.9);
    splitLayer.classList.toggle("landed", t > 0.78);
    const edgeOn = t > 0 && t < 1;
    splitEdge.style.visibility = edgeOn ? "visible" : "hidden";
    if (edgeOn) splitLines.forEach((l) => {
      l.setAttribute("x1", -20); l.setAttribute("y1", yl / 100 * H + (yl - yr) / 100 * H * 20 / W);
      l.setAttribute("x2", W + 20); l.setAttribute("y2", yr / 100 * H - (yl - yr) / 100 * H * 20 / W);
    });
    if (window.RopeUI) window.RopeUI.splitT = t;
  }
  let splitTick = false;
  const splitReq = () => { if (splitTick) return; splitTick = true; requestAnimationFrame(() => { splitTick = false; updSplit(); }); };
  window.addEventListener("scroll", splitReq, { passive: true });
  window.addEventListener("resize", splitReq);
  setTimeout(updSplit, 0);

  /* Book now's own effect: light streaks rushing out of the middle (warp), fast while the split happens, then cruising */
  const warp = document.getElementById("warp");
  if (warp && !reduceMotion) {
    const wctx = warp.getContext("2d"), COLS = ["255,244,222", "255,210,122", "238,49,36", "255,138,61"];
    const S = (window.innerWidth < 720 ? 160 : 320), stars = [];
    for (let i = 0; i < S; i++) stars.push({ x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) * 2, z: Math.random(), c: COLS[i % 4] });
    let wLast = performance.now(), wSpeed = 0.2;
    (function warpFrame(now) {
      requestAnimationFrame(warpFrame);
      const dt = Math.min((now - wLast) / 1000, 0.05); wLast = now;
      if (splitT <= 0 || document.hidden) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5), W = warp.clientWidth, H = warp.clientHeight;
      if (warp.width !== Math.round(W * dpr) || warp.height !== Math.round(H * dpr)) { warp.width = Math.round(W * dpr); warp.height = Math.round(H * dpr); }
      wctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      wctx.fillStyle = "rgba(6,4,8,0.32)"; wctx.fillRect(0, 0, W, H);           // short trails
      const target = splitT < 1 ? 1.6 : 0.28;                                   // warp while splitting, cruise after
      wSpeed += (target - wSpeed) * (1 - Math.pow(0.08, dt));
      const cx = W / 2, cy = H * 0.52, sc = Math.max(W, H) * 0.42;
      wctx.lineCap = "round";
      for (const st of stars) {
        const pz = st.z; st.z -= wSpeed * dt * 0.5;
        if (st.z <= 0.02) { st.x = (Math.random() - 0.5) * 2; st.y = (Math.random() - 0.5) * 2; st.z = 1; continue; }
        const x1 = cx + st.x / pz * sc, y1 = cy + st.y / pz * sc, x2 = cx + st.x / st.z * sc, y2 = cy + st.y / st.z * sc;
        const a = Math.min(1, (1 - st.z) * 1.4);
        wctx.strokeStyle = "rgba(" + st.c + "," + a.toFixed(3) + ")"; wctx.lineWidth = (1 - st.z) * 2.6 + 0.4;
        wctx.beginPath(); wctx.moveTo(x1, y1); wctx.lineTo(x2, y2); wctx.stroke();
      }
    })(performance.now());
  }

  /* ---------- Parent Pass: 5 parent questions, each answered by a vertical reel ----------
     Tap a question (or its reel) to play that answer with sound; the others pause and dim.
     The background music fades out while an answer plays and comes back after. */
  const PP = { sound: false, infoShow: () => {}, infoPlace: () => {}, audio: () => {}, toggleSound: () => {}, pick: 0 };
  const pqItems = [...document.querySelectorAll(".pq")], pqList = document.querySelector(".pq-list");
  if (pqItems.length) {
    let musicWasOn = false;
    const vidOf = (li) => li.querySelector("video");
    function pqStopAll(except) {
      pqItems.forEach((li) => { if (li !== except) { vidOf(li).pause(); li.classList.remove("on"); } });
    }
    function pqRefresh() {
      const any = pqItems.some((li) => !vidOf(li).paused);
      pqList.classList.toggle("has-on", any);
      if (!any) reelHold = false;
      if (!any && musicWasOn) { musicWasOn = false; if (wantSound) startMusic(); }
    }
    function pqToggle(li) {
      const v = vidOf(li);
      if (!v.paused) { v.pause(); return; }
      pqStopAll(li);
      reelHold = true;
      if (playing || !audio.paused) { musicWasOn = true; stopMusic(); }
      v.muted = false; v.currentTime = v.ended ? 0 : v.currentTime;
      li.classList.add("on");
      v.play().catch(() => { li.classList.remove("on"); pqRefresh(); });
      track("pp_play_q" + li.dataset.q);
      if (pqList.scrollWidth > pqList.clientWidth + 4) li.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: "nearest", inline: "center" });
    }
    pqItems.forEach((li) => {
      const v = vidOf(li), bar = li.querySelector(".pq-bar i");
      li.querySelector(".pq-reel").addEventListener("click", () => pqToggle(li));
      li.querySelector(".pq-ask").addEventListener("click", () => pqToggle(li));
      v.addEventListener("play", () => { li.classList.add("playing"); pqRefresh(); });
      v.addEventListener("pause", () => { li.classList.remove("playing"); pqRefresh(); });
      v.addEventListener("ended", () => { li.classList.remove("on"); bar.style.transform = "scaleX(0)"; });
      v.addEventListener("timeupdate", () => { if (v.duration) bar.style.transform = "scaleX(" + (v.currentTime / v.duration).toFixed(4) + ")"; });
      li.querySelector(".pq-send").addEventListener("click", () => ppShare(li.dataset.q, li.querySelector(".pq-ask").lastChild.textContent.trim()));
    });
    // stop the answers once Parent Pass leaves the screen (back up to the adventures, or on to Book now)
    window.addEventListener("scroll", () => {
      const r = fpSec.getBoundingClientRect();
      if (r.top > window.innerHeight * 0.4 || r.bottom < window.innerHeight * 0.5) { if (pqItems.some((li) => !vidOf(li).paused)) pqStopAll(null); }
    }, { passive: true });

    // Send to Mummy/Papa on WhatsApp: a link back to this section (?pp=N opens on that answer)
    async function ppShare(q, question) {
      const base = (typeof SITE_URL === "string" && SITE_URL.indexOf("YOUR-SITE") === -1) ? SITE_URL : location.origin + location.pathname;
      const url = base + (base.indexOf("?") === -1 ? "?" : "&") + "ref=parent_pass" + (q ? "&pp=" + q : "") + "#parent-pass";
      const text = q ? "Aapka sawaal: \"" + question + "\" Iska jawab ye raha 👇" : "Aapke saare sawaalon ke jawab yahan hain 🙏 Ek baar dekh lo 👇";
      if (navigator.share) {
        try { await navigator.share({ title: "Parent Pass", text: text, url: url }); track("pp_share_native_" + (q || "all")); return; }
        catch (e) { if (e && e.name === "AbortError") return; }
      }
      track("pp_share_whatsapp_" + (q || "all"));
      window.open("https://wa.me/?text=" + encodeURIComponent(text + " " + url), "_blank", "noopener");
    }
    const ppSend = document.getElementById("ppSend");
    if (ppSend) ppSend.addEventListener("click", () => ppShare(null));

    /* 3D mode: the reels orbit the rope (js/rope.js). The front reel plays muted; this box shows its
       question, the Bucketlistt line and the buttons. Sound stays on for the next reels once turned on. */
    const ppInfo = document.getElementById("ppInfo"), ppBody = document.getElementById("ppBody"),
          ppNum = document.getElementById("ppNum"), ppMute = document.getElementById("ppMute"), ppSendOne = document.getElementById("ppSendOne");
    const ppDots = document.getElementById("ppDots");
    let ppIdx = -1, ppOn = false, typeTimer = null;
    function typeOut(el, text) {                         // types the question in, with a scramble on the next letter
      clearInterval(typeTimer);
      if (reduceMotion) { el.textContent = text; return; }
      const glyphs = "!<>-_\\/[]{}=+*^?#";
      let n = 0;
      typeTimer = setInterval(() => {
        n += 1;
        el.textContent = text.slice(0, n) + (n < text.length ? glyphs[Math.floor(Math.random() * glyphs.length)] : "");
        if (n >= text.length) clearInterval(typeTimer);
      }, 28);
    }
    function paintMute() {
      ppMute.textContent = PP.sound ? "🔊 Sound on" : "🔇 Sound";
      ppMute.setAttribute("aria-pressed", PP.sound ? "true" : "false");
      ppMute.classList.toggle("on", PP.sound);
    }
    PP.toggleSound = () => { PP.sound = !PP.sound; paintMute(); track(PP.sound ? "pp_sound_on" : "pp_sound_off"); };
    ppMute.addEventListener("click", PP.toggleSound);
    ppSendOne.addEventListener("click", () => { if (ppIdx >= 0) ppShare(String(ppIdx + 1), pqItems[ppIdx].querySelector(".pq-ask").lastChild.textContent.trim()); });
    paintMute();
    PP.infoShow = (on, i) => {
      if (on && i !== ppIdx) {
        ppIdx = i;
        const li = pqItems[i];
        ppNum.textContent = "0" + (i + 1) + " / 0" + pqItems.length;
        [...ppDots.children].forEach((d, k) => d.classList.toggle("on", k === i));
        // Minimal: a small label, the question in big type (typed out), then the Bucketlistt line
        ppBody.innerHTML = '<p class="mono pi-k">PARENTS ASK</p><p class="pi-q"><span></span><b class="pi-caret"></b></p>';
        [".pq-quote", ".pq-more"].forEach((sel) => { const el = li.querySelector(sel); if (el) ppBody.appendChild(el.cloneNode(true)); });
        typeOut(ppBody.querySelector(".pi-q span"), li.querySelector(".pq-ask").lastChild.textContent.trim());
        if (ppOn) { ppInfo.classList.remove("on"); void ppInfo.offsetWidth; ppInfo.classList.add("on"); }
      }
      if (on === ppOn) return;
      ppOn = on;
      ppInfo.classList.toggle("on", on);
      ppInfo.parentElement.classList.toggle("info-on", on);
    };
    PP.infoPlace = (ax, ay, narrow) => {
      const W = window.innerWidth, H = window.innerHeight, bw = ppInfo.offsetWidth, bh = ppInfo.offsetHeight;
      let bx, by;
      if (narrow) { bx = (W - bw) / 2; by = Math.max(ay - 18 - bh, 96); }
      else if (H < 500) { bx = Math.min(ax + 28, W - bw - 16); by = clamp(ay - bh / 2, 58, H - bh - 10); }   // phone held sideways
      else { bx = Math.min(ax + 48, W - bw - 28); by = clamp(ay - bh / 2, 96, H - bh - 110); }
      ppInfo.style.left = Math.round(bx) + "px"; ppInfo.style.top = Math.round(by) + "px";
    };
    // A reel is playing out loud: the background music steps aside, and comes back after.
    PP.audio = (on) => {
      if (on) { reelHold = true; if (playing || !audio.paused) { musicWasOn = true; stopMusic(); } }
      else { reelHold = false; if (musicWasOn) { musicWasOn = false; if (wantSound) startMusic(); } }
    };
    PP.pick = Math.max(0, (parseInt(new URLSearchParams(location.search).get("pp"), 10) || 1) - 1);

    // Opened from a shared link with ?pp=N: highlight that answer (and bring it into view on phones)
    const want = parseInt(new URLSearchParams(location.search).get("pp"), 10);
    const pick = pqItems[want - 1];
    if (pick) {
      pick.classList.add("pick");
      setTimeout(() => { if (pqList.scrollWidth > pqList.clientWidth + 4) pqList.scrollLeft = pick.offsetLeft - (pqList.clientWidth - pick.offsetWidth) / 2; }, 600);
    }
  }

  /* ---------- Shared with the 3D scene ---------- */
  window.RopeUI = {
    N: N,
    reduceMotion: reduceMotion,
    orbitProgress: orbitProgress,
    enterProgress: enterProgress,
    scrollToCard: scrollToCard,
    getActive: () => Math.max(active, 0),
    started: () => { started3d = true; },
    loadProgress: loadProgress,
    loadDone: loadDone,
    fallback: fallback,
    infoShow: infoShow,
    infoPlace: infoPlace,
    passProgress: passProgress,
    fluid: fluidState,
    pp: PP,
    onActive: null,
  };
  setActive(0);
})();
