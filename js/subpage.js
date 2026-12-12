// subpage.js: shared utilities for activity.html and parent-pass.html
// Handles WebGL particles, tactile SFX (pop/tick/unlock), activity lookups, and clipboard/URL helpers.

(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FEAR_LABELS = ["", "Chill", "Easy", "Brave", "Bold", "Unhinged"];

  let soundOn = false;
  let userToggledOff = false;
  let sfxPop = null;
  let sfxTick = null;
  let sfxUnlock = null;
  let lastTickAt = 0;

  function loadAudio(src, vol) {
    try {
      const a = new Audio(src);
      a.preload = "auto";
      a.volume = vol;
      return a;
    } catch (e) {
      return null;
    }
  }

  function safePlay(audio) {
    if (!audio) return;
    try {
      audio.currentTime = 0;
      const p = audio.play();
      if (p && typeof p.catch === "function") p.catch(function () {});
    } catch (e) {}
  }

  function initSound(onChange) {
    sfxPop = loadAudio("assets/sfx-pop.mp3", 0.35);
    sfxTick = loadAudio("assets/sfx-tick.mp3", 0.22);
    sfxUnlock = loadAudio("assets/sfx-unlock.mp3", 0.55);

    const btn = document.getElementById("sfxToggle");
    if (!btn) return;

    btn.addEventListener("click", function () {
      soundOn = !soundOn;
      userToggledOff = !soundOn;
      btn.textContent = soundOn ? "🔊" : "🔇";
      btn.setAttribute("aria-pressed", soundOn ? "true" : "false");
      if (soundOn) playPop();
      if (typeof onChange === "function") onChange(soundOn);
    });
  }

  function playPop() {
    if (!soundOn) return;
    safePlay(sfxPop);
  }

  function playTick() {
    if (!soundOn) return;
    const now = performance.now();
    if (now - lastTickAt < 45) return;
    lastTickAt = now;
    safePlay(sfxTick);
  }

  // Unlock chimes on direct tap of "Allowed ✅" unless the user explicitly muted sound.
  function playUnlock() {
    if (userToggledOff) return;
    safePlay(sfxUnlock);
  }

  function isSoundOn() {
    return soundOn;
  }

  // ---------- Three.js floating particle stage (matches index.html) ----------
  function initParticles() {
    const canvas = document.getElementById("bgParticles");
    if (!canvas || reduce || !window.THREE) return;

    try {
      const renderer = new THREE.WebGLRenderer({ canvas: canvas, alpha: true, antialias: false, powerPreference: "low-power" });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(window.innerWidth, window.innerHeight);

      const scene = new THREE.Scene();
      const camera = new THREE.PerspectiveCamera(55, window.innerWidth / window.innerHeight, 0.1, 100);
      camera.position.z = 14;

      const spriteCanvas = document.createElement("canvas");
      spriteCanvas.width = 32;
      spriteCanvas.height = 32;
      const ctx = spriteCanvas.getContext("2d");
      const grad = ctx.createRadialGradient(16, 16, 1, 16, 16, 16);
      grad.addColorStop(0, "rgba(255,255,255,1)");
      grad.addColorStop(0.5, "rgba(255,255,255,0.65)");
      grad.addColorStop(1, "rgba(255,255,255,0)");
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 32, 32);
      const sprite = new THREE.CanvasTexture(spriteCanvas);

      const count = window.innerWidth < 768 ? 280 : 720;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const palette = [
        new THREE.Color("#EE3124"),
        new THREE.Color("#F5B301"),
        new THREE.Color("#1E9E5A"),
        new THREE.Color("#EE7A4F"),
        new THREE.Color("#52B2BF"),
      ];

      for (let i = 0; i < count; i++) {
        positions[i * 3] = (Math.random() - 0.5) * 32;
        positions[i * 3 + 1] = (Math.random() - 0.5) * 24;
        positions[i * 3 + 2] = (Math.random() - 0.5) * 18;
        const c = palette[i % palette.length];
        colors[i * 3] = c.r;
        colors[i * 3 + 1] = c.g;
        colors[i * 3 + 2] = c.b;
      }

      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
      geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));

      const mat = new THREE.PointsMaterial({
        size: window.innerWidth < 768 ? 0.28 : 0.24,
        map: sprite,
        vertexColors: true,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });

      const points = new THREE.Points(geo, mat);
      scene.add(points);

      let targetX = 0;
      let targetY = 0;
      window.addEventListener("pointermove", function (e) {
        targetX = (e.clientX / window.innerWidth - 0.5) * 1.2;
        targetY = -(e.clientY / window.innerHeight - 0.5) * 0.9;
      }, { passive: true });

      window.addEventListener("resize", function () {
        camera.aspect = window.innerWidth / window.innerHeight;
        camera.updateProjectionMatrix();
        renderer.setSize(window.innerWidth, window.innerHeight);
      });

      const clock = new THREE.Clock();
      function animate() {
        requestAnimationFrame(animate);
        const t = clock.getElapsedTime();
        const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        const scrollRatio = window.scrollY / maxScroll;
        points.rotation.y = t * 0.03 + targetX * 0.16;
        points.rotation.x = Math.sin(t * 0.15) * 0.05 + targetY * 0.12 + scrollRatio * 0.2;
        points.position.y = Math.sin(t * 0.4) * 0.18;
        renderer.render(scene, camera);
      }
      animate();
    } catch (e) {
      /* skip WebGL gracefully if unavailable */
    }
  }

  function findActivity(id) {
    if (!id || !Array.isArray(ACTIVITIES)) return null;
    return ACTIVITIES.find(function (a) { return a.id === id; }) || null;
  }

  function activityIndex(id) {
    if (!id || !Array.isArray(ACTIVITIES)) return -1;
    return ACTIVITIES.findIndex(function (a) { return a.id === id; });
  }

  function formatINR(num) {
    return "₹" + Number(num).toLocaleString("en-IN");
  }

  function renderFearBadge(intensity) {
    const level = Math.max(1, Math.min(5, Number(intensity) || 1));
    let dots = "";
    for (let n = 1; n <= 5; n++) {
      dots += '<i class="' + (n <= level ? "on" : "") + '"></i>';
    }
    return (
      '<span class="fear" aria-label="Fear meter: ' + level + " of 5, " + FEAR_LABELS[level] + '">' +
        '<span class="fear-dots" aria-hidden="true">' + dots + "</span>" + FEAR_LABELS[level] +
      "</span>"
    );
  }

  function pageUrlBase(fileName) {
    if (typeof SITE_URL === "string" && SITE_URL.indexOf("YOUR-SITE") === -1) {
      return SITE_URL.replace(/\/+$/, "") + "/" + fileName;
    }
    const dir = location.pathname.replace(/[^/]*$/, "");
    return location.origin + dir + fileName;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function copyText(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      return navigator.clipboard.writeText(text);
    }
    return new Promise(function (resolve, reject) {
      try {
        const ta = document.createElement("textarea");
        ta.value = text;
        ta.setAttribute("readonly", "");
        ta.style.position = "fixed";
        ta.style.left = "-9999px";
        document.body.appendChild(ta);
        ta.select();
        document.execCommand("copy");
        document.body.removeChild(ta);
        resolve();
      } catch (err) {
        reject(err);
      }
    });
  }

  window.Subpage = {
    reduce: reduce,
    FEAR_LABELS: FEAR_LABELS,
    initSound: initSound,
    playPop: playPop,
    playTick: playTick,
    playUnlock: playUnlock,
    isSoundOn: isSoundOn,
    initParticles: initParticles,
    findActivity: findActivity,
    activityIndex: activityIndex,
    formatINR: formatINR,
    renderFearBadge: renderFearBadge,
    pageUrlBase: pageUrlBase,
    escapeHtml: escapeHtml,
    copyText: copyText,
  };
})();
