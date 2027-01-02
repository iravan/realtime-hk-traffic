# Deploying to Fly.io

The app ships as a single Fly.io container (`fly.toml` + root `Dockerfile`) in
Singapore (`sin`, the closest Fly.io region to Hong Kong), running Next.js in
standalone server mode (`output: "standalone"`):

- **Frontend & API (`web/`)** — Next.js serves both the React/MapLibre app and
  the Route Handlers under `/api/*` (and `/healthz`) from a single Node.js
  server (`node server.js`) on port `3000`, with security headers,
  `Cache-Control`, and deep-link rewrites configured in `web/next.config.ts`.

Routing:

- `/healthz` — Fly.io HTTP health check (`200 OK`).
- `/api/*` (and root aliases `/stops`, `/stops/:id/arrivals`, `/holidays`,
  `/weather`) — Next.js Route Handlers.
- `/mtr/*`, `/bus/*`, `/minibus/*`, `/ferry/*`, `/taxi/*`, `/tram/*` — rewrites
  to `/` while preserving the shared stop URL in the browser.
- All other paths — Next.js pages and static assets from `public/` / `.next/static/`.

## Environment variables

- `PORT` — listening port (`3000` in `fly.toml` / `Dockerfile`).
- `HOSTNAME` — bind interface (`0.0.0.0` in `fly.toml` / `Dockerfile`).
- `CORS_ORIGINS` — optional comma-separated origins for cross-origin API calls
  (e.g. `https://iravan.github.io` for the GitHub Pages mirror, or local dev).
- `NEXT_PUBLIC_SITE_URL` — build arg in `fly.toml` (`https://kong-time.fly.dev`)
  used for canonical URLs, `robots.txt`, and `sitemap.xml`.
- `NEXT_PUBLIC_BASE_PATH` — optional subpath prefix for static hosting (e.g.
  `/realtime-hk-traffic` on GitHub Pages). Setting it switches Next.js to
  `output: "export"`.
- `NEXT_PUBLIC_API_BASE` — optional API base URL override (defaults to `/api`,
  or empty when `NEXT_PUBLIC_BASE_PATH` is set).

## First-time setup & deploy

```bash
# 1. Create the Fly.io app in Singapore
fly apps create kong-time

# 2. Build and deploy
fly deploy
```

Subsequent deploys only need:

```bash
fly deploy
```

## Calling the API from the web app

The sheet polls `GET {apiBase}/stops/{id}/arrivals` on open and every 60 seconds
while the tab is visible. `apiBase` is `NEXT_PUBLIC_API_BASE` when set,
otherwise `/api` (or empty on a static host with a base path).

- On Fly.io (and local `bun run dev`) nothing extra is needed: the web app and
  API share the same origin, so `/api` hits the Next.js Route Handlers directly.
- On GitHub Pages there is no server runtime (`pages.yml` builds with
  `NEXT_PUBLIC_BASE_PATH` after removing `app/api` and `app/healthz` on the CI
  runner). Set the repository variable `API_BASE` to
  `https://kong-time.fly.dev/api` (Settings → Secrets and variables → Actions →
  Variables); `pages.yml` passes it as `NEXT_PUBLIC_API_BASE`. Then set
  `CORS_ORIGINS=https://iravan.github.io` via `fly secrets set`.

## Caching

Arrival snapshots (60s), weather (10m), holidays (24h refresh debounce), and
NLB stop-to-route mappings (24h) are kept in a bounded in-memory TTL cache
(`web/lib/server/cache.ts`, max 4,096 entries) with `singleflight` request
coalescing. No external Redis service is required on a single Fly.io machine.

## Stop catalogue

`web/data/stops-*.json`, `web/data/mtr.json`, `web/data/lrt-stops.json`,
`web/data/gmb-routes.json`, and `web/data/ferry-departures.json` are read
lazily at runtime by `web/lib/server/catalog.ts` and copied into `web/public/`
by `web/scripts/split-stops.mjs`. Regenerate `gmb-routes.json` with:

```bash
python3 scripts/fetch-minibus-routes.py --routes-only
```

See [README.md](../README.md) for the full catalogue refresh runbook.
