// activity.js: hype page logic for activity.html?a=<id>
// Loads activity from data.js, sets up POV video/poster zoom fallback,
// verified safety card, "Guess the Damage" slider with SFX ticks, and tracked CTAs.

(function () {
  const params = new URLSearchParams(location.search);
  const id = params.get("a");
  const act = Subpage.findActivity(id);
  const idx = Subpage.activityIndex(id);

  function updateSoundHint(isOn) {
    const hint = document.getElementById("soundHint");
    if (!hint) return;
    hint.textContent = isOn
      ? "🔊 Sound on: slide to hear tactile ticks"
      : "🔇 Sound muted — tap 🔇 in the top bar for slider ticks";
  }

  Subpage.initSound(updateSoundHint);
  Subpage.initParticles();
  updateSoundHint(false);

  const mainContent = document.getElementById("hypeContent");
  const notFound = document.getElementById("notFound");

  if (!act) {
    document.title = "Adventure not found · Parent Pass";
    if (mainContent) mainContent.hidden = true;
    if (notFound) {
      notFound.hidden = false;
      const picks = document.getElementById("notFoundPicks");
      if (picks && Array.isArray(ACTIVITIES)) {
        picks.innerHTML = ACTIVITIES.map(function (a) {
          return '<a class="btn btn-small btn-ghost" href="activity.html?a=' + encodeURIComponent(a.id) + '">' + Subpage.escapeHtml(a.name) + "</a>";
        }).join("");
      }
      const fallbackBook = document.getElementById("fallbackBook");
      if (fallbackBook) {
        fallbackBook.href = bucketLink("site", "hype");
        fallbackBook.setAttribute("data-out", "site_hype");
      }
    }
    return;
  }

  // ---------- 1. Populate activity details ----------
  document.title = act.name + " · Parent Pass × bucketlistt";
  document.getElementById("actNum").textContent = "0" + (idx + 1) + " · POV HYPE";
  document.getElementById("actFear").innerHTML = Subpage.renderFearBadge(act.intensity);
  document.getElementById("actTitle").textContent = act.name;
  document.getElementById("actCities").textContent = "📍 " + act.cities;
  document.getElementById("actTagline").textContent = act.tagline;

  const noteEl = document.getElementById("actPriceNote");
  if (noteEl) {
    if (act.priceNote) {
      noteEl.textContent = act.priceNote;
      noteEl.hidden = false;
    } else {
      noteEl.hidden = true;
    }
  }

  // ---------- 2. POV video player with poster motion-zoom fallback ----------
  const povFrame = document.getElementById("povFrame");
  const posterSrc = "assets/poster-" + act.id + ".webp";
  const videoSrc = "assets/pov-" + act.id + ".mp4";
  const forceVideo = params.get("video") === "1";

  document.getElementById("povCityPill").textContent = "📍 " + act.cities.split("·")[0].trim();

  function renderPosterFallback() {
    if (!povFrame) return;
    const oldVideo = povFrame.querySelector("video");
    if (oldVideo) oldVideo.remove();

    let img = povFrame.querySelector(".pov-poster");
    if (!img) {
      img = document.createElement("img");
      img.className = "pov-poster is-kenburns";
      img.alt = act.name + " POV preview";
      povFrame.insertBefore(img, povFrame.firstChild);
    }
    img.src = posterSrc;
    document.getElementById("povModePill").textContent = "📸 POV PREVIEW";
  }

  if ((act.povVideo || forceVideo) && !Subpage.reduce) {
    const video = document.createElement("video");
    video.className = "pov-media";
    video.autoplay = true;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("muted", "");
    video.poster = posterSrc;

    const source = document.createElement("source");
    source.src = videoSrc;
    source.type = "video/mp4";
    source.addEventListener("error", renderPosterFallback);
    video.addEventListener("error", renderPosterFallback);

    video.appendChild(source);
    povFrame.insertBefore(video, povFrame.firstChild);
    document.getElementById("povModePill").textContent = "🎥 POV CLIP";

    const playPromise = video.play();
    if (playPromise && typeof playPromise.catch === "function") {
      playPromise.catch(function () {});
    }
  } else {
    renderPosterFallback();
  }

  document.getElementById("povCaption").textContent = act.tagline;

  // ---------- 3. Verified safety card (Bucketlistt wording only) ----------
  const policyWarn = document.getElementById("policyWarn");
  if (policyWarn) {
    if (act.noRefundAtJump) {
      policyWarn.textContent = "⚠️ Policy note: No refund if you back out at the jump.";
      policyWarn.hidden = false;
    } else {
      policyWarn.hidden = true;
    }
  }

  // ---------- 4. "Guess the Damage" interactive price slider ----------
  const slider = document.getElementById("damageSlider");
  const guessDisplay = document.getElementById("guessVal");
  const revealBtn = document.getElementById("revealPriceBtn");
  const revealBox = document.getElementById("damageReveal");
  const revealDiff = document.getElementById("revealDiff");
  const revealPrice = document.getElementById("revealPrice");
  const revealPer = document.getElementById("revealPer");
  const revealDeposit = document.getElementById("revealDeposit");

  let revealedOnce = false;

  function updateGuessReadout() {
    if (!slider || !guessDisplay) return;
    guessDisplay.textContent = Subpage.formatINR(slider.value);
  }

  if (slider) {
    updateGuessReadout();
    slider.addEventListener("input", function () {
      updateGuessReadout();
      Subpage.playTick();
    });
  }

  function showPriceReveal() {
    if (!revealBox) return;
    const guess = slider ? Number(slider.value) : 5000;
    Subpage.playPop();

    if (!revealedOnce) {
      revealedOnce = true;
      track("price_reveal_" + act.id);
    }

    if (typeof act.priceFrom === "number" && act.priceFrom > 0) {
      const real = act.priceFrom;
      const deposit = Math.round(real * 0.1);
      const balance = real - deposit;
      const diff = guess - real;

      if (diff > 0) {
        revealDiff.textContent = "You guessed " + Subpage.formatINR(guess) + " — it's " + Subpage.formatINR(diff) + " cheaper!";
      } else if (diff < 0) {
        revealDiff.textContent = "You guessed " + Subpage.formatINR(guess) + " — the real price is " + Subpage.formatINR(real) + ".";
      } else {
        revealDiff.textContent = "Spot on! You guessed " + Subpage.formatINR(guess) + ".";
      }

      revealPrice.textContent = Subpage.formatINR(real);
      revealPer.textContent = act.priceNote ? "/ person · " + act.priceNote : "/ person";
      revealDeposit.textContent =
        "Pay just " + Subpage.formatINR(deposit) + " (10% deposit) to book · " + Subpage.formatINR(balance) + " on arrival";
    } else {
      revealDiff.textContent = "You guessed " + Subpage.formatINR(guess) + " — live price varies by slot & city.";
      revealPrice.textContent = "Check live price on Bucketlistt";
      revealPer.textContent = "";
      revealDeposit.textContent = "Pay 10% to book your slot, and the rest on arrival.";
    }

    revealBox.hidden = false;
    if (revealBtn) {
      revealBtn.textContent = "Update my guess ↻";
    }

    if (!Subpage.reduce && window.gsap) {
      gsap.fromTo(revealBox, { y: 12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.38, ease: "power2.out" });
    }
  }

  if (revealBtn) {
    revealBtn.addEventListener("click", showPriceReveal);
  }

  // ---------- 5. Primary CTA to Parent Pass + Tagged Outbound CTA ----------
  const passCta = document.getElementById("makeParentPassBtn");
  if (passCta) {
    passCta.href = "parent-pass.html?a=" + encodeURIComponent(act.id);
    passCta.setAttribute("data-track", "cta_parent_pass_" + act.id);
  }

  const bookBtn = document.getElementById("actBook");
  if (bookBtn) {
    bookBtn.href = bucketLink(act.id, "hype");
    bookBtn.setAttribute("data-out", act.id + "_hype");
  }

  // ---------- 6. Subtle GSAP entrance ----------
  if (!Subpage.reduce && window.gsap) {
    gsap.from(".sub-stack > section", {
      y: 22,
      opacity: 0,
      duration: 0.55,
      stagger: 0.08,
      ease: "power3.out",
      clearProps: "transform",
    });
  }
})();
