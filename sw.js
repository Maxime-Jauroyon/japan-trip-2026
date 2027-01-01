/* Service worker — cache hors ligne (1re visite en Wi‑Fi, puis utilisable sans réseau dans Safari).
   - Code, styles, données : réseau d’abord (mises à jour immédiates), cache si hors ligne / lent.
   - Librairie MapLibre et images : cache d’abord ; les images vivent dans IMG_CACHE, conservé entre
     les versions. Installation = vignettes seulement ; photos complètes en tâche de fond quand la page
     envoie PRECACHE_IMAGES (2 à la fois, seules les manquantes ou modifiées : empreinte IMG_HASH).
   - Tuiles de carte : cache séparé TILE_CACHE, géré par src/map/offline-tiles.js, jamais purgé ici.
   Version : scripts/bump-version.mjs · liste ASSETS : scripts/gen-precache.mjs. */
const CACHE = "voyage-trip-2027-v420";
const TILE_CACHE = "voyage-tiles-v1";
/** Photos : cache gardé d’une version à l’autre (seules les nouvelles sont téléchargées). */
const IMG_CACHE = "voyage-img-v1";
/** Musiques de la story (≈ 11 Mo en tout) : téléchargées au premier usage, gardées d’une version à l’autre. */
const AUDIO_CACHE = "voyage-audio-v1";
const isImage = (url) => url.includes("/img/");
/** Photo complète (≈ 230 Ko) : préchargée en tâche de fond, pas à l’installation. Les vignettes (thumb/) si. */
const isFullPhoto = (url) => /\/img\/(activities|hotels)\/[^/]+$/.test(url);
const NETWORK_TIMEOUT_MS = 4000;

// <precache> — généré par scripts/gen-precache.mjs, ne pas éditer à la main
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./sw.js",
  "./data/cities.json",
  "./data/days.json",
  "./data/journeys.json",
  "./data/legs.json",
  "./data/photos.json",
  "./data/phrases.json",
  "./data/places-meta.json",
  "./data/practical.json",
  "./data/prep.json",
  "./data/sounds.json",
  "./data/trip.json",
  "./img/icon-180.png",
  "./img/icon-192.png",
  "./img/icon-512.png",
  "./img/logo.svg",
  "./lib/maplibre/maplibre-gl.css",
  "./lib/maplibre/maplibre-gl.js",
  "./src/config.js",
  "./src/core/checklist-store.js",
  "./src/core/data.js",
  "./src/core/dates.js",
  "./src/core/dom.js",
  "./src/core/elements.js",
  "./src/core/env.js",
  "./src/core/hooks.js",
  "./src/core/state.js",
  "./src/core/tz.js",
  "./src/domain/bookings.js",
  "./src/domain/carnet-live.js",
  "./src/domain/classify.js",
  "./src/domain/itinerary.js",
  "./src/domain/journal.js",
  "./src/domain/legs.js",
  "./src/domain/live-data.js",
  "./src/domain/maps-link.js",
  "./src/domain/music.js",
  "./src/domain/photos.js",
  "./src/domain/phrases.js",
  "./src/domain/places.js",
  "./src/domain/search.js",
  "./src/domain/sounds.js",
  "./src/domain/souvenirs.js",
  "./src/domain/story.js",
  "./src/domain/sun.js",
  "./src/domain/tickets.js",
  "./src/domain/trip.js",
  "./src/main.js",
  "./src/map/city.js",
  "./src/map/controller.js",
  "./src/map/country.js",
  "./src/map/day-route.js",
  "./src/map/geo.js",
  "./src/map/map-style.js",
  "./src/map/map-view.js",
  "./src/map/offline-tiles.js",
  "./src/map/routes.js",
  "./src/map/user-pos.js",
  "./src/pwa/journal-public.js",
  "./src/pwa/journal-store.js",
  "./src/pwa/photo-resize.js",
  "./src/pwa/souvenirs-store.js",
  "./src/pwa/sw-register.js",
  "./src/shared/cache-names.js",
  "./src/shared/icons.js",
  "./src/shared/job-queue.js",
  "./src/ui/alerts.js",
  "./src/ui/app-shell.js",
  "./src/ui/carnet-feed.js",
  "./src/ui/city-list.js",
  "./src/ui/hscroll.js",
  "./src/ui/journal-init.js",
  "./src/ui/journal-widgets.js",
  "./src/ui/map-controls.js",
  "./src/ui/music-player.js",
  "./src/ui/my-position.js",
  "./src/ui/panels/city-panel.js",
  "./src/ui/panels/leg-panel.js",
  "./src/ui/panels/panel.js",
  "./src/ui/panels/sheet.js",
  "./src/ui/phrase-show.js",
  "./src/ui/search.js",
  "./src/ui/story-player.js",
  "./src/ui/tabs.js",
  "./src/ui/templates.js",
  "./src/ui/theme.js",
  "./src/ui/views/carnet.js",
  "./src/ui/views/fx-converter.js",
  "./src/ui/views/journal.js",
  "./src/ui/views/next-stop.js",
  "./src/ui/views/onsite-view.js",
  "./src/ui/views/prep-view.js",
  "./src/ui/views/print.js",
  "./src/ui/views/settings-view.js",
  "./src/ui/views/souvenirs.js",
  "./src/ui/views/tickets.js",
  "./src/ui/views/weather.js",
  "./styles/base.css",
  "./styles/components.css",
  "./styles/map.css",
  "./styles/mobile.css",
  "./styles/panel.css",
  "./styles/print.css",
  "./styles/settings.css",
  "./styles/standalone.css",
  "./styles/theme-light.css",
  "./styles/tokens.css",
  "./styles/views.css",
  "./styles/voyage.css"
];
const IMG_HASH = {
  "./img/icon-180.png": "8eb4e7f4d1",
  "./img/icon-192.png": "62fd98a00e",
  "./img/icon-512.png": "7ac2c26510",
  "./img/logo.svg": "a8aef69b37"
};
// </precache>

