
# Realtime HK Traffic

A live map of public-transport stops in Hong Kong. MTR stations, franchised bus
stops, green minibus stops, ferry piers, and taxi stands are drawn as points on
an OpenStreetMap basemap. Tap a stop to see the next arrivals that an official
feed is publishing right now.

There is no sign-in. Every visitor can pan the map and open any stop.

- **Demo:** https://iravan.github.io/realtime-hk-traffic/
- **License:** MIT (see [LICENSE](LICENSE))
- **Stack:** Next.js + MapLibre GL JS on the page, Rust (Axum + Tokio) for the
  API, Redis for the latest arrival snapshots.

## What it does

The page opens on the device location (when the browser grants it). Each tab
remembers the stop last opened there. Five tabs switch between the transport
modes:

| Mode | A stop is | What an arrival shows |
| --- | --- | --- |
| **MTR** | A station, or a Light Rail stop | The next train on each line that serves the station, plus line service status when the feed includes it. Light Rail stops show their arrivals too. MTR stations show facilities (toilet, water, babycare) and free Wi-Fi where available |
| **Bus** | One stop for KMB, LWB, Citybus, or New Lantao Bus | Route, destination, minutes (or clock time), and the age of the estimate |
| **Minibus** | A green minibus stop | The same arrival shape, where an official ETA feed exists; otherwise "No arrivals right now" |
| **Ferry** | A ferry pier | Hong Kong & Kowloon Ferry and Sun Ferry show the clock time of the sailing and the minutes until departure, or until arrival once the boat has left. Other piers stay on the map and show that nothing is scheduled right now |
| **Taxi** | A taxi stand | The stand's name and location only — Hong Kong publishes no per-vehicle position feed |

Red minibuses, private cars, and live taxi positions are deliberately out of
scope. Taxi stands are places, not vehicles.

### Behaviour

- **Location-aware start.** On load the page asks for the device location and
  marks it. The stop opened most recently is opened again and the map moves to
  it. Each tab keeps its own stop, and changing tab returns to that stop. With
  no remembered stop for the tab, the nearest stop opens. A shared link still
  wins. A locate button re-asks the device, recentres the map, and reselects,
  so a visitor who panned away does not have to reload.
- **Live arrivals.** The selected stop is ringed on the map. Its sheet loads the
  latest snapshot, soonest first, then polls `/stops/{id}/arrivals` every 60
  seconds. The page never computes an
  ETA and never calls a transport feed directly. A bus, minibus or ferry
  destination, and an MTR, ferry or minibus stop title, is shown in the language
  of the page. Citybus publishes one language per
  request, so the server asks for English and Traditional Chinese and pairs
  the two.
