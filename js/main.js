// main.js: builds the 5-activity revolving 3D block from data.js, Three.js particle field,
// 3D hero token fallback, SFX toggle, sharing, altitude meter, and GSAP animations.

(function () {
  const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const FEAR_LABELS = ["", "Chill", "Easy", "Brave", "Bold", "Unhinged"];
  let activeIndex = 0;
  let soundOn = false;
  let sfxPop = null;

  // ---------- 0. Optional tactile SFX (muted by default) ----------
  function initSound() {
    const btn = document.getElementById("sfxToggle");
    if (!btn) return;
    try {
      sfxPop = new Audio("assets/sfx-pop.mp3");
      sfxPop.volume = 0.35;
    } catch (e) {}

    btn.addEventListener("click", function () {
      soundOn = !soundOn;
      btn.textContent = soundOn ? "🔊" : "🔇";
      btn.setAttribute("aria-pressed", soundOn ? "true" : "false");
      if (soundOn) playPop();
    });
  }

  function playPop() {
    if (!soundOn || !sfxPop) return;
    try {
      sfxPop.currentTime = 0;
      sfxPop.play().catch(function () {});
    } catch (e) {}
  }

  // ---------- 1. Hero 3D Token fallback ----------
  function initHeroToken() {
    const mv = document.getElementById("heroToken");
    const fb = document.getElementById("tokenFallback");
    if (!mv || !fb) return;

    function showFallback() {
      mv.style.display = "none";
      fb.classList.add("is-visible");
    }

    mv.addEventListener("error", showFallback);
    // If model-viewer fails to load or hero-token.glb is not in assets/ yet, check after 2.5s.
    setTimeout(function () {
      if (!mv.loaded) showFallback();
    }, 2500);
  }

  // ---------- 2. Three.js Warm Floating Particle Field ----------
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

      // Soft circular dot sprite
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

      const count = window.innerWidth < 768 ? 380 : 950;
      const positions = new Float32Array(count * 3);
      const colors = new Float32Array(count * 3);
      const palette = [
        new THREE.Color("#EE3124"), // Bucketlistt red
        new THREE.Color("#F5B301"), // Sun gold
        new THREE.Color("#1E9E5A"), // Safe green
        new THREE.Color("#EE7A4F"), // Warm coral
        new THREE.Color("#52B2BF"), // Himalayan river teal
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
        opacity: 0.65,
        depthWrite: false,
      });

      const points = new THREE.Points(geo, mat);
      scene.add(points);

      let targetX = 0;
      let targetY = 0;
      window.addEventListener("pointermove", function (e) {
        targetX = (e.clientX / window.innerWidth - 0.5) * 1.4;
        targetY = -(e.clientY / window.innerHeight - 0.5) * 1.0;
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
        const scrollRatio = window.scrollY / Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
        points.rotation.y = t * 0.035 + targetX * 0.18;
        points.rotation.x = Math.sin(t * 0.15) * 0.05 + targetY * 0.14 + scrollRatio * 0.25;
        points.position.y = Math.sin(t * 0.4) * 0.2;
        renderer.render(scene, camera);
      }
      animate();
    } catch (e) {
      /* gracefully skip WebGL if blocked */
    }
  }

  // ---------- 3. Revolving 5-Activity 3D Block (from ACTIVITIES in data.js) ----------
  // NOTE: the homepage never reads priceFrom. Prices are revealed on the hype pages.
  function renderOrbitDeck() {
    const box = document.getElementById("cards");
    const pills = document.getElementById("orbitPills");
    if (!box) return;

    box.innerHTML = ACTIVITIES.map(function (a, i) {
      let dots = "";
      for (let n = 1; n <= 5; n++) dots += '<i class="' + (n <= a.intensity ? "on" : "") + '"></i>';
      return (
        '<article class="card" id="card-' + a.id + '" data-index="' + i + '">' +
          '<div class="card-visual" data-decor="' + a.id + '">' +
            '<img class="card-poster" src="assets/poster-' + a.id + '.webp" alt="' + a.name + ' adventure poster" loading="lazy" onerror="this.remove()">' +
            '<span class="card-num">0' + (i + 1) + "</span>" +
          "</div>" +
          '<div class="card-body">' +
            '<div class="card-top">' +
              "<h3>" + a.name + "</h3>" +
              '<span class="fear" aria-label="Fear meter: ' + a.intensity + " of 5, " + FEAR_LABELS[a.intensity] + '">' +
                '<span class="fear-dots" aria-hidden="true">' + dots + "</span>" + FEAR_LABELS[a.intensity] +
              "</span>" +
            "</div>" +
            '<p class="cities">📍 ' + a.cities + "</p>" +
            '<p class="tagline">' + a.tagline + "</p>" +
            '<p class="teaser">Think you know what it costs? Find out at the end 👀</p>' +
            '<div class="card-actions">' +
              '<a class="btn btn-primary" href="activity.html?a=' + a.id + '" data-track="hype_open_' + a.id + '">Open hype page →</a>' +
              '<a class="link-out" href="' + bucketLink(a.id, "home") + '" target="_blank" rel="noopener" data-out="' + a.id + '_home">Book on bucketlistt ↗</a>' +
            "</div>" +
          "</div>" +
        "</article>"
      );
    }).join("");

    if (pills) {
      pills.innerHTML = ACTIVITIES.map(function (a, i) {
        return '<button class="orbit-pill' + (i === 0 ? " is-active" : "") + '" type="button" role="tab" data-orbit-idx="' + i + '" aria-selected="' + (i === 0 ? "true" : "false") + '">0' + (i + 1) + " · " + a.name + "</button>";
      }).join("");
    }
  }

  function layoutOrbit(instant) {
    const cards = Array.prototype.slice.call(document.querySelectorAll(".orbit-track .card"));
    const pills = Array.prototype.slice.call(document.querySelectorAll(".orbit-pill"));
    const total = cards.length;
    if (!total) return;

    const isMobile = window.innerWidth < 768;
    const xStep = isMobile ? Math.min(185, window.innerWidth * 0.5) : 290;

    cards.forEach(function (card, i) {
      // Shortest circular offset in [-2, -1, 0, 1, 2]
      let offset = (i - activeIndex + total) % total;
      if (offset > total / 2) offset -= total;

      const abs = Math.abs(offset);
      const x = offset * xStep;
      const z = abs === 0 ? 70 : abs === 1 ? -110 : -260;
      const rotY = offset * (isMobile ? -18 : -24);
      const scale = abs === 0 ? 1 : abs === 1 ? 0.84 : 0.68;
      const opacity = abs === 0 ? 1 : abs === 1 ? (isMobile ? 0.65 : 0.88) : (isMobile ? 0 : 0.45);
      const zIndex = 10 - abs;

      card.classList.toggle("is-active", offset === 0);
      card.style.zIndex = String(zIndex);
      card.style.pointerEvents = abs <= 1 ? "auto" : "none";

      const props = {
        x: x,
        z: z,
        rotationY: rotY,
        rotationX: 0,
        scale: scale,
        opacity: opacity,
        duration: instant || reduce ? 0 : 0.65,
        ease: "power3.out",
        overwrite: "auto",
      };

      if (window.gsap) {
        gsap.to(card, props);
      } else {
        card.style.transform = "translate3d(" + x + "px, 0, " + z + "px) rotateY(" + rotY + "deg) scale(" + scale + ")";
        card.style.opacity = String(opacity);
      }
    });

    pills.forEach(function (p, i) {
      const on = i === activeIndex;
      p.classList.toggle("is-active", on);
      p.setAttribute("aria-selected", on ? "true" : "false");
    });
  }

  function goToSlide(nextIndex) {
    const total = ACTIVITIES.length;
    activeIndex = ((nextIndex % total) + total) % total;
    playPop();
    layoutOrbit(false);
  }

  function initOrbitControls() {
    const stage = document.getElementById("orbitStage");
    const prev = document.getElementById("orbitPrev");
    const next = document.getElementById("orbitNext");
    const pills = document.getElementById("orbitPills");
    if (!stage) return;

    if (prev) prev.addEventListener("click", function () { goToSlide(activeIndex - 1); });
    if (next) next.addEventListener("click", function () { goToSlide(activeIndex + 1); });

    if (pills) {
      pills.addEventListener("click", function (e) {
        const btn = e.target.closest("[data-orbit-idx]");
        if (btn) goToSlide(Number(btn.getAttribute("data-orbit-idx")));
      });
    }

    // Clicking a side card revolves it to the front instead of navigating immediately
    stage.addEventListener("click", function (e) {
      const card = e.target.closest(".card");
      if (!card) return;
      const idx = Number(card.getAttribute("data-index"));
      if (idx !== activeIndex) {
        e.preventDefault();
        goToSlide(idx);
      }
    });

    // Swipe / drag support for mobile thumbs & desktop mouse
    let startX = 0;
    let dragging = false;
    stage.addEventListener("pointerdown", function (e) {
      if (e.target.closest("a, button")) return;
      startX = e.clientX;
      dragging = true;
    });
    window.addEventListener("pointerup", function (e) {
      if (!dragging) return;
      dragging = false;
      const dx = e.clientX - startX;
      if (Math.abs(dx) > 42) {
        goToSlide(activeIndex + (dx < 0 ? 1 : -1));
      }
    });

    // Subtle 3D cursor tilt on the active center card (desktop)
    stage.addEventListener("pointermove", function (e) {
      if (reduce || window.innerWidth < 768 || !window.gsap) return;
      const activeCard = stage.querySelector(".card.is-active");
      if (!activeCard) return;
      const rect = stage.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width - 0.5;
      const ny = (e.clientY - rect.top) / rect.height - 0.5;
      gsap.to(activeCard, {
        rotationY: nx * 10,
        rotationX: -ny * 7,
        duration: 0.4,
        ease: "power2.out",
        overwrite: "auto",
      });
    });

    window.addEventListener("resize", function () { layoutOrbit(true); });
    layoutOrbit(true);
  }

  // ---------- 4. Footer link gets our tags too ----------
  function tagFooter() {
    const f = document.getElementById("footerLink");
    if (f) f.href = bucketLink("site", "footer");
  }

  // ---------- 5. "Send to squad" share ----------
  function shareUrl() {
    const base = SITE_URL.indexOf("YOUR-SITE") === -1 ? SITE_URL : location.origin + location.pathname;
    return base + (base.indexOf("?") === -1 ? "?" : "&") + "ref=share";
  }
  function initShare() {
    const btn = document.getElementById("shareBtn");
    if (!btn) return;
    btn.addEventListener("click", function () {
      playPop();
      const url = shareUrl();
      const text = "Bro adventure trip plan karte hain? 🔥 Pick one here 👇";
      if (navigator.share) {
        navigator.share({ title: "Pick our adventure", text: text, url: url })
          .then(function () { track("share_native_home"); })
          .catch(function () {});
      } else {
        track("share_whatsapp_home");
        window.open("https://wa.me/?text=" + encodeURIComponent(text + " " + url), "_blank", "noopener");
      }
    });
  }

  // ---------- 6. Altitude meter: 0 m at the top → 3,000 m at the bottom ----------
  function initAltimeter() {
    const val = document.getElementById("altValue");
    const fill = document.getElementById("altFill");
    if (!val) return;
    let ticking = false;
    function update() {
      ticking = false;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0;
      val.textContent = (Math.round((p * 3000) / 10) * 10).toLocaleString("en-IN");
      if (fill) fill.style.height = (p * 100).toFixed(1) + "%";
    }
    window.addEventListener("scroll", function () {
      if (!ticking) { ticking = true; requestAnimationFrame(update); }
    }, { passive: true });
    window.addEventListener("resize", update);
    update();
  }

  // ---------- 7. GSAP animations (only if GSAP loaded and motion is OK) ----------
  function initGsap() {
    if (reduce || !window.gsap) return;
    gsap.timeline({ defaults: { ease: "power3.out" } })
      .from(".hero-title .wi", { yPercent: 110, duration: 0.8, stagger: 0.07 })
      .from(".hero .eyebrow, .hero-sub, .hero-ctas, .trust, .hero-token-wrap", { y: 20, opacity: 0, duration: 0.6, stagger: 0.08 }, "-=0.4");

    if (!window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);

    gsap.utils.toArray(".reveal").forEach(function (node) {
      gsap.from(node, {
        y: 40, opacity: 0, duration: 0.8, ease: "power3.out",
        scrollTrigger: { trigger: node, start: "top 85%", once: true },
      });
    });
    gsap.from(".steps li", {
      x: -30, opacity: 0, duration: 0.5, stagger: 0.12, ease: "power2.out",
      scrollTrigger: { trigger: ".steps", start: "top 85%", once: true },
    });
  }

  // ---------- go ----------
  initSound();
  initHeroToken();
  initParticles();
  renderOrbitDeck();
  initOrbitControls();
  tagFooter();
  Decor.init({ reduce: reduce });
  initShare();
  initAltimeter();
  initGsap();
})();
