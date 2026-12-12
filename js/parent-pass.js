// parent-pass.js: Parent Pass Builder & Parent View (?mode=parent)
// All state lives in URL query params (zero backend, zero login).

(function () {
  const WORRY_OPTIONS = [
    { id: "parents",  label: "😟 Parents unsure" },
    { id: "expensive", label: "💸 Too expensive" },
    { id: "safety",   label: "🫂 Safety / going alone" },
  ];

  const params = new URLSearchParams(location.search);
  const isParentMode = params.get("mode") === "parent";

  const initialAct = Subpage.findActivity(params.get("a")) || ACTIVITIES[0];
  const initialWorries = (params.get("w") || "parents")
    .split(",")
    .map(function (s) { return s.trim(); })
    .filter(function (w) {
      return WORRY_OPTIONS.some(function (opt) { return opt.id === w; });
    });

  const state = {
    activityId: initialAct.id,
    worries: initialWorries.length ? initialWorries : ["parents"],
    name: (params.get("name") || "").trim().slice(0, 24),
    squad: (params.get("squad") || "6").replace(/[^0-9]/g, "").slice(0, 2) || "6",
    unlocked: false,
  };

  Subpage.initSound();
  Subpage.initParticles();

  function currentActivity() {
    return Subpage.findActivity(state.activityId) || ACTIVITIES[0];
  }

  function buildParams(mode) {
    const q = new URLSearchParams();
    if (mode) q.set("mode", mode);
    q.set("a", state.activityId);
    if (state.worries.length) q.set("w", state.worries.join(","));
    if (state.name) q.set("name", state.name);
    if (state.squad) q.set("squad", state.squad);
    return q.toString();
  }

  function shareableParentUrl() {
    return Subpage.pageUrlBase("parent-pass.html") + "?" + buildParams("parent");
  }

  function shareableSquadUrl(act) {
    return Subpage.pageUrlBase("activity.html") + "?a=" + encodeURIComponent(act.id) + "&ref=share";
  }

  function syncBuilderUrl() {
    if (isParentMode || !window.history || !window.history.replaceState) return;
    window.history.replaceState(null, "", "parent-pass.html?" + buildParams());
  }

  function buildPassCardHtml(act, forParent) {
    const who = state.name ? Subpage.escapeHtml(state.name) : (forParent ? "Your squad member" : "Me + the squad");
    const squadCount = Number(state.squad) || 6;
    const groupLabel = squadCount > 1 ? "Going with " + squadCount + " friends" : "Going with a buddy";

    let costLabel = "10% deposit to book · rest on arrival";
    if (typeof act.priceFrom === "number" && act.priceFrom > 0) {
      const dep = Math.round(act.priceFrom * 0.1);
      costLabel = Subpage.formatINR(act.priceFrom) + "/person (" + Subpage.formatINR(dep) + " deposit)";
    }

    const bullets = [
      "All adventures are conducted by verified adventure operators.",
      "Bucketlistt vets operators for safety and removes scam risk.",
    ];

    if (state.worries.indexOf("parents") !== -1) {
      bullets.push("Full plan & verified Bucketlistt listing linked right here — zero guesswork.");
    }
    if (state.worries.indexOf("expensive") !== -1) {
      if (typeof act.priceFrom === "number" && act.priceFrom > 0) {
        const dep = Math.round(act.priceFrom * 0.1);
        bullets.push("Lock the slot with just " + Subpage.formatINR(dep) + " (10% deposit); pay " + Subpage.formatINR(act.priceFrom - dep) + " on arrival.");
      } else {
        bullets.push("Pay only 10% upfront to lock a slot, and the rest on arrival.");
      }
    }
    if (state.worries.indexOf("safety") !== -1) {
      bullets.push("Bring-a-buddy plan: " + groupLabel.toLowerCase() + " so nobody goes alone.");
    }
    if (act.noRefundAtJump) {
      bullets.push("Note: No refund if you back out at the jump.");
    }

    const titleText = forParent
      ? who + " wants to do " + act.name
      : act.name + " · " + who;

    return (
      '<div class="pp-card' + (state.unlocked ? " is-allowed" : "") + '" id="passCardInner">' +
        '<div class="pp-card-head">' +
          '<span class="pp-badge">🎟️ PARENT PASS</span>' +
          '<span class="pp-stamp" id="passStamp">' + (state.unlocked ? "ALLOWED ✅" : "READY TO APPROVE") + "</span>" +
        "</div>" +
        '<div class="pp-card-body">' +
          '<h2 class="pp-card-title">' + Subpage.escapeHtml(titleText) + "</h2>" +
          '<div class="pp-meta-grid">' +
            '<div class="pp-meta-item"><small>Where</small><b>📍 ' + Subpage.escapeHtml(act.cities) + "</b></div>" +
            '<div class="pp-meta-item"><small>Squad</small><b>👥 ' + Subpage.escapeHtml(groupLabel) + "</b></div>" +
            '<div class="pp-meta-item"><small>Booking</small><b>💳 ' + Subpage.escapeHtml(costLabel) + "</b></div>" +
            '<div class="pp-meta-item"><small>Operator</small><b>🛡️ Verified by bucketlistt</b></div>' +
          "</div>" +
          '<ul class="pp-reassure">' +
            bullets.map(function (b) {
              return '<li><span class="safety-check" aria-hidden="true">✓</span><span>' + Subpage.escapeHtml(b) + "</span></li>";
            }).join("") +
          "</ul>" +
          (forParent
            ? '<a class="link-out" href="' + bucketLink(act.id, "parent_pass") + '" target="_blank" rel="noopener" data-out="' + Subpage.escapeHtml(act.id) + '_parent_pass">View listing on bucketlistt.com ↗</a>'
            : "") +
        "</div>" +
      "</div>"
    );
  }

  // ---------- BUILDER MODE ----------
  function initBuilderMode() {
    const builderEl = document.getElementById("builderView");
    const parentEl = document.getElementById("parentView");
    if (builderEl) builderEl.hidden = false;
    if (parentEl) parentEl.hidden = true;

    const actChipsEl = document.getElementById("activityChips");
    const worryChipsEl = document.getElementById("worryChips");
    const nameInput = document.getElementById("nameInput");
    const squadInput = document.getElementById("squadInput");
    const previewEl = document.getElementById("builderCardPreview");
    const sendBtn = document.getElementById("sendParentWaBtn");
    const copyBtn = document.getElementById("copyParentLinkBtn");
    const previewParentBtn = document.getElementById("previewParentBtn");
    const toastEl = document.getElementById("copyToast");

    if (nameInput) nameInput.value = state.name;
    if (squadInput) squadInput.value = state.squad;

    function renderChips() {
      if (actChipsEl) {
        actChipsEl.innerHTML = ACTIVITIES.map(function (a) {
          const on = a.id === state.activityId;
          return (
            '<button class="chip-btn' + (on ? " is-active" : "") + '" type="button" data-act-id="' + Subpage.escapeHtml(a.id) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
              Subpage.escapeHtml(a.name) +
            "</button>"
          );
        }).join("");
      }

      if (worryChipsEl) {
        worryChipsEl.innerHTML = WORRY_OPTIONS.map(function (w) {
          const on = state.worries.indexOf(w.id) !== -1;
          return (
            '<button class="chip-btn worry-btn' + (on ? " is-active" : "") + '" type="button" data-worry-id="' + Subpage.escapeHtml(w.id) + '" aria-pressed="' + (on ? "true" : "false") + '">' +
              Subpage.escapeHtml(w.label) +
            "</button>"
          );
        }).join("");
      }
    }

    function renderPreview() {
      const act = currentActivity();
      if (previewEl) {
        previewEl.innerHTML = buildPassCardHtml(act, false);
      }
      if (previewParentBtn) {
        previewParentBtn.href = "parent-pass.html?" + buildParams("parent");
      }
      syncBuilderUrl();
    }

    if (actChipsEl) {
      actChipsEl.addEventListener("click", function (e) {
        const btn = e.target.closest("[data-act-id]");
        if (!btn) return;
        state.activityId = btn.getAttribute("data-act-id");
        Subpage.playPop();
        renderChips();
        renderPreview();
      });
    }

    if (worryChipsEl) {
      worryChipsEl.addEventListener("click", function (e) {
        const btn = e.target.closest("[data-worry-id]");
        if (!btn) return;
        const wid = btn.getAttribute("data-worry-id");
        const idx = state.worries.indexOf(wid);
        if (idx === -1) {
          state.worries.push(wid);
        } else if (state.worries.length > 1) {
          state.worries.splice(idx, 1);
        }
        Subpage.playPop();
        renderChips();
        renderPreview();
      });
    }

    if (nameInput) {
      nameInput.addEventListener("input", function () {
        state.name = nameInput.value.trim().slice(0, 24);
        renderPreview();
      });
    }

    if (squadInput) {
      squadInput.addEventListener("change", function () {
        state.squad = squadInput.value;
        Subpage.playPop();
        renderPreview();
      });
    }

    if (sendBtn) {
      sendBtn.addEventListener("click", function () {
        const act = currentActivity();
        const url = shareableParentUrl();
        const msg =
          "Mummy/Papa, we're planning " + act.name + " (" + act.cities + ") with verified operators on Bucketlistt. " +
          "Check the safety & plan card and tap Allowed ✅ here: " + url;
        Subpage.playPop();
        track("parent_pass_sent");
        window.open("https://wa.me/?text=" + encodeURIComponent(msg), "_blank", "noopener");
      });
    }

    if (copyBtn) {
      copyBtn.addEventListener("click", function () {
        const url = shareableParentUrl();
        Subpage.playPop();
        Subpage.copyText(url).then(function () {
          if (toastEl) toastEl.textContent = "Copied Parent Pass link! Ready to paste on WhatsApp.";
        }).catch(function () {
          if (toastEl) toastEl.textContent = "Copy failed — use Preview Parent View or WhatsApp.";
        });
      });
    }

    renderChips();
    renderPreview();
  }

  // ---------- PARENT VIEW (?mode=parent) ----------
  function initParentMode() {
    const builderEl = document.getElementById("builderView");
    const parentEl = document.getElementById("parentView");
    if (builderEl) builderEl.hidden = true;
    if (parentEl) parentEl.hidden = false;

    const act = currentActivity();
    document.title = "Parent Pass · " + act.name + " · bucketlistt";

    const editLink = document.getElementById("editPassLink");
    if (editLink) {
      editLink.href = "parent-pass.html?" + buildParams();
    }

    const parentCardHost = document.getElementById("parentCardHost");
    const allowBtn = document.getElementById("allowBtn");
    const unlockedPanel = document.getElementById("unlockedPanel");
    const squadReplyBtn = document.getElementById("squadReplyBtn");
    const parentBookBtn = document.getElementById("parentBookBtn");

    function renderParentCard() {
      if (parentCardHost) {
        parentCardHost.innerHTML = buildPassCardHtml(act, true);
      }
    }

    if (parentBookBtn) {
      parentBookBtn.href = bucketLink(act.id, "parent_pass");
      parentBookBtn.setAttribute("data-out", act.id + "_parent_pass");
    }

    if (allowBtn) {
      allowBtn.addEventListener("click", function () {
        if (state.unlocked) return;
        state.unlocked = true;
        Subpage.playUnlock();
        track("parent_allowed");

        allowBtn.textContent = "Allowed ✅ — Unlocked!";
        allowBtn.classList.add("is-unlocked");
        allowBtn.setAttribute("aria-pressed", "true");

        renderParentCard();

        if (unlockedPanel) {
          unlockedPanel.hidden = false;
          if (!Subpage.reduce && window.gsap) {
            gsap.fromTo(unlockedPanel, { y: 18, opacity: 0, scale: 0.97 }, { y: 0, opacity: 1, scale: 1, duration: 0.45, ease: "back.out(1.4)" });
          }
          unlockedPanel.scrollIntoView({ behavior: Subpage.reduce ? "auto" : "smooth", block: "nearest" });
        }
      });
    }

    if (squadReplyBtn) {
      squadReplyBtn.addEventListener("click", function () {
        Subpage.playPop();
        track("squad_im_in");
        const squadUrl = shareableSquadUrl(act);
        const msg =
          "I'm in 🔓 Mummy/Papa tapped Allowed ✅ for " + act.name + " (" + act.cities + ")! " +
          "Check the POV & lock our 10% slots here: " + squadUrl;
        window.open("https://wa.me/?text=" + encodeURIComponent(msg), "_blank", "noopener");
      });
    }

    renderParentCard();
  }

  if (isParentMode) {
    initParentMode();
  } else {
    initBuilderMode();
  }

  if (!Subpage.reduce && window.gsap) {
    gsap.from(".sub-stack > section", {
      y: 20,
      opacity: 0,
      duration: 0.5,
      stagger: 0.08,
      ease: "power3.out",
      clearProps: "transform",
    });
  }
})();
