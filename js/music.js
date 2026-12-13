// Background music on the hype pages: the same track and the same on/off choice as the homepage.
// Starts on the first tap (browsers block sound before that); steps aside while a reel plays out loud.
(function () {
  const bar = document.querySelector(".topbar");
  if (!bar) return;
  const audio = document.createElement("audio");
  audio.src = "assets/music.mp3?v=2"; audio.loop = true; audio.preload = "none"; audio.id = "bgm";
  document.body.appendChild(audio);
  const btn = document.createElement("button");
  btn.type = "button"; btn.className = "music-btn"; btn.id = "soundBtn";
  bar.appendChild(btn);

  let wantSound = true, playing = false, held = false, fadeTimer = null;
  try { if (localStorage.getItem("pp_sound") === "off") wantSound = false; } catch (e) {}
  const clamp = (v) => Math.min(1, Math.max(0, v));
  function paint() {
    btn.textContent = playing ? "🔊" : "🔇";
    btn.setAttribute("aria-pressed", playing ? "true" : "false");
    btn.setAttribute("aria-label", playing ? "Mute music" : "Play music");
  }
  function fadeTo(v, done) {
    clearInterval(fadeTimer);
    fadeTimer = setInterval(() => {
      const up = v > audio.volume, next = audio.volume + (up ? 0.03 : -0.05);
      if ((up && next >= v) || (!up && next <= v)) { audio.volume = clamp(v); clearInterval(fadeTimer); if (done) done(); }
      else audio.volume = clamp(next);
    }, 60);
  }
  function start() {
    if (held) return;
    audio.volume = 0;
    const p = audio.play();
    if (p && p.then) p.then(() => { if (held) { audio.pause(); return; } playing = true; paint(); fadeTo(0.35); }).catch(() => { playing = false; paint(); });
  }
  function stop() { playing = false; paint(); fadeTo(0, () => audio.pause()); }
  paint();
  btn.addEventListener("click", () => {
    if (playing) { stop(); wantSound = false; if (window.track) track("sound_off"); }
    else { wantSound = true; start(); if (window.track) track("sound_on"); }
    try { localStorage.setItem("pp_sound", wantSound ? "on" : "off"); } catch (e) {}
  });
  function firstGesture(e) {
    if (e.target && e.target.closest && e.target.closest("#soundBtn")) return;
    ["pointerdown", "keydown", "touchstart"].forEach((t) => window.removeEventListener(t, firstGesture));
    if (wantSound && !playing) start();
  }
  ["pointerdown", "keydown", "touchstart"].forEach((t) => window.addEventListener(t, firstGesture, { passive: true }));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) audio.pause();
    else if (playing) audio.play().catch(() => {});
  });

  // A reel unmuted and playing: music fades out, and comes back once it is muted, paused or done.
  function check() {
    const loud = Array.from(document.querySelectorAll("video, audio")).some((m) => m !== audio && !m.paused && !m.muted && m.volume > 0);
    if (loud && !held) { held = true; if (playing || !audio.paused) stop(); }
    else if (!loud && held) { held = false; if (wantSound) start(); }
  }
  ["volumechange", "play", "pause", "ended"].forEach((t) => document.addEventListener(t, (e) => { if (e.target !== audio) setTimeout(check, 0); }, true));
})();
