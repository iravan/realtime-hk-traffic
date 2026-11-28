#!/usr/bin/env python3
"""Write franchised-bus service windows into web/public/service-hours.json.

The route details modal shows one span per bus route. KMB, Citybus and New
Lantao reuse route numbers, so a window is keyed by operator as well as route:
`bus:KMB:1` is not `bus:CTB:1`. The Transport Department headway feed (GTFS
frequencies) is the published first and last departure. A route the feed does
not list is omitted; the page must not invent the mode default for it.

Reads `.cache/pt-headway/{routes,trips,frequencies,calendar,stop_times}.txt`.
A route with no headway band takes its first and last departure from stop times.
Download the files first with `--download`.

Usage:
  python3 scripts/fetch-bus-service-hours.py [--download]
"""

import argparse
import csv
import json
import re
import ssl
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".cache" / "pt-headway"
HOURS = ROOT / "web" / "public" / "service-hours.json"
FEED = "https://static.data.gov.hk/td/pt-headway-en"
# Franchised buses on the bus tab. Feeder, resident and cross-boundary coaches
# share route numbers and would attach the wrong window to a franchised route.
AGENCIES = {"KMB", "LWB", "CTB", "KMB+CTB", "LWB+CTB", "NLB"}
FILES = ("routes.txt", "trips.txt", "frequencies.txt", "calendar.txt", "stop_times.txt")
UA = "realtime-hk-traffic/0.1 (bus service hours)"
WEEKDAYS = ("monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday")


def clock_minutes(value):
    hour, minute = value.split(":")[:2]
    return int(hour) * 60 + int(minute)


def format_clock(minutes):
    minutes %= 1440
    return f"{minutes // 60:02d}:{minutes % 60:02d}"


def windows_for(day_spans):
    """Collapse identical first/last pairs so days that match share one window.

    An end earlier than its start runs past midnight. GTFS writes that end as
    24:00 or later; the page expects the same clock on the next day, so 25:10
    is stored as 01:10.
    """
    grouped = {}
    for day in sorted(day_spans):
        start, end = day_spans[day]
        if end < start:
            continue
        key = (format_clock(start), format_clock(end))
        grouped.setdefault(key, []).append(day)
    windows = [
        {"days": days, "from": start, "to": end}
        for (start, end), days in grouped.items()
    ]
    windows.sort(key=lambda window: (window["from"], window["to"], window["days"]))
    return windows


def route_windows(cache):
    routes = {
        row["route_id"]: row
        for row in csv.DictReader(cache.joinpath("routes.txt").open())
        if row["agency_id"] in AGENCIES
    }
    calendar = {}
    for row in csv.DictReader(cache.joinpath("calendar.txt").open()):
        days = [day for day, name in enumerate(WEEKDAYS, start=1) if row[name] == "1"]
        if days:
            calendar[row["service_id"]] = days
    trip_route = {}
    trip_days = {}
    for row in csv.DictReader(cache.joinpath("trips.txt").open()):
        if row["route_id"] not in routes:
            continue
        days = calendar.get(row["service_id"])
        if not days:
            continue
        trip_route[row["trip_id"]] = row["route_id"]
        trip_days[row["trip_id"]] = days

    # Earliest departure and latest arrival, per operator route and weekday.
    spans = {}
    covered = set()

    def widen(trip_id, start, end):
        route = routes[trip_route[trip_id]]
        key = (route["agency_id"], route["route_short_name"].strip().upper())
        by_day = spans.setdefault(key, {})
        for day in trip_days[trip_id]:
            current = by_day.get(day)
            if current is None:
                by_day[day] = [start, end]
            else:
                current[0] = min(current[0], start)
                current[1] = max(current[1], end)

    for row in csv.DictReader(cache.joinpath("frequencies.txt").open()):
        trip_id = row["trip_id"]
        if trip_id not in trip_route:
            continue
        start = clock_minutes(row["start_time"])
        end = clock_minutes(row["end_time"])
        if end <= start:
            end += 1440
        widen(trip_id, start, end)
        covered.add(trip_id)
    # A timetable trip has no headway band. Its first stop is the departure.
    for row in csv.DictReader(cache.joinpath("stop_times.txt").open()):
        trip_id = row["trip_id"]
        if trip_id in covered or trip_id not in trip_route or row["stop_sequence"] != "1":
            continue
        departed = row["departure_time"] or row["arrival_time"]
        if not departed:
            continue
        departed = clock_minutes(departed)
        widen(trip_id, departed, departed)

    result = {}
    for (agency, name), by_day in spans.items():
        windows = windows_for(by_day)
        if windows:
            result[f"bus:{agency}:{name}"] = windows
    return result


def route_sort_key(key):
    agency, name = key.split(":", 2)[1:]
    chunks = [int(part) if part.isdigit() else part for part in re.split(r"(\d+)", name)]
    return (chunks, agency)


def write_hours(cache, destination):
    document = json.loads(destination.read_text())
    note = document.get("note", "")
    extra = " A franchised bus route is keyed by operator, such as bus:KMB:1. A bus route the headway feed does not list has no entry."
    if "keyed by operator" not in note:
        document["note"] = note.rstrip() + extra
    routes = document.setdefault("routes", {})
    for key in [key for key in routes if key.startswith("bus:")]:
        del routes[key]
    generated = route_windows(cache)
    for key in sorted(generated, key=route_sort_key):
        routes[key] = generated[key]
    destination.write_text(json.dumps(document, indent=2, ensure_ascii=False) + "\n")
    return len(generated)


def download(cache):
    cache.mkdir(parents=True, exist_ok=True)
    context = ssl.create_default_context()
    for name in FILES:
        request = urllib.request.Request(f"{FEED}/{name}", headers={"User-Agent": UA})
        with urllib.request.urlopen(request, context=context, timeout=120) as response:
            cache.joinpath(name).write_bytes(response.read())


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--download", action="store_true", help="refresh the cached GTFS files")
    args = parser.parse_args()
    if args.download or not all((CACHE / name).exists() for name in FILES):
        download(CACHE)
    count = write_hours(CACHE, HOURS)
    print(f"wrote {count} franchised bus routes to {HOURS.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
