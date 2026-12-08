const CACHE_NAME = "hk-map-tiles-v1";
const TILE_ORIGIN = "https://tiles.openfreemap.org";
const MANIFEST_PATHS = new Set(["/styles/liberty", "/planet"]);
const MANIFEST_TTL_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_ENTRIES = 1600;

self.addEventListener("install", (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("hk-map-tiles-") && name !== CACHE_NAME)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function pruneOldSnapshots(cache, planetResponse) {
  try {
    const body = await planetResponse.clone().json();
    const template = Array.isArray(body?.tiles) ? body.tiles[0] : null;
    const match = typeof template === "string" ? /^https:\/\/tiles\.openfreemap\.org(\/planet\/[^/]+\/)/.exec(template) : null;
    if (!match) return;
    const currentPrefix = match[1];
    const keys = await cache.keys();
    await Promise.all(
      keys
        .filter((req) => {
          const path = new URL(req.url).pathname;
          return path.startsWith("/planet/") && !path.startsWith(currentPrefix);
        })
        .map((req) => cache.delete(req)),
    );
  } catch {
    // Ignore malformed responses or cache errors.
  }
}

async function trimCache(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length <= MAX_ENTRIES) return;
    let excess = keys.length - MAX_ENTRIES;
    for (const req of keys) {
      if (excess <= 0) break;
      const path = new URL(req.url).pathname;
      if (MANIFEST_PATHS.has(path)) continue;
      await cache.delete(req);
      excess -= 1;
    }
  } catch {
    // Ignore cache trim errors.
  }
}

async function handleManifest(request, event) {
  const cache = await caches.open(CACHE_NAME).catch(() => null);
  const cached = cache ? await cache.match(request).catch(() => null) : null;

  if (cached) {
    const cachedAt = Date.parse(cached.headers.get("date") ?? "");
    if (Number.isFinite(cachedAt) && Date.now() - cachedAt < MANIFEST_TTL_MS) {
      return cached;
    }
  }

  const refresh = fetch(request)
    .then(async (response) => {
      if (cache && response.ok) {
        await cache.put(request, response.clone()).catch(() => {});
        if (new URL(request.url).pathname === "/planet") {
          await pruneOldSnapshots(cache, response);
        }
      }
      return response;
    })
    .catch(() => null);

  if (cached) {
    event.waitUntil(refresh);
    return cached;
  }

  const network = await refresh;
  if (network) return network;
  return fetch(request);
}

async function handleAsset(request, event) {
  const cache = await caches.open(CACHE_NAME).catch(() => null);
  const cached = cache ? await cache.match(request).catch(() => null) : null;
  if (cached) return cached;

  const response = await fetch(request);
  if (cache && response.ok) {
    event.waitUntil(
      cache
        .put(request, response.clone())
        .then(() => trimCache(cache))
        .catch(() => {}),
    );
  } else if (
    cache &&
    (response.status === 404 || response.status === 410) &&
    new URL(request.url).pathname.startsWith("/planet/")
  ) {
    event.waitUntil(cache.delete(`${TILE_ORIGIN}/planet`).catch(() => {}));
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== TILE_ORIGIN) return;

  if (MANIFEST_PATHS.has(url.pathname)) {
    event.respondWith(handleManifest(request, event));
  } else {
    event.respondWith(handleAsset(request, event));
  }
});