async function putFresh(cache, url) {
  const res = await fetch(url, { cache: "reload" });
  if (!res || !res.ok) return;
  const hash = IMG_HASH[url];
  await cache.put(url, hash ? await stamped(res, hash) : res.clone());
}

/** Copie de la réponse marquée de l’empreinte de son contenu (en-tête x-img-hash). */
async function stamped(res, hash) {
  const headers = new Headers(res.headers);
  headers.set("x-img-hash", hash);
  return new Response(await res.clone().blob(), { status: res.status, statusText: res.statusText, headers });
}

async function sha1Short(blob) {
  const buf = await crypto.subtle.digest("SHA-1", await blob.arrayBuffer());
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, "0")).join("").slice(0, 10);
}

/**
 * Image absente ou modifiée depuis sa mise en cache ? (le cache des images est conservé
 * entre les versions : sans ce contrôle, un fichier remplacé sous le même nom resterait figé).
 * Entrée d’avant l’empreinte : on compare le contenu, et on la marque si elle est à jour.
 */
async function isStale(cache, url) {
  const want = IMG_HASH[url];
  const cached = await cache.match(url);
  if (!cached) return true;
  if (!want) return false;
  const have = cached.headers.get("x-img-hash");
  if (have) return have !== want;
  try {
    if ((await sha1Short(await cached.clone().blob())) !== want) return true;
    await cache.put(url, await stamped(cached, want));
  } catch (_) { /* contrôle impossible : on garde l’image */ }
  return false;
}

/** Exécute `task` sur chaque élément, `n` à la fois (une erreur isolée n’arrête rien). */
async function eachParallel(list, n, task) {
  let i = 0;
  const worker = async () => {
    while (i < list.length) {
      const item = list[i++];
      try { await task(item); } catch (_) { /* un échec isolé n’empêche pas l’installation */ }
    }
  };
  await Promise.all(Array.from({ length: n }, worker));
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    const imgCache = await caches.open(IMG_CACHE);
    // Code, données, vignettes, logo et icônes seulement (≈ 3 Mo d’images) : la mise à jour ne les attend pas
    await eachParallel(ASSETS.filter((u) => !isImage(u)), 6, (url) => putFresh(cache, url));
    await eachParallel(ASSETS.filter((u) => isImage(u) && !isFullPhoto(u)), 6, async (url) => {
      if (await isStale(imgCache, url)) await putFresh(imgCache, url);
    });
    await self.skipWaiting();
  })());
});