- **Stop pins.** Each mode is a static file, `web/public/stops-{mode}.json`.
  The open tab loads its file, and the other modes follow about two seconds
  later. A first visit downloads about 550 KB compressed for all five files;
  the bus file is most of that. The browser keeps each file for 24 hours, so a
  return visit draws the pins without downloading them again. Service hours,
  the MTR lines, taxi-stand types, and ferry timetables stay in that same
  store. The IndexedDB keys and a ferry check are in
  [docs/DATA.md](docs/DATA.md#caching). Panning does not
  ask the server for stops. Below zoom 17 those stops are counted groups; a tap
  on a count zooms in, and at zoom 17 each stop is its own pin. The bus tab and the KMB, LWB, and New Lantao pins
  use the red bus. A Citybus stop (`bus:ctb:`) uses the yellow double-decker
  in `web/public/icons/citybus.svg`, on the map and in the sheet.
- **Freshness is visible.** Every snapshot carries the time the server fetched
  it; the sheet shows that age. An expired snapshot says the snapshot is gone,
  but the stop stays on the map.
- **Service hours.** `web/public/service-hours.json` holds the static service
  window for each mode, MTR station, green-minibus route, Star Ferry pier, and
  (new) franchised bus route, the bus windows coming from the official PT
  headway feed. Outside its window a stop shrinks to a grey dot and cannot be
  opened. A ferry pier stays coloured and clickable, and its sheet still shows
  the hours. Stops served by an overnight route carry `night: true` and stay
  open and clickable all day. The route-details modal also shows the service
  hours for the selected route (minibus per direction, bus per operator and route).
- **Long waits.** A wait of 60 minutes or more is shown as hours and leftover
  minutes. A shorter wait stays in minutes. A wait under one minute says Due
  (即將到站).
- **Merged poles.** Feed ids that publish the same coordinate become one point
  with merged arrivals; poles at different coordinates stay separate stops.
- **Find a stop.** A filter box under the stop count shows only matching pins.
  On bus and minibus it matches route numbers (`86`, `281A`, `804`). On ferry
  it matches destinations (`Central`, `中環`). On MTR and taxi it matches the
  stop name. Changing tab clears the filter. The filter is described in
  [docs/DATA.md](docs/DATA.md#searchable-routes-and-destinations).

- **Ferry destination links.** Destination chips in a ferry sheet link to the
  corresponding pier stop when one can be resolved.
- **Weather.** The header shows the weekday, weather icon and temperature;
  temperature is coloured blue below 18°C and red above 27°C.
- **Map clustering.** Stops cluster until zoom 17, then draw individually;
  full stop icons appear from zoom 19. A tap on a count zooms in.
- **Station facilities.** An MTR station sheet shows an icon for each facility
  it has: toilet, water dispenser, babycare room, and Wi-Fi. The toilet, water
  dispenser and babycare icons open a modal with the exact location and a
  Layout button for the station's PDF. The Wi-Fi icon opens a modal with a QR
  code, the network name, connection steps and a link to MTR's Free Wi-Fi page.
  The data is in
  [docs/DATA.md](docs/DATA.md#station-facilities).
- **Ferry boards.** A ferry pin's destination board appears only at zoom 16,
  the level where pins draw as ferry icons. Below that, the stops are counted
  groups and no boards are drawn.
- **Share a stop.** The stop sheet puts Share and the external-map icon on the
  vehicle-type line, at the right. Each opens a dialog. Share shows the stop
  link and copies it. The map dialog lists Google Maps, Apple Maps, Baidu Maps,
  Amap, and OpenStreetMap. Close stays on the name line.

## Architecture

```mermaid
flowchart LR
    A[Official feeds<br/>data.gov.hk, KMB/LWB, Citybus/NLB] -->|fetch on click| B[Rust service<br/>Axum + Tokio]
    B -->|write snapshot TTL 90s| C[(Redis)]
    B -->|GET /arrivals| D[Next.js page<br/>MapLibre GL]
    F[stops-*.json] -->|first visit, then 24h on device| D
    C -->|read snapshot| B
    D -->|OpenStreetMap tiles| E[Map tiles]
```

The browser never calls data.gov.hk, the bus ETA hosts, or the MTR feed — those
hosts throttle and fetching is not a page's job. The Rust process fetches a
stop when its sheet opens, keeps the snapshot for 90 seconds, and answers the
map. Next.js only renders.

| Piece | Choice | Role |
| --- | --- | --- |
| Page | Next.js, package manager Bun | Map, mode filters, stop sheet |
| Map | MapLibre GL JS, client only | OpenStreetMap raster basemap and stop layer |
| API | Rust, Axum, Tokio | Fetch a stop on click, serve stops and arrivals |
| Store | Redis | Latest arrival snapshots |
| Clock | Rust process | Writes `fetched_at` when a click misses the 90s cache |

## Data sources

| Mode | Publisher | Stored |
| --- | --- | --- |
| MTR | MTR next-train feed on data.gov.hk | Station, line, destination, minutes or clock time, fetch time |
| Bus | KMB, LWB, Citybus, and New Lantao Bus ETA feeds | Stop id, route, destination, minutes, fetch time |
| Minibus | Green-minibus ETA feed on data.gov.hk, where a route has one | Same shape as a bus, plus whether the vehicle has left its first stop; no rows when the feed has no ETA for the stop |
| Ferry | Transport Department pier list, plus Hong Kong & Kowloon Ferry and Sun Ferry ETA feeds | Pier id, name, coordinates, and the live departure or arrival where a feed exists |
| Taxi | Taxi-stand dataset on data.gov.hk | Stand id, name, coordinates (no vehicle positions) |

The exact endpoints, fields read, checked-in snapshots and request limits are in
[docs/DATA.md](docs/DATA.md).

A stop id is the publisher's id prefixed by its mode, so feeds cannot collide:
`mtr:`, `bus:`, `minibus:`, `ferry:`, `taxi:`.

The same id is the share link, with slashes instead of colons and a trailing
slash: `/mtr/CEN/`, `/bus/kmb/{stop}/`, `/bus/ctb/{stop}/`, `/minibus/{id}/`,
`/ferry/{id}/`, `/taxi/{id}/`. Opening that path selects the stop and moves the map so the
whole sign stays clear of the sheet. An older `?stop=` link still opens the
stop, then the address bar switches to the slash form. Closing the sheet or
changing mode returns the address to `/`. On Vercel those paths are rewritten
to the web app. A static host serves the same page from `404.html`.

## Updating catalogues

The server can pick up the latest official stop lists at startup with
`LIVE_CATALOGUES=1`, but that only changes the in-memory catalogue. The canonical
bundled catalogues are `server/data/stops-{mtr,bus,minibus,ferry,taxi,tram}.json`.
The web copies (`web/public/stops-{mtr,bus,minibus,ferry,taxi,tram}.json`)
are generated from them by `web/scripts/split-stops.mjs`, which runs
automatically before `dev` and `build`, and are ignored by Git.

### 1. Refresh the base stop list

Start the server with live catalogues and wait for the `catalogue ready` log:

```bash
cd server
LIVE_CATALOGUES=1 cargo run
```

In another terminal, from the repository root, export the merged catalogue and
merge it into `server/data/stops-{mode}.json`. The merge keeps existing ids, including ids that share
a location, and preserves `routes` and `night` fields.

```bash
curl -s 'http://127.0.0.1:8787/stops?south=-90&west=-180&north=90&east=180' -o /tmp/stops-live.json

python3 - <<'PY'
import json
from collections import defaultdict
from pathlib import Path

live_by_mode = defaultdict(dict)
for stop in json.load(open("/tmp/stops-live.json", encoding="utf-8"))["stops"]:
    live_by_mode[stop["mode"]][stop["id"]] = stop
if not live_by_mode:
    raise SystemExit("no live stops; wait for catalogue ready and retry")

for mode in ("mtr", "bus", "minibus", "ferry", "taxi", "tram"):
    path = Path(f"server/data/stops-{mode}.json")
    document = json.loads(path.read_text(encoding="utf-8"))
    live = live_by_mode.get(mode, {})
    known = {stop["id"] for stop in document["stops"]}

    for stop in document["stops"]:
        fresh = live.get(stop["id"])
        if fresh:
            for key in ("mode", "name", "name_tc", "name_en", "latitude", "longitude"):
                if key in fresh:
                    stop[key] = fresh[key]

    document["stops"].extend(
        sorted(
            (stop for stop in live.values() if stop["id"] not in known),
            key=lambda stop: stop["id"],
        )
    )
    path.write_text(
        json.dumps(document, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )
PY
```

New stops are appended without `routes` or `night`; the scripts below fill those
in. Stops removed upstream are not deleted automatically. Remove them by hand if
the catalogue has shrunk.

After changing any `server/data/stops-*.json`, regenerate the web copies (the dev and
build scripts do this automatically):

```bash
cd web && bun run split-stops
```

Expected generated files:

- `web/public/stops-mtr.json`
- `web/public/stops-bus.json`
- `web/public/stops-minibus.json`
- `web/public/stops-ferry.json`
- `web/public/stops-taxi.json`
- `web/public/stops-tram.json`
- `web/app/generated/catalogue-stats.json`

They are generated, not committed. `web/scripts/split-stops.mjs` copies each
`server/data/stops-*.json` to `web/public/stops-*.json` and writes live dataset
counts to `web/app/generated/catalogue-stats.json` for `/attribution/`. The page
loads one mode at a time.

### 2. Minibus route numbers and stop routes

```bash
python3 scripts/fetch-minibus-routes.py --routes-only
```

Builds `server/data/gmb-routes.json` from the cached `KML_GMB.zip` and exits
without calling the GMB API. A full run without `--routes-only` also refreshes
the `routes` arrays in `server/data/stops-minibus.json` and merges API route details over
the KML map for new routes. Responses are cached under `.cache/gmb`; the
publisher throttles bursts, so a large refresh may need several runs with
`--budget N`. Use `--refresh-kml` to download the KML archive again.

### 3. Night-stop flags

```bash
python3 scripts/fetch-night-stops.py
```

Rewrites `night` on `server/data/stops-bus.json` and `server/data/stops-minibus.json`. It uses the cached minibus data, so
run the minibus script first when minibus routes changed. This script also
accepts `--budget N` and caches responses under `.cache/night`.

### 4. MTR station metadata

`server/data/mtr.json` is checked in. When MTR adds or renames a station or
changes line membership, update it from the official
[MTR lines and stations CSV](https://opendata.mtr.com.hk/data/mtr_lines_and_stations.csv).
Keep the coordinates and include `RAC` (Racecourse), which the CSV omits.

Then sync the bundled stop list and line-terminal labels:

```bash
python3 scripts/build-mtr-catalogue.py
```

This updates the `mtr:` rows in `server/data/stops-mtr.json` and writes
`web/app/mtr-line-terminals.json`. The CSV is cached under `.cache/mtr`; use
`--refresh` to download it again.

### 5. MTR line geometry

```bash
python3 scripts/fetch-mtr-lines.py --refresh
```

Rewrites `web/public/mtr-lines.geojson` from OpenStreetMap/Overpass.

### 6. Service hours

`web/public/service-hours.json` is checked-in schedule data. Franchised bus
windows come from the Transport Department headway feed, one entry per operator
and route (`bus:KMB:1` is not `bus:CTB:1`). Refresh them with:

```bash
python3 scripts/fetch-bus-service-hours.py --download
```

A bus route the feed does not list has no entry. The route panel does not
substitute the bus default. Update a mode, station or minibus route by hand
when its service window changes. Star Ferry piers are
route entries keyed by stop id: Central Pier 7 (`ferry:101339`) and Tsim Sha
Tsui (`ferry:101119`) run 06:30–23:30, and Wan Chai (`ferry:101118`) runs
07:30–23:00. Other piers use the ferry default, 03:00–01:00. On Sundays and
public holidays the first Wan Chai boat is 07:40; the stored window opens with
the Monday–Saturday boat. A ferry sheet lists the pier's destinations and its
timetable, both stored on the pier row in `stops-ferry.json` by
`scripts/fetch-ferry-stops.py`. See docs/DATA.md, "Ferry timetables".

### 7. Ferry piers

```bash
python3 scripts/fetch-ferry-stops.py
```

Rewrites `server/data/stops-ferry.json` from the Transport
Department stop sequence and the CSDI pier coordinates, and rewrites
`server/data/ferry-departures.json`. That file maps a pier to the Hong Kong &
Kowloon Ferry and Sun Ferry routes that leave it. Rebuild the server after
either file changes.

### 8. Stop-name overrides

`web/data/minibus-overrides.yaml` and `web/data/bus-overrides.yaml` are
checked-in YAML patches for stop names that the upstream feeds split,
abbreviate, or format badly:

```bash
cd web && bun run build-overrides
```

`web/scripts/build-overrides.mjs` uses Bun's built-in YAML parser and runs
automatically before `dev` and `build`, compiling both YAML files into
gitignored `web/app/generated/{minibus,bus}-overrides.json`. See
[docs/DATA.md](docs/DATA.md#manual-overrides) for the stop-naming priority rules
(MTR station first, then street + iconic landmark; avoid `近`/`near`,
`外`/`outside`, `對面`/`opposite`, fullwidth alphanumerics, and
lay-by/engineering phrasing) and
[docs/minibus-overrides-review.md](docs/minibus-overrides-review.md) for the
full original-vs-overridden comparison table.

### 9. Check the result

Regenerate the web copies and overrides, then compare the per-mode stop files
with the canonical catalogues:

```bash
cd web && bun run split-stops && bun run build-overrides
for m in mtr bus minibus ferry taxi tram; do cmp public/stops-$m.json ../server/data/stops-$m.json; done
```

Then run the normal checks:

```bash
cd server && cargo fmt --check && cargo check && cargo test
cd ../web && bunx tsc --noEmit && bun run build
```

`server/data/stops-*.json` are the canonical catalogues and are compiled into the
server binary, so rebuild and redeploy the server after changing them. The web
build needs a new static export when any `server/data/stops-*.json`,
`web/data/*-overrides.yaml`, `web/app/mtr-line-terminals.json`,
`service-hours.json` or `mtr-lines.geojson` changes. The `web/public/stops-*.json`
and `web/app/generated/*.json` files are generated by the `predev` and `prebuild`
steps and are not tracked. Leave `LIVE_CATALOGUES` unset in production unless
you want the slower live catalogue refresh at startup.

## HTTP API

All routes are public. The service answers both at the root and under `/api`
(for the Vercel rewrite).

```text
GET /stops?south&west&north&east&modes
    { "stops": [ { "id", "mode", "name", "latitude", "longitude" } ] }

GET /stops/{id}/arrivals
    { "fetched_at", "live", "status"?, "rows": [ { "route", "destination", "minutes"?, "time"?, "not_departed"? } ] }
```

`modes` is a comma-separated subset of `mtr,bus,minibus,ferry,taxi`.

`live` is `true` on every snapshot the server writes today; there is no
timetable fallback yet. `status` is `"delayed"` only when an MTR line reports a
delay. `minutes` is omitted when the feed gives no countable value; an MTR row
then keeps its clock `time`. On a ferry row `time` is the clock of the sailing
shown, in Hong Kong time (its departure, or its arrival once the boat has left),
and `minutes` counts to that clock. A minibus row sets `not_departed` when the vehicle
is still at its first stop, and the sheet shows 始站 beside 未開出.

`/stops/{id}/arrivals` answers from Redis when a snapshot is cached. Otherwise it
calls the feed once and answers with the result. Errors use these codes:

- `404 {"error": "unknown stop"}` for an id the catalogue does not have.
- `404 {"error": "no arrivals"}` for a taxi stand. No feed is called.
- `404 {"error": "snapshot is gone"}` when no snapshot can be fetched or stored.
  The stop stays on the map.

### Redis

```text
arrivals:{id}    string, EX 90    { "fetched_at", "live", "status"?, "rows" }
```

Redis holds only ephemeral arrival snapshots. The stop index (bundled, with an
optional live catalogue refresh) lives in the Rust process memory. See
[docs/REDIS.md](docs/REDIS.md).

## Running locally

### Web

```bash
cd web
bun install
bun run dev
```

Open the URL Bun prints. The demo build loads the generated per-mode stop files
(`web/public/stops-*.json`) and `web/public/service-hours.json`, so the map works
without the API. The browser keeps each mode's stop file, the service hours,
the MTR lines, the taxi stands, and the ferry timetables for 24 hours. In development the sheet talks to the Rust server at
`http://127.0.0.1:8787`, so start the server below for live arrivals. Set
`NEXT_PUBLIC_API_BASE` to point somewhere else (for example when the server uses
another `BIND`).

### Server

Redis must be running first (defaults to `redis://127.0.0.1:6379`).

```bash
cd server
REDIS_URL=redis://127.0.0.1:6379 BIND=127.0.0.1:8787 cargo run
```

Environment variables:

| Variable | Purpose |
| --- | --- |
| `REDIS_URL` (or `KV_URL` / `UPSTASH_REDIS_URL`) | Redis connection string; `rediss://` works |
| `BIND` | Listen address when `PORT` is not set (default `127.0.0.1:8787`) |
| `PORT` | Injected by Vercel; binds `0.0.0.0:$PORT` |
| `CORS_ORIGINS` | Comma-separated allowed origins for cross-origin page builds |
| `LIVE_CATALOGUES` | Optional. Set to `1` to refresh bus, minibus and taxi catalogues from upstream at startup; by default the server uses the bundled catalogue |

If Redis is unreachable the process exits within 5 seconds with a clear message
rather than hanging.

### Checking it runs

- The page is at `http://localhost:3000`. Use `bun run dev` in `web/`. `npm run
  dev` fails, because the project pins Bun.
- The API is at `http://127.0.0.1:8787`. It has no page at `/`, so a 404 there
  is expected. Its routes are `GET /stops?south&west&north&east&modes`, which
  returns 400 without the bounds, and `GET /stops/{id}/arrivals`.
- The map, the stop pins, the facilities and the service hours load from the
  web app alone. Live arrivals need the server, and the server needs Redis
  running first.

## Project layout

```text
web/                 Next.js app (static export)
  app/               Map page, stop sheet, service-hours helpers, icons
  public/            Generated stops*.json, facilities.json,
                     service-hours.json, MTR line GeoJSON, icons
  scripts/           MapLibre worker copy step, per-mode stop file split
server/              Rust API (Axum + Tokio + vercel_runtime)
  src/lib.rs         Router, handlers, and feed fetchers
  src/main.rs        Standalone local server entrypoint
  src/catalog.rs     Stop catalogues and bundled route data
  src/holidays.rs    Hong Kong public-holiday cache and fetcher
  api/index.rs       Vercel Rust Function entrypoint (`VercelLayer`)
  data/              Bundled stop seed, green-minibus route map, ferry departures
  scripts/           Catalogue and night-stop generators
```

## Deployment

`vercel.json` declares two services in one project: `web/` as a static Next.js
export and `server/` on Vercel's native Rust Function runtime (`api/index.rs`
using `vercel_runtime` 2.x + Axum). Requests to `/api/*` are routed to the
server; everything else goes to the page. See [docs/DEPLOY.md](docs/DEPLOY.md)
for the required environment variables and the GitHub Pages setup.

## Documentation

- [docs/DESIGN.md](docs/DESIGN.md) — product goal and behaviour
- [docs/DATA.md](docs/DATA.md) — feed endpoints, fields, caching and request limits
- [docs/TECH-STACK.md](docs/TECH-STACK.md) — stack and feed choices
- [docs/CHECKLIST.md](docs/CHECKLIST.md) — frontend work list
- [server/CHECKLIST.md](server/CHECKLIST.md) — backend work list
- [docs/DEPLOY.md](docs/DEPLOY.md) — Vercel and GitHub Pages deployment
- [docs/REDIS.md](docs/REDIS.md) — Redis key layout
- [docs/MTR.md](docs/MTR.md) — MTR line colours and stations

## License

Released under the [MIT License](LICENSE). Copyright (c) 2026 Ivan.

Map data © OpenStreetMap contributors.
