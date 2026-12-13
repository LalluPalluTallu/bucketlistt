// track.js: analytics (GoatCounter) + tagged links to bucketlistt.com.
// Every number we show the judges comes from the events counted here.

(function () {
  // Events fired before GoatCounter finishes loading wait here, then get sent.
  const queue = [];

  function goatReady() {
    return window.goatcounter && typeof window.goatcounter.count === "function";
  }

  // track("book_click_bungee_home"): counts one event. Never throws.
  function track(name) {
    try {
      if (!name) return;
      if (goatReady()) {
        window.goatcounter.count({ path: name, title: name, event: true });
      } else {
        queue.push(name);
      }
    } catch (e) {
      /* analytics must never break the page */
    }
  }

  // Flush queued events once GoatCounter shows up (checks for ~10 seconds).
  let tries = 0;
  const flushTimer = setInterval(function () {
    tries++;
    if (goatReady()) {
      while (queue.length) track(queue.shift());
      clearInterval(flushTimer);
    } else if (tries > 40) {
      clearInterval(flushTimer);
    }
  }, 250);

  // bucketLink("rafting", "home") → Bucketlistt URL with our UTM tags.
  // Use "site" as the id for Bucketlistt's homepage.
  function bucketLink(activityId, placement) {
    let base = BUCKETLISTT_HOME;
    if (activityId !== "site") {
      const act = ACTIVITIES.find(function (a) { return a.id === activityId; });
      if (act) base = act.url;
    }
    const params =
      "utm_source=thenextbet&utm_medium=webapp&utm_campaign=" + encodeURIComponent(TEAM_TAG) +
      "&utm_content=" + encodeURIComponent(activityId + "_" + placement);
    return base + (base.indexOf("?") === -1 ? "?" : "&") + params;
  }

  // Referral tracking: ?ref=share → "arrived_from_share"
  try {
    const ref = new URLSearchParams(location.search).get("ref");
    if (ref) track("arrived_from_" + ref.replace(/[^a-z0-9_-]/gi, "").slice(0, 40));
  } catch (e) {}

  // Outbound links: <a data-out="bungee_home" target="_blank">.
  // They open in a new tab, so this page stays open and the event always gets sent.
  document.addEventListener("click", function (e) {
    const out = e.target.closest("a[data-out]");
    if (out) track("book_click_" + out.getAttribute("data-out"));
  });

  // Internal links that need counting: <a data-track="hype_open_bungee" href="...">.
  // We wait a moment before leaving the page so the event is not lost.
  document.addEventListener("click", function (e) {
    const link = e.target.closest("a[data-track]");
    if (!link) return;
    const name = link.getAttribute("data-track");
    const href = link.getAttribute("href");
    track(name);
    // Same-page anchors (#adventures) and new-tab clicks don't need the delay.
    if (!href || href.charAt(0) === "#" || e.metaKey || e.ctrlKey || link.target === "_blank") return;
    // The homepage zooms into the card first and opens the page itself.
    if (link.hasAttribute("data-zoom") && document.body.classList.contains("has-3d")) return;
    e.preventDefault();
    setTimeout(function () { window.location.href = href; }, 160);
  });

  window.track = track;
  window.bucketLink = bucketLink;
})();