/** Photos complètes manquantes, 2 à la fois (laisse la bande passante à ce qui s’affiche). */
async function precacheFullPhotos() {
  const imgCache = await caches.open(IMG_CACHE);
  await eachParallel(ASSETS.filter(isFullPhoto), 2, async (url) => {
    if (await isStale(imgCache, url)) await putFresh(imgCache, url);
  });
}
let photosRun = null;

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    // Seules les anciennes versions du cache de l’app sont supprimées : les photos du journal (voyage-journal-v1, écrites par la
    // page), les tuiles et les images du site sont conservées d’une version à l’autre (sinon tout se retélécharge à chaque mise à jour).
    await Promise.all(keys.filter((k) => k.startsWith("voyage-trip-2027-") && k !== CACHE).map((k) => caches.delete(k)));
    // Ménage : photos retirées du site
    const wanted = new Set(ASSETS.filter(isImage).map((u) => new URL(u, self.location).href));
    const imgCache = await caches.open(IMG_CACHE);
    const stored = await imgCache.keys();
    await Promise.all(stored.filter((r) => !wanted.has(r.url.split("?")[0])).map((r) => imgCache.delete(r)));
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  if (event.data && event.data.type === "SKIP_WAITING") self.skipWaiting();
  // La page demande quelle version est aux commandes (pour ne se recharger que si elle est plus ancienne)
  if (event.data && event.data.type === "GET_VERSION" && event.ports && event.ports[0]) event.ports[0].postMessage({ version: CACHE });
  if (event.data && event.data.type === "PRECACHE_IMAGES") {
    if (!photosRun) photosRun = precacheFullPhotos().finally(() => { photosRun = null; });
    event.waitUntil(photosRun);
  }
});

function fetchWithTimeout(req, ms) {
  return Promise.race([
    fetch(req, { cache: "no-store" }),
    new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), ms))
  ]);
}

/* Toujours chercher dans UN cache précis : caches.match() parcourrait aussi le cache des tuiles
   (des dizaines de milliers d’entrées sur ordinateur) — chaque image prenait alors 50 ms et plus. */
async function fromAppCache(req) {
  return (await caches.open(CACHE)).match(req, { ignoreSearch: true });
}

async function fallbackPage() {
  return (await fromAppCache("./index.html")) || (await fromAppCache("./")) || Response.error();
}

/** Réseau d’abord (avec délai max), copie en cache, sinon version en cache. */
async function networkFirst(req, isPage) {
  try {
    const res = await fetchWithTimeout(req, NETWORK_TIMEOUT_MS);
    if (res && res.ok) {
      const cache = await caches.open(CACHE);
      try { await cache.put(req, res.clone()); } catch (_) { /* quota */ }
    }
    return res;
  } catch (_) {
    const cached = await fromAppCache(req);
    if (cached) return cached;
    return isPage ? fallbackPage() : Response.error();
  }
}

/** Cache d’abord, réseau sinon (et mise en cache — photos dans IMG_CACHE). */
async function cacheFirst(req) {
  const url = new URL(req.url);
  const img = isImage(url.pathname);
  // Images : recherche exacte dans IMG_CACHE (sans la query, ex. ?r=1 d’une nouvelle tentative)
  const key = img ? url.origin + url.pathname : req;
  const cache = await caches.open(img ? IMG_CACHE : CACHE);
  const cached = await cache.match(key, img ? undefined : { ignoreSearch: true });
  if (cached) return cached;
  try {
    const res = await fetch(req);
    if (res && res.ok) cache.put(key, res.clone()).catch(() => {});
    return res;
  } catch (_) {
    // Une image ne doit jamais recevoir la page HTML (l’image serait retirée pour de bon)
    return img ? Response.error() : fallbackPage();
  }
}

/** Musiques : cache d’abord (puis réseau, mis en cache) ; Safari lit un média par tranches (en-tête Range) → réponse 206 au besoin. */
async function audioResponse(req){
  const cache = await caches.open(AUDIO_CACHE);
  let res = await cache.match(req.url);
  if (!res) {
    try { res = await fetch(req.url); if (res.ok) cache.put(req.url, res.clone()); } catch (_) { return Response.error(); }
  }
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") || "");
  if (!range || !res.ok) return res;
  const buf = await res.arrayBuffer();
  const total = buf.byteLength;
  const start = range[1] === "" ? Math.max(0, total - Number(range[2])) : Number(range[1]);
  const end = range[1] === "" || range[2] === "" ? total - 1 : Math.min(Number(range[2]), total - 1);
  if (start > end || start >= total) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${total}` } });
  return new Response(buf.slice(start, end + 1), { status: 206, headers: { "Content-Type": "audio/mpeg", "Accept-Ranges": "bytes",
    "Content-Range": `bytes ${start}-${end}/${total}`, "Content-Length": String(end - start + 1) } });
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  const path = url.pathname;
  if (path.includes("/audio/")) { event.respondWith(audioResponse(req)); return; }
  const isPage = req.mode === "navigate" || path.endsWith("/") || path.endsWith("/index.html");
  const isLib = path.includes("/lib/");
  const isApp = !isLib && (
    path.endsWith("sw.js") ||
    path.includes("/src/") ||
    path.includes("/styles/") ||
    path.includes("/data/"));

  event.respondWith(isPage || isApp ? networkFirst(req, isPage) : cacheFirst(req));
});
