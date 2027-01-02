# Data sources

Realtime HK Traffic is built from official Hong Kong transport open data. The
Rust service is the only component that calls these hosts. It fetches a stop
when the map sheet asks, keeps that arrival snapshot in Redis for 60 seconds,
and serves the page. The browser never calls the feeds directly.

This page lists the sources this repository uses, the fields it reads, and the
files it keeps in the repository. It is not an index of every dataset on the
portal. Add new sources here when the service starts using them.

## At a glance

| Data | Publisher | Endpoint | Used for |
| --- | --- | --- | --- |
| MTR lines and stations | MTR open data | `https://opendata.mtr.com.hk/data/mtr_lines_and_stations.csv` | Station codes, names, line membership and station order |
| MTR next train | data.gov.hk | `https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php` | Live train arrivals |
| MTR Bus and Feeder Bus | data.gov.hk | `https://rt.data.gov.hk/v1/transport/mtr/bus/getSchedule` | Live next-bus arrivals by route |
| KMB and LWB stops | data.gov.hk | `https://data.etabus.gov.hk/v1/transport/kmb/stop` | Bus stop catalogue |
| KMB and LWB stop detail | Transport Department / data.gov.hk | `https://data.etabus.gov.hk/v1/transport/kmb/stop/{stop_id}` | One stop's TC/SC/EN name and coordinates |
| KMB and LWB route list | Transport Department / data.gov.hk | `https://data.etabus.gov.hk/v1/transport/kmb/route/` | Route numbers, bound, service type, origins and destinations in TC/SC/EN |
| KMB and LWB route detail | Transport Department / data.gov.hk | `https://data.etabus.gov.hk/v1/transport/kmb/route/{route}/{direction}/{service_type}` | One route variant's origin and destination |
| KMB and LWB route-stop list | Transport Department / data.gov.hk | `https://data.etabus.gov.hk/v1/transport/kmb/route-stop/` | Ordered stops for every route variant |
| KMB and LWB route-stop detail | Transport Department / data.gov.hk | `https://data.etabus.gov.hk/v1/transport/kmb/route-stop/{route}/{direction}/{service_type}` | Ordered stops for one route variant |
| KMB and LWB ETA | data.gov.hk | `https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/{stop_id}` | Live bus arrivals for every route at a stop |
| KMB and LWB route ETA | Transport Department / data.gov.hk | `https://data.etabus.gov.hk/v1/transport/kmb/eta/{stop_id}/{route}/{service_type}` | Live arrivals for one route at one stop |
| Citybus stops | data.gov.hk | `https://rt.data.gov.hk/v2/transport/citybus/...` | Citybus stop catalogue |
| Citybus ETA | data.gov.hk | `https://rt.data.gov.hk/v1/transport/batch/stop-eta/CTB/{stop_id}?lang=en` and `?lang=zh-Hant` | Live Citybus arrivals. One `lang` per request; the two responses are paired |
| Bus route information | Transport Department / data.gov.hk | `https://static.data.gov.hk/td/routes-fares-kml/KML_BUS.zip` | Route names, origins, destinations, fares and stop sequences in TC/SC/EN |
| Green minibus | data.gov.hk | `https://data.etagmb.gov.hk/...` | Stops, routes and live arrivals |
| GMB route information | Transport Department / data.gov.hk | `https://static.data.gov.hk/td/routes-fares-kml/KML_GMB.zip` | Route names, origins, destinations, fares and stop sequences in TC/SC/EN |
| Tram route information | Transport Department / data.gov.hk | `https://static.data.gov.hk/td/routes-fares-kml/KML_TRAM.zip` | Tram route names, origins, destinations, fares and stop sequences in TC/SC/EN |
| Tram stop codes | Hong Kong Tramways / data.gov.hk | `https://static.data.gov.hk/tramways/datasets/tram_stops/summary_tram_stops_en.csv` | 3-character stop codes (for example `01E`, `08W`) matched to the KML stops |
| Tram ETA | Not supported | The app links to the Hong Kong Tramways website instead of showing arrivals | Live tram arrivals removed; unofficial endpoint no longer used |
| Green minibus route numbers | data.gov.hk | `https://static.data.gov.hk/td/routes-fares-xml/ROUTE_GMB.xml` | Route id to route number labels |
| Ferry pier names | Transport Department / data.gov.hk | `https://static.data.gov.hk/td/routes-fares-xml/RSTOP_FERRY.xml` | Pier names in TC/SC/EN, joined to coordinates by stop id |
| Ferry pier coordinates | data.gov.hk / CSDI | `https://portal.csdi.gov.hk/server/rest/services/common/td_rcd_1671692797539_19916/FeatureServer/0/query` | Pier coordinates |
| HKKF ferry ETA | Hong Kong & Kowloon Ferry / data.gov.hk | `https://www.hkkfeta.com/opendata/eta/{route_id}/{direction}` | Next departure on an HKKF route |
| Sun Ferry ETA | Sun Ferry / data.gov.hk | `https://www.sunferry.com.hk/eta/?route={route_code}` | Arrival of the current trip, or the next departure when no arrival is published yet |
| Taxi stands | data.gov.hk / CSDI | `https://portal.csdi.gov.hk/csdi-webpage/file-api?dataset_id=td_rcd_1697081907714_17556&format=geojson&layer_name=Taxi_Stands` | Stand names, coordinates and taxi type |
| MTR line geometry | OpenStreetMap | `https://overpass-api.de/api/interpreter` | The coloured MTR line layer |
| Current weather | HK Observatory | `https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=en` | Rain overlay and weather icon on the map. API docs: https://www.hko.gov.hk/en/weatherAPI/doc/files/HKO_Open_Data_API_Documentation.pdf |

The KML route and fare feeds (KML_BUS, KML_GMB) are documented in the publisher's
dataspec: `https://static.data.gov.hk/td/routes-fares-kml/dataspec/ptroutefare_kml_dataspec.pdf`.

The service sends no API key. All feeds are public HTTP GET endpoints except the
MTR Bus feed, which uses POST.

## What the server actually uses

Short answer: no. Only the rows marked `Yes` in the Rust service column are
called at runtime. Catalogue rows marked `Optional` are fetched only when
`LIVE_CATALOGUES=1`; by default the service uses the bundled stops. The rest
are script-generated, web-only, or documented for future work.

| Source | Rust service | Scripts | Web | Notes |
| --- | --- | --- | --- | --- |
| MTR lines and stations CSV | Indirect | No | No | The server uses bundled `mtr.json`, not the CSV |
| MTR next train | Yes | No | No | Live station arrivals |
| MTR Bus and Feeder Bus | No | No | No | Documented only |
| KMB and LWB stop list | Optional | No | No | Bundled by default; live catalogue refresh with `LIVE_CATALOGUES=1` |
| KMB and LWB stop detail | No | No | No | Documented only |
| KMB and LWB route list | No | Yes | No | Night-stop generation |
| KMB and LWB route detail | No | No | No | Documented only |
| KMB and LWB route-stop list | No | No | No | Documented only |
| KMB and LWB route-stop detail | No | Yes | No | Night-stop generation |
| KMB and LWB stop ETA | Yes | No | No | Live bus arrivals |
| KMB and LWB route ETA | No | No | No | Documented only |
| Citybus ETA | Yes | No | No | Live bus arrivals |
| Citybus route and stop catalogues | Optional | Partial | No | Bundled by default; live crawl with `LIVE_CATALOGUES=1`; night-stop script uses route and route-stop |
| KML_BUS.zip | No | No | No | Documented only |
| GMB stop ETA | Yes | No | No | Live minibus arrivals |
| GMB route and stop catalogues | Optional | Partial | No | Bundled by default; live crawl with `LIVE_CATALOGUES=1`; scripts use route and route-stop |
| ROUTE_GMB.xml | No | No | No | Reference for bundled `gmb-routes.json` |
| KML_GMB.zip | No | No | No | Documented only |
| Ferry pier names and coordinates | No | Yes | No | Bundled. The script joins `RSTOP_FERRY.xml` to the CSDI pier layer |
| HKKF ferry ETA | Yes | No | No | Live departures for the piers in `ferry-departures.json` |
| Sun Ferry ETA | Yes | No | No | Live arrival or departure for the piers in `ferry-departures.json` |
| Tram ETA (hktramways `geteat.php`) | No | No | No | Not supported; the app links to the Hong Kong Tramways website instead |
| Tram KML and stop-code CSV | No | Yes | No | `scripts/fetch-tram-stops.py` builds `stops-tram.json` and the server stop list |
| Taxi stands | Optional | No | Yes | Locations are bundled. `web/public/taxi-stands.geojson` supplies the taxi type the map uses to tint each icon |
| OpenStreetMap Overpass | No | Yes | Yes | Generates `mtr-lines.geojson`; map tiles are loaded by the page |
| HK Observatory current weather (`rhrread`) | Yes | No | Yes | Rain overlay and weather icon; Redis `weather:current:v6`, TTL 600s |
| `service-hours.json` | No | No | Yes | Web-only stop styling |
| `mtr-lines.geojson` | No | Generated | Yes | Web-only MTR line layer |

The checked-in stop catalogue is canonical across `server/data/stops-{mtr,bus,minibus,ferry,taxi,tram}.json`; the page
reads generated per-mode files under `web/public`, written from it by
`web/scripts/split-stops.mjs` before `dev` and `build` and ignored by Git. The
server loads the bundled stops first and only refreshes the live catalogues when
`LIVE_CATALOGUES=1`.

