// EDIT THIS FILE to change activities, prices and links.
// priceFrom: per-person price in ₹ from bucketlistt.com, or null if not checked yet. NEVER guess.
// priceFrom is ONLY used by the hype pages' "Guess the Damage" slider. Never shown on the homepage.
// povVideo: set to true once assets/pov-<id>.mp4 is placed in website/assets/.
const ACTIVITIES = [
  { id: "bungee",      name: "Bungee",          cities: "Rishikesh · Mussoorie · Jim Corbett",
    tagline: "111 metres. 4 seconds. Lifetime bragging rights.",
    priceFrom: 3600, priceNote: "111 m freestyle bungee, Rishikesh", intensity: 5,
    noRefundAtJump: true, povVideo: false,
    url: "https://www.bucketlistt.com/bungee-jumping-in-rishikesh",
    hype: "bungee.html" },
  { id: "rafting",     name: "River Rafting",   cities: "Rishikesh", hype: "rafting.html",
    tagline: "The whole squad, one raft, zero dry clothes.",
    priceFrom: 1250, priceNote: "16 km Shivpuri to NIM Beach, with GoPro video", intensity: 2,
    noRefundAtJump: false, povVideo: false,
    url: "https://www.bucketlistt.com/river-rafting" },
  { id: "paragliding", name: "Paragliding",     cities: "Mussoorie · Tehri", hype: "paragliding.html",
    tagline: "Sit back. The mountains do the rest.",
    priceFrom: 1500, priceNote: "Short tandem flight (1–3 min), Mussoorie", intensity: 3,
    noRefundAtJump: false, povVideo: false,
    url: "https://www.bucketlistt.com/paragliding" },
  { id: "balloon",     name: "Hot-Air Balloon", cities: "Jaipur", hype: "balloon.html",
    tagline: "Sunrise over Jaipur. Slowest adrenaline ever.",
    priceFrom: 17000, priceNote: "About 1-hour sunrise flight, Jaipur (Indian adult)", intensity: 1,
    noRefundAtJump: false, povVideo: false,
    url: "https://www.bucketlistt.com/hot-air-balloon" },
  { id: "zipline",     name: "Zipline",         cities: "Rishikesh · Mussoorie", hype: "zipline.html",
    tagline: "800 metres over the Ganga. Scream optional.",
    priceFrom: 1900, priceNote: "800 m zipline over the Ganga, Rishikesh", intensity: 3,
    noRefundAtJump: false, povVideo: false,
    url: "https://www.bucketlistt.com/zipline" },
];
// Hype page for an activity: its own page if it has one, otherwise the shared activity page.
function hypeUrl(a) { return a.hype || ("activity.html?a=" + a.id); }
const TEAM_TAG = "gods_fav";
const SITE_URL = "https://lallupallutallu.github.io/bucketlistt/"; // live on GitHub Pages

// Bucketlistt's own homepage (used by the footer link).
const BUCKETLISTT_HOME = "https://www.bucketlistt.com/";
