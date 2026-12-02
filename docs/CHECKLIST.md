# Frontend

The Next.js page. The build spec is [TECH-STACK.md](TECH-STACK.md). The product is [DESIGN.md](DESIGN.md). Bun installs this app. The page loads a generated per-mode stop file from `web/public` when it starts, and keeps that file in the browser for 24 hours. Service hours, the MTR lines, taxi-stand types, and ferry timetables use that same store. It does not call the API, data.gov.hk, the bus ETA hosts, or the MTR feed for pin locations. There is no sign-in.

The first demo is the map in `web/`. The service list is [server/CHECKLIST.md](server/CHECKLIST.md).

```text
GET /stops?south&west&north&east&modes
    { "stops": [ { "id", "mode", "name", "latitude", "longitude" } ] }

GET /stops/{id}/arrivals
    { "fetched_at", "live", "rows": [ { "route", "destination", "minutes" } ] }
```

`id` is the publisher's id with a mode prefix: `mtr:`, `bus:`, `minibus:`, `ferry:`, or `taxi:`. `modes` is the subset the user has switched on. `minutes` is absent when the feed gives a clock time instead. A taxi stand has no arrivals document.

## App

- [x] One Next.js route, installed with Bun. The map fills the viewport.
- [x] MapLibre loads only in the browser.
- [x] OpenStreetMap raster tiles, with `© OpenStreetMap contributors` on the map.
- [x] The map opens on Hong Kong. It does not pitch or rotate.
- [x] No sign-in control and no account. Bookmarks stay in the browser.
- [x] Privacy notice, terms of use, and data-and-licences pages, linked from the map. Audience measurement waits for consent. The page can be zoomed.

## Stops

- [x] On start, load the active mode's stops from the generated per-mode file.
- [x] On move end, draw the saved stops in the current view. The page does not call a server.
- [x] Draw one stop per saved record, at that record's coordinates. The client does not invent an id or a coordinate.
- [x] Five tabs: MTR, bus, minibus, ferry, taxi. Choosing one shows only that mode.
- [x] On load, ask the device for its location and mark it. The stop opened most recently is opened again and the map moves to it. Otherwise select the nearest stop of the chosen mode. A shared link still wins.
- [x] A locate button asks again, moves the map to that fix, and selects the nearest stop of the chosen mode. A refused fix marks the button.
- [x] Changing the tab opens that tab's last stop and moves the map to it. A tab with no remembered stop selects the nearest stop.
- [x] The selected stop is marked on the map with a halo, and closing the sheet clears it.
- [x] Ids that publish the same coordinate are one point, and their arrivals are merged. Poles at different coordinates stay separate stops.
- [x] Load static service hours from `web/public/service-hours.json`. Outside service hours a stop is grey and does not open. A ferry pier stays coloured and clickable, and its sheet still shows the hours. Star Ferry piers use their own windows.
- [x] A bus or minibus stop served by an overnight route carries `night: true` and stays open and clickable.
- [ ] Red minibuses are not drawn. Taxis are stands, not moving vehicles.
- [ ] A stop that is absent from the response is not drawn. Do not keep points from the previous view.

## Arrivals

- [x] Tapping a stop opens its saved name and mode, then asks the server for that stop's arrivals.
- [x] List rows soonest first. Each row shows the route, the destination, and the minutes or the clock time. A wait of 60 minutes or more is shown as hours and leftover minutes. A wait under one minute says Due (即將到站).
- [x] A ferry sheet lists every sailing from the pier's `timetable` in `stops-ferry.json`, with the first and last session of each day highlighted.
- [x] Every ferry pin shows a board of the pier's `destinations`.
- [x] Show the age from `fetched_at`.
- [x] `live: false` is a timetable. The sheet says the arrival is not live.
- [x] A missing or expired snapshot says the snapshot is gone. The stop stays on the map.
- [x] A taxi stand opens its name and says there is no arrival list.
- [x] An MTR station lists the next train on each line the feed returned, and the line status when that field is present.
- [x] The page does not compute an ETA.

## Checks

- [ ] Panning with bus hidden does not request or draw bus stops.
- [ ] A signed-out visitor, which is every visitor, can open a stop.
- [ ] Two stops with different ids at nearly the same place are both tappable.
- [ ] A stale snapshot stays visible and shows its age.
- [ ] A green minibus stop with `live: false` shows the timetable and the not-live line.
- [ ] A taxi stand does not show a vehicle or a minute count.
