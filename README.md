# Parent Pass × bucketlistt: homepage

#TheNextBet · team GOD'S FAVOURITE · team tag `gods_fav`

Static site: plain HTML, CSS and JS, no build step. GSAP is loaded from cdnjs.

## Files

| File | What it does | Edit it when… |
|---|---|---|
| `index.html` | Homepage layout and text | changing copy or section order |
| `css/style.css` | All styling. Colours are in `:root` at the top | changing the look |
| `js/data.js` | **The 5 activities, links, prices, team tag, SITE_URL** | changing activities or prices |
| `js/track.js` | GoatCounter events + tagged Bucketlistt links | adding new events |
| `js/decor.js` | The moving decorations (one function per activity) | tweaking animations |
| `js/main.js` | Builds the cards, share button, altitude meter, GSAP reveals | changing behaviour |
| `activity.html` | Placeholder hype page (`?a=bungee` etc.) | next build step |
| `parent-pass.html` | Placeholder Parent Pass page | next build step |
| `assets/` | favicon, `og-image.png` (WhatsApp preview), `og-image.svg` (its source) | |

The homepage never shows prices. `priceFrom` in `data.js` is only for the Guess the Damage slider on the hype pages.

## Fill these in

1. **GoatCounter:** sign up free at goatcounter.com, pick a code (e.g. `godsfav`), and replace `YOUR-CODE` in `index.html`, `activity.html` and `parent-pass.html`.
2. **SITE_URL** in `js/data.js`: your Vercel link once deployed. Until then, "Send to squad" shares whatever address the page is on.
3. **og:image** in `index.html`: WhatsApp needs a full URL. Change `/assets/og-image.png` to `https://YOUR-SITE.vercel.app/assets/og-image.png`.
4. **Prices** for rafting, paragliding, balloon and zipline in `data.js`, copied from bucketlistt.com (used later by the hype pages).

## Deploy on Vercel (5 steps)

1. Create a new GitHub repo and upload everything in this folder (`index.html` at the top level).
2. Go to vercel.com → sign in with GitHub → **Add New… → Project**.
3. Pick the repo → Framework preset **Other** → no build command → **Deploy**.
4. Copy the URL Vercel gives you into `SITE_URL` and `og:image`, commit, push (Vercel redeploys automatically).
5. Open the link on your phone, tap "Send to squad", and check a Bucketlistt link has `utm_campaign=gods_fav` in it.

## Test locally

Open a terminal in this folder and run:

```bash
python3 -m http.server 5173
```

Then open http://localhost:5173 (opening `index.html` directly also works, but some browsers block parts of it).

## Events counted (GoatCounter → Events)

`cta_pick_adventure`, `cta_parent_pass_hero`, `cta_parent_pass_block`, `hype_open_<id>`, `book_click_<id>_home`, `book_click_site_footer`, `share_whatsapp_home`, `share_native_home`, `arrived_from_share`.

## Credits

- `assets/hero-token.glb` (used by `index-flat.html`): "Low Poly Mountain Free" by Poly Craftsman, https://sketchfab.com/3d-models/low-poly-mountain-free-dabda46f9be2416c93a4b584be17786b, licensed CC-BY-4.0 (https://creativecommons.org/licenses/by/4.0/).

- `assets/bungee/hero/`: “Victoria Bungee jumping” by Poni Abraham (Wikimedia Commons, CC0), split into layers (background, jumper cut-out, water/leaf map) for the moving hero.
- `assets/music.mp3` (homepage music): “Indian Trap” by Kulakovka, from Pixabay (https://pixabay.com/music/beats-indian-trap-295881/), free under the Pixabay Content License; trimmed and level-matched.
- `assets/bungee/real/`: the 4 jump videos supplied by the team. `assets/bungee/wow.mp3`: sound supplied by the team.
- `assets/paragliding/`: the 4 paragliding videos supplied by the team (hero video credited below) (`paragliding.html`). Price from bucketlistt.com/paragliding (Mussoorie short fly, ₹1,500).
- `assets/zipline/`: the 4 zipline videos and the hero video, all supplied by the team (`zipline.html`). Price from bucketlistt.com/zipline (Zipline over Ganga 800 m, ₹1,900).
- `assets/rafting/`: the 4 rafting videos supplied by the team (hero video credited below) (`rafting.html`). Price from bucketlistt.com/river-rafting (16 km with video, ₹1,250).
- `assets/balloon/`: the 4 flight videos supplied by the team (hero video credited below) (`balloon.html`). Price from bucketlistt.com/hot-air-balloon (₹17,000, Indian adult).
- `assets/bungee/bungee-jump.mp4`: our own bungee video (audio removed).

### Top (hero) videos
- `assets/bungee/hero.mp4` and `assets/zipline/hero.mp4`: supplied by the team.

From Wikimedia Commons:
- `assets/rafting/hero.mp4`: “Rogue River rafting (22529644830)” by BLM Oregon & Washington, public domain, trimmed.
- `assets/balloon/hero.mp4`: “Cappadocia 4K - TURKEY” by Yasin İlcebay, CC BY 3.0, trimmed and cropped.
- `assets/paragliding/hero.mp4`: “Paragliding above Madeira Portugal as viewed from FPV drone” by SE FPV, CC BY 3.0, trimmed.

## Team

- Ankit Tiwari
- Aryan Sinha
- Prashant Yadav
- Himanshu Yadav