## Route details modal

The route details modal uses live route-stop endpoints to build ordered stop
lists: KMB/KMB route-stop, Citybus route-stop, and GMB route/route-stop.
Results are cached in the browser for 24 hours per mode and route.
Stop display names come from the bundled `server/data/stops-*.json` catalogues; live
route-stop IDs are matched against those catalogue IDs.

## Static and dynamic data

**Static** data is checked in, or is publisher catalogue data that changes only
when routes, stops, schedules or the network change. **Dynamic** data is the
arrival information that changes continuously. The service fetches it when a
map stop is opened, not on a timer.

### Static or reference data

| Data | Where it lives | Changes when |
| --- | --- | --- |
| MTR lines and stations CSV | Publisher reference | The rail network changes |
| `server/data/mtr.json` | Checked in | Station names, coordinates or lines change |
| `server/data/stops-*.json` | Checked in, canonical | The per-mode stop catalogue is regenerated |
| `server/data/gmb-routes.json` | Checked in | GMB route ids or numbers change |
| `server/data/ferry-departures.json` | Checked in | An HKKF or Sun Ferry route changes pier |
| `web/public/service-hours.json` | Checked in | Service schedules change |
| `web/public/mtr-lines.geojson` | Checked in | Regenerated from OpenStreetMap |
| `KML_BUS.zip` and `KML_GMB.zip` | Publisher reference archives | Periodic publisher update; not polled |
| `ROUTE_GMB.xml` | Publisher reference | Periodic publisher update; not polled |
| KMB and LWB route and stop catalogues | Bundled; optional live refresh | Daily, or when routes and stops change |
| Citybus route and stop catalogues | Bundled; optional live refresh | Daily, or when routes and stops change |
| GMB route and stop catalogues | Bundled; optional live refresh | When routes and stops change |
| Taxi stand locations | Bundled; optional live refresh | When stands change |
| `web/public/taxi-stands.geojson` | Checked in | The stand list or a stand's taxi type changes |

### Dynamic or live data

| Data | Refresh | Where it lives |
| --- | --- | --- |
| MTR next train | Publisher every 10 seconds; fetched on click if the snapshot is missing | Redis snapshot, TTL 60s |
| KMB and LWB stop ETA | Publisher about every minute; fetched on click if the snapshot is missing | Redis snapshot, TTL 60s |
| Citybus ETA | Publisher about every minute; fetched on click if the snapshot is missing | Redis snapshot, TTL 60s |
| GMB stop ETA | Fetched on click if the snapshot is missing | Redis snapshot, TTL 60s |
| HKKF and Sun Ferry ETA | Publisher about every minute; fetched on click if the snapshot is missing | Redis snapshot, TTL 60s |
| Tram ETA | Fetched on click if the snapshot is missing; no publisher schedule | Redis snapshot, TTL 60s |
| HK Observatory current weather | Publisher on its own schedule; fetched on page load | Redis `weather:current:v6`, TTL 600s |
| MTR Bus and Feeder Bus ETA | Publisher says every 10s | Not integrated |
| New Lantao Bus ETA | data.gov.hk v2 | Live NLB arrivals by route and stop |
| Redis snapshots | Written on a successful click fetch; expire after 90s | Redis |
| Arrival polling | Client polls `/stops/{id}/arrivals` every 60s while visible; a cache miss awaits a coalesced upstream refresh and answers `200 OK` directly | Browser |

Dynamic data is never committed to the repository. The only persisted copy is
the Redis snapshot, and it expires. Static data is the material a new server
starts from.

### Static data improvements

Static-data optimization opportunities and their measurements are tracked in
[improve.md](improve.md).

## MTR lines and stations

The station and line reference is the CSV published by MTR, linked from
data.gov.hk. It covers the heavy-rail network, **not Light Rail**.

