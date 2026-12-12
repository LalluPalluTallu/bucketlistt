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
      bx = Math.min(ax + 130, W - bw - 28);
      by = clamp(ay - 130, 90, H - bh - 24);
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
  function startMusic() {
    audio.volume = 0;
    const p = audio.play();
    if (p && p.then) p.then(() => { playing = true; paintSound(); fadeTo(0.35); }).catch(() => { playing = false; paintSound(); });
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
  document.querySelectorAll(".reveal").forEach((el) => io.observe(el));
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

  /* ---------- Parent Pass block: spotlight follows the pointer, card and phone tilt a little ---------- */
  if (!reduceMotion && window.matchMedia("(hover: hover)").matches) {
    const passSec = document.querySelector(".pass"), passCard = document.querySelector(".pass-copy"), passPhone = document.querySelector(".pass .phone");
    if (passSec && passCard && passPhone) {
      passSec.addEventListener("pointermove", (e) => {
        const r = passCard.getBoundingClientRect();
        passCard.style.setProperty("--mx", (e.clientX - r.left) + "px");
        passCard.style.setProperty("--my", (e.clientY - r.top) + "px");
        const nx = e.clientX / window.innerWidth - 0.5, ny = e.clientY / window.innerHeight - 0.5;
        passCard.style.setProperty("--ry", (nx * 4).toFixed(2) + "deg");
        passCard.style.setProperty("--rx", (-ny * 3).toFixed(2) + "deg");
        passPhone.style.setProperty("--ry", (nx * 14).toFixed(2) + "deg");
        passPhone.style.setProperty("--rx", (-ny * 10).toFixed(2) + "deg");
      }, { passive: true });
      passSec.addEventListener("pointerleave", () => {
        ["--rx", "--ry"].forEach((k) => { passCard.style.setProperty(k, "0deg"); passPhone.style.setProperty(k, "0deg"); });
      });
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
    onActive: null,
  };
  setActive(0);
})();
