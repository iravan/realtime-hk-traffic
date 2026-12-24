# Deploying to Fly.io

The app ships as a single Fly.io container (`fly.toml` + root `Dockerfile`) in
Singapore (`sin`, the closest Fly.io region to Hong Kong):

- **Frontend (`web/`)** — built at image build time as a static Next.js export
  (`output: "export"`, `trailingSlash: true`) into `/app/public`.
- **Backend (`server/`)** — compiled Rust Axum binary (`/usr/local/bin/server`)
  serving both `/api/*` and the static files in `STATIC_DIR` (`/app/public`) on
  port `3000` with Brotli/Gzip compression, security headers, and `Cache-Control`.

Routing:

- `/healthz` — Fly.io HTTP health check (`200 OK`).
- `/api/*` (and root `/stops`, `/holidays`, `/weather` for local dev) — Axum API.
- `/mtr/*`, `/bus/*`, `/minibus/*`, `/ferry/*`, `/taxi/*`, `/tram/*` — serves
  `/app/public/index.html` while preserving the shared stop URL in the browser.
- All other paths — static files from `/app/public`.

## Required secrets & environment variables

- `REDIS_URL` — optional. When set (e.g. via `fly secrets set REDIS_URL=...`),
  the server connects to Redis (failing fast within 5s if unreachable; `redis://`
  and `rediss://` TLS both work, and `KV_URL` / `UPSTASH_REDIS_URL` are also
  checked). When unset, the server uses a bounded in-memory TTL cache — ideal
  for a single Fly.io machine on the Free plan.
- `PORT` — listening port (`3000` in `fly.toml` / `Dockerfile`; defaults to
  `127.0.0.1:8787` locally via `BIND`).
- `STATIC_DIR` — directory holding the static Next.js export (`/app/public` in
  `fly.toml`; unset locally when `bun run dev` serves `web/` separately).
- `CORS_ORIGINS` — optional comma-separated origins for cross-origin API calls
  (e.g. `https://iravan.github.io` for the GitHub Pages mirror, or local dev).
- `LIVE_CATALOGUES` — optional (`1` to crawl live upstream catalogues at
  startup; leave unset in production to boot instantly from bundled seeds).
- `NEXT_PUBLIC_SITE_URL` — build arg in `fly.toml` (`https://kong-time.fly.dev`)
  used for canonical URLs, `robots.txt`, and `sitemap.xml`.

## First-time setup & deploy

```bash
# 1. Create the Fly.io app in Singapore
fly apps create kong-time

# 2. (Optional) Attach an external Redis if running multiple machines
# fly secrets set REDIS_URL="rediss://..." -a kong-time

# 3. Build and deploy
fly deploy
```

Subsequent deploys only need:

```bash
fly deploy
```

## Calling the API from the web app

The sheet polls `GET {apiBase}/stops/{id}/arrivals` on open and every 60 seconds
while the tab is visible. `apiBase` is `NEXT_PUBLIC_API_BASE` when set,
otherwise `/api` in production builds and empty on a static host with a base
path.

- On Fly.io nothing extra is needed: the web app and API share the same origin,
  so `/api` hits the Rust server directly.
- On GitHub Pages there is no API. Set the repository variable `API_BASE` to
  `https://kong-time.fly.dev/api` (Settings → Secrets and variables → Actions →
  Variables); `pages.yml` passes it as `NEXT_PUBLIC_API_BASE`. Then set
  `CORS_ORIGINS=https://iravan.github.io` via `fly secrets set`.

## Stop catalogue

`server/data/stops-*.json` and `server/data/gmb-routes.json` are compiled into
the Rust binary and seeded synchronously at boot, so every stop is addressable
immediately. Regenerate `gmb-routes.json` with:

```bash
python3 scripts/fetch-minibus-routes.py --routes-only
```

See [README.md](../README.md) for the full catalogue refresh runbook.