Source dataset: [MTR Lines (except Light Rail) & Stations](https://data.gov.hk/en-data/dataset/mtr-data-routes-fares-barrier-free-facilities/resource/8daba4fe-b879-4a51-8962-27b4cffdc61c).

```text
https://opendata.mtr.com.hk/data/mtr_lines_and_stations.csv
```

Last checked on 20 November 2026: 270 non-empty rows, 97 unique station codes,
and 10 lines. The file ends with one blank row; skip rows with an empty
`Line Code` when parsing.

### Columns

| Column | Example | Meaning |
| --- | --- | --- |
| `Line Code` | `AEL` | Line identifier |
| `Direction` | `DT` | Travel direction along the line |
| `Station Code` | `AWE` | Three-letter station code used by the MTR feed |
| `Station ID` | `56` | MTR's numeric station id |
| `Chinese Name` | `博覽館` | Traditional Chinese station name |
| `English Name` | `AsiaWorld-Expo` | English station name |
| `Sequence` | `1.00` | Order of the station in that line and direction, starting at 1 |

Example rows:

```csv
"Line Code","Direction","Station Code","Station ID","Chinese Name","English Name","Sequence"
"AEL","DT","AWE","56","博覽館","AsiaWorld-Expo",1.00
"AEL","DT","AIR","47","機場","Airport",2.00
"AEL","DT","TSY","46","青衣","Tsing Yi",3.00
"AEL","DT","KOW","45","九龍","Kowloon",4.00
"AEL","DT","HOK","44","香港","Hong Kong",5.00
```

### Lines in the file

| Code | Line | Unique stations |
| --- | --- | ---: |
| `AEL` | Airport Express | 5 |
| `DRL` | Disneyland Resort Line | 2 |
| `EAL` | East Rail Line | 15 |
| `ISL` | Island Line | 17 |
| `KTL` | Kwun Tong Line | 17 |
| `SIL` | South Island Line | 5 |
| `TCL` | Tung Chung Line | 8 |
| `TKL` | Tseung Kwan O Line | 8 |
| `TML` | Tuen Ma Line | 27 |
| `TWL` | Tsuen Wan Line | 16 |

`DT` and `UT` are the normal down and up directions. Branch directions keep
separate sequences: `LMC-DT` and `LMC-UT` for the East Rail Lok Ma Chau branch,
and `TKS-DT` and `TKS-UT` for the Tseung Kwan O LOHAS Park branch.

### What the CSV does not contain

The CSV has no coordinates and no line colours. The repository keeps its own
station lookup in `server/data/mtr.json`, one object per station:

```json
{
  "code": "CEN",
  "name_tc": "中環",
  "name_en": "Central",
  "lat": 22.282,
  "lng": 114.1577,
  "lines": ["TWL", "ISL"]
}
```

That file has 98 stations. It includes `RAC` (馬場 Racecourse), which the CSV
does not list, and adds the latitude, longitude and line membership needed to
draw station pins and query the next-train feed. `catalog::mtr_stops()` reads it
to build `mtr:` stops, and `catalog::mtr_label()` uses the names to label train
destinations. `scripts/build-mtr-catalogue.py` syncs the `mtr:` rows in
`stops-mtr.json` and writes `web/app/mtr-line-terminals.json` from this file and the
CSV. Station coordinates are maintained in this file; refresh them from
OpenStreetMap with `scripts/fetch-mtr-geolocation.py`, which runs:

OpenStreetMap tends to carry more precise station locations than Google Maps
because its station nodes are usually mapped at the physical entrance or
platform centroid rather than the building centroid.

```sh
curl -s -X POST "https://overpass-api.de/api/interpreter" \\
  -H "Accept: application/json" \\
  -H "User-Agent: HKTransitMap/1.0" \\
  --data-urlencode 'data=[out:json][timeout:25];
area["ISO3166-1"="HK"]->.hk;
(
  node["railway"="station"]["operator"~"MTR|港鐵"](area.hk);
  way["railway"="station"]["operator"~"MTR|港鐵"](area.hk);
);
out center tags;'
```

Line colours and the human-readable station lists are in [MTR.md](MTR.md).

## MTR next train

Real-time MTR train information. The feed is the MTR Next Train dataset on
data.gov.hk:

Source dataset: [Real-time MTR train information](https://data.gov.hk/en-data/dataset/mtr-data2-nexttrain-data/resource/103472ed-01be-4dda-92c6-30530dee022f).

```text
https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line={line}&sta={station}
```

Example: `line=TWL&sta=ADM`.

Fields the service reads:

| Field | Use |
| --- | --- |
| `data` | Object keyed by `{line}-{station}`, e.g. `TWL-ADM` |
| `data.*.UP`, `data.*.DOWN` | Train arrays for the two directions |
| `valid` | `N` trains are skipped |
| `dest` | Destination station code, resolved through `catalog::mtr_label()` |
| `ttnt` | Minutes until the train |
| `time` | Scheduled clock time; the page shows the time portion |
| `isdelay` | `Y` marks the whole station snapshot as delayed |

The service calls this when a station is opened and Redis has no snapshot for
it. A click inside the 90-second cache returns the stored snapshot.

## MTR Bus and Feeder Bus

Real-time MTR Bus and Feeder Bus schedule. The feed is the MTR Bus ETA dataset
on data.gov.hk:

Source dataset: [Real-time MTR Bus and Feeder Bus Schedule](https://data.gov.hk/en-data/dataset/mtr-mtr_bus-mtr-bus-eta-data/resource/f58a9043-2556-4770-bcdb-0a62ed8d206c).

The resource is published with an update frequency of every 10 seconds. It is a
`POST` endpoint, not a `GET`: the route and language go in a JSON body.

```text
POST https://rt.data.gov.hk/v1/transport/mtr/bus/getSchedule
Content-Type: application/json

{"language":"en","routeName":"K12"}
```

`language` is `en` for English or `zh` for Traditional Chinese. `routeName` is
the MTR Bus route, for example `K12`, `K51` or `506`. The API spec in
`https://opendata.mtr.com.hk/doc/MTR_BUS_API_Spec_v1.14.pdf` lists every valid
route name.

Response fields:

| Field | Meaning |
| --- | --- |
| `appRefreshTimeInSecond` | Suggested refresh interval in seconds |
| `routeName` | Route that was requested |
| `routeStatus`, `routeStatusColour`, `routeStatusTime` | Route-level status |
| `status` | Overall response status code |
| `footerRemarks` | Publisher note about the estimate |
| `busStop[]` | Stops on the route, in order |
| `busStop[].busStopId` | MTR Bus stop id |
| `busStop[].isSuspended` | `1` when the stop is suspended |
| `busStop[].bus[]` | Next buses for that stop |
| `bus[].busId` | Vehicle id |
| `bus[].lineRef` | Internal route and direction reference |
| `bus[].departureTimeInSecond`, `departureTimeText` | Seconds and human-readable text until departure |
| `bus[].arrivalTimeInSecond`, `arrivalTimeText` | Seconds and human-readable text until arrival |
| `bus[].busLocation` | Last known bus latitude and longitude |
| `bus[].isDelayed`, `isScheduled`, `busRemark` | Delay, timetable and remark flags |

The service does not poll this feed yet. The data dictionary is
`https://opendata.mtr.com.hk/doc/MTR_BUS_DataDictionary_v1.20.pdf`.

## Bus stops and arrivals

### KMB and LWB

Source dataset: [Real time Arrival Data of Kowloon Motor Bus and Long Win Bus Services](https://data.gov.hk/en-data/dataset/hk-td-tis_21-etakmb/resource/fcac14ed-23e4-433b-afd0-3c37d5c8e428).

Route list:

```text
https://data.etabus.gov.hk/v1/transport/kmb/route/
```

Last checked on 20 November 2026: 1,569 route variants and 770 unique route
numbers. The response includes LWB routes such as `A41` and `E33` alongside KMB
routes. The publisher updates the list once a day and asks clients to call it
after 05:00; it should not be polled like the ETA feed.

Each item in `data` is read as:

| Field | Use |
| --- | --- |
| `route` | Route number |
| `bound` | Direction, `O` or `I` |
| `service_type` | Route variant |
| `orig_tc`, `orig_sc`, `orig_en` | Origin in Traditional Chinese, Simplified Chinese and English |
| `dest_tc`, `dest_sc`, `dest_en` | Destination in Traditional Chinese, Simplified Chinese and English |

`scripts/fetch-night-stops.py` uses this list to find overnight routes.
The Rust service itself uses the stop and ETA endpoints below.

Single route variant:

```text
https://data.etabus.gov.hk/v1/transport/kmb/route/{route}/{direction}/{service_type}
```

Source dataset: [Route Data](https://data.gov.hk/en-data/dataset/hk-td-tis_21-etakmb/resource/75364cea-abff-4e85-b0d2-38a21ad8c8a8).
`direction` is `outbound` or `inbound`; `service_type` is the variant number
from the route list. The response is a single `data` object with the same fields
as a route-list row: `route`, `bound`, `service_type`, `orig_tc/sc/en` and
`dest_tc/sc/en`. This resource is also updated once a day and should be fetched
after 05:00, not polled.

Route-stop data:

The full list returns every route-stop pair at once:

Source dataset: [Route-Stop List Data](https://data.gov.hk/en-data/dataset/hk-td-tis_21-etakmb/resource/d8c9ef3e-e4c9-4786-aaa6-9a3bd7a5d8c7).
The full list is served at the following URL, including the trailing slash.

```text
https://data.etabus.gov.hk/v1/transport/kmb/route-stop/
```

Last checked on 20 November 2026: 35,776 rows across 770 routes. Like the other
catalogue resources, it is updated once a day and should be fetched after 05:00
rather than polled.

For one route variant:

Source dataset: [Route-Stop Data](https://data.gov.hk/en-data/dataset/hk-td-tis_21-etakmb/resource/2dda0e97-fc4d-449c-bb98-a17228742eb4).
It returns the ordered stops for that route, direction and service type.

```text
https://data.etabus.gov.hk/v1/transport/kmb/route-stop/{route}/{direction}/{service_type}
```

Both responses have `data[]` rows containing `route`, `bound`, `service_type`,
`seq` and `stop`. `scripts/fetch-night-stops.py` uses the route list and
route-stop endpoints.

Stop catalogue:

Source dataset: [Stop List Data](https://data.gov.hk/en-data/dataset/hk-td-tis_21-etakmb/resource/3d6ded6c-ee36-40a0-a6fe-8f40966dff67).
The publisher updates this list once a day and asks clients to call it after
05:00; repeated calls do not return newer data.

```text
https://data.etabus.gov.hk/v1/transport/kmb/stop
```

Each item in `data` is read as:

| Field | Use |
| --- | --- |
| `stop` | Stop id, stored as `bus:kmb:{stop}` |
| `name_tc`, `name_sc`, `name_en` | Stop name in Traditional Chinese, Simplified Chinese and English |
| `lat`, `long` | WGS84 coordinates, parsed from strings. Stop `4594DE819A18CA80` (天平邨天怡樓) publishes `22.054778`, a transposition of the other Tin Yee House record `22.504778` at the same longitude. The bundled catalogue stores `22.504778`. A few identical stop names are also published `0.000001`° apart, about 10 cm, from float rounding; each of those pairs is stored on one of the two published points. A live catalogue refresh copies the published values |

The bundled catalogue keeps `name_tc` and `name_en` beside the combined `name`,
so the page can show one language without splitting a string that may contain
Latin letters in its Chinese half.

Single stop:

Source dataset: [Stop Data](https://data.gov.hk/en-data/dataset/hk-td-tis_21-etakmb/resource/31ee7ca9-d9ef-42cb-8c11-cca2876650fb).
The stop id is the 16-character id returned by the route-stop endpoint. Like the
stop list, this resource is updated once a day and should be fetched after 05:00.

```text
https://data.etabus.gov.hk/v1/transport/kmb/stop/{stop_id}
```

The response has one `data` object with `stop`, `name_tc`, `name_sc`, `name_en`,
`lat` and `long`.

Live arrivals at one stop:

Source dataset: [Stop ETA Data](https://data.gov.hk/en-data/dataset/hk-td-tis_21-etakmb/resource/12185102-718d-4d03-bfd7-b9ecf760aee2).
The ETA data is updated every minute and covers every route at the stop.

```text
https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/{stop_id}
```

Each item in `data` is read as:

| Field | Use |
| --- | --- |
| `route` | Route number |
| `dest_tc` and `dest_en` | Destination in both languages. The sheet shows the one for the current language |
| `eta` | ISO timestamp used to calculate minutes remaining |

The rows also carry `co`, `dir`, `service_type`, `seq`, `dest_sc`, `dest_en`,
`eta_seq`, `rmk_tc`, `rmk_sc`, `rmk_en` and `data_timestamp`.

Single stop and route ETA:

Source dataset: [ETA Data](https://data.gov.hk/en-data/dataset/hk-td-tis_21-etakmb/resource/2ea2591f-67e7-488d-83de-96ed48def51e).
The ETA data is updated every minute. The response may contain up to three
arrivals for each direction.

```text
https://data.etabus.gov.hk/v1/transport/kmb/eta/{stop_id}/{route}/{service_type}
```

Each item in `data` is read as:

| Field | Use |
| --- | --- |
| `co` | Operator code, such as `KMB` or `LWB` |
| `route` | Route number |
| `dir` | Direction, `O` or `I` |
| `service_type` | Route variant |
| `seq` | Stop sequence on the route |
| `dest_tc`, `dest_sc`, `dest_en` | Destination in TC, SC and English |
| `eta_seq` | Arrival order at this stop |
| `eta` | Estimated arrival time |
| `rmk_tc`, `rmk_sc`, `rmk_en` | Remark in TC, SC and English |
| `data_timestamp` | Time the estimate was generated |

### Citybus

Source dataset: [Real-time “Next Bus” arrival time and related data of Citybus](https://data.gov.hk/en-data/dataset/ctb-eta-transport-realtime-eta).
Resources: [Route data](https://data.gov.hk/en-data/dataset/ctb-eta-transport-realtime-eta/resource/06b172c1-0e7b-434a-bdcb-1c0a0abe8328), [Bus Stop data](https://data.gov.hk/en-data/dataset/ctb-eta-transport-realtime-eta/resource/cbc9bfb4-248d-42ba-aba7-1dd5259563f0), [Route-stop data](https://data.gov.hk/en-data/dataset/ctb-eta-transport-realtime-eta/resource/eae263c1-ef5d-4840-a1ff-0b7521febd8b), [ETA data](https://data.gov.hk/en-data/dataset/ctb-eta-transport-realtime-eta/resource/4c5220eb-b4a0-4bd8-a7fe-5b46bc2e5012).

Citybus is loaded in three catalogue steps:

```text
https://rt.data.gov.hk/v2/transport/citybus/route/CTB
https://rt.data.gov.hk/v2/transport/citybus/route-stop/CTB/{route}/{direction}
https://rt.data.gov.hk/v2/transport/citybus/stop/{stop_id}
```

`direction` is `outbound` or `inbound`. The service reads `data[].route` from the
route list, `data[].stop` from route-stop, and `data.stop`, `data.name_tc`,
`data.name_en`, `data.lat` and `data.long` from the stop document.

Live arrivals:

```text
https://rt.data.gov.hk/v1/transport/batch/stop-eta/CTB/{stop_id}?lang=en
https://rt.data.gov.hk/v1/transport/batch/stop-eta/CTB/{stop_id}?lang=zh-Hant
```

`lang` is required to choose the language. The batch response has one `dest`
field, not `dest_tc` and `dest_en`. `en` and `zh-Hant` are the accepted codes;
a request with no `lang` is English, and `zh` or `tc` is rejected. The two
responses list the same trips, so each English destination is paired with the
Chinese destination of the same route, direction, stop sequence and ETA. The
sheet then shows the language in use. The per-route v2 ETA
(`/v2/transport/citybus/eta/CTB/{stop_id}/{route}`) does return `dest_tc` and
`dest_en` together, but only for one route.

If the Chinese batch fails, the
[route list](https://rt.data.gov.hk/v2/transport/citybus/route/CTB) supplies
both ends. An inbound trip (`dir` `I`) is going to the route origin, and an
outbound trip to the route destination. The English `dest` is often only the
first place in that name, so `Hoi Lai Estate` is the origin `海麗邨／南昌站`.
Brackets are ignored, so `Central (Pier 3)` is `中環3號碼頭`. A short working
can name a stop instead, and the English can be longer than the stop (`The
Peninsula Hong Kong` for `半島酒店 The Peninsula`). An English name that
matches neither a route end nor a Citybus stop stays as the feed published it.

### Bus route information archive

The Transport Department publishes bus route metadata and stop sequences as a
ZIP of KML documents. Every route variant has a document with names in
Traditional Chinese, Simplified Chinese and English.

Source dataset: [Route information of bus (English / Traditional Chinese / Simplified Chinese)](https://data.gov.hk/en-data/dataset/hk-td-tis_24-routes-fares-kml/resource/774aef95-bd93-4f95-9dba-8c109ae7d148).

```text
https://static.data.gov.hk/td/routes-fares-kml/KML_BUS.zip
```

Last checked on 20 November 2026: 1,622 `.kml` files, 4.96 MB zipped and about
51.6 MB uncompressed. There are 1,020 unique Traditional Chinese route names
across the files. Company codes in the checked copy:

| `companyCode` | Files |
| --- | ---: |
| `KMB` | 795 |
| `CTB` | 479 |
| `KMB+CTB` | 126 |
| `LWB` | 89 |
| `NLB` | 61 |
| `LRTFeeder` | 32 |
| `XB` | 16 |
| `DB` | 12 |
| `PI` | 9 |
| `LWB+CTB` | 3 |

Each KML document has route-level `ExtendedData`:

| Field | Meaning |
| --- | --- |
| `routeId` | Route variant id; also the file name and Document id |
| `companyCode` | Operator code, such as `KMB`, `CTB`, `LWB` or `NLB` |
| `routeNameC`, `routeNameS`, `routeNameE` | Route number or name in TC, SC and English |
| `routeType` | Route type code |
| `serviceMode` | Service mode code; the checked copy contains `T`, `R`, `NT` and `N` |
| `specialType` | Special route flag |
| `journeyTime` | Journey time in minutes |
| `locStartNameC`, `locStartNameS`, `locStartNameE` | Origin name in TC, SC and English |
| `locEndNameC`, `locEndNameS`, `locEndNameE` | Destination name in TC, SC and English |
| `hyperlinkC`, `hyperlinkS`, `hyperlinkE` | Operator page for the route in each language |
| `fullFare` | Full fare |
| `routeRemarkC`, `routeRemarkS`, `routeRemarkE` | Route remarks in TC, SC and English |
| `lastUpdateDate` | Publisher's last update timestamp |

Each stop is a KML `Placemark` with:

| Field | Meaning |
| --- | --- |
| `routeSeq` | Direction or route variant sequence |
| `stopSeq` | Stop order on that sequence, starting at 1 |
| `stopId` | Stop id |
| `stopPickDrop` | Pick-up and drop-off indicator |
| `stopNameC`, `stopNameS`, `stopNameE` | Stop name in TC, SC and English |
| `Point/coordinates` | Longitude, latitude |

The checked archive contains `Point` placemarks only. It does not include
`LineString` route geometry. The service does not poll this archive yet; it is a
reference for route labels, fares, stop sequences and multilingual stop names.

## Green minibus

Source dataset: [Real-time arrival data of green minibuses (GMBs)](https://data.gov.hk/en-data/dataset/hk-td-sm_7-real-time-arrival-data-of-gmb).

The green-minibus API is `https://data.etagmb.gov.hk`. The service uses these six
endpoints:

| Endpoint | Source resource | Fields read |
| --- | --- | --- |
| `/route` | [GMB route list](https://data.gov.hk/en-data/dataset/hk-td-sm_7-real-time-arrival-data-of-gmb/resource/02913a6d-e520-4232-bdd5-eef86a906631) | `data.routes.{region}[]` route codes |
| `/route/{region}/{route}` | [GMB route data](https://data.gov.hk/en-data/dataset/hk-td-sm_7-real-time-arrival-data-of-gmb/resource/f003e716-e8cf-4511-b315-2a86c9b26ce0) | `data[].route_id` and `data[].directions[].route_seq` |
| `/route-stop/{route_id}/{route_seq}` | [GMB stop list of specific route](https://data.gov.hk/en-data/dataset/hk-td-sm_7-real-time-arrival-data-of-gmb/resource/b22d3e1a-78a2-40fa-a939-d2dbe5a9a27f) | `data.route_stops[].stop_id`, `.name_tc`, `.name_en` |
| `/stop/{stop_id}` | [GMB stop data](https://data.gov.hk/en-data/dataset/hk-td-sm_7-real-time-arrival-data-of-gmb/resource/77fe99f2-bcfa-4691-a5c0-a4d67484afca) | `data.coordinates.wgs84.latitude`, `.longitude` |
| `/route/{route_id}` | Same route resource, looked up by the id on an arrival | `data[].directions[].route_seq`, `.dest_tc`, `.dest_en` |
| `/eta/stop/{stop_id}` | [ETA list of a specific GMB stop](https://data.gov.hk/en-data/dataset/hk-td-sm_7-real-time-arrival-data-of-gmb/resource/09d817d8-470a-4d12-82ff-c09555360c97) | `data[].route_id`, `data[].route_seq`, `data[].eta[].diff`, `.remarks_tc` |

An arrival's destination is the direction's `dest_tc` and `dest_en`, kept for the
process after the first lookup of `/route/{route_id}`. `remarks_tc` is not a
destination. When it is `未開出`, the row is marked `not_departed` and the sheet
shows 始站 beside that remark.

The catalogue crawl is expensive and is throttled by the publisher. The
bundled stop list in `server/data/stops-minibus.json` is the baseline; the live crawl
can refresh the stop catalogue and extend the route-number map at runtime.

Route numbers are not the internal `route_id`. The complete static reference is
the Transport Department file:

```text
https://static.data.gov.hk/td/routes-fares-xml/ROUTE_GMB.xml
```

Source dataset: [Routes and fares of public transport (XML), GMB resource](https://data.gov.hk/en-data/dataset/hk-td-tis_14-routes-fares-xml/resource/36ae3d06-17fd-443c-bd7f-a2b543dfc981).

It is bundled as `server/data/gmb-routes.json`, mapping numeric route ids to the
route numbers printed on the minibus. Generate the map offline from
`KML_GMB.zip`; the GMB API crawl only merges routes newer than the archive.

### GMB route information archive

The same Transport Department collection also publishes green-minibus route
metadata as KML documents:

Source dataset: [Route information of GMB (English / Traditional Chinese / Simplified Chinese)](https://data.gov.hk/en-data/dataset/hk-td-tis_24-routes-fares-kml/resource/bb5a9797-3876-4a04-9e6c-78a06351e69d).

```text
https://static.data.gov.hk/td/routes-fares-kml/KML_GMB.zip
```

Last checked on 20 November 2026: 779 `.kml` files, 1.68 MB zipped and about
13.7 MB uncompressed. The archive has 480 unique Traditional Chinese route
names, and every file has `companyCode` `GMB`. Service mode values are `R`
(407 files), `T` (335), `N` (23) and `NT` (14).

The route-level and stop-level fields are the same as the bus archive above:
`routeNameC/S/E`, `locStartNameC/S/E`, `locEndNameC/S/E`, `fullFare`,
`stopSeq`, `stopNameC/S/E` and point coordinates. The checked archive also
contains no `LineString` route geometry.

The file name and `routeId` match the green-minibus API `route_id`. The checked
archive has 779 route ids, the same count as the keys in
`server/data/gmb-routes.json`, so it can be used as a static multilingual route
lookup. The service does not read it yet.

## Ferry piers and departures

A ferry stop is a pier, not a vehicle. The map uses the Transport Department
stop sequence for names and the CSDI pier layer for coordinates. Both are
joined on `STOP_ID`. `scripts/fetch-ferry-stops.py` writes one
`ferry:{STOP_ID}` row per pier that has both.

```text
https://static.data.gov.hk/td/routes-fares-xml/RSTOP_FERRY.xml
https://portal.csdi.gov.hk/server/rest/services/common/td_rcd_1671692797539_19916/FeatureServer/0/query?where=1%3D1&outFields=STOP_ID&outSR=4326&f=geojson
```

Those files have no ETA. Two operators publish the next departure by route:

| Operator | Endpoint | What a row uses |
| --- | --- | --- |
| Hong Kong & Kowloon Ferry | `https://www.hkkfeta.com/opendata/eta/{route_id}/{direction}` | `date` and `session_time` as the departure from the origin pier of that direction. Once that has passed, `ETA` as the arrival, while it is still ahead |
| Sun Ferry | `https://www.sunferry.com.hk/eta/?route={route_code}` | `eta` when that arrival is still ahead, otherwise `depart_time`. Both clocks use the day nearest `date_timestamp` |

`server/data/ferry-departures.json` says which of those routes leave which
pier. Opening a mapped pier fetches each of its routes. The sheet shows the
operator, the destination, and the minutes until that time. A wait of 60
minutes or more is shown as hours and leftover minutes. A wait under one
minute says Due (即將到站). A pier with no mapped
route still draws, and the sheet says there is no departure right now.
Fortune Ferry, the Star Ferry, and Discovery Bay are not in that file: their
ETA hosts were not returning a usable route list when this was wired.

Sun Ferry's `depart_time` and `eta` are clocks, not dates. `date_timestamp`
is when that row was generated. The server takes the occurrence of the clock
nearest that instant. It uses `eta` when that arrival is still ahead of the
generated time, because the feed then names the boat that has already left.
Otherwise it uses `depart_time`. A clock already in the past is dropped. It is
not moved to the next day. Hong Kong & Kowloon Ferry publishes a real `date`
with `session_time`, and that pair is the departure. Its `ETA` is the arrival
at the destination. A departure already past uses `ETA` while the arrival is
still ahead, the same as Sun Ferry, so a boat under way is not dropped.

Each ferry row carries the clock of the sailing it shows as `time` (`HH:MM`,
Hong Kong time), so two sailings on one route can be told apart on the sheet.

## Ferry timetables

Every ferry pier row in `server/data/stops-ferry.json` (and so in
`web/public/stops-ferry.json`) carries its whole timetable. The page reads it
from the stop catalogue; no server endpoint serves timetables and nothing
fetches the operators at run time. `scripts/fetch-ferry-stops.py`
builds the rows with `scripts/ferry_timetables.py` and refuses to
write anything if a source fails to load. Re-run it to pick up new
timetables, then rebuild the page.

```text
python3 scripts/fetch-ferry-stops.py
python3 -m unittest discover scripts
```

A pier row has two extra fields:

- `destinations`: every place the pier reaches, as `"Chinese English"`
  labels. The map draws them as a board beside every ferry pin, and the sheet
  shows them as chips. Places from the timetable come first, then the places
  later on any route in `RSTOP_FERRY.xml` that boards at this pier
  (`STOP_PICK_DROP` 2 or 3) and lets passengers off further on (1 or 3). All
  72 piers have destinations.
- `timetable`: a list of `{destination, days: [{day, sessions, bands}]}`.
  A session is `{time, remark, operator}` with `time` as `HH:MM`, sorted by
  service day (00:00 to 03:59 come last). A band is `{from, to, frequency,
  operator}`. 44 piers have a timetable. The kaito piers (Sai Kung, Tap Mun,
  Po Toi, Tung Lung, Ap Lei Chau and the like) have destinations only.

Every source day label is mapped onto five groups, so "Mondays to Saturdays"
fills both the weekday and the Saturday group, and "Saturdays, Sundays and
public holidays" fills both Saturday and Sunday:

| `day` | Chinese label |
| --- | --- |
| `Mondays to Fridays except public holidays` | 星期一至五（公眾假期除外） |
| `Saturdays except public holidays` | 星期六（公眾假期除外） |
| `Sundays and public holidays` | 星期日及公眾假期 |
| `Daily` | 每日 |
| `Mondays to Fridays (school days only)` | 星期一至五（只限上課日） |

An unknown day label stops the build, so a new spelling cannot slip through
as its own group.

| Operator (`operator`) | Source | Piers |
| --- | --- | --- |
| Sun Ferry (`sun`) | Five English CSVs on sunferry.com.hk: Central–Cheung Chau, Central–Mui Wo, inter-islands, North Point–Hung Hom, North Point–Kowloon City | `101101`, `101102`, `101107`, `101108`, `101109`, `101110`, `101111`, `101112`, `101115` |
| Hong Kong & Kowloon Ferry (`hkkf`) | `https://www.hkkfeta.com/opendata/time_table/{route_id}/{direction}` | `101126`, `101348`, `101123`, `101108`, `101109`, `101324` |
| Star Ferry (`star`) | Central and Wan Chai to Tsim Sha Tsui CSVs on starferry.com.hk | `101339`, `101119`, `101118` |
| Tsui Wah (`tsuiwah`) | `https://www.traway.com.hk/govdata/time.csv`, plus TD for Pak Kok Tsuen and Peng Chau–Discovery Bay–Trappist Monastery | `101125`, `101123`, `101122`, `101356`, `101128`, `101340` |
| Chuen Kee Ferry (`chuenkee`) | `https://ferry.com.hk/opendataV/time.csv` | `101125`, `101124` |
| Discovery Bay Transportation (`dbtsl`) | TD Central–Discovery Bay | `101337`, `101127`, `80000019` |
| Park Island Transport (`pitcl`) | TD Ma Wan–Central, Ma Wan–Tsuen Wan | `101103`, `101104`, `101105` |
| Fortune Ferry (`fortune`) | TD Central–Hung Hom, North Point–Kwun Tong–Kai Tak, Tuen Mun–Tung Chung–Sha Lo Wan–Tai O, Water Taxi | `101358`, `101357`, `101349`, `101320`, `101355`, `101113`, `101114`, `101117`, `101120`, `80000002`, `80000003`, `80000015`, `80000025` |
| Coral Sea Ferry (`coralsea`) | TD Sai Wan Ho–Kwun Tong, Sai Wan Ho–Sam Ka Tsuen | `101321`, `101320`, `101322` |
| Peng Chau Kaito (`pckaito`) | TD Discovery Bay–Mui Wo | `101128`, `101356`, `101350` |

TD files are the English timetable CSVs in the Transport Department's
"Schedules and Fare Tables of Licensed Ferry Services" dataset:
`https://www.td.gov.hk/datagovhk_td/ferry-tt-ft/resources/en/ferry_{name}_timetable_eng.csv`.
They are used only for routes no operator file covers; the operator files are
newer where both exist. The two dangerous-goods vehicular ferries are left out.

Pier and day rules:

- Central to Cheung Chau leaves Central Pier No. 5 (`101102`). Central to Mui
  Wo leaves Central Pier No. 6 (`101108`), except the 03:00 sailing, which
  leaves Pier No. 5. Other Sun Ferry sailings leave the pier of their origin.
- On Sun Ferry's Cheung Chau sheet, remark `1` is an ordinary ferry that takes
  freight, `2` runs Monday to Friday only, `3` runs on Saturdays only, and `4`
  is `1` and `3` together. A "Mondays to Saturdays" sailing with `2` goes only
  in the weekday group, and one with `3` or `4` only in the Saturday group. The
  sheet shows Sun Ferry `1` and `4` sailings in bold.
- HKKF's day columns are "Monday to Saturday" and "Sunday and Public
  Holidays". A cell is a list such as `['{ 03:00 }', '#🞁09:15', '^#{ 00:30}']`.
  Every clock is kept, and the characters around it become its `remark`.
  Each route defines its markers in its own `remarks_en` column. `^` is the
  last sailing on every route, and the sheet uses it to mark the last boat.
  On Yung Shue Wan `{ }` is "Only available on Saturdays", so those sailings
  go only into the Saturday group. On Peng Chau `{ }` means no freight and
  `#` continues to Hei Ling Chau.
- Tsui Wah's `A` is Aberdeen and `Y` Yung Shue Wan. `W` is Monday to
  Saturday and `S` (or `H`) Sundays and public holidays, read by matching the
  TD timetable for the same route.
- Chuen Kee's `A` is Aberdeen and `S` Sok Kwu Wan. `W` is Monday to Saturday,
  `WW` the extra Saturday sailing, and `S` Sundays and public holidays.
- Star Ferry publishes frequency bands, not sailings, so its rows are `bands`
  such as `06:30`–`07:25` every `10–12` minutes.
- The Water Taxi sheet lists each run of departures from one place in calling
  order. A run goes to the place the next run on that route leaves from.

## Manual overrides

`server/data/ferry-overrides.yaml` is optional; the repository does not ship one
because the generated data needs no patches today. When the file exists,
`fetch-ferry-stops.py` reads it after the generated data on every run, so manual
entries survive a refresh. Create it when a pier the feeds cannot supply, or a
value a feed gets wrong, needs a hand correction. A run fails if the file names
a pier that is not in `RSTOP_FERRY.xml` or if any value is malformed, so a typo
cannot slip into the catalogue.

Keys are `ferry:{STOP_ID}` (use YAML `#` comments for notes; `_`-prefixed keys
are also ignored). Each pier entry may set:

| Field | Effect |
| --- | --- |
| `name` | Replaces the TD name on the pier |
| `latitude`, `longitude` | Replaces the CSDI coordinates. If CSDI has none, both together add the pier to the catalogue |
| `destinations` | Replaces the generated board. Plain English place names are mapped to the `Chinese English` labels |
| `timetable` | Replaces the generated timetable for the pier |

A `timetable` is a list of `{destination, days}`, with `days` as
`{day, sessions, bands}`. `day` must be one of the five group labels in the
table above. A session is `{time, remark, operator}` and `time` must be a quoted
`HH:MM` string with two digits, such as `"06:30"`. A band is `{from, to, frequency, operator}`.
`remark` and `operator` are optional; `operator` defaults to `manual`, which
the sheet shows as the raw name. If a pier sets `timetable` but not
`destinations`, its board is the timetable's destinations.

```yaml
ferry:101127:
  destinations:
    - Central
    - Peng Chau
  timetable:
    - destination: Central
      days:
        - day: Mondays to Fridays except public holidays
          sessions:
            - time: "07:00"
            - time: "07:30"
          bands: []
```

Run `python3 scripts/fetch-ferry-stops.py` after editing, then
`python3 -m unittest discover scripts` to check the parser and the
override rules.

`web/data/minibus-overrides.yaml` and `web/data/bus-overrides.yaml` patch
stop names the feeds split or translate badly. `scripts/geocode-stop-streets.py`
looks up the street at each stop's coordinates and writes those two files.
`minibus:20013745` is kept as a hand correction. `web/scripts/build-overrides.mjs`
compiles them into gitignored `web/app/generated/{minibus,bus}-overrides.json`
before `dev` and `build`, and the page bundles them over the catalogue, the stop
sheet, and a route-details list, so a patch does not wait for the route-stop
request. Changing a name requires a rebuild. Keys are `{mode}:{stop_id}` (use
YAML `#` comments for notes). Set `name_tc`, `name_en`, or both. A supplied field
replaces the feed; an omitted field keeps the feed value.

```yaml
minibus:20013745:
  name_tc: 筲箕灣道
  name_en: Shau Kei Wan Road
```

When writing manual stop-name overrides, follow this naming priority:

1. **Near an MTR station:** Use the MTR station name as the stop name. In
   Chinese, format it as `港鐵{station name}站` (for example, `港鐵石門站` /
   `Shek Mun Station`).
2. **Street name (with nearby iconic building/landmark):** Otherwise use the
   street name. When an iconic building, estate, or landmark sits close to that
   street, include it alongside the street name (for example, `太祥街, 翠湖台` /
   `Tai Cheung Street, Tsui Woo Terrace`). Avoid `近` / `near`, `外` / `outside`,
   `對面` / `opposite`, verbose road-engineering or lay-by phrasing (`介乎…之間`,
   `巴士停車灣`, `避車處`, `停車處`, `門牌`, `交界`, `東/西/南/北行線`), and
   fullwidth digits or letters. At runtime, `web/app/stop-name.ts` also strips
   `近` / `near`, `外` / `outside`, and `對面` / `opposite`, normalizes fullwidth
   characters, and title-cases ALL-CAPS road names on raw minibus feed names
   across the map, stop sheet, and route-details checkpoints. See
   [minibus-overrides-review.md](minibus-overrides-review.md) for the full
   original-vs-overridden comparison table.

Note that many malls, estates, and buildings in Hong Kong have no official
Chinese name at all (for example, `D2 Place`, `Imperial Kennedy`, `MegaBox`,
`Skypark`, `YOHO Midtown`, `NOVO LAND`, `TKO Gateway`, `One Bay East`,
`Savannah`, and `Miami Quay I`). For those stops, `name_tc` intentionally keeps
the English place name alongside the Chinese street name (such as
`長義街, D2 Place` or `卑路乍街, Imperial Kennedy`) rather than stripping the
landmark or inventing a Chinese translation. That is also why `minibus` stops
whose bilingual string contains an English landmark need explicit `name_tc` /
`name_en` entries instead of relying on automatic splitting or bare-street
reverse geocoding.

Live departures are still read from `GET /stops/{id}/arrivals`, as above. The
service window in `web/public/service-hours.json` still applies, and a ferry
pier stays coloured and clickable outside it.

## Hong Kong public holidays

`GET /holidays` returns a JSON object `{ "dates": ["2025-01-01", ...] }`
with all Hong Kong public holidays, fetched from
`https://www.1823.gov.hk/common/ical/en.json`. The server caches the result
in Redis under `holidays:dates` with no TTL (kept forever). A background
refresh is enqueued (debounced by 24 hours via the `holidays:refreshed`
key) to fetch fresh data. The app caches the same response in IndexedDB
under `hk-public-holidays` with a 1-year TTL.

`inbound` on the HKKF feed is the sailing towards the route origin (Central,
or Peng Chau on the Hei Ling Chau route). `outbound` leaves that origin.

## Taxi stands

Source dataset: [Taxi Stands](https://data.gov.hk/en-data/dataset/hk-td-tis_37-taxi-stands/resource/29635792-e286-402d-92bb-dc8586c649f7).

The checked-in copy is `web/public/taxi-stands.geojson`, downloaded from:

```text
https://portal.csdi.gov.hk/csdi-webpage/file-api?dataset_id=td_rcd_1697081907714_17556&format=geojson&layer_name=Taxi_Stands
```

`properties.Status_EN` (and `Status_TC` / `Status_SC`) says which taxi type may
use the stand. A newline after the type is the hours that stand is open; the
type is the first line. `OBJECTID` matches the bundled stop id `taxi:{OBJECTID}`.

Each type has its own icon in `web/public/icons`. The body uses `primary`, the
outline uses `dark` where that type has one, and the roof cap uses `roof`.
Cross-harbour uses `accent` for the roof light. A stand that allows two types
keeps both icons, side by side in one box. The dot for that stand is the same
box.

| `Status_EN` begins | Icon | Colours |
| --- | --- | --- |
| `Urban Taxi Stand` | `taxi-urban.svg` | primary `#DC2626`, dark `#991B1B`, roof `#F1F5F9` |
| `NT Taxi Stand` | `taxi-nt.svg` | primary `#16A34A`, dark `#166534`, roof `#F1F5F9` |
| `Lantau Taxi Stand` | `taxi-lantau.svg` | primary `#0284C7`, dark `#075985`, roof `#F1F5F9` |
| `Cross Harbour Taxi Stand` | `taxi-cross.svg` | primary `#991B1B`, accent `#F59E0B` |
| `Both of Urban and NT` or `Urban and NT` | urban icon and NT icon in one box | each icon keeps its own colours |
| `Urban and Cross Harbour` | urban icon and cross-harbour icon in one box | each icon keeps its own colours |

The optional live catalogue still pages the same layer through the feature
service, 200 records at a time:

```text
https://portal.csdi.gov.hk/server/rest/services/common/td_rcd_1697081907714_17556/FeatureServer/0/query
```

That crawl reads names and coordinates only. The map reads the taxi type from
the checked-in GeoJSON.

| Field | Use |
| --- | --- |
| `properties.OBJECTID` | Stand id, stored as `taxi:{OBJECTID}` |
| `properties.Location_TC`, `Location_EN` | Stand name in both languages |
| `properties.Status_EN`, `Status_TC`, `Status_SC` | Taxi type allowed at the stand. A second line, when present, is that stand's operating hours |
| `geometry.coordinates` | Longitude and latitude. Stand `401` (寶鄉街) is published at Tai Po Tau, about 1.3 km from Po Heung Street. The bundled catalogue stores `22.449300, 114.166865`, the middle of the other stops named for that street. A live catalogue refresh copies the published point |

### Operating hours

There is no Taxi Stand Operating Hours dataset. data.gov.hk publishes Taxi
Stands, taxi pick-up and drop-off points, taxi call stations, and taxi fleet
information. None of those is an hours table.

The WFS for this same layer confirms the schema. A feature has `OBJECTID`,
region, district, location, and `Status` in English, Traditional Chinese, and
Simplified Chinese. There is no hours field.

```text
https://portal.csdi.gov.hk/server/services/common/td_rcd_1697081907714_17556/MapServer/WFSServer?service=wfs&request=GetFeature&typenames=Taxi_Stands&outputFormat=geojson
```

Operating hours are the extra line inside `Status`, and only when that stand is
time-limited. Of the 518 stands in `web/public/taxi-stands.geojson`, 10 include
a clock range, for example `Cross Harbour Taxi Stand` followed by
`(2200-0700 daily)`. The other 508 are a taxi type only, such as
`Urban Taxi Stand`, with no clock times.

The details panel shows that line when it exists. When `Status` has no hours,
the panel says the stand is open all day. Hong Kong publishes stand locations,
not vehicle positions, so a taxi stand has no arrival rows.

## Light Rail

The Light Rail network is not in the heavy-rail MTR dataset above. It appears on
the MTR tab as 68 stops, served by 11 routes (505, 507, 610, 614, 614P, 615,
615P, 705, 706, 751, 761P).

Stop ids and names come from the MTR open-data CSV
`light_rail_routes_and_stops.csv` (`opendata.mtr.com.hk/data/`). The CSV has
no coordinates. Those come from OpenStreetMap: tram-stop nodes whose `ref` is
the 3-digit stop id, read with an Overpass query over the Tuen Mun, Yuen Long
and Tin Shui Wai area. OSM zero-pads some refs (`001` for the CSV's `1`), so
the ids are compared as integers. All 68 CSV stops match one OSM node. OSM also
holds an emergency platform (`385`) that is not on the public list and is left
out.

The stops are written into `web/public/stops-mtr.json` as
`mtr:LRT:{stop id}`, named `{Chinese name} {English name}`. The sheet colours
them `#D3A809` (see `web/app/mtr-station-color.ts`).

Status:

- The stop pins and the sheet work. The sheet now shows Light Rail arrivals from
  the `getSchedule` feed.
- Stops use the default MTR service hours from `service-hours.json`, not the
  Light Rail timetable.
- `lrt-tracks.geojson` (27 track segments from the same OSM query) is not drawn.

Live feed (planned, not wired):

```text
https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id={stop id}&with_special=1
```

`with_special=1` adds the special routes (901, 902). Each `platform_list` entry
holds `route_list` rows with `route_no`, `dest_en`, `dest_ch`, `time_en`,
`time_ch`, `train_length`, and `stop`. The feed has no vehicle coordinates.

## Tram

Hong Kong Tramways (ding ding) runs on Hong Kong Island. It appears on the
Tram tab as 107 stops. Coordinates and names come from `KML_TRAM.zip`
(`static.data.gov.hk/td/routes-fares-kml/`), which has one placemark per stop
per route direction. The stops are written into `server/data/stops-tram.json` as
`tram:{stop code}` (for example `tram:01E`) by running
`python3 scripts/fetch-tram-stops.py`; the web copies are regenerated from that
file by `web/scripts/split-stops.mjs`.

The stop code comes from the Tramways stop CSV
(`static.data.gov.hk/tramways/datasets/tram_stops/summary_tram_stops_en.csv`).
A KML stop is matched to the CSV by its English name and direction. The KML
spells some names differently from the CSV, so a few aliases are listed in the
script. A stop with no match keeps its KML id (`tram:{stopId}`), such as
`tram:99140`.

Each stop's `routes` lists the tram routes that call there. The labels are the
bilingual route names from each KML file's `routeNameC` and `routeNameE`, for
example `筲箕灣 - 跑馬地線 Shau Kei Wan - Happy Valley`. The map shows them as
boards the same way as green minibus routes.

Arrivals come from the Tramways endpoint that powers its website and app:

```text
https://www.hktramways.com/nextTram/geteat.php?stop_code={stop_code}
```

The response is XML. Each upcoming tram is a `<tram/>` element with
`arrive_in_minute`, `dest_tc`, and `dest_en`. The server reads these and caches
the result for 60 seconds. The endpoint is unofficial and has no SLA, and it
sends no CORS headers, so the browser never calls it.

Known gaps:

- The CSV gives the code `T` to every terminus. Only Shau Kei Wan Terminus gets
  `tram:T`. The other terminus stops keep their KML ids, which the endpoint may
  not answer.
- The endpoint returns `<root/>` when no tram is due, which is also what it
  returns outside service hours.
- Service hours are not shown for tram stops yet.

## Station facilities

`web/public/facilities.json` holds one record per MTR station that has at least
one facility. Each record has the station code and names, and optional sections:

| Field | Contents |
| --- | --- |
| `layout` | `pdf_url`, `pdf_url_zh`. The station layout PDF from MTR. Shared by the toilet, water dispenser and babycare buttons |
| `toilet` | `location`, `location_zh`, `paid_area` |
| `water_dispenser` | `lines` (MTR lines the station is on), `location`, `location_zh`, `paid_area` |
| `babycare` | `location`, `location_zh`, `paid_area` |

The file covers 71 stations: 65 have a toilet, 26 have a water dispenser, and
14 have a babycare room. Each facility shows an icon in the MTR station sheet
only when its section exists.

Sources:

- Toilet locations and layout PDFs: the MTR station toilet list.
- Water dispensers: the MTR water dispenser list (East Rail, Island, Kwun Tong,
  South Island, Tung Chung, Tseung Kwan O and Tuen Ma lines, and Tsuen Wan Line
  at Admiralty).
- Babycare rooms: the MTR "Babycare Rooms" notice. The notice says private
  areas can be arranged at stations without a room, which the app does not show.

The Chinese `location_zh` text was written by hand to match the English
wording. Check it against MTR's published Chinese before relying on it.

The Wi-Fi icon is not in this file. Every MTR station gets it. The modal shows
a QR code for `WIFI:T:nopass;S:MTR Free Wi-Fi;;`, embedded in
`web/app/stop-sheet.tsx` as a base64 PNG with a transparent background, and
links to the MTR Free Wi-Fi page in each language. Those links and the QR code
are in `stop-sheet.tsx`, not in the data files.

The browser caches this file under the `facilities-v3` key. Bump the version in
that key whenever the shape changes, or old copies keep working until they
expire.

## Searchable routes and destinations

The stop filter matches on different fields for each mode:

| Mode | Field searched | Source |
| --- | --- | --- |
| Bus | `routes` on each stop | KMB/LWB route-stop list and Citybus route-stop per route and direction, written by `scripts/fetch-bus-stop-routes.py` |
| Minibus | `routes` (plus `regions` / `route_regions`) on each stop | Green-minibus route data (`HKI`, `KLN`, `NT`), from `scripts/fetch-minibus-routes.py` |
| Ferry | `destinations` on each pier | Pier destination list, from `scripts/fetch-ferry-stops.py` |
| MTR, taxi | `name`, `name_tc`, `name_en` | Stop catalogue |

A bus or minibus route matches when it starts with the typed text, so `8`
shows every route beginning with 8. Ferry and name matches are case-insensitive
substrings. The bus route file has 9,332 stops with at least one route, out of
9,366 KMB, LWB and Citybus stops. The KMB/LWB feed is one bulk request. The
Citybus feed is 818 requests, one per route and direction.

## Checked-in files derived from these sources

| File | Contents |
| --- | --- |
| `server/data/mtr.json` | MTR station codes, names, coordinates, line membership |
| `server/data/stops-*.json` | Canonical per-mode bundled stop catalogues used by the Rust service |
| `web/public/stops-*.json` | Generated from the canonical catalogue, one file per mode; ignored by Git |
| `web/data/minibus-overrides.yaml`, `web/data/bus-overrides.yaml` | Hand-maintained YAML stop-name overrides (see [Manual overrides](#manual-overrides)) |
| `web/app/generated/{minibus,bus}-overrides.json` | Compiled from `web/data/*-overrides.yaml` by `web/scripts/build-overrides.mjs` before dev/build; ignored by Git |
| `web/app/generated/catalogue-stats.json` | Live stop, station, pier, and route metrics generated by `web/scripts/split-stops.mjs` before dev/build for `/attribution/`; ignored by Git |
| `server/data/gmb-routes.json` | Green-minibus route id to route number map |
| `server/data/ferry-departures.json` | Pier id to HKKF and Sun Ferry departures |
| `web/public/ferry-links.json` | Destination-to-pier link table generated from `server/data/stops-ferry.json` by `web/scripts/build-ferry-links.mjs` |
| `web/app/mtr-line-terminals.json` | Generated line endpoint labels from the MTR CSV |
| `web/public/service-hours.json` | Per-mode, per-station, per-route, and Star Ferry pier service windows |
| `web/public/mtr-lines.geojson` | MTR line geometry from OpenStreetMap |
| `web/public/taxi-stands.geojson` | Taxi stand taxi type, joined to `taxi:{OBJECTID}` |
| `web/public/icons/citybus.svg` | Yellow double-decker used for `bus:ctb:` pins and the stop sheet. The bus tab stays on `bus.svg` |
| `web/public/facilities.json` | Toilet, water dispenser, babycare and layout PDF data per MTR station. See [Station facilities](#station-facilities) |
| `web/public/stops-bus.json` `routes` | Route numbers per bus stop, for the stop filter. See [Searchable routes and destinations](#searchable-routes-and-destinations) |

Generation scripts:

| Script | Source |
| --- | --- |
| `scripts/fetch-minibus-routes.py` | Green-minibus route, route-stop and stop API |
| `scripts/fetch-night-stops.py` | KMB and Citybus route and route-stop endpoints, used to set `night: true` |
| `scripts/fetch-bus-stop-routes.py` | KMB/LWB route-stop list and Citybus route-stop endpoints, used to set `routes` on bus stops |
| `scripts/fetch-mtr-lines.py` | OpenStreetMap Overpass API, not data.gov.hk |
| `scripts/fetch-ferry-stops.py` | Ferry stop sequence, CSDI pier coordinates, and the checked-in departure map |
| `web/scripts/split-stops.mjs` | Copies `server/data/stops-*.json` to `web/public/stops-*.json` and generates `web/app/generated/catalogue-stats.json` |
| `web/scripts/build-overrides.mjs` | Compiles `web/data/*-overrides.yaml` into `web/app/generated/*-overrides.json` |
| `web/scripts/build-ferry-links.mjs` | Generates `web/public/ferry-links.json` from `server/data/stops-ferry.json` |

The Light Rail coordinates were produced outside this repository, with a
`rails.ts` Overpass script. The stop list and its names are in
[Light Rail](#light-rail).

## Caching

Stop pins are static files, one per mode: `web/public/stops-bus.json`,
`stops-minibus.json`, `stops-ferry.json`, `stops-taxi.json`, and
`stops-mtr.json`. The page loads the active mode first and the others about
two seconds later. A first visit downloads about 550 KB compressed in total.
The bus file is about 340 KB of that.

The browser keeps each file in IndexedDB for 24 hours. A visit inside that
window does not download the pins again. The same store keeps the other static
files: service hours, the MTR lines, the taxi-stand types, the ferry
timetables, and the station facilities. After 24 hours the page fetches a new copy, and if that request
fails it keeps the stored one. The Fly.io Rust server (`server/src/lib.rs`) also sends
`Cache-Control: public, max-age=3600, stale-while-revalidate=86400` on the
stop files and on service hours, taxi stands, and the MTR lines, so a cache
miss can still be served from the CDN.

For the OpenFreeMap basemap (`https://tiles.openfreemap.org`), `web/public/sw.js`
registers a browser Service Worker that keeps a persistent Cache Storage bucket
(`hk-map-tiles-v1`, up to 1,600 entries, paired with `navigator.storage.persist()`)
so return visits do not re-download map tiles: `.pbf` vector tiles, fonts,
sprites, and shaded-relief rasters are served cache-first, while
`/styles/liberty` and `/planet` are served from cache for 7 days and refreshed
stale-while-revalidate thereafter (pruning obsolete `/planet/<snapshot>/` tiles
when OpenFreeMap publishes a new snapshot, and clearing the cached `/planet`
manifest automatically if a snapshot tile returns `404`/`410`).

One database, `hk-traffic`, and one object store, `catalogues`. Each key
expires on its own clock:

| Key | File | What a stop record contains |
| --- | --- | --- |
| `stops-bus` | `stops-bus.json` | `id`, `latitude`, `longitude`, `mode`, `name`, `name_tc`, `name_en`, `routes`, and `night` on overnight stops |
| `stops-minibus` | `stops-minibus.json` | The same fields, plus `routes`, and `night` when the route runs overnight |
| `stops-ferry` | `stops-ferry.json` | `id`, `latitude`, `longitude`, `mode`, `name` only. No `routes` or `night` |
| `stops-taxi` | `stops-taxi.json` | The same five fields. Taxi type is joined later from `taxi-stands.geojson` and is not stored here |
| `stops-mtr` | `stops-mtr.json` | The same five fields |
| `facilities-v3` | `facilities.json` | Station facilities and layout PDFs. The `-v3` suffix must change when the shape changes |
| `service-hours` | `service-hours.json` | The service windows used to grey a closed stop |
| `mtr-lines` | `mtr-lines.geojson` | The MTR route lines |
| `taxi-stands` | `taxi-stands.geojson` | Stand type, joined onto `stops-taxi` after the cache read |

Each record is `{ savedAt, value }`. `savedAt` is the time it was written, in
milliseconds. `value` is the file body, `{ stops: [...] }`. A ferry copy is
valid when `value.stops` has 72 items, every `id` starts with `ferry:`, every
`mode` is `ferry`, and `name`, `latitude`, and `longitude` are present. Check
it from the app origin, `http://localhost:3000` or the deployed site:

```js
const entry = await new Promise((resolve, reject) => {
  const open = indexedDB.open("hk-traffic");
  open.onerror = () => reject(open.error);
  open.onsuccess = () => {
    const req = open.result.transaction("catalogues").objectStore("catalogues").get("stops-ferry");
    req.onerror = () => reject(req.error);
    req.onsuccess = () => resolve(req.result);
  };
});
const stops = entry?.value?.stops ?? [];
console.log({
  count: stops.length,
  ageHours: entry ? (Date.now() - entry.savedAt) / 36e5 : null,
  sample: stops[0],
});
```

`count` is 72 and `ageHours` is under 24 for a fresh copy. Delete the
`stops-ferry` key and reload when `count` is 0.

- There is no background poll. Opening a stop calls `GET /stops/{id}/arrivals`.
  If `arrivals:{stop_id}` is still in Redis, that body is returned and the
  publisher is not called.
- A missing key fetches that stop once and writes `arrivals:{stop_id}` with a
  90-second expiry. A Citybus stop is two batch requests, `lang=en` and
  `lang=zh-Hant`, made together.
- The page also listens to `/stops/{id}/events` for the snapshot from that
  fetch. The stream does not schedule another fetch.

See [REDIS.md](REDIS.md) for the snapshot keys and expiry details.

## Live feed request limits

None of the arrival feeds this service calls publishes a numeric
requests-per-minute cap. The figures below are what the publisher pages and
API specs actually say. A missing number is not a licence to call as fast as
we like; it means the spec does not state one.

| Feed | Publisher freshness | Request cap |
| --- | --- | --- |
| MTR next train | Dataset page: every 10 seconds | No numeric cap on the [dataset page](https://data.gov.hk/en-data/dataset/mtr-data2-nexttrain-data/resource/103472ed-01be-4dda-92c6-30530dee022f) |
| KMB and LWB stop ETA | About every minute | The stop-ETA spec lists HTTP 200 and 422. It does not publish a rate limit |
| Citybus next bus | About every minute | The Next Bus API spec returns HTTP 429, "Processing too many requests", and does not publish a threshold |
| GMB stop ETA | Live ETA on `/eta/stop/{stop_id}` | No numeric cap published for that endpoint. The catalogue crawl is throttled by the publisher |
| HKKF ferry ETA | About every minute | The API spec returns HTTP 429 and does not publish a threshold |
| Sun Ferry ETA | About every minute | No numeric cap on the dataset page |
| Tram ETA | Not published; the endpoint is unofficial | None published. One upstream call per stop per 60 s, from the Redis cache |
| MTR Bus and Feeder Bus | Every 10 seconds. `appRefreshTimeInSecond` is the suggested refresh. Not called by this service | The API spec returns HTTP 429 Too Many Requests and does not publish a count |

A click inside the 90-second Redis TTL does not add an upstream request.

## Not from data.gov.hk

- **Map tiles:** OpenStreetMap, credited on the map.
- **MTR line geometry:** OpenStreetMap, ODbL, extracted by
  `scripts/fetch-mtr-lines.py`.
- **Service hours:** checked-in schedule data in
  `web/public/service-hours.json`. Franchised bus windows are generated from
  the Transport Department headway feed (`pt-headway-en` GTFS) by
  `scripts/fetch-bus-service-hours.py`.

## Official portals

- data.gov.hk: <https://data.gov.hk/>
- MTR open data: <https://opendata.mtr.com.hk/>
- CSDI: <https://portal.csdi.gov.hk/>
- OpenStreetMap copyright: <https://www.openstreetmap.org/copyright>

## Data relationships

Read this section before changing the service. The first diagram is the big
picture; the second follows one arrival request.

Key ideas:

- The Rust service is the only component that calls upstream feeds.
- Checked-in files seed the stop catalogue and the map.
- Redis holds the latest snapshot for each stop.
- The page loads static map data and asks the API only for arrivals.

Detailed endpoints and fields are in the tables above.

```mermaid
flowchart TB
  subgraph Inputs["Data sources"]
    direction TB
    LiveStops["Optional live stop catalogues: bus, minibus, taxi"]
    LiveArrivals["Live arrival feeds: MTR train, bus, minibus"]
    Repo["Checked-in data: stops, MTR stations, GMB routes"]
    MapFiles["Checked-in map files: service hours, icons, MTR lines"]
  end

  subgraph Server["Rust service"]
    direction TB
    Catalog["1. Build stop catalogue"]
    Fetch["2. Fetch a stop when its sheet opens"]
  end

  subgraph Storage["Redis"]
    Cache["Latest snapshot per stop, TTL 60s"]
  end

  subgraph Api["Rust API"]
    Endpoints["HTTP JSON and SSE"]
  end

  subgraph Browser["Next.js page"]
    direction TB
    Map["Map"]
    Sheet["Arrival sheet"]
  end

  subgraph Later["Documented, not integrated"]
    direction TB
    MtrBus["MTR Bus API"]
    KmlBus["KML_BUS.zip"]
    KmlGmb["KML_GMB.zip"]
  end

  Repo --> Catalog
  LiveStops -.-> Catalog
  Catalog --> Fetch
  LiveArrivals --> Fetch
  Fetch --> Cache
  Cache --> Endpoints
  Endpoints --> Sheet
  Repo --> Map
  MapFiles --> Map
  Map -->|"tap a stop"| Sheet
```

The dotted live-stop edge is enabled only with `LIVE_CATALOGUES=1`. Without it,
the service uses the bundled stop catalogue.

### One arrival request

If Redis still holds this stop, the request returns that snapshot and does not
call the feed. If the key is missing, the request fetches once and stores the
result before answering.

The page also opens an SSE stream. That stream receives the snapshot from this
click. Nothing fetches again until a later click finds the key gone.

```mermaid
sequenceDiagram
  autonumber
  participant Page as Next.js page
  participant API as Rust API
  participant Store as Redis
  participant Feed as Official feed

  Note over Page: loads stops.json and map assets
  Page->>API: GET /stops/{id}/arrivals
  API->>Store: read snapshot
  alt snapshot exists
    Store-->>API: stored snapshot
  else snapshot missing
    API->>Feed: request current arrivals
    Feed-->>API: feed rows
    API->>Store: write snapshot TTL 60s
  end
  API-->>Page: JSON snapshot
```

## ETA flow

```mermaid
flowchart TD
  Client[Client stop sheet] -->|GET /stops/:id/arrivals| API[Arrivals handler]
  API -->|snapshot in Redis| OK[200 + JSON]
  API -->|no snapshot| INFLIGHT{in-flight singleflight}
  INFLIGHT -->|already running| WAIT[await leader result]
  INFLIGHT -->|new| FETCH[fetch_arrivals]
  FETCH --> REDIS[SET arrivals:id EX 60]
  REDIS --> OK
  WAIT --> OK
  FETCH -->|upstream failed| GONE[404 + snapshot is gone]
```

## Map clustering

- Stops are clustered by MapLibre with `clusterRadius: 56`.
- Clusters render up to zoom 17 (`clusterMaxZoom`); individual pins render from zoom 17.
- Full stop icons render from zoom 19 (`pinZoom`).
