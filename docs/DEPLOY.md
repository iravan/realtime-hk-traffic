# Deploying to Vercel

`vercel.json` declares two services in one project:

- `web/` — static Next.js export (`output: "export"`)
- `server/` — Vercel Rust Function (`"runtime": "rust"`, entrypoint `api/index.rs`, using `vercel_runtime` 2.x + Axum)

Routing: `/api/*` goes to the server and every other path goes to the web app.
Requests reach the server with the `/api` prefix intact, so the router mounts
its routes both at `/stops` and under `/api`. A shared stop path
(`/mtr/…`, `/bus/…`, `/minibus/…`, `/ferry/…`, `/taxi/…`) is rewritten to the web app at
`/` and the browser address stays the stop path.

## Required environment variables

- `REDIS_URL` — **required**. The server refuses to start without a reachable
  Redis, returning an initialization error within 5s.
  Both `redis://` and `rediss://` (TLS, what managed providers hand out) work.
  Fastest path: add **Upstash Redis** from the Vercel Marketplace (Storage →
  Marketplace), then copy its TLS connection string into a `REDIS_URL`
  environment variable for Production. The integration may name its own
  variables (`KV_URL`, `UPSTASH_REDIS_URL`, …); the server checks `REDIS_URL`,
  then `KV_URL`, then `UPSTASH_REDIS_URL`.
- `CORS_ORIGINS` — optional. Public traffic is same-origin through the rewrite,
  so this only matters for `bun run dev` or the GitHub Pages build reaching the
  API cross-origin. Comma-separated origins.
- `LIVE_CATALOGUES` — optional. Set to `1` to refresh the bus, minibus and taxi
  catalogues from upstream at startup (intended for local catalogue updates
  only). Leave it unset on Vercel so cold starts serve the bundled catalogue
  only and avoid thousands of upstream requests.
- `PORT` / `BIND` — used only by the standalone binary (`server/src/main.rs`)
  for local runs (`127.0.0.1:8787`) or external container hosting (`server/Dockerfile`
  defaults `PORT` to `3000`). Not used by the Vercel Rust Function (`api/index.rs`).

If Redis is missing or unreachable startup fails within 5s with
`redis is unreachable, refusing to start` or `redis did not answer within 5s`
instead of hanging until the platform's startup timeout.

## Calling the API from the web app

The sheet polls `GET {apiBase}/stops/{id}/arrivals` on open and every 60 seconds
while the tab is visible. `apiBase` is
`NEXT_PUBLIC_API_BASE` when set, otherwise `/api` on a Vercel build and empty on
a static host with a base path — an empty value leaves the sheet showing only
the stop name and mode.

- On Vercel nothing needs setting: the web app and the API share an origin, so
  `/api` resolves through the rewrite above.
- On GitHub Pages there is no API. Set the repository variable `API_BASE` to
  `https://<your-vercel-deployment>/api` (Settings → Secrets and variables →
  Actions → Variables); `pages.yml` passes it as `NEXT_PUBLIC_API_BASE`. Then set
  `CORS_ORIGINS=https://iravan.github.io` on the Vercel project, because the
  browser now reaches the API cross-origin.

## Stop catalogue

`server/data/stops-*.json` are compiled into the binary and seeded at boot, so
every stop is addressable immediately. Live KMB, Citybus and taxi lists are
still fetched and override the seed by id; a stop seen twice is refreshed, not
listed twice.

The green-minibus crawl is the reason the seed exists: it takes thousands of
requests to data.etagmb.gov.hk and cannot finish inside a function that is
frozen between requests, so without the seed the catalogue had no minibus
stops at all and every minibus id answered `{"error":"unknown stop"}`. The
crawl still runs in the background on a best-effort basis, to pick up stops
that changed after the seed was generated.

`server/data/gmb-routes.json` is also compiled into the binary. The ETA feed
names a route only by an internal `route_id`, and the live crawl that resolves
those ids throttles easily, so arrivals were labelled with the numeric id
(`2004033` instead of `49S`). The bundled map names every known route id; the
live crawl may extend it. Regenerate it with:

```bash
python3 scripts/fetch-minibus-routes.py --routes-only
```

A full run of that script, without `--routes-only`, also refreshes the stop
lists' `routes` arrays.

Regenerate the canonical seeds (`server/data/stops-*.json`) from a running server
when the catalogue changes. The web copy is generated during the web build; the
runbook is in [README.md](README.md#updating-catalogues).

## Native Rust Function on Vercel

`server/src/lib.rs` builds the Axum router (`build_router`) and loads the
bundled stop catalogue synchronously before serving the first request.
`server/api/index.rs` wraps that router in `vercel_runtime::axum::VercelLayer`
and runs it with `vercel_runtime::run` (`vercel_runtime` 2.x).
`server/src/main.rs` remains the standalone binary (`cargo run`) for local
development.

Because serverless functions freeze detached tasks once a response returns,
`/stops/{id}/arrivals` awaits the upstream refresh inline (coalescing concurrent
requests for the same stop via singleflight) and returns `200 OK` on the first
request, and `/holidays` uses a bounded 5s inline refresh when its 24h marker
expires.

In `vercel.json`, `services.server` targets `"runtime": "rust"` and
`"entrypoint": "api/index.rs"`, which Vercel builds into
`services/server/functions/index.func`; its service `routes` rule forwards
`/(.*)` to `/index` with a `request.path` transform so Axum receives the
original `/api/...` path.

On Vercel's Linux build image (`VERCEL_BUILD_IMAGE` set), `@vercel/rust` runs
native `cargo build --bin index --release`. Running `vercel build` locally on
macOS cross-compiles to `x86_64-unknown-linux-gnu` via `cargo zigbuild`, which
requires `cargo-zigbuild` and `zig` installed locally.

## Hosting the API outside Vercel (fallback)

`server/Dockerfile` is kept for external container hosts. Keep the static site
on Vercel, run `server/` on any container host, and point `/api` at that origin
— rewrites accept external URLs and proxy the request, so the browser still sees
a same-origin API:

```json
{
  "services": {
    "web": {
      "root": "web",
      "framework": "nextjs"
    }
  },
  "rewrites": [
    {
      "source": "/api/:path*",
      "destination": "https://api.example.com/:path*"
    },
    {
      "source": "/(.*)",
      "destination": {
        "service": "web"
      }
    }
  ]
}
```
