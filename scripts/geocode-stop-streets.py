#!/usr/bin/env python3
"""Fill stop-name overrides from each stop's coordinates.

Only stops whose Chinese name contains an English word are looked up. The
manual minibus:20013745 patch is left as written. Results are cached so a
rerun does not repeat requests.
"""

import json
import re
import ssl
import time
import urllib.parse
import urllib.request
from pathlib import Path

import yaml

ROOT = Path(__file__).resolve().parents[1]
DATA_DIR = ROOT / "server" / "data"
CACHE = ROOT / ".cache" / "street-geocode.json"
UA = "realtime-hk-traffic/0.1 (stop name correction; local)"
KEEP = {"minibus:20013745"}
BILINGUAL = re.compile(r"^(.*[\u3400-\u9fff][^\u3400-\u9fffA-Za-z]*?)\s+([A-Za-z].*)$")


def context():
    for bundle in ("/etc/ssl/cert.pem", "/etc/ssl/certs/ca-certificates.crt"):
        if Path(bundle).exists():
            return ssl.create_default_context(cafile=bundle)
    return ssl.create_default_context()


CTX = context()


def reverse(lat, lon, language):
    query = urllib.parse.urlencode(
        {
            "format": "jsonv2",
            "lat": f"{lat:.6f}",
            "lon": f"{lon:.6f}",
            "zoom": "18",
            "accept-language": language,
        }
    )
    request = urllib.request.Request(
        "https://nominatim.openstreetmap.org/reverse?" + query,
        headers={"User-Agent": UA},
    )
    with urllib.request.urlopen(request, timeout=30, context=CTX) as response:
        return json.load(response)


def road(body):
    address = body.get("address") or {}
    return (address.get("road") or address.get("pedestrian") or address.get("footway") or "").strip()


def chinese_half(stop):
    # Bus publishes the two languages separately. Minibus stores one string.
    if stop.get("name_tc"):
        return stop["name_tc"]
    name = (stop.get("name") or "").strip()
    match = BILINGUAL.match(name)
    return match.group(1).strip() if match else name


def needs_street(stop):
    return stop["id"] not in KEEP and bool(re.search(r"[A-Za-z]{2,}", chinese_half(stop)))


def main():
    cache = json.loads(CACHE.read_text()) if CACHE.exists() else {}
    # A previous run stored certificate failures. Those are not streets.
    cache = {key: value for key, value in cache.items() if not value.get("error")}
    stops = []
    for mode in ("minibus", "bus"):
        document = json.loads((DATA_DIR / f"stops-{mode}.json").read_text(encoding="utf-8"))
        stops.extend(document["stops"] if isinstance(document, dict) else document)
    targets = [stop for stop in stops if needs_street(stop)]

    print(f"looking up {len(targets)} stops")
    missing = []
    for index, stop in enumerate(targets, 1):
        key = f"{stop['latitude']:.5f},{stop['longitude']:.5f}"
        if key not in cache:
            try:
                zh = reverse(stop["latitude"], stop["longitude"], "zh-HK")
                time.sleep(1.1)
                en = reverse(stop["latitude"], stop["longitude"], "en")
                time.sleep(1.1)
                cache[key] = {"tc": road(zh), "en": road(en)}
            except Exception as error:  # noqa: BLE001
                print(f"  {stop['id']}: {error}")
                cache[key] = {"tc": "", "en": "", "error": str(error)}
            CACHE.parent.mkdir(parents=True, exist_ok=True)
            CACHE.write_text(json.dumps(cache, ensure_ascii=False, indent=2))
        street = cache[key]
        if not street.get("tc") or not street.get("en"):
            missing.append(stop["id"])
        if index % 20 == 0:
            print(f"  {index}/{len(targets)}")

    print(f"no street: {len(missing)}")
    for mode in ("minibus", "bus"):
        path = ROOT / "web/data" / f"{mode}-overrides.yaml"
        current = (yaml.safe_load(path.read_text(encoding="utf-8")) or {}) if path.exists() else {}
        out = {}
        for stop in stops:
            if stop.get("mode") != mode:
                continue
            if stop["id"] in KEEP and stop["id"] in current:
                out[stop["id"]] = current[stop["id"]]
                continue
            if not needs_street(stop):
                continue
            street = cache.get(f"{stop['latitude']:.5f},{stop['longitude']:.5f}") or {}
            tc = street.get("tc") or ""
            en = street.get("en") or ""
            if not tc or not en:
                continue
            out[stop["id"]] = {"name_tc": tc, "name_en": en}
        header = (
            f"# Street names taken from each stop's coordinates.\n"
            f"# Keys are {mode}:{{id}}. Fields: name_tc, name_en.\n"
            f"# Compiled into web/app/generated/{mode}-overrides.json by web/scripts/build-overrides.mjs.\n\n"
        )
        body = yaml.safe_dump(out, allow_unicode=True, sort_keys=False, width=1000)
        path.write_text(header + body, encoding="utf-8")
        print(f"{path.name}: {len(out)} patches")


if __name__ == "__main__":
    main()
