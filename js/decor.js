// decor.js: all the moving decorations.
// One function per activity builds an SVG and returns update(t, dt, p):
//   t  = seconds since start, dt = seconds since last frame,
//   p  = how far the element has scrolled through the screen (0 = just entered at bottom, 1 = left at top).
// One shared requestAnimationFrame loop runs them, and only while they are on screen.

const Decor = (function () {
  const NS = "http://www.w3.org/2000/svg";
  const items = [];
  let reduce = false;
  let running = false;
  let lastNow = 0;
  let scrollVel = 0;            // how fast the page is scrolling (decays every frame)
  let lastScrollY = window.scrollY;
  const pointer = { x: 0, y: 0 }; // -1..1 across the window, for parallax

  // ---------- small helpers ----------
  function el(tag, attrs, parent) {
    const node = document.createElementNS(NS, tag);
    for (const k in attrs) node.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(node);
    return node;
  }
  function makeSvg(host, w, h) {
    return el("svg", { viewBox: "0 0 " + w + " " + h, preserveAspectRatio: "xMidYMid slice", class: "decor-svg", "aria-hidden": "true", focusable: "false" }, host);
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function progressOf(node) {
    const r = node.getBoundingClientRect();
    const vh = window.innerHeight;
    return clamp((vh - r.top) / (vh + r.height), 0, 1);
  }

  // ---------- 1. BUNGEE: springy cord + jumper + height counter ----------
  function bungee(host) {
    const s = makeSvg(host, 320, 200);
    // valley walls and river far below
    el("path", { d: "M0 60 L40 70 L55 200 L0 200 Z", fill: "#E9A06F" }, s);
    el("path", { d: "M320 50 L275 66 L262 200 L320 200 Z", fill: "#E9A06F" }, s);
    el("path", { d: "M55 188 Q160 178 262 188 L262 200 L55 200 Z", fill: "#3BB3BF" }, s);
    // jump platform
    el("rect", { x: 118, y: 0, width: 84, height: 14, rx: 3, fill: "#141414" }, s);
    const cord = el("path", { fill: "none", stroke: "#141414", "stroke-width": 3, "stroke-linejoin": "round" }, s);
    const jumper = el("g", {}, s);
    // upside-down jumper: feet at the top (tied to cord), head at the bottom
    el("line", { x1: 0, y1: -12, x2: 0, y2: 6, stroke: "#EE3124", "stroke-width": 5, "stroke-linecap": "round" }, jumper);
    el("line", { x1: -10, y1: 2, x2: 10, y2: 2, stroke: "#EE3124", "stroke-width": 4, "stroke-linecap": "round" }, jumper);
    el("circle", { cx: 0, cy: 13, r: 6, fill: "#141414" }, jumper);
    // counter sits inside the area that stays visible even when the SVG is cropped on narrow phones
    const label = el("text", { x: 62, y: 44, "font-family": "Poppins, sans-serif", "font-weight": 800, "font-size": 22, fill: "#141414" }, s);
    el("text", { x: 62, y: 58, "font-family": "Poppins, sans-serif", "font-weight": 600, "font-size": 10, fill: "#5B5348" }, s).textContent = "FREEFALL";

    const minY = 44, maxY = 168, ax = 160;
    let y = 80, v = 0, lastKick = 0;
    const card = host.closest(".card");
    if (card) card.addEventListener("pointerenter", function () { v += 420; });

    return function update(t, dt, p) {
      const center = 1 - Math.abs(p - 0.5) * 2;           // 1 when the card is mid-screen
      const target = minY + (maxY - minY) * (0.22 + 0.62 * center);
      if (dt === 0) { y = target; }                         // static frame (reduced motion)
      else {
        if (t - lastKick > 4) { v += 300; lastKick = t; }   // a fresh "boing" every few seconds
        const a = 70 * (target - y) - 4.5 * v;              // spring + damping
        v += a * dt; y = clamp(y + v * dt, minY - 12, maxY + 14);
      }
      const stretch = clamp((y - minY) / (maxY - minY), 0, 1);
      const w = 7 * (1 - stretch) + 1.5;                    // coils flatten as it stretches
      let d = "M" + ax + " 14";
      const n = 12, end = y - 12;
      for (let i = 1; i <= n; i++) {
        const yy = 14 + (end - 14) * (i / n);
        const xx = i === n ? ax : ax + (i % 2 ? w : -w);
        d += " L" + xx.toFixed(1) + " " + yy.toFixed(1);
      }
      cord.setAttribute("d", d);
      jumper.setAttribute("transform", "translate(" + ax + " " + y.toFixed(1) + ")");
      label.textContent = Math.round(stretch * 111) + " m";
    };
  }

  // ---------- 2. RAFTING: layered waves + bobbing raft + foam ----------
  function rafting(host) {
    const s = makeSvg(host, 320, 200);
    el("path", { d: "M0 110 Q60 60 120 95 Q190 40 250 90 Q290 70 320 85 L320 200 L0 200 Z", fill: "#F6B98A" }, s);
    const waves = [
      { base: 118, amp: 7, k: 0.035, w: 1.3, fill: "#9FE0E4" },
      { base: 140, amp: 6, k: 0.05, w: -1.7, fill: "#3BB3BF" },
      { base: 164, amp: 5, k: 0.042, w: 2.1, fill: "#1E8C9A" },
    ];
    const paths = waves.map(function (wv) { return el("path", { fill: wv.fill }, s); });
    // raft sits between wave 1 and 2 so the front wave splashes over it
    const raft = el("g", {}, s);
    s.insertBefore(raft, paths[2]);
    el("rect", { x: -30, y: -8, width: 60, height: 14, rx: 7, fill: "#EE3124", stroke: "#141414", "stroke-width": 2 }, raft);
    [-16, 0, 16].forEach(function (x, i) {
      el("circle", { cx: x, cy: -15, r: 5, fill: ["#141414", "#F5B301", "#141414"][i] }, raft);
    });
    el("line", { x1: 22, y1: -14, x2: 40, y2: 6, stroke: "#141414", "stroke-width": 2.5, "stroke-linecap": "round" }, raft);
    const foam = [];
    for (let i = 0; i < 14; i++) {
      foam.push({ node: el("circle", { r: 2, fill: "#fff" }, s), life: Math.random(), x: 0, y: 0, vx: 0, vy: 0 });
    }
    function waveY(wv, x, t) { return wv.base + wv.amp * Math.sin(wv.k * x + wv.w * t) + 2 * Math.sin(wv.k * 2.3 * x - t); }

    return function update(t, dt) {
      waves.forEach(function (wv, i) {
        let d = "M-20 200";
        for (let x = -20; x <= 340; x += 16) d += " L" + x + " " + waveY(wv, x, t).toFixed(1);
        paths[i].setAttribute("d", d + " L340 200 Z");
      });
      const rx = 160 + 14 * Math.sin(t * 0.5);
      const ry = waveY(waves[1], rx, t) - 6;
      const slope = (waveY(waves[1], rx + 4, t) - waveY(waves[1], rx - 4, t)) / 8;
      raft.setAttribute("transform", "translate(" + rx.toFixed(1) + " " + ry.toFixed(1) + ") rotate(" + (Math.atan(slope) * 57.3).toFixed(1) + ")");
      foam.forEach(function (f) {
        f.life += dt * 0.9;
        if (f.life >= 1 || dt === 0) {
          f.life = dt === 0 ? Math.random() : 0;
          f.x = rx + (Math.random() - 0.5) * 70;
          f.y = waveY(waves[2], f.x, t);
          f.vx = (Math.random() - 0.5) * 20; f.vy = -15 - Math.random() * 20;
        }
        f.x += f.vx * dt; f.y += f.vy * dt; f.vy += 30 * dt;
        f.node.setAttribute("cx", f.x.toFixed(1));
        f.node.setAttribute("cy", f.y.toFixed(1));
        f.node.setAttribute("opacity", (1 - f.life).toFixed(2));
      });
    };
  }

  // ---------- 3. PARAGLIDING: drifting glider + parallax clouds ----------
  function paragliding(host) {
    const s = makeSvg(host, 320, 200);
    el("path", { d: "M0 170 L50 130 L90 155 L150 110 L210 150 L260 120 L320 160 L320 200 L0 200 Z", fill: "#E9A06F" }, s);
    el("path", { d: "M0 185 L70 160 L130 182 L200 158 L320 185 L320 200 L0 200 Z", fill: "#C9653D" }, s);
    const clouds = [];
    for (let i = 0; i < 5; i++) {
      const g = el("g", { opacity: 0.9 }, s);
      el("ellipse", { cx: 0, cy: 0, rx: 22, ry: 9, fill: "#fff" }, g);
      el("ellipse", { cx: 14, cy: -5, rx: 14, ry: 9, fill: "#fff" }, g);
      el("ellipse", { cx: -12, cy: -3, rx: 11, ry: 7, fill: "#fff" }, g);
      clouds.push({ g: g, x: Math.random() * 360, y: 20 + i * 22, speed: 6 + i * 5, scale: 0.6 + (i % 3) * 0.25 });
    }
    const glider = el("g", {}, s);
    el("path", { d: "M-40 0 Q0 -26 40 0 Q0 -13 -40 0 Z", fill: "#F5B301", stroke: "#141414", "stroke-width": 2 }, glider);
    el("path", { d: "M-14 -9 Q0 -14 14 -9", fill: "none", stroke: "#EE3124", "stroke-width": 4 }, glider);
    el("line", { x1: -38, y1: 0, x2: -2, y2: 30, stroke: "#141414", "stroke-width": 1 }, glider);
    el("line", { x1: 38, y1: 0, x2: 2, y2: 30, stroke: "#141414", "stroke-width": 1 }, glider);
    el("circle", { cx: 0, cy: 31, r: 5, fill: "#141414" }, glider);
    el("rect", { x: -5, y: 35, width: 10, height: 8, rx: 2, fill: "#EE3124" }, glider);

    const off = { x: 0, y: 0, tx: 0, ty: 0 };
    const card = host.closest(".card");
    if (card && window.matchMedia("(hover: hover)").matches) {
      host.addEventListener("pointermove", function (e) {
        const r = host.getBoundingClientRect();
        off.tx = ((e.clientX - r.left) / r.width - 0.5) * 50;
        off.ty = ((e.clientY - r.top) / r.height - 0.5) * 30;
      });
      host.addEventListener("pointerleave", function () { off.tx = 0; off.ty = 0; });
    }

    return function update(t, dt) {
      clouds.forEach(function (c) {
        c.x -= c.speed * dt;
        if (c.x < -40) c.x = 360;
        c.g.setAttribute("transform", "translate(" + c.x.toFixed(1) + " " + c.y + ") scale(" + c.scale + ")");
      });
      off.x += (off.tx - off.x) * Math.min(1, dt * 3);
      off.y += (off.ty - off.y) * Math.min(1, dt * 3);
      const gx = 160 + 90 * Math.sin(t * 0.35) + off.x;
      const gy = 70 + 16 * Math.sin(t * 0.7) + off.y;
      const tilt = Math.cos(t * 0.35) * 10;
      glider.setAttribute("transform", "translate(" + gx.toFixed(1) + " " + gy.toFixed(1) + ") rotate(" + tilt.toFixed(1) + ")");
    };
  }

  // ---------- 4. HOT-AIR BALLOON: balloons rising + swaying over a skyline ----------
  function balloon(host) {
    const s = makeSvg(host, 320, 200);
    const colors = ["#EE3124", "#F5B301", "#1E9E5A", "#7B5CD6"];
    const list = [];
    [{ x: 70, sc: 1, sp: 12 }, { x: 150, sc: 0.65, sp: 8 }, { x: 225, sc: 0.9, sp: 10 }, { x: 285, sc: 0.55, sp: 7 }].forEach(function (b, i) {
      const g = el("g", {}, s);
      el("path", { d: "M0 -28 C17 -28 24 -14 24 -3 C24 12 9 21 5 28 L-5 28 C-9 21 -24 12 -24 -3 C-24 -14 -17 -28 0 -28 Z", fill: colors[i], stroke: "#141414", "stroke-width": 2 }, g);
      el("path", { d: "M0 -28 C7 -20 8 10 4 28 M0 -28 C-7 -20 -8 10 -4 28", fill: "none", stroke: "#fff", "stroke-width": 2, opacity: 0.7 }, g);
      el("line", { x1: -5, y1: 28, x2: -5, y2: 36, stroke: "#141414", "stroke-width": 1.2 }, g);
      el("line", { x1: 5, y1: 28, x2: 5, y2: 36, stroke: "#141414", "stroke-width": 1.2 }, g);
      el("rect", { x: -6, y: 36, width: 12, height: 8, rx: 1.5, fill: "#8A5A3B", stroke: "#141414", "stroke-width": 1.2 }, g);
      list.push({ g: g, x0: b.x, sc: b.sc, sp: b.sp, pos: i * 70, ph: i * 1.7 });
    });
    // Jaipur-ish skyline in front
    el("path", { d: "M0 200 L0 170 L30 170 L30 155 Q45 138 60 155 L60 170 L95 170 L95 160 L110 160 L110 148 L125 148 L125 160 L140 160 L140 170 L175 170 L175 150 Q192 128 209 150 L209 170 L240 170 L240 158 L262 158 L262 170 L290 170 L290 160 Q302 146 314 160 L320 160 L320 200 Z", fill: "#C9653D" }, s);

    return function update(t, dt) {
      const boost = Math.min(3, Math.abs(scrollVel) / 25);
      list.forEach(function (b) {
        b.pos += b.sp * dt * (1 + boost);
        const y = 240 - (b.pos % 300);
        const x = b.x0 + 10 * Math.sin(t * 0.8 + b.ph);
        const r = 4 * Math.sin(t * 0.8 + b.ph);
        b.g.setAttribute("transform", "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ") rotate(" + r.toFixed(1) + ") scale(" + b.sc + ")");
      });
    };
  }

  // ---------- 5. ZIPLINE: rider slides along the cable with scroll ----------
  function zipline(host) {
    const s = makeSvg(host, 320, 200);
    el("path", { d: "M0 140 Q80 110 160 150 Q240 185 320 150 L320 200 L0 200 Z", fill: "#E9A06F" }, s);
    el("path", { d: "M0 185 Q160 168 320 186 L320 200 L0 200 Z", fill: "#3BB3BF" }, s);
    const A = { x: 28, y: 40 }, B = { x: 296, y: 150 };
    el("rect", { x: A.x - 5, y: A.y - 4, width: 8, height: 160, fill: "#141414" }, s);
    el("rect", { x: B.x - 3, y: B.y - 4, width: 8, height: 60, fill: "#141414" }, s);
    el("line", { x1: A.x, y1: A.y, x2: B.x, y2: B.y, stroke: "#141414", "stroke-width": 2 }, s);
    const lines = [0, 1, 2].map(function () { return el("line", { stroke: "#EE3124", "stroke-width": 2, "stroke-linecap": "round", opacity: 0 }, s); });
    const rider = el("g", {}, s);
    el("circle", { cx: 0, cy: 0, r: 4, fill: "#F5B301", stroke: "#141414", "stroke-width": 1.5 }, rider);
    el("line", { x1: 0, y1: 0, x2: 0, y2: 18, stroke: "#141414", "stroke-width": 1.5 }, rider);
    el("circle", { cx: 0, cy: 23, r: 5, fill: "#141414" }, rider);
    el("rect", { x: -5, y: 28, width: 10, height: 13, rx: 3, fill: "#EE3124" }, rider);
    el("path", { d: "M-4 41 L-10 50 M4 41 L10 49", stroke: "#141414", "stroke-width": 2.5, "stroke-linecap": "round" }, rider);
    const ang = Math.atan2(B.y - A.y, B.x - A.x);
    let u = 0.3, prevU = 0.3;

    return function update(t, dt, p) {
      const target = 0.06 + 0.88 * clamp((p - 0.15) / 0.7, 0, 1);
      if (dt === 0) u = 0.5; else u += (target - u) * Math.min(1, dt * 4);
      const vel = dt ? (u - prevU) / dt : 0;
      prevU = u;
      const x = A.x + (B.x - A.x) * u, y = A.y + (B.y - A.y) * u;
      const swing = clamp(-vel * 60, -25, 25) + 3 * Math.sin(t * 2);
      rider.setAttribute("transform", "translate(" + x.toFixed(1) + " " + y.toFixed(1) + ") rotate(" + swing.toFixed(1) + ")");
      const op = clamp(Math.abs(vel) * 3, 0, 0.9);
      lines.forEach(function (ln, i) {
        const back = 14 + i * 8, len = 14 - i * 3, dy = 18 + i * 9;
        const x1 = x - Math.cos(ang) * back, y1 = y - Math.sin(ang) * back + dy;
        ln.setAttribute("x1", x1.toFixed(1)); ln.setAttribute("y1", y1.toFixed(1));
        ln.setAttribute("x2", (x1 - Math.cos(ang) * len).toFixed(1)); ln.setAttribute("y2", (y1 - Math.sin(ang) * len).toFixed(1));
        ln.setAttribute("opacity", op.toFixed(2));
      });
    };
  }

  // ---------- HERO: mountain parallax (mouse on desktop, scroll on mobile) ----------
  function hero(host) {
    const layers = Array.prototype.slice.call(host.querySelectorAll("[data-depth]"));
    const sm = { x: 0, y: 0 };
    return function update(t, dt) {
      sm.x += (pointer.x - sm.x) * Math.min(1, dt * 3 || 1);
      sm.y += (pointer.y - sm.y) * Math.min(1, dt * 3 || 1);
      const sy = window.scrollY;
      layers.forEach(function (l) {
        const d = parseFloat(l.getAttribute("data-depth"));
        const tx = -sm.x * d * 40;
        const ty = sy * d * 0.35 - sm.y * d * 12;
        l.style.transform = "translate3d(" + tx.toFixed(1) + "px," + ty.toFixed(1) + "px,0)";
      });
    };
  }

  const builders = { bungee: bungee, rafting: rafting, paragliding: paragliding, balloon: balloon, zipline: zipline, hero: hero };

  // ---------- the shared loop ----------
  const io = "IntersectionObserver" in window
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          const it = items.find(function (i) { return i.host === en.target; });
          if (it) it.visible = en.isIntersecting;
        });
        startLoop();
      }, { rootMargin: "100px" })
    : null;

  function register(host, kind) {
    const build = builders[kind];
    if (!build) return;
    const update = build(host);
    const it = { host: host, update: update, visible: !io };
    items.push(it);
    if (reduce) { update(2, 0, 0.5); return; }   // one still frame, no motion
    update(0, 0, progressOf(host));
    if (io) io.observe(host);
    startLoop();
  }

  function startLoop() {
    if (running || reduce) return;
    running = true;
    lastNow = performance.now();
    requestAnimationFrame(frame);
  }

  function frame(now) {
    const dt = Math.min(0.05, (now - lastNow) / 1000);
    lastNow = now;
    const t = now / 1000;
    scrollVel *= 0.9;
    let any = false;
    items.forEach(function (it) {
      if (!it.visible) return;
      any = true;
      it.update(t, dt, progressOf(it.host));
    });
    if (any && !document.hidden) requestAnimationFrame(frame);
    else running = false;
  }

  function init(opts) {
    reduce = !!(opts && opts.reduce);
    window.addEventListener("scroll", function () {
      const y = window.scrollY;
      scrollVel += y - lastScrollY;
      lastScrollY = y;
    }, { passive: true });
    window.addEventListener("pointermove", function (e) {
      pointer.x = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.y = (e.clientY / window.innerHeight) * 2 - 1;
    }, { passive: true });
    // Phone tilt: gentle, optional. iOS asks permission, so we only use it if it already works.
    window.addEventListener("deviceorientation", function (e) {
      if (e.gamma == null) return;
      pointer.x = clamp(e.gamma / 30, -1, 1);
      pointer.y = clamp((e.beta - 45) / 40, -1, 1);
    }, { passive: true });
    document.addEventListener("visibilitychange", function () { if (!document.hidden) startLoop(); });

    document.querySelectorAll("[data-decor]").forEach(function (host) {
      register(host, host.getAttribute("data-decor"));
    });
  }

  return { init: init, register: register };
})();
