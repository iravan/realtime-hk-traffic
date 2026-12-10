"use client";

import { useEffect, useRef, useState } from "react";
import {
  AttributionControl,
  GeoJSONSource,
  NavigationControl,
  Map as MlMap,
  Marker,
  Popup,
  setWorkerUrl,
  type ExpressionSpecification,
  type FilterSpecification,
  type LngLatLike,
  type MapGeoJSONFeature,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { Modal, StopSheet, type TimetableDestination } from "./stop-sheet";
import { LanguageSelect, localizedDescription, localizedText, useI18n, type Messages } from "./i18n";
import { convertForLocale, toJapanese, toSimplified } from "./opencc";
import { site } from "./site";
import { currentPlatform, type Platform } from "./platform";
import { readBookmarks, writeBookmarks } from "./bookmarks";
import {
  loadTaxiKindImages,
  loadVehicleImages,
  stopDotHighlight,
  stopDotImage,
  stopIconHighlight,
  stopIconImage,
  ferryBoatIconImage,
  ferryBoatSignHighlight,
  lantauBusIconImage,
  lantauBusSignHighlight,
  lightRailIconImage,
  lightRailSignHighlight,
  citybusIconImage,
  citybusIconUrl,
  citybusSignHighlight,
  isCitybus,
  isLantauBus,
  isLightRail,
  isStarFerry,
  modeColor,
  stopIconUrl,
  taxiDotHighlight,
  taxiSignHighlight,
  stopIconPixelRatio,
  taxiDotImage,
  taxiIconImage,
  taxiKinds,
  type Mode,
  type TaxiKind,
} from "./stop-icon";
import { taxiStandInfo, type TaxiLabel } from "./taxi-stand";
import weatherIcons from "../public/weather-icons.json";
import {
  busOperators,
  busRouteSchedule,
  clockAt,
  isScheduleOpen,
  isStopOpen,
  schedulesForStop,
  serviceHoursLabel,
  serviceSpanLabel,
  type ServiceHours,
} from "./service-hours";
import { mtrDestinationColor, mtrStationColor, type StationColor } from "./mtr-station-color";
import { ferryDestinationColor } from "./ferry-destination-color";
import { loadCachedJson } from "./catalogue-cache";
import { linkedStopId, readLastStop, writeLastStop, writeStopLink } from "./stop-link";
import { localizeBilingualName, localizeStopName } from "./stop-name";
import lineTerminalsJson from "./mtr-line-terminals.json";
import minibusOverridesJson from "./generated/minibus-overrides.json";
import busOverridesJson from "./generated/bus-overrides.json";

type NamePatch = { name_tc?: string; name_en?: string };

function readNameOverrides(source: object): Record<string, NamePatch> {
  const patches: Record<string, NamePatch> = {};
  for (const [key, value] of Object.entries(source)) {
    if (key.startsWith("_") || !value || typeof value !== "object") continue;
    patches[key] = value as NamePatch;
  }
  return patches;
}

const nameOverrides = {
  minibus: readNameOverrides(minibusOverridesJson),
  bus: readNameOverrides(busOverridesJson),
};

const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
const modes = ["mtr", "bus", "minibus", "ferry", "taxi", "tram"] as const;

// The category tabs use their own flat vehicle artwork, served from
// `public/icons`. They are plain files, so they need no canvas at render time.
const categoryIcons: Record<Mode, string> = {
  mtr: `${basePath}/icons/mtr.svg`,
  bus: `${basePath}/icons/bus.svg`,
  minibus: `${basePath}/icons/minibus.svg`,
  ferry: `${basePath}/icons/ferry.svg`,
  taxi: `${basePath}/icons/taxi.svg`,
  tram: `${basePath}/icons/tram.svg`,
};

function busOperatorOf(stops: Stop[]): BusOperator | undefined {
  for (const stop of stops) {
    if (stop.id.startsWith("bus:ctb:")) return "ctb";
    if (stop.id.startsWith("bus:kmb:")) return "kmb";
  }
  return undefined;
}

function busOperatorIcon(operator: BusOperator): string {
  return operator === "ctb" ? `${basePath}/icons/citybus.svg` : `${basePath}/icons/bus.svg`;
}

function busOperatorLabel(operator: BusOperator, t: Messages): string {
  return t.routeInfo.operators[operator];
}

const kmbFeedOperators = ["KMB", "LWB", "KMB+CTB", "LWB+CTB"];
const citybusFeedOperators = ["CTB", "KMB+CTB", "LWB+CTB"];

// A shared route number can be two services. Prefix the operator only when the
// windows differ, so a joint route does not repeat the same span.
function busRouteHoursLabel(
  hours: ServiceHours | null,
  route: string,
  t: Messages,
  formatTime: (value: string) => string,
  overnight: (from: string, to: string) => string,
): string | null {
  const spans: { name: string; feed: readonly string[] }[] = [
    { name: t.routeInfo.operators.kmb, feed: kmbFeedOperators },
    { name: t.routeInfo.operators.ctb, feed: citybusFeedOperators },
    { name: t.routeInfo.operators.nlb, feed: ["NLB"] },
  ];
  const labels = spans.flatMap(({ name, feed }) => {
    const schedule = busRouteSchedule(hours, route, feed);
    if (!schedule) return [];
    return [{ name, label: serviceSpanLabel(schedule, formatTime, overnight) }];
  });
  const unique = [...new Set(labels.map((entry) => entry.label))];
  if (unique.length === 0) return null;
  if (unique.length === 1) return unique[0];
  return labels.map((entry) => `${entry.name} ${entry.label}`).join(" · ");
}

// Terminal stations for the line tooltip. The GeoJSON groups both directions
// into one feature, so the direction-specific `from`/`to` tags in OSM are not
// suitable. The values are generated from the MTR CSV by
// server/scripts/build-mtr-catalogue.py.
const lineTerminals: Record<string, { from: string; to: string }> = lineTerminalsJson;

// The home view. A fix from outside Hong Kong must not drag the map away from
// it, so the same centre and zoom open the app and reset it.
const hkCenter: [number, number] = [114.1694, 22.3193];
const hkZoom = 14;
// Counted groups stand in for signs until this zoom. Closer than this, every
// stop in the view is its own pin.
const apiBase =
  process.env.NEXT_PUBLIC_API_BASE ||
  (process.env.NEXT_PUBLIC_BASE_PATH
    ? ""
    : process.env.NODE_ENV === "development"
      ? "http://127.0.0.1:8787"
      : "/api");

const pinZoom = 19;
// Street-level stops start showing as icons one step earlier than the pin
// zoom. MTR stations are sparse enough to read at that scale; other modes
// stay clustered until pinZoom.
const streetZoom = 16;

// Locating only auto-selects a stop it is actually near. A station point sits in
// the middle of a large paid area, so it gets a wider radius; street stops are
// dense enough that anything beyond a short walk is a different place.
const autoselectRadiusMeters: Record<Mode, number> = {
  mtr: 600,
  bus: 300,
  minibus: 300,
  ferry: 500,
  taxi: 400,
  tram: 300,
};

// A feature's `icon` is its mode sign. Out of service a stop drops to its
// muted dot, so it stays visible as a location but stops inviting a tap.
const signImage: ExpressionSpecification = [
  "case",
  ["get", "open"],
  ["get", "icon"],
  ["concat", ["get", "mode"], "-dot-off"],
];
const signSize: ExpressionSpecification = [
  "interpolate",
  ["linear"],
  ["zoom"],
  13,
  0.7,
  15,
  1,
  17,
  1.2,
];
// A sign hangs from its pole while a dot is centred on the stop, so a view of
// signs can still hold grey dots without them floating above their point.
// MTR station blocks are centred on the station; the other modes hang from a
// pole, so their open signs are anchored at the bottom.
const signAnchor: ExpressionSpecification = [
  "case",
  ["all", ["get", "open"], ["!=", ["get", "mode"], "mtr"]],
  "bottom",
  "center",
];
// The selected sign is drawn a touch larger than its neighbours; the outline
// that makes it read as selected is part of the image itself.
const selectedSignSize: ExpressionSpecification = [
  "interpolate",
  ["linear"],
  ["zoom"],
  13,
  0.84,
  15,
  1.18,
  17,
  1.4,
];
const selectedDotSize: ExpressionSpecification = [
  "interpolate",
  ["linear"],
  ["zoom"],
  12,
  1,
  16,
  1.35,
];

type BusOperator = "kmb" | "ctb";
type MinibusRegion = "HKI" | "KLN" | "NT";

type RouteDirection = {
  label: string;
  stops: Stop[];
  serviceHours?: string | null;
  // Bus directions only. A route number can exist on both KMB and Citybus.
  operator?: BusOperator;
  // Minibus directions only. A route number can exist in HKI, KLN, and/or NT.
  region?: MinibusRegion;
};

type Stop = {
  id: string;
  mode: Mode;
  name: string;
  name_tc?: string;
  name_en?: string;
  latitude: number;
  longitude: number;
  routes?: string[];
  regions?: MinibusRegion[];
  route_regions?: Record<string, MinibusRegion>;
  destinations?: string[];
  timetable?: TimetableDestination[];
  night?: boolean;
  taxi?: TaxiKind;
  taxiType?: TaxiLabel;
  taxiHours?: TaxiLabel | null;
};

function viewingMinibusRegions(
  map: MlMap | null,
  stops: Stop[],
  selectedStop: Stop | null,
  routeCode: string,
): Set<MinibusRegion> {
  if (
    selectedStop &&
    selectedStop.mode === "minibus" &&
    (selectedStop.routes ?? []).some((route) => route.trim().toUpperCase() === routeCode)
  ) {
    const exact = selectedStop.route_regions?.[routeCode];
    if (exact) return new Set([exact]);
    if (selectedStop.regions?.length === 1) return new Set(selectedStop.regions);
  }
  if (!map || !stops.length) return new Set();
  const bounds = map.getBounds();
  const inBounds = stops.filter(
    (stop) => stop.mode === "minibus" && bounds.contains([stop.longitude, stop.latitude]),
  );
  const routeRegions = new Set<MinibusRegion>();
  for (const stop of inBounds) {
    if (!(stop.routes ?? []).some((route) => route.trim().toUpperCase() === routeCode)) continue;
    const exact = stop.route_regions?.[routeCode];
    if (exact) {
      routeRegions.add(exact);
    } else {
      for (const region of stop.regions ?? []) routeRegions.add(region);
    }
  }
  if (routeRegions.size) return routeRegions;
  const singleRegionInBounds = new Set<MinibusRegion>();
  const anyRegionInBounds = new Set<MinibusRegion>();
  for (const stop of inBounds) {
    if (stop.regions?.length === 1) singleRegionInBounds.add(stop.regions[0]);
    for (const region of stop.regions ?? []) anyRegionInBounds.add(region);
  }
  if (singleRegionInBounds.size) return singleRegionInBounds;
  if (anyRegionInBounds.size) return anyRegionInBounds;
  const center = map.getCenter();
  const scale = Math.cos((center.lat * Math.PI) / 180);
  let nearest: Stop | null = null;
  let best = Number.POSITIVE_INFINITY;
  for (const stop of stops) {
    if (stop.mode !== "minibus" || !stop.regions?.length) continue;
    const d = Math.hypot((stop.longitude - center.lng) * scale, stop.latitude - center.lat);
    if (d < best) {
      best = d;
      nearest = stop;
    }
  }
  return new Set(nearest?.regions ?? []);
}

type Fix = { latitude: number; longitude: number };

// `error` is only shown after a manual attempt: the initial automatic request
// stays quiet, so a denied permission does not open on a red button.
type LocateState = "idle" | "locating" | "error";

// The header clock has its own one-second tick so the page does not rerender
// the whole map just to roll the minute over.
function BrandClock() {
  const { t } = useI18n();
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);
  const day = new Date().getDay();
  return (
    <span style={{ fontSize: "0.85rem", marginRight: "0.35rem" }}>
      {t.weekdaysShort[day]}
      {now
        ? ` ${t.clock(`${String(now.getHours()).padStart(2, "0")}:${String(now.getMinutes()).padStart(2, "0")}`)}`
        : ""}
    </span>
  );
}

export default function Page() {
  const { locale, t } = useI18n();
  const container = useRef<HTMLDivElement>(null);
  const mapRef = useRef<MlMap | null>(null);
  const clearLineRef = useRef<() => void>(() => {});
  const hideStopNameRef = useRef<() => void>(() => {});
  const hoveredLineRef = useRef<string | null>(null);
  const hoveredStopRef = useRef<string | null>(null);
  const [active, setActive] = useState<Mode>("bus");
  const activeRef = useRef(active);
  activeRef.current = active;
  const localeRef = useRef(locale);
  localeRef.current = locale;
  const fixRef = useRef<Fix | null>(null);
  const selectedRef = useRef<Stop | null>(null);
  const boardRef = useRef<Stop | null>(null);
  const routeMarkerRef = useRef<Marker | null>(null);
  const cataloguesRef = useRef<Partial<Record<Mode, Stop[]>>>({});
  const cataloguePromisesRef = useRef(new Map<Mode, Promise<Stop[]>>());
  const hoursRef = useRef<ServiceHours | null>(null);
  const mtrLinesLoadedRef = useRef(false);
  const mtrLinesLoadingRef = useRef(false);
  const [stops, setStops] = useState<Stop[]>([]);
  const [query, setQuery] = useState("");
  const [appliedQuery, setAppliedQuery] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [routeInfoOpen, setRouteInfoOpen] = useState(false);
  const [hours, setHours] = useState<ServiceHours | null>(null);
  const [stopNameOverrides] = useState(nameOverrides);
  const [routeInfoRoute, setRouteInfoRoute] = useState("");
  const [routeInfoDirections, setRouteInfoDirections] = useState<RouteDirection[] | null>(null);
  const [routeInfoViewingRegions, setRouteInfoViewingRegions] = useState<Set<MinibusRegion>>(() => new Set());
  const [routeInfoTab, setRouteInfoTab] = useState(0);
  const [routeInfoLoading, setRouteInfoLoading] = useState(false);
  const kmbRouteStopCacheRef = useRef<any>(null);
  const ctbRouteListCacheRef = useRef<any>(null);
  const [bookmarkOnly, setBookmarkOnly] = useState(false);
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());
  const [bookmarkedStops, setBookmarkedStops] = useState<Stop[]>([]);
  const filterRef = useRef<StopFilter>({ query: "", bookmarkOnly: false, bookmarks: new Set() });

  useEffect(() => {
    if (!routeInfoOpen) return;
    const route = (routeInfoRoute || appliedQuery).trim();
    if (!route) return;
    const routeCode = route.toUpperCase();
    let cancelled = false;
    setRouteInfoLoading(true);
    setRouteInfoDirections(null);
    // Bus hours come from the headway file. Waiting avoids caching the bus
    // default, or no hours, before that file has loaded.
    if (active === "bus" && !hours) {
      setRouteInfoLoading(true);
      return;
    }
    const cacheKey = `route-details:v28:${active}:${locale}:${route}`;
    const viewingRegions =
      active === "minibus"
        ? viewingMinibusRegions(
            mapRef.current,
            cataloguesRef.current.minibus ?? [],
            selectedRef.current,
            routeCode,
          )
        : new Set<MinibusRegion>();
    setRouteInfoViewingRegions(viewingRegions);
    const orderDirections = (directions: RouteDirection[]) => {
      if (active !== "minibus" || !viewingRegions.size) return directions;
      const inView = directions.filter((dir) => !dir.region || viewingRegions.has(dir.region));
      const outOfView = directions.filter((dir) => dir.region && !viewingRegions.has(dir.region));
      return [...inView, ...outOfView];
    };
    const pickRouteTab = (directions: RouteDirection[]) => {
      const selectedId = selectedRef.current?.id;
      if (selectedId) {
        const hit = directions.findIndex((dir) => dir.stops.some((stop) => stop.id === selectedId));
        if (hit !== -1) return hit;
      }
      if (active === "minibus" && viewingRegions.size) {
        const hit = directions.findIndex((dir) => dir.region && viewingRegions.has(dir.region));
        if (hit !== -1) return hit;
      }
      return 0;
    };
    const busHours = (operators: readonly string[]) => {
      const schedule = busRouteSchedule(hours, routeCode, operators);
      return schedule ? serviceSpanLabel(schedule, t.clock, t.nextDayHours) : null;
    };
    try {
      const cachedRaw = localStorage.getItem(cacheKey);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached.directions && cached.directions.length && Date.now() - cached.savedAt < 24 * 60 * 60 * 1000) {
          const ordered = orderDirections(cached.directions);
          setRouteInfoDirections(ordered);
          setRouteInfoTab(pickRouteTab(ordered));
          setRouteInfoLoading(false);
          return;
        }
        try { localStorage.removeItem(cacheKey); } catch {}
      }
    } catch {}
    (async () => {
      const catalogue = cataloguesRef.current[active] ?? [];
      const byId = new Map(catalogue.map((stop) => [stop.id, stop]));
      const dirs: RouteDirection[] = [];
      if (active === "minibus") {
        // Fetch all regions and route variants — the same route code (e.g. 27A)
        // can exist in multiple regions (HKI and NT) and have special departures.
        const regions: readonly MinibusRegion[] = ["HKI", "KLN", "NT"];
        const regionBodies = await Promise.all(
          regions.map(async (region) => {
            try {
              const body = await fetch(`https://data.etagmb.gov.hk/route/${region}/${encodeURIComponent(routeCode)}`).then((r) => r.json());
              return { region, rows: Array.isArray(body?.data) ? body.data : [] };
            } catch {
              return { region, rows: [] as any[] };
            }
          }),
        );
        const routeEntries = regionBodies.flatMap(({ region, rows }) =>
          rows.flatMap((routeRow: any) =>
            (routeRow.directions ?? []).map((dir: any) => ({ region, routeRow, dir })),
          ),
        );
        const baseLabels = routeEntries.map(({ dir }) =>
          localizedText(
            locale,
            dir.orig_tc && dir.dest_tc ? `${dir.orig_tc} → ${dir.dest_tc}` : null,
            dir.orig_en && dir.dest_en ? `${dir.orig_en} → ${dir.dest_en}` : null,
          ) || routeCode,
        );
        const labelCounts = new Map<string, number>();
        for (const base of baseLabels) {
          labelCounts.set(base, (labelCounts.get(base) ?? 0) + 1);
        }
        const resolved = await Promise.all(
          routeEntries.map(async ({ region, routeRow, dir }, entryIndex) => {
            const routeId = routeRow.route_id;
            const routeSeq = dir.route_seq;
            const baseLabel = baseLabels[entryIndex];
            const desc = localizedDescription(locale, routeRow.description_tc, routeRow.description_en).trim();
            const label =
              (labelCounts.get(baseLabel) ?? 0) > 1 && desc
                ? `${baseLabel} · ${desc}`
                : baseLabel;
            let stops: Stop[] = [];
            try {
              const body = await fetch(`https://data.etagmb.gov.hk/route-stop/${routeId}/${routeSeq}`).then((r) => r.json());
              stops = (body?.data?.route_stops ?? [])
                .slice()
                .sort((a: any, b: any) => (a.stop_seq ?? 0) - (b.stop_seq ?? 0))
                .map((row: any) => {
                const id = `minibus:${row.stop_id}`;
                const fromCatalogue = byId.get(id);
                const override = nameOverrides.minibus[id];
                const nameTc = override?.name_tc ?? row.name_tc;
                const nameEn = override?.name_en ?? row.name_en;
                if (fromCatalogue) {
                  const mergedTc = nameTc || fromCatalogue.name_tc;
                  const mergedEn = nameEn || fromCatalogue.name_en;
                  // Fall back to the catalogue's combined bilingual name when the
                  // route-stop feed omits one language, so localiseStopName can
                  // still split it.
                  const mergedName =
                    mergedTc && mergedEn
                      ? localizedText(locale, mergedTc, mergedEn)
                      : fromCatalogue.name;
                  return {
                    ...fromCatalogue,
                    name: mergedName,
                    name_tc: mergedTc,
                    name_en: mergedEn,
                  };
                }
                return {
                  id,
                  mode: "minibus" as Mode,
                  name: localizedText(locale, nameTc, nameEn),
                  name_tc: nameTc,
                  name_en: nameEn,
                  latitude: 0,
                  longitude: 0,
                };
              });
            } catch {}
            // Derive this direction's service hours from its headway spans.
            let serviceHours: string | null = null;
            const headways = (dir.headways ?? []) as any[];
            if (headways.length) {
              const starts = headways.map((h) => String(h.start_time ?? "").slice(0, 5)).filter(Boolean);
              const ends = headways.map((h) => String(h.end_time ?? "").slice(0, 5)).filter(Boolean);
              if (starts.length && ends.length) {
                const toMinutes = (value: string) => {
                  const [h, m] = value.split(":");
                  return Number(h) * 60 + Number(m);
                };
                const fromRaw = starts.reduce((a, b) => (toMinutes(a) <= toMinutes(b) ? a : b));
                const minStart = toMinutes(fromRaw);
                const toRaw = ends.reduce((a, b) => {
                  const am = toMinutes(a) < minStart ? toMinutes(a) + 1440 : toMinutes(a);
                  const bm = toMinutes(b) < minStart ? toMinutes(b) + 1440 : toMinutes(b);
                  return am >= bm ? a : b;
                });
                // Adjust the chosen end for overnight wrap before formatting.
                const endMinutes = toMinutes(toRaw);
                const adjustedEnd = endMinutes < minStart ? endMinutes + 1440 : endMinutes;
                const from = t.clock(fromRaw);
                const to = t.clock(toRaw);
                serviceHours = adjustedEnd >= 1440 ? t.nextDayHours(from, to) : `${from}–${to}`;
              }
            }
            return stops.length ? { label, stops, serviceHours, region } : null;
          }),
        );
        for (const item of resolved) {
          if (item) dirs.push(item);
        }
      } else if (active === "bus") {
        try {
          if (!kmbRouteStopCacheRef.current) {
            kmbRouteStopCacheRef.current = await loadCachedJson<any>("kmb-route-stop-v1", async () => {
              const response = await fetch("https://data.etabus.gov.hk/v1/transport/kmb/route-stop/");
              if (!response.ok) throw new Error("kmb-route-stop");
              const body = await response.json();
              if (!Array.isArray(body?.data) || body.data.length === 0) throw new Error("kmb-route-stop");
              return body;
            });
          }
          const bulk = kmbRouteStopCacheRef.current;
          const variants = new Map<string, any[]>();
          for (const row of bulk?.data ?? []) {
            if (String(row.route).toUpperCase() !== routeCode) continue;
            const key = `${row.bound}|${row.service_type}`;
            if (!variants.has(key)) variants.set(key, []);
            variants.get(key)!.push(row);
          }
          for (const [key, rows] of variants.entries()) {
            const [bound] = key.split("|");
            const serviceType = key.split("|")[1];
            const direction = bound === "O" ? "outbound" : "inbound";
            let orig = "", dest = "";
            try {
              const detail = await fetch(`https://data.etabus.gov.hk/v1/transport/kmb/route/${encodeURIComponent(routeCode)}/${direction}/${serviceType}`).then((r) => r.json());
              const d = detail?.data;
              orig = localizedText(locale, d?.orig_tc, d?.orig_en);
              dest = localizedText(locale, d?.dest_tc, d?.dest_en);
            } catch {}
            const ordered = rows
              .slice()
              .sort((a, b) => (a.seq ?? 0) - (b.seq ?? 0));
            const stops = ordered
              .map((row) => byId.get(`bus:kmb:${row.stop}`))
              .filter(Boolean) as Stop[];
            if (stops.length) {
              // No mode default: a route the headway feed does not list shows no hours.
              const serviceHours = busHours(kmbFeedOperators);
              dirs.push({ label: orig && dest ? `${orig} → ${dest}` : (bound === "O" ? t.directions.outbound : t.directions.inbound), stops, serviceHours, operator: "kmb" });
            }
          }
        } catch {}
        // Citybus directions
        try {
          if (!ctbRouteListCacheRef.current) {
            ctbRouteListCacheRef.current = await loadCachedJson<any>("ctb-route-list-v1", async () => {
              const response = await fetch("https://rt.data.gov.hk/v2/transport/citybus/route/CTB");
              if (!response.ok) throw new Error("ctb-route-list");
              const body = await response.json();
              if (!Array.isArray(body?.data) || body.data.length === 0) throw new Error("ctb-route-list");
              return body;
            });
          }
          const routeList = ctbRouteListCacheRef.current;
          const meta = (routeList?.data ?? []).find((r: any) => String(r.route).toUpperCase() === routeCode);
          if (meta) {
            const orig = localizedText(locale, meta?.orig_tc, meta?.orig_en);
            const dest = localizedText(locale, meta?.dest_tc, meta?.dest_en);
            for (const direction of ["outbound", "inbound"]) {
              const body = await fetch(`https://rt.data.gov.hk/v2/transport/citybus/route-stop/CTB/${encodeURIComponent(routeCode)}/${direction}`).then((r) => r.json());
              const ordered = body?.data ?? [];
              const stops = ordered
                .map((row: any) => byId.get(`bus:ctb:${row.stop}`))
                .filter(Boolean) as Stop[];
              if (stops.length) {
                const label = direction === "outbound"
                  ? (orig && dest ? `${orig} → ${dest}` : t.directions.outbound)
                  : (orig && dest ? `${dest} → ${orig}` : t.directions.inbound);
                dirs.push({ label, stops, serviceHours: busHours(citybusFeedOperators), operator: "ctb" });
              }
            }
          }
        } catch {}
      }
      if (dirs.length === 0) {
        const needle = route.toLowerCase();
        const matched = catalogue.filter((stop) =>
          (stop.routes ?? []).some((r) => r.trim().toLowerCase() === needle),
        );
        if (matched.length) {
          const schedule = active === "minibus"
            ? (hoursRef.current?.routes?.[`minibus:${routeCode}`] ?? hoursRef.current?.modes?.minibus)
            : null;
          const serviceHours = active === "bus"
            ? busHours(busOperators)
            : schedule?.length ? serviceHoursLabel(schedule, t.clock, t.nextDayHours) : null;
          dirs.push({ label: route, stops: matched, serviceHours, operator: active === "bus" ? busOperatorOf(matched) : undefined });
        }
      }
      // Drop exact-duplicate direction tabs, which KMB service-type variants
      // sometimes repeat. Operator stays in the key so a route number shared by
      // KMB and Citybus keeps both tabs.
      const uniqueDirs: typeof dirs = [];
      const seen = new Set<string>();
      for (const dir of dirs) {
        const key = `${dir.operator ?? ""}\0${dir.region ?? ""}\0${dir.label}`;
        if (seen.has(key)) continue;
        seen.add(key);
        uniqueDirs.push(dir);
      }
      if (cancelled) return;
      const next = uniqueDirs.length ? uniqueDirs : null;
      const ordered = next ? orderDirections(next) : null;
      setRouteInfoDirections(ordered);
      setRouteInfoTab(ordered ? pickRouteTab(ordered) : 0);
      setRouteInfoLoading(false);
      if (next && next.length) {
        try {
          localStorage.setItem(cacheKey, JSON.stringify({ savedAt: Date.now(), directions: next }));
        } catch {}
      } else {
        try { localStorage.removeItem(cacheKey); } catch {}
      }
    })();
    return () => { cancelled = true; };
  }, [routeInfoOpen, routeInfoRoute, appliedQuery, active, locale, hours, t]);

  useEffect(() => {
    setBookmarks(readBookmarks());
  }, []);

  // Resolve bookmark ids to Stop records once their catalogues are loaded.
  // Catalogues load lazily, so retry when a new mode's stops arrive.
  useEffect(() => {
    let cancelled = false;
    const resolve = async () => {
      const modesNeeded = new Set<Mode>();
      for (const id of bookmarks) {
        const mode = id.split(":")[0] as Mode;
        if (modes.includes(mode)) modesNeeded.add(mode);
      }
      await Promise.all([...modesNeeded].map((mode) => loadCatalogue(mode)));
      if (cancelled) return;
      const resolved: Stop[] = [];
      // Show the most recently bookmarked stop first.
      for (const id of [...bookmarks].reverse()) {
        const mode = id.split(":")[0] as Mode;
        const catalogue = cataloguesRef.current[mode] ?? [];
        const stop = catalogue.find((item) => item.id === id);
        if (stop) resolved.push(stop);
      }
      setBookmarkedStops(resolved);
    };
    void resolve();
    return () => {
      cancelled = true;
    };
  }, [bookmarks, stops]);
  const [selected, setSelected] = useState<Stop | null>(null);
  const [board, setBoard] = useState<Stop | null>(null);
  const [zoomLevel, setZoomLevel] = useState(0);
  const [raining, setRaining] = useState(false);
  const [temperature, setTemperature] = useState<number | null>(null);
  const [weatherIcon, setWeatherIcon] = useState<number | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  // The rain overlay follows the weather feed by default; the menu switch
  // turns the rendering of it off (persisted), without changing the weather
  // icon/temperature that report the same conditions.
  const [rainLayerEnabled, setRainLayerEnabled] = useState(true);
  const [canNativeShare, setCanNativeShare] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [linkCopied, setLinkCopied] = useState(false);
  const menuCloseRef = useRef<HTMLButtonElement>(null);
  // Restore the rain-layer choice saved from the menu (default: shown).
  useEffect(() => {
    try {
      setRainLayerEnabled(localStorage.getItem("hk-traffic.rain-layer") !== "off");
    } catch {}
    setCanNativeShare(typeof navigator !== "undefined" && "share" in navigator);
  }, []);

  // The sliding menu closes on Escape and takes focus to its close button.
  useEffect(() => {
    if (!menuOpen) return;
    menuCloseRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  function toggleRainLayer() {
    setRainLayerEnabled((on) => {
      const next = !on;
      try {
        localStorage.setItem("hk-traffic.rain-layer", next ? "on" : "off");
      } catch {}
      return next;
    });
  }

  // Sharing the app itself (the menu's share section). Japanese readers get
  // the /ja/ landing URL so the link opens in Japanese for them too.
  const shareUrl = locale === "ja" ? `${site}/ja/` : `${site}/`;
  const shareMessage = `${t.shareText} ${shareUrl}`;
  const shareLinks = {
    whatsapp: `https://wa.me/?text=${encodeURIComponent(shareMessage)}`,
    facebook: `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`,
    x: `https://twitter.com/intent/tweet?text=${encodeURIComponent(t.shareText)}&url=${encodeURIComponent(shareUrl)}`,
    threads: `https://www.threads.net/intent/post?text=${encodeURIComponent(shareMessage)}`,
    line: `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(shareUrl)}`,
    sms: `sms:?&body=${encodeURIComponent(shareMessage)}`,
  };

  function copyShareText() {
    void navigator.clipboard
      ?.writeText(shareMessage)
      .then(() => {
        setLinkCopied(true);
        setTimeout(() => setLinkCopied(false), 2000);
      })
      .catch(() => {});
  }

  function shareNatively() {
    void navigator
      .share?.({ title: document.title, text: t.shareText, url: shareUrl })
      .catch(() => {});
  }

  // Instagram has no web share intent: copy the message, then open it so the
  // reader can paste it into a post or story (see t.shareHint).
  function shareToInstagram() {
    copyShareText();
    window.open("https://www.instagram.com/", "_blank", "noopener,noreferrer");
    setShareOpen(false);
  }

  const [locateState, setLocateState] = useState<LocateState>("idle");
  // Set only when a manual locate fails: the platform decides which device steps
  // show, and the reason decides the intro.
  const [locateHelp, setLocateHelp] = useState<{ platform: Platform; denied: boolean } | null>(null);
  // Null until mount so the static prerender and the first client render agree
  // on what time it is.
  const [now, setNow] = useState<Date | null>(null);
  const pendingFocusRef = useRef<Stop | null>(null);
  const focusPadRef = useRef(false);
  const focusPendingRef = useRef<(map: MlMap) => void>(() => {});
  const showStopRef = useRef<(stop: Stop, focus?: boolean) => void>(() => {});
  const linkedStopRef = useRef<string | null>(null);
  const holdSharedViewRef = useRef(false);
  const linkSeenRef = useRef(false);
  if (!linkSeenRef.current && typeof window !== "undefined") {
    linkSeenRef.current = true;
    linkedStopRef.current = linkedStopId() ?? readLastStop();
    holdSharedViewRef.current = linkedStopRef.current !== null;
  }
  focusPendingRef.current = (map) => {
    const stop = pendingFocusRef.current;
    // The style reports loaded before the stop icons exist. Flying then draws
    // the sign mid-zoom, and MapLibre keeps the clipped image.
    if (!stop || !map.getLayer("stops")) return;
    pendingFocusRef.current = null;
    focusPadRef.current = true;
    map.easeTo({
      center: [stop.longitude, stop.latitude],
      zoom: Math.max(map.getZoom(), 16),
      padding: focusPadding(),
    });
  };
  showStopRef.current = (stop, focus = false) => {
    // A greyed (out-of-service) stop now opens the details sheet too, instead of
    // only showing its route board.
    // The map reads these refs while drawing. State updates land on the next
    // render, so a tab change would otherwise highlight the previous mode.
    selectedRef.current = stop;
    boardRef.current = stop;
    setBoard(stop);
    setSelected(stop);
    const drawn = mapRef.current;
    if (drawn?.isStyleLoaded()) refreshSelection(drawn);
    writeLastStop(stop.id);
    writeStopLink(stop.id);
    if (!focus) return;
    pendingFocusRef.current = stop;
    const map = mapRef.current;
    if (map) focusPendingRef.current(map);
  };
  const clearFocusPadding = () => {
    if (!focusPadRef.current) return;
    focusPadRef.current = false;
    const map = mapRef.current;
    if (!map?.getLayer("stops")) return;
    map.easeTo({ padding: { top: 0, bottom: 0, left: 0, right: 0 }, duration: 0 });
  };

  useEffect(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register(`${basePath}/sw.js`, { scope: `${basePath}/` }).catch(() => {});
    }
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  useEffect(() => {
    const node = container.current;
    if (!node || mapRef.current) return;
    setWorkerUrl(`${basePath}/maplibre-gl-worker.mjs`);
    const map = new MlMap({
      container: node,
      center: hkCenter,
      zoom: hkZoom,
      // Keep the view inside Hong Kong: the basemap is only useful here, and
      // panning out would just show an empty world.
      maxBounds: [
        [113.75, 22.1],
        [114.55, 22.6],
      ],
      renderWorldCopies: false,
      attributionControl: false,
      locale: {
        "Map.Title": t.mapUi.map,
        "NavigationControl.ZoomIn": t.mapUi.zoomIn,
        "NavigationControl.ZoomOut": t.mapUi.zoomOut,
        "AttributionControl.ToggleAttribution": t.mapUi.attribution,
      },
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
      maxTileCacheSize: 256,
      style: "https://tiles.openfreemap.org/styles/liberty",
    });
    map.addControl(new AttributionControl({ compact: false }), "bottom-left");
    map.addControl(new NavigationControl({ showCompass: false, showZoom: true }), "bottom-left");
    map.on("load", async () => {
      await loadVehicleImages(basePath);
      await loadTaxiKindImages(basePath);
      for (const mode of modes) {
        if (!map.hasImage(mode)) map.addImage(mode, stopIconImage(mode), { pixelRatio: stopIconPixelRatio });
        if (!map.hasImage(`${mode}-dot`)) map.addImage(`${mode}-dot`, stopDotImage(mode), { pixelRatio: stopIconPixelRatio });
        if (!map.hasImage(`${mode}-dot-off`)) map.addImage(`${mode}-dot-off`, stopDotImage(mode, true), {
          pixelRatio: stopIconPixelRatio,
        });
      }
      if (!map.hasImage("ferry-boat")) map.addImage("ferry-boat", ferryBoatIconImage(), { pixelRatio: stopIconPixelRatio });
      if (!map.hasImage("ferry-boat-dot")) map.addImage("ferry-boat-dot", stopDotImage("ferry", false, "#0c6e8a"), {
        pixelRatio: stopIconPixelRatio,
      });
      if (!map.hasImage("citybus")) map.addImage("citybus", citybusIconImage(), { pixelRatio: stopIconPixelRatio });
      if (!map.hasImage("citybus-dot")) map.addImage("citybus-dot", stopDotImage("bus", false, "#FACC15"), {
        pixelRatio: stopIconPixelRatio,
      });
      if (!map.hasImage("lantau-bus")) map.addImage("lantau-bus", lantauBusIconImage(), { pixelRatio: stopIconPixelRatio });
      if (!map.hasImage("bus-stop")) map.addImage("bus-stop", stopIconImage("bus"), { pixelRatio: stopIconPixelRatio });
      if (!map.hasImage("bus-stop-dot")) map.addImage("bus-stop-dot", stopDotImage("bus"), { pixelRatio: stopIconPixelRatio });
       if (!map.hasImage("light-rail")) map.addImage("light-rail", lightRailIconImage(), { pixelRatio: stopIconPixelRatio });
      for (const kind of taxiKinds) {
        if (!map.hasImage(`taxi-${kind}`)) map.addImage(`taxi-${kind}`, taxiIconImage(kind), { pixelRatio: stopIconPixelRatio });
        if (!map.hasImage(`taxi-${kind}-dot`)) map.addImage(`taxi-${kind}-dot`, taxiDotImage(kind), {
          pixelRatio: stopIconPixelRatio,
        });
      }
      // MTR line geometry from OpenStreetMap (ODbL), generated by
      // server/scripts/fetch-mtr-lines.py. The casing separates the lines from
      // the basemap; the lane offsets keep shared corridors readable instead
      // of letting one colour paint over another. The source starts empty and
      // is fetched only when the MTR tab is first opened.
      const lineLane = (): ExpressionSpecification => [
        "match",
        ["get", "ref"],
        "TWL", -3,
        "AEL", 3,
        "TKL", 3,
        "TML", 3,
        "KTL", 0,
        "ISL", 0,
        "TCL", 0,
        "EAL", 0,
        "SIL", 0,
        "DRL", 0,
        0,
      ];
      const lineOffset = (): ExpressionSpecification => [
        "interpolate",
        ["linear"],
        ["zoom"],
        10, ["*", lineLane(), 1.5],
        14, ["*", lineLane(), 2.5],
        17, ["*", lineLane(), 3.5],
      ];

      map.addSource("mtr-lines", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "mtr-lines-casing",
        type: "line",
        source: "mtr-lines",
        filter: ["==", ["get", "kind"], "line"],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#fbf7f0",
          "line-opacity": 0.95,
          "line-offset": lineOffset(),
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 4, 14, 7, 17, 10],
        },
      });
      map.addLayer({
        id: "mtr-lines",
        type: "line",
        source: "mtr-lines",
        filter: ["==", ["get", "kind"], "line"],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": ["coalesce", ["get", "colour"], "#11254a"],
          "line-opacity": 1,
          "line-offset": lineOffset(),
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 2, 14, 4.5, 17, 7],
        },
      });
      map.addSource("me", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "me",
        type: "circle",
        source: "me",
        paint: {
          "circle-radius": 7,
          "circle-color": "#3d4c8f",
          "circle-stroke-width": 2.5,
          "circle-stroke-color": "#fbf7f0",
        },
      });
      if (fixRef.current) {
        placeMe(map, fixRef.current);
        map.easeTo({
          center: [fixRef.current.longitude, fixRef.current.latitude],
          zoom: Math.max(map.getZoom(), 16),
        });
      }
      map.addSource("stops", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
        cluster: true,
        clusterRadius: 56,
        clusterMaxZoom: 16,
      });
      map.addLayer({
        id: "clusters",
        type: "circle",
        source: "stops",
        filter: ["has", "point_count"],
        maxzoom: pinZoom,
        paint: {
          "circle-color": modeColor[activeRef.current],
          "circle-radius": ["step", ["get", "point_count"], 18, 10, 22, 50, 28, 200, 34],
          "circle-stroke-width": 2,
          "circle-stroke-color": "#fbf7f0",
        },
      });
      map.addLayer({
        id: "cluster-count",
        type: "symbol",
        source: "stops",
        filter: ["has", "point_count"],
        maxzoom: pinZoom,
        layout: {
          "text-field": ["get", "point_count_abbreviated"],
          "text-font": ["Noto Sans Regular"],
          "text-size": 13,
          "text-allow-overlap": true,
        },
        paint: { "text-color": "#fbf7f0" },
      });
      // A stop that sits alone is still a count of one until the pin zoom.
      map.addLayer({
        id: "stop-singles",
        type: "circle",
        source: "stops",
        // An unclustered MTR station is already its logo from street zoom, so
        // the "1" circle stops there. Every other mode keeps the count until
        // the pin zoom, which is when its sign takes over.
        filter: [
          "all",
          ["!", ["has", "point_count"]],
          ["any", ["!=", ["get", "mode"], "mtr"], ["<", ["zoom"], streetZoom]],
        ],
        minzoom: 14,
        maxzoom: pinZoom,
        paint: {
          "circle-color": modeColor[activeRef.current],
          "circle-radius": 16,
          "circle-stroke-width": 2,
          "circle-stroke-color": "#fbf7f0",
        },
      });
      map.addLayer({
        id: "stop-single-count",
        type: "symbol",
        source: "stops",
        filter: [
          "all",
          ["!", ["has", "point_count"]],
          ["any", ["!=", ["get", "mode"], "mtr"], ["<", ["zoom"], streetZoom]],
        ],
        minzoom: 17,
        maxzoom: pinZoom,
        layout: {
          "text-field": "1",
          "text-font": ["Noto Sans Regular"],
          "text-size": 13,
          "text-allow-overlap": true,
        },
        paint: { "text-color": "#fbf7f0" },
      });
      map.addLayer({
        id: "stops",
        type: "symbol",
        source: "stops",
        // MTR logos start at street level. Other modes stay counts until the
        // pin zoom, so a dense bus view does not turn into overlapping signs.
        filter: [
          "all",
          ["!", ["has", "point_count"]],
          ["any", ["==", ["get", "mode"], "mtr"], [">=", ["zoom"], pinZoom]],
        ],
        minzoom: streetZoom,
        layout: {
          "icon-image": signImage,
          "icon-anchor": signAnchor,
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "icon-size": signSize,
        },
      });


      // Hover highlight for an MTR station block. It sits above the line
      // layers and below the selected-station highlight.
      map.addSource("stops-hover", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "stops-hover",
        type: "symbol",
        source: "stops-hover",
        minzoom: pinZoom,
        layout: {
          "icon-image": ["get", "image"],
          "icon-anchor": "center",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "icon-size": selectedSignSize,
        },
      });
      // Added after every other layer so the selection paints on top: the
      // picked sign is never hidden behind a neighbour or the location dot.
      map.addSource("selection", {
        type: "geojson",
        data: { type: "FeatureCollection", features: [] },
      });
      map.addLayer({
        id: "selection",
        type: "symbol",
        source: "selection",
        minzoom: pinZoom,
        layout: {
          "icon-image": ["get", "image"],
          "icon-anchor": "bottom",
          "icon-allow-overlap": true,
          "icon-ignore-placement": true,
          "icon-size": selectedSignSize,
        },
      });

      // Hover/tap highlight layers. They read the same GeoJSON source as the
      // base lines, and their filter selects one `ref` at a time. Added after
      // the selection layer, so the highlighted route paints above every other
      // line and stop sign.
      map.addLayer({
        id: "mtr-lines-hover-casing",
        type: "line",
        source: "mtr-lines",
        filter: ["==", ["get", "kind"], "line-none"],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": "#fbf7f0",
          "line-opacity": 1,
          "line-offset": lineOffset(),
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 7, 14, 12, 17, 16],
        },
      });
      map.addLayer({
        id: "mtr-lines-hover",
        type: "line",
        source: "mtr-lines",
        filter: ["==", ["get", "kind"], "line-none"],
        layout: { "line-join": "round", "line-cap": "round" },
        paint: {
          "line-color": ["coalesce", ["get", "colour"], "#11254a"],
          "line-opacity": 1,
          "line-offset": lineOffset(),
          "line-width": ["interpolate", ["linear"], ["zoom"], 10, 5, 14, 8.5, 17, 11.5],
        },
      });
      // Hover on desktop and tap on mobile. The hit box is wider than the
      // painted line so a finger can select it, and a stop under the pointer
      // wins over a line running beneath the station sign.
      const linePopup = new Popup({
        className: "line-popup",
        closeButton: false,
        closeOnClick: false,
        offset: 14,
        maxWidth: "420px",
      });

      // The station name follows the pointer on desktop and a tap on a phone,
      // so a sign can be read without opening its sheet. A tap pins the name
      // until the map moves, the tab changes, or another spot is picked.
      const stopPopup = new Popup({
        className: "stop-popup",
        closeButton: false,
        closeOnClick: false,
        offset: 30,
        maxWidth: "260px",
      });
      let stopNamePinned = false;

      const showStopName = (stop: Stop) => {
        const node = document.createElement("div");
        node.className = "stop-name";
        node.textContent = localizeStopName(
          stop.name,
          stop.mode,
          localeRef.current,
          stop.name_tc,
          stop.name_en,
        );
        stopPopup.setDOMContent(node).setLngLat([stop.longitude, stop.latitude]);
        if (!stopPopup.isOpen()) stopPopup.addTo(map);
        const station = mtrStationColor(stop.id);
        const popup = stopPopup.getElement();
        if (!popup) return;
        popup.classList.remove("taxi-type");
        popup.classList.toggle("station-badge-chh", station?.badge === "station-badge-chh");
        if (station && !station.badge) {
          popup.style.setProperty("--stop-bg", station.color);
          popup.style.setProperty("--stop-fg", station.font);
        } else {
          popup.style.removeProperty("--stop-bg");
          popup.style.removeProperty("--stop-fg");
        }
      };

      const hideStopName = () => {
        stopNamePinned = false;
        if (stopPopup.isOpen()) stopPopup.remove();
      };
      hideStopNameRef.current = hideStopName;

      const lineTooltip = (feature: MapGeoJSONFeature) => {
        const properties = feature.properties ?? {};
        const ref = typeof properties.ref === "string" ? properties.ref : "";
        const terminals = lineTerminals[ref];
        const node = document.createElement("div");
        node.className = "line-tooltip";

        const swatch = document.createElement("span");
        swatch.className = "line-swatch";
        swatch.style.backgroundColor =
          typeof properties.colour === "string" ? properties.colour : "#11254a";
        node.appendChild(swatch);

        const text = document.createElement("div");
        const name = document.createElement("div");
        name.className = "line-tooltip-name";
        const rawName =
          (typeof properties.name === "string" && properties.name) ||
          (typeof properties["name:en"] === "string" && properties["name:en"]) ||
          ref;
        const enName =
          (typeof properties["name:en"] === "string" && properties["name:en"]) || rawName;
        // Drop parenthetical qualifiers such as "(Southbound)" or
        // "(Admiralty → South Horizons)" so only the line name remains.
        const stripParens = (value: string) => value.replace(/\s*\([^)]*\)/g, "").trim();
        if (localeRef.current === "en") {
          name.textContent = stripParens(enName).replace(/^MTR\s+/, "");
        } else {
          const zh = stripParens(rawName)
            .replace(/[A-Za-z][A-Za-z0-9 .,:()\-/\u2192]*/g, "")
            .replace(/\s{2,}/g, " ")
            .trim()
            .replace(/^港鐵/, "");
          const label = zh || stripParens(rawName).replace(/^港鐵/, "");
          name.textContent = convertForLocale(label, localeRef.current);
        }
        text.appendChild(name);

        if (terminals) {
          const ends = document.createElement("div");
          ends.className = "line-tooltip-terminals";
          const locale = localeRef.current;
          const chip = (label: string) => {
            const node = document.createElement("span");
            const color = mtrDestinationColor(label);
            node.className = color?.badge ? `station-chip ${color.badge}` : "station-chip";
            node.textContent = localizeBilingualName(label, locale);
            if (color && !color.badge) {
              node.style.background = color.color;
              node.style.color = color.font;
            }
            return node;
          };
          const appendEnd = (value: string) => {
            value.split(" / ").forEach((part, index) => {
              if (index > 0) {
                const or = document.createElement("span");
                or.textContent = "/";
                ends.appendChild(or);
              }
              ends.appendChild(chip(part.trim()));
            });
          };
          appendEnd(terminals.from);
          const arrow = document.createElement("span");
          arrow.textContent = "↔";
          ends.appendChild(arrow);
          appendEnd(terminals.to);
          text.appendChild(ends);
        }

        node.appendChild(text);
        return node;
      };

      const clearLine = () => {
        if (hoveredLineRef.current === null && !linePopup.isOpen()) return;
        hoveredLineRef.current = null;
        const hidden: FilterSpecification = [
          "==",
          ["get", "kind"],
          "line-none",
        ];
        for (const id of ["mtr-lines-hover-casing", "mtr-lines-hover"]) {
          if (map.getLayer(id)) map.setFilter(id, hidden);
        }
        linePopup.remove();
      };

      const clearHoveredStop = () => {
        if (hoveredStopRef.current === null) return;
        hoveredStopRef.current = null;
        const source = map.getSource("stops-hover");
        if (source && source.type === "geojson") {
          (source as GeoJSONSource).setData({
            type: "FeatureCollection",
            features: [],
          });
        }
        // A name pinned by a tap outlives the pointer leaving the sign.
        if (!stopNamePinned) hideStopName();
      };

      const clearHoveredLine = () => {
        clearLine();
        clearHoveredStop();
      };
      clearLineRef.current = clearHoveredLine;

      const showHoveredLine = (
        feature: MapGeoJSONFeature,
        lngLat: LngLatLike,
      ) => {
        const ref =
          typeof feature.properties?.ref === "string"
            ? feature.properties.ref
            : null;
        if (!ref) return;
        if (hoveredLineRef.current !== ref) {
          hoveredLineRef.current = ref;
          const hover: FilterSpecification = ["==", ["get", "ref"], ref];
          for (const id of ["mtr-lines-hover-casing", "mtr-lines-hover"]) {
            if (map.getLayer(id)) map.setFilter(id, hover);
          }
          linePopup.setDOMContent(lineTooltip(feature));
        }
        linePopup.setLngLat(lngLat);
        if (!linePopup.isOpen()) linePopup.addTo(map);
      };

      const showTaxiType = (stop: Stop) => {
        const label = stop.taxiType;
        const text = label
          ? localizedDescription(localeRef.current, label.tc, label.en)
          : localizeStopName(
              stop.name,
              stop.mode,
              localeRef.current,
              stop.name_tc,
              stop.name_en,
            );
        const node = document.createElement("div");
        node.className = "stop-name";
        node.textContent = text;
        stopPopup.setDOMContent(node).setLngLat([stop.longitude, stop.latitude]);
        if (!stopPopup.isOpen()) stopPopup.addTo(map);
        const popup = stopPopup.getElement();
        if (!popup) return;
        popup.classList.remove("station-badge-chh");
        popup.classList.add("taxi-type");
        popup.style.removeProperty("--stop-bg");
        popup.style.removeProperty("--stop-fg");
      };

      const showHoveredStop = (feature: MapGeoJSONFeature) => {
        const id = feature.properties?.id;
        if (typeof id !== "string") return;
        const stop = stopsRef.current.find((item) => item.id === id);
        if (!stop) return;
        if (stop.mode === "taxi") {
          if (hoveredStopRef.current === stop.id) return;
          hoveredStopRef.current = stop.id;
          showTaxiType(stop);
          return;
        }
        if (stop.mode !== "mtr") return;
        if (hoveredStopRef.current === stop.id) return;
        hoveredStopRef.current = stop.id;
        const open = feature.properties?.open === true;
        const source = map.getSource("stops-hover");
        if (source && source.type === "geojson") {
          const hover: GeoJSON.Feature<GeoJSON.Point> = {
            type: "Feature",
            properties: {
              image: selectionImage(map, stop, !open),
            },
            geometry: {
              type: "Point",
              coordinates: [stop.longitude, stop.latitude],
            },
          };
          (source as GeoJSONSource).setData({
            type: "FeatureCollection",
            features: [hover],
          });
        }
        map.setLayoutProperty(
          "stops-hover",
          "icon-size",
          open ? selectedSignSize : selectedDotSize,
        );
        showStopName(stop);
      };

      const overStops = (point: { x: number; y: number }) =>
        map.queryRenderedFeatures([point.x, point.y], {
          layers: ["stops", "clusters", "cluster-count", "stop-singles", "stop-single-count"],
        }).length > 0;

      const lineAt = (point: { x: number; y: number }) => {
        // A station block sits above the lines: if the pointer is on the
        // block, the station wins over a line passing underneath.
        if (overStops(point)) {
          return null;
        }
        // Wider than the painted line, so a finger hits it and so a lane
        // shifted by `lineOffset` stays inside the query box.
        const box: [[number, number], [number, number]] = [
          [point.x - 12, point.y - 12],
          [point.x + 12, point.y + 12],
        ];
        return map.queryRenderedFeatures(box, { layers: ["mtr-lines"] })[0] ?? null;
      };

      map.on("mousemove", (event) => {
        if (overStops(event.point)) {
          clearLine();
          return;
        }
        const feature = lineAt(event.point);
        if (!feature) {
          clearLine();
          return;
        }
        map.getCanvas().style.cursor = "pointer";
        showHoveredLine(feature, event.lngLat);
      });
      map.on("click", (event) => {
        // A tap on the open map drops a pinned station name.
        if (!overStops(event.point)) {
          hideStopName();
        }
        const feature = lineAt(event.point);
        if (feature) {
          showHoveredLine(feature, event.lngLat);
        } else {
          clearHoveredLine();
        }
      });
      map.on("mouseout", clearHoveredLine);
      map.on("movestart", () => {
        hideStopName();
        clearHoveredLine();
      });

      map.on("mousemove", "stops", (event) => {
        const feature = event.features?.[0];
        if (feature) showHoveredStop(feature);
      });
      map.on("mouseleave", "stops", clearHoveredStop);

      map.on("click", "stops", (event) => {
        clearLineRef.current();
        // An open stop opens the details sheet; a closed (grey) stop only shows
        // its route board. Prefer an open stop when pins overlap.
        const open = event.features?.find((item) => item.properties?.open === true);
        const closed = event.features?.find((item) => item.properties?.open === false);
        const feature = open ?? closed;
        const id = feature?.properties?.id;
        if (typeof id !== "string") return;
        const match = stopsRef.current.find((stop) => stop.id === id);
        if (!match) return;
        if (match.mode === "mtr") {
          stopNamePinned = true;
          showStopName(match);
        } else {
          hideStopName();
        }
        showStopRef.current(match);
      });
      map.on("mouseenter", "stops", (event) => {
        map.getCanvas().style.cursor = event.features?.length ? "pointer" : "";
      });
      map.on("mouseleave", "stops", () => {
        map.getCanvas().style.cursor = "";
      });
      const zoomToCluster = (event: { features?: MapGeoJSONFeature[] }) => {
        const feature = event.features?.[0];
        const clusterId = Number(feature?.properties?.cluster_id);
        const source = map.getSource("stops");
        if (
          !Number.isFinite(clusterId) ||
          !feature ||
          feature.geometry.type !== "Point" ||
          !source ||
          source.type !== "geojson"
        ) {
          return;
        }
        const center = feature.geometry.coordinates as [number, number];
        void (source as GeoJSONSource).getClusterExpansionZoom(clusterId).then((zoom: number) => {
          map.easeTo({ center, zoom: Math.max(zoom, pinZoom) });
        });
      };
      const zoomToPin = (event: { features?: MapGeoJSONFeature[] }) => {
        const feature = event.features?.[0];
        if (!feature || feature.geometry.type !== "Point") return;
        map.easeTo({
          center: feature.geometry.coordinates as [number, number],
          zoom: pinZoom,
        });
      };
      map.on("click", "clusters", zoomToCluster);
      map.on("click", "cluster-count", zoomToCluster);
      map.on("click", "stop-singles", zoomToPin);
      map.on("click", "stop-single-count", zoomToPin);
      for (const layer of ["clusters", "cluster-count", "stop-singles", "stop-single-count"]) {
        map.on("mouseenter", layer, () => {
          map.getCanvas().style.cursor = "pointer";
        });
        map.on("mouseleave", layer, () => {
          map.getCanvas().style.cursor = "";
        });
      }
      // Stations must paint above the line layers, so their square hit areas
      // win over a line passing underneath.
      map.moveLayer("clusters");
      map.moveLayer("cluster-count");
      map.moveLayer("stop-singles");
      map.moveLayer("stop-single-count");
      map.moveLayer("stops");
      map.moveLayer("stops-hover");
      map.moveLayer("selection");
      drawStops(map);
      focusPendingRef.current(map);
    });
    map.on("moveend", () => {
      const mode = activeRef.current;
      const catalogue = cataloguesRef.current[mode];
      if (!catalogue) return;
      setStops(stopsInView(map, catalogue, mode, filterRef.current));
    });
    mapRef.current = map;
    const updateZoom = () => setZoomLevel(map.getZoom());
    updateZoom();
    map.on("zoomend", updateZoom);
    return () => {
      map.off("zoomend", updateZoom);
      map.remove();
      mapRef.current = null;
    };
  }, []);

  const stopsRef = useRef<Stop[]>([]);
  stopsRef.current = stops;
  filterRef.current = { query: appliedQuery, bookmarkOnly, bookmarks };

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.isStyleLoaded()) return;
    drawStops(map);
  }, [appliedQuery, bookmarkOnly, bookmarks]);

  function toggleBookmark(id: string) {
    const next = new Set(bookmarks);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    // With nothing saved the bookmark button is hidden, so the filter must not
    // stay on, or the map would show no stops and offer no way out.
    if (next.size === 0) setBookmarkOnly(false);
    setBookmarks(next);
    writeBookmarks(next);
  }

  function openBookmark(stop: Stop) {
    if (stop.mode !== activeRef.current) setActive(stop.mode);
    // Wait for the tab change to settle before selecting.
    setTimeout(() => {
      showStopRef.current(stop, true);
    }, 0);
  }
  selectedRef.current = selected;
  boardRef.current = board;

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.isStyleLoaded()) return;
    refreshSelection(map);
  }, [selected, board]);

  useEffect(() => {
    routeMarkerRef.current?.remove();
    routeMarkerRef.current = null;
    const map = mapRef.current;
    const routes = board?.mode === "minibus" || board?.mode === "bus" || board?.mode === "tram" ? board.routes : undefined;
    if (!map || !board || !routes || routes.length === 0) return;
    // At street level every minibus and tram stop already shows its board, so do
    // not draw a second one for the tapped stop.
    if ((board.mode === "minibus" || board.mode === "tram") && map.getZoom() >= pinZoom) return;
    const color = board.mode === "bus" ? "#e52029" : board.mode === "tram" ? modeColor.tram : undefined;
    const labels = routes.map((route) => localizeBilingualName(route, locale));
    const marker = new Marker({ element: routeBoard(labels, color), anchor: "left", offset: [8, 0] })
      .setLngLat([board.longitude, board.latitude])
      .addTo(map);
    routeMarkerRef.current = marker;
    return () => {
      marker.remove();
      if (routeMarkerRef.current === marker) routeMarkerRef.current = null;
    };
  }, [board, zoomLevel, locale]);

  // Every ferry pin in view carries a board of the places it reaches, read
  // from the pier's `destinations` in the stop catalogue. Boards only appear
  // once the pins are drawn as ferry icons, not while they are grouped.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || active !== "ferry") return;
    let markers: Marker[] = [];
    const clear = () => {
      markers.forEach((marker) => marker.remove());
      markers = [];
    };
    const draw = () => {
      clear();
      if (map.getZoom() < pinZoom) return;
      markers = stops
        .filter((stop) => stop.destinations && stop.destinations.length > 0)
        .map((stop) =>
          new Marker({
            element: routeBoard(
              stop.destinations!.map((destination) => ({
                label: localizeBilingualName(destination, locale),
                color: ferryDestinationColor(destination),
              })),
            ),
            anchor: "left",
            offset: [8, 0],
          })
            .setLngLat([stop.longitude, stop.latitude])
            .addTo(map),
        );
    };
    draw();
    map.on("zoomend", draw);
    return () => {
      map.off("zoomend", draw);
      clear();
    };
  }, [stops, active, locale]);

  // Minibus and tram pins carry their route boards at street level, so every
  // stop in view shows its routes without a tap. Zoomed out, the board is shown
  // only for the stop the user taps. Bus boards stay tap-only.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || (active !== "minibus" && active !== "tram")) return;
    let markers: Marker[] = [];
    const clear = () => {
      markers.forEach((marker) => marker.remove());
      markers = [];
    };
    const draw = () => {
      clear();
      if (map.getZoom() < pinZoom) return;
      markers = stops
        .filter((stop) => stop.routes && stop.routes.length > 0)
        .map((stop) =>
          new Marker({
            element: routeBoard(
              stop.routes!.map((route) => localizeBilingualName(route, locale)),
              active === "tram" ? modeColor.tram : "#2f7d4f",
            ),
            anchor: "left",
            offset: [8, 0],
          })
            .setLngLat([stop.longitude, stop.latitude])
            .addTo(map),
        );
    };
    draw();
    map.on("zoomend", draw);
    return () => {
      map.off("zoomend", draw);
      clear();
    };
  }, [stops, active, locale]);

  // Keep the station-name tooltip visible on every MTR pin, not only on
  // hover or tap.
  useEffect(() => {
    const map = mapRef.current;
    if (!map || active !== "mtr" || map.getZoom() < pinZoom) return;
    const popups = stops.map((stop) => {
      const node = document.createElement("div");
      node.className = "stop-name";
      node.textContent = localizeStopName(
        stop.name,
        stop.mode,
        locale,
        stop.name_tc,
        stop.name_en,
      );
      const popup = new Popup({
        className: "stop-popup",
        closeButton: false,
        closeOnClick: false,
        offset: 30,
        maxWidth: "260px",
      })
        .setDOMContent(node)
        .setLngLat([stop.longitude, stop.latitude])
        .addTo(map);
      const element = popup.getElement();
      if (element) {
        const station = mtrStationColor(stop.id);
        element.classList.toggle(
          "station-badge-chh",
          station?.badge === "station-badge-chh",
        );
        if (station && !station.badge) {
          element.style.setProperty("--stop-bg", station.color);
          element.style.setProperty("--stop-fg", station.font);
        } else {
          element.style.removeProperty("--stop-bg");
          element.style.removeProperty("--stop-fg");
        }
      }
      return popup;
    });
    return () => popups.forEach((popup) => popup.remove());
  }, [stops, active, locale, zoomLevel]);

  // Current weather from HK Observatory. Cached for 10 minutes with retry.
  useEffect(() => {
    const key = "hk-traffic.weather8";
    const ttl = 10 * 60 * 1000;
    let cancelled = false;
    const load = () => {
      try {
        const cached = JSON.parse(localStorage.getItem(key) || "null");
        if (cached && Date.now() - cached.savedAt < ttl) {
          if (!cancelled) {
            const force = new URLSearchParams(window.location.search).get("rain");
            setRaining(force === "1" ? true : cached.raining);
            setTemperature(cached.temperature ?? null);
            setWeatherIcon(cached.icon ?? null);
          }
          return;
        }
      } catch {}
      fetch(`${apiBase}/weather`)
        .then((r) => (r.ok ? r.json() : null))
        .then((body) => {
          if (cancelled || !body) return;
          const rain = Boolean(body?.raining);
          const force = new URLSearchParams(window.location.search).get("rain");
          if (!cancelled) {
            setRaining(force === "1" ? true : rain);
            setTemperature(body?.temperature ?? null);
            setWeatherIcon(body?.icon ?? null);
          }
          try {
            localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), raining: rain, temperature: body?.temperature ?? null, icon: body?.icon ?? null }));
          } catch {}
        })
        .catch(() => {
          if (!cancelled) setTimeout(load, 2000);
        });
    };
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  function loadCatalogue(mode: Mode): Promise<Stop[]> {
    const cached = cataloguesRef.current[mode];
    if (cached) return Promise.resolve(cached);
    const pending = cataloguePromisesRef.current.get(mode);
    if (pending) return pending;
    // Minibus names gained their English half after the first cache, bus
    // names gained separate Chinese and English fields, and ferry piers gained
    // their destinations and timetables. A new key makes those copies load
    // instead of the older one saved for 24 hours.
    const catalogueKey =
      mode === "minibus"
        ? "stops-minibus-regions"
        : mode === "bus"
          ? "stops-bus-streets"
          : mode === "ferry"
            ? "stops-ferry-timetable"
            : mode === "mtr"
              ? "stops-mtr-lrt2"
              : mode === "tram"
                ? "stops-tram-routes"
                : `stops-${mode}`;
    const promise = loadCachedJson<{ stops: Stop[] }>(catalogueKey, async () => {
      const response = await fetch(`${basePath}/stops-${mode}.json`);
      if (!response.ok) throw new Error(`stops-${mode}`);
      return response.json() as Promise<{ stops: Stop[] }>;
    })
      .then(async (body) => {
        const stops = mode === "taxi"
          ? await withTaxiKinds(body.stops)
          : body.stops.map((stop) => applyStopNameOverride(stop, nameOverrides));
        cataloguesRef.current[mode] = stops;
        return stops;
      })
      .catch(() => {
        // Cache the empty result so a failed mode does not loop on every draw.
        cataloguesRef.current[mode] = [];
        return [];
      })
      .finally(() => {
        cataloguePromisesRef.current.delete(mode);
      });
    cataloguePromisesRef.current.set(mode, promise);
    return promise;
  }

  function prefetchOtherModes(current: Mode) {
    // Let the active mode become interactive first, then fill the cache for the
    // other tabs. The map does not wait for this.
    setTimeout(() => {
      for (const mode of modes) {
        if (mode !== current) void loadCatalogue(mode);
      }
    }, 2000);
  }

  function selectNearest(fix: Fix | null) {
    if (!fix || holdSharedViewRef.current) return;
    const mode = activeRef.current;
    const catalogue = cataloguesRef.current[mode];
    if (!catalogue) {
      void loadCatalogue(mode).then(() => {
        if (activeRef.current === mode) selectNearest(fix);
      });
      return;
    }
    const nearest = nearestStop(
      catalogue,
      mode,
      fix.latitude,
      fix.longitude,
      hoursRef.current,
      new Date(),
    );
    if (nearest) showStopRef.current(nearest, true);
  }

  function ensureMtrLines(map: MlMap) {
    if (mtrLinesLoadedRef.current || mtrLinesLoadingRef.current) return;
    mtrLinesLoadingRef.current = true;
    loadCachedJson<GeoJSON.FeatureCollection>("mtr-lines", async () => {
      const response = await fetch(`${basePath}/mtr-lines.geojson`);
      if (!response.ok) throw new Error("mtr-lines");
      return response.json() as Promise<GeoJSON.FeatureCollection>;
    })
      .then((body) => {
        const source = map.getSource("mtr-lines");
        if (!source || source.type !== "geojson") return;
        (source as GeoJSONSource).setData(body);
        mtrLinesLoadedRef.current = true;
      })
      .catch(() => {
        // Leave the source empty; the next MTR draw tries again.
      })
      .finally(() => {
        mtrLinesLoadingRef.current = false;
      });
  }

  function drawStops(map: MlMap) {
    const mode = activeRef.current;
    // The rail line is context for the MTR tab only; the other tabs keep the
    // map as uncluttered as it was.
    for (const id of [
      "mtr-lines-casing",
      "mtr-lines",
      "mtr-lines-hover-casing",
      "mtr-lines-hover",
    ]) {
      if (map.getLayer(id)) {
        map.setLayoutProperty(
          id,
          "visibility",
          mode === "mtr" ? "visible" : "none",
        );
      }
    }
    if (mode === "mtr") ensureMtrLines(map);

    const catalogue = cataloguesRef.current[mode];
    if (!catalogue) {
      setStops([]);
      const source = map.getSource("stops");
      if (source && source.type === "geojson") {
        (source as GeoJSONSource).setData({ type: "FeatureCollection", features: [] });
      }
      refreshSelection(map);
      return;
    }
    const hours = hoursRef.current;
    const now = new Date();
    const filter = filterRef.current;
    setStops(stopsInView(map, catalogue, mode, filter));
    const source = map.getSource("stops");
    if (!source || source.type !== "geojson") return;
    // The whole mode is clustered, not just the current view, so a count at
    // the edge does not split when the map moves.
    (source as GeoJSONSource).setData({
      type: "FeatureCollection",
      features: uniqueStops(
        catalogue.filter((stop) => matchesFilter(stop, filter)),
        mode,
      )
        .map((stop) => ({
        type: "Feature",
        properties: {
          id: stop.id,
          mode: stop.mode,
           name: localizeStopName(stop.name, stop.mode, localeRef.current, stop.name_tc, stop.name_en),
          icon:
            stop.mode === "taxi"
              ? `taxi-${stop.taxi ?? "urban"}`
              : stop.mode === "mtr" && isLightRail(stop.id)
                ? "light-rail"
                : stop.mode === "ferry" && !isStarFerry(stop.id)
                  ? "ferry-boat"
                  : stop.mode === "bus" && isCitybus(stop.id)
                    ? "citybus"
                    : stop.mode === "bus" && isLantauBus(stop.id)
                      ? "lantau-bus"
                      : stop.mode === "bus"
                        ? "bus-stop"
                        : stop.mode,
          open: isStopOpen(stop, hours, now),
        },
        geometry: { type: "Point", coordinates: [stop.longitude, stop.latitude] },
      })),
    });
    for (const layer of ["clusters", "stop-singles"]) {
      if (map.getLayer(layer)) map.setPaintProperty(layer, "circle-color", modeColor[mode]);
    }
    refreshSelection(map);
  }

  // MapLibre reports the style as not loaded while a GeoJSON update or a tile
  // is in flight, which is common right after a tab change. A draw skipped then
  // would leave the previous mode's pins on the map, so wait for idle instead.
  function drawWhenReady(map: MlMap) {
    if (map.isStyleLoaded()) drawStops(map);
    else map.once("idle", () => drawStops(map));
  }

  function refreshSelection(map: MlMap) {
    if (!map.getLayer("selection")) return;
    const focus = selectedRef.current ?? boardRef.current;
    // A greyed stop is drawn as a dot, so its highlight is the ringed dot.
    const dot = focus !== null && !isStopOpen(focus, hoursRef.current, new Date());
    const square = !dot && focus?.mode === "mtr";
    map.setLayoutProperty(
      "selection",
      "icon-anchor",
      dot || square ? "center" : "bottom",
    );
    map.setLayoutProperty("selection", "icon-size", dot ? selectedDotSize : selectedSignSize);
    highlightSelection(map, focus, dot);
  }


  useEffect(() => {
    let cancelled = false;
    loadCachedJson<ServiceHours>("service-hours-v2", async () => {
      const response = await fetch(`${basePath}/service-hours.json`);
      if (!response.ok) throw new Error("service-hours");
      return response.json() as Promise<ServiceHours>;
    })
      .then((body) => {
        if (cancelled) return;
        hoursRef.current = body;
        setHours(body);
        const map = mapRef.current;
        if (map) drawWhenReady(map);
        // Keep a greyed stop open in the sheet; only its pin changes.
        const current = selectedRef.current;
        if (current) setSelected(current);
      })
      .catch(() => {
        // Without service hours every stop stays open, which matches the map
        // before this data existed. An empty file still lets a bus route open
        // without substituting the mode default.
        if (cancelled || hoursRef.current) return;
        hoursRef.current = {};
        setHours({});
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    void loadCatalogue(activeRef.current).then(() => {
      if (cancelled) return;
      selectNearest(fixRef.current);
      const map = mapRef.current;
      if (map) drawWhenReady(map);
      prefetchOtherModes(activeRef.current);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  // Ask the device for a fix and, when it is inside Hong Kong, mark it and move
  // the map there. `manual` controls only whether a refusal is surfaced: the
  // button should say why nothing happened, the first automatic request should
  // not.
  function locate(manual: boolean) {
    if (manual) holdSharedViewRef.current = false;
    if (!navigator.geolocation) {
      if (manual) {
        setLocateState("error");
        setLocateHelp({ platform: currentPlatform(), denied: false });
      }
      return;
    }
    setLocateState("locating");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocateState("idle");
        const fix = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
        };
        // isStyleLoaded() is false while any tile downloads, which silently
        // dropped fixes after a pan. placeMe checks for its source, and the load
        // handler places a fix that arrives before the `me` source exists.
        const map = mapRef.current;
        fixRef.current = fix;
        if (map) placeMe(map, fix);
        // A shared link or a remembered stop owns the camera until the user asks
        // for a fix. With neither, the nearest stop of this mode opens.
        if (!manual && holdSharedViewRef.current) return;
        if (map) {
          map.easeTo({
            center: [fix.longitude, fix.latitude],
            zoom: Math.max(map.getZoom(), 16),
          });
        }
        selectNearest(fix);
      },
      (error) => {
        // No fix: the map stays where it is.
        setLocateState(manual ? "error" : "idle");
        if (manual) {
          setLocateHelp({
            platform: currentPlatform(),
            denied: error.code === error.PERMISSION_DENIED,
          });
        }
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 },
    );
  }

  useEffect(() => {
    const linked = linkedStopRef.current;
    const mode = linked ? modeFromStopId(linked) : null;
    if (mode && mode !== activeRef.current) setActive(mode);
  }, []);

  useEffect(() => {
    locate(false);
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map?.getLayer("clusters")) return;
    map.setPaintProperty("clusters", "circle-color", modeColor[active]);
    map.setPaintProperty("stop-singles", "circle-color", modeColor[active]);
  }, [active]);

  useEffect(() => {
    clearLineRef.current();
    hideStopNameRef.current();
    clearStopParam();
    // Drop the previous mode's highlight before the catalogue for this tab
    // arrives. The refs have to change now; state alone waits for a render.
    selectedRef.current = null;
    boardRef.current = null;
    routeMarkerRef.current?.remove();
    routeMarkerRef.current = null;
    setSelected(null);
    setBoard(null);
    const map = mapRef.current;
    if (map?.isStyleLoaded()) refreshSelection(map);
    if (map) drawWhenReady(map);
    // Each tab keeps its own stop. A shared link or the most recent stop can
    // still be waiting on a mode change, so this pass leaves that id alone.

    let cancelled = false;
    void loadCatalogue(active).then((stops) => {
      if (cancelled) return;
      const pending = linkedStopRef.current;
      const waitingForMode = pending !== null && modeFromStopId(pending) !== active;
      if (!waitingForMode) {
        linkedStopRef.current = null;
        const linked = pending ?? readLastStop(active);
        const stop =
          linked && modeFromStopId(linked) === active
            ? stops.find((item) => item.id === linked)
            : undefined;
        if (stop) showStopRef.current(stop, true);
        else {
          holdSharedViewRef.current = false;
          selectNearest(fixRef.current);
        }
      }
      const current = mapRef.current;
      if (current) drawWhenReady(current);
    });
    return () => {
      cancelled = true;
    };
  }, [active]);

  // First and last services move the open/closed line while the page is open,
  // so re-evaluate the view once a minute and drop a selection that has closed.
  useEffect(() => {
    setNow(new Date());
    const timer = setInterval(() => {
      const tick = new Date();
      setNow(tick);
      const map = mapRef.current;
      if (!map?.isStyleLoaded()) return;
      drawStops(map);
      // Keep a greyed stop open in the sheet; only its pin changes.
      const current = selectedRef.current;
      if (current) setSelected(current);
    }, 60_000);
    return () => clearInterval(timer);
  }, []);

  // MapLibre's controls ship English titles. Re-apply them when the language
  // changes, since the map itself is only created once.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map.getCanvas().setAttribute("aria-label", t.mapUi.map);
    const container = map.getContainer();
    const titles: [string, string][] = [
      [".maplibregl-ctrl-zoom-in", t.mapUi.zoomIn],
      [".maplibregl-ctrl-zoom-out", t.mapUi.zoomOut],
      [".maplibregl-ctrl-attrib-button", t.mapUi.attribution],
    ];
    for (const [selector, label] of titles) {
      const button = container.querySelector(selector);
      if (!button) continue;
      button.setAttribute("title", label);
      button.setAttribute("aria-label", label);
    }
  }, [locale, t]);

  const weatherEmoji =
    weatherIcon != null && (weatherIcons as Record<string, { emoji: string }>)[String(weatherIcon)]
      ? (weatherIcons as Record<string, { emoji: string }>)[String(weatherIcon)].emoji
      : raining
        ? "🌧️"
        : "☀️";

  const mtrSchedule = hours?.modes?.mtr ?? [];
  const clock = now != null ? clockAt(now, hours?.timezone) : null;
  const mtrClosed =
    active === "mtr" && clock != null && mtrSchedule.length > 0 && !isScheduleOpen(mtrSchedule, clock);

  return (
    <div className={`visit${selected ? " sheet-open" : ""}`}>
      <div className="map-stage">
        <div ref={container} className="map-canvas" />
        {raining && rainLayerEnabled ? <div className="weather-rain" aria-hidden="true" /> : null}
      </div>
      <div className="chrome">
        <div className="brand">
          <div className="brand-title-row">
            <h1>{t.brand}</h1>
            <button
              type="button"
              className="menu-button"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-label={t.menu}
              title={t.menu}
              onClick={() => setMenuOpen(true)}
            >
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
              >
                <path d="M4 7h16M4 12h16M4 17h16" />
              </svg>
            </button>
          </div>
          <div className="brand-head">
            <div className="brand-weather" aria-hidden="true">
              <BrandClock />
              <span style={{ fontSize: "1.2rem" }}>{weatherEmoji}</span>
              {temperature != null ? (
                <span style={{ color: temperature < 18 ? "#2563eb" : temperature > 27 ? "#dc2626" : undefined }}>
                  {` ${Math.round(temperature)}°C`}
                </span>
              ) : ""}
            </div>
          </div>
          <p>{t.stopsInView(stops.length)}</p>
          <div className="stop-filter-row">
            <img className="stop-filter-mode-icon" src={categoryIcons[active]} alt="" />
            <input
              type="search"
              className="stop-filter"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  setAppliedQuery(query);
                  setSubmitted(true);
                  setRouteInfoOpen(false);
                  setSelected(null);
                  setBoard(null);
                  clearStopParam();
                  clearFocusPadding();
                  const isMobile = window.matchMedia("(max-width: 767px)").matches;
                  if (!isMobile) {
                    const map = mapRef.current;
                    const catalogue = cataloguesRef.current[active];
                    if (map && catalogue) {
                      const filter = { query, bookmarkOnly, bookmarks };
                      const hits = uniqueStops(catalogue.filter((stop) => matchesFilter(stop, filter)), active);
                      if (hits.length > 0) {
                        map.easeTo({ center: [hits[0].longitude, hits[0].latitude], zoom: pinZoom });
                      }
                    }
                    void navigator.permissions?.query({ name: "geolocation" }).then((permission) => {
                      if (permission.state === "granted") locate(false);
                    }).catch(() => {});
                  }
                }
              }}
              placeholder={filterPlaceholder(active, t)}
              aria-label={filterPlaceholder(active, t)}
              disabled={bookmarkOnly || submitted}
            />
            {submitted && active !== "mtr" ? (
              <button
                type="button"
                className="route-info"
                aria-label={t.routeInfo.title}
                title={t.routeInfo.title}
                onClick={() => {
                  setRouteInfoRoute(appliedQuery);
                  setRouteInfoOpen(true);
                }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  flex: "none",
                  width: "2rem",
                  height: "2rem",
                  border: "1px solid rgba(28, 25, 21, 0.2)",
                  borderRadius: "0.45rem",
                  background: "transparent",
                  color: "var(--ink)",
                  cursor: "pointer",
                  "--route-info-color": active === "bus" ? "var(--bus)" : "var(--minibus)",
                } as React.CSSProperties}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 11v5" />
                  <circle cx="12" cy="8" r="0.8" fill="currentColor" stroke="none" />
                </svg>
              </button>
            ) : null}
            <button
              type="button"
              className="confirm-search"
              onClick={() => {
                if (submitted) {
                  setQuery("");
                  setAppliedQuery("");
                  setSubmitted(false);
                  setRouteInfoOpen(false);
                  setSelected(null);
                  setBoard(null);
                  clearStopParam();
                  clearFocusPadding();
                } else {
                  setAppliedQuery(query);
                  setSubmitted(true);
                  setSelected(null);
                  setBoard(null);
                  clearStopParam();
                  clearFocusPadding();
                  const isMobile = window.matchMedia("(max-width: 767px)").matches;
                  if (!isMobile) {
                    const map2 = mapRef.current;
                    const catalogue2 = cataloguesRef.current[active];
                    if (map2 && catalogue2) {
                      const filter2 = { query, bookmarkOnly, bookmarks };
                      const hits2 = uniqueStops(catalogue2.filter((stop) => matchesFilter(stop, filter2)), active);
                      if (hits2.length > 0) {
                        map2.easeTo({ center: [hits2[0].longitude, hits2[0].latitude], zoom: pinZoom });
                      }
                    }
                    void navigator.permissions?.query({ name: "geolocation" }).then((permission) => {
                      if (permission.state === "granted") locate(false);
                    }).catch(() => {});
                  }
                }
              }}
              disabled={bookmarkOnly}
              style={{ background: modeColor[active], color: "#fff" }}
              aria-label={t.search.confirm}
            >
              {submitted ? t.search.cancel : t.search.go}
            </button>
            {bookmarks.size > 0 ? (
              <button
                type="button"
                className="bookmark-search"
                aria-pressed={bookmarkOnly}
                aria-label={t.bookmarks.onlyCount(bookmarks.size)}
                title={t.bookmarks.only}
                onClick={() => {
                  setBookmarkOnly((on) => {
                    const next = !on;
                    if (next) {
                      setAppliedQuery("");
                      setSubmitted(false);
                    }
                    return next;
                  });
                }}
              >
                <svg viewBox="0 0 24 24" aria-hidden="true" fill={bookmarkOnly ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                  <path d="M6 3h12v18l-6-4.5L6 21z" />
                  <text x="12" y="13" textAnchor="middle" dominantBaseline="middle" fontSize="9" fontWeight="700" fill={bookmarkOnly ? "var(--ink)" : "currentColor"} stroke="none">
                    {bookmarks.size}
                  </text>
                </svg>
              </button>
            ) : null}
          </div>
          {bookmarkOnly ? (
            <div className="bookmark-list">
              {bookmarkedStops.length === 0 ? (
                <p className="bookmark-list-empty">
                  {t.bookmarks.empty}
                </p>
              ) : (
                bookmarkedStops.map((stop) => (
                  <button
                    key={stop.id}
                    type="button"
                    className="bookmark-list-row"
                    onClick={() => openBookmark(stop)}
                  >
                    <img
                      className="bookmark-list-icon"
                      src={categoryIcons[stop.mode]}
                      alt=""
                    />
                    <span className="bookmark-list-name">
                      {localizeStopName(stop.name, stop.mode, locale, stop.name_tc, stop.name_en)}
                    </span>
                  </button>
                ))
              )}
            </div>
          ) : null}
        </div>
        {!bookmarkOnly ? (
        <div className="channel">
          <div className="filters">
            {modes.map((mode) => (
              <button
                key={mode}
                type="button"
                data-mode={mode}
                aria-pressed={active === mode}
                aria-label={t.mode[mode]}
                title={t.mode[mode]}
                className={active === mode ? "on" : ""}
                onClick={() => {
                  if (mode === active) return;
                  const remembered = readLastStop(mode);
                  linkedStopRef.current = remembered;
                  holdSharedViewRef.current = remembered !== null;
                  clearFocusPadding();
                  setQuery("");
                  setAppliedQuery("");
                  setSubmitted(false);
                  setRouteInfoOpen(false);
                  setActive(mode);
                }}
              >
                <img src={categoryIcons[mode]} alt="" />
                {bookmarkedCount(bookmarks, mode) > 0 ? (
                  <svg className="tab-bookmark" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                    <path d="M6 3h12v18l-6-4.5L6 21z" />
                    <text x="12" y="13" textAnchor="middle" dominantBaseline="middle" fontSize="9" fontWeight="700" fill="currentColor" stroke="none">
                      {bookmarkedCount(bookmarks, mode)}
                    </text>
                  </svg>
                ) : null}
              </button>
            ))}
          </div>
          {mtrClosed ? (
            <div className="notice" role="status">
              <strong>{t.mtrClosedTitle}</strong>
              <span>{t.closedHours(serviceHoursLabel(mtrSchedule, t.clock, t.nextDayHours))}</span>
            </div>
          ) : null}
        </div>
        ) : null}
      </div>
      <div className="map-actions">
        {locateHelp ? (
          <Modal
            title={t.locateHelp.title}
            closeLabel={t.locateHelp.close}
            onClose={() => setLocateHelp(null)}
          >
            <div className="locate-help">
              <p>{locateHelp.denied ? t.locateHelp.intro : t.locateHelp.unavailableIntro}</p>
              {locateHelp.platform !== "android" ? (
                <section>
                  {locateHelp.platform === "unknown" ? <h4>{t.locateHelp.iosLabel}</h4> : null}
                  <ol>
                    {t.locateHelp.ios.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </section>
              ) : null}
              {locateHelp.platform !== "ios" ? (
                <section>
                  {locateHelp.platform === "unknown" ? <h4>{t.locateHelp.androidLabel}</h4> : null}
                  <ol>
                    {t.locateHelp.android.map((step) => (
                      <li key={step}>{step}</li>
                    ))}
                  </ol>
                </section>
              ) : null}
              <section>
                <h4>{t.locateHelp.browserLabel}</h4>
                <ol>
                  {t.locateHelp.browser.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </section>
            </div>
          </Modal>
        ) : null}
        <button
          type="button"
          className="locate"
          data-state={locateState}
          disabled={locateState === "locating"}
          aria-busy={locateState === "locating"}
          aria-label={t.locate[locateState]}
          title={t.locate[locateState]}
          onClick={() => locate(true)}
        >
          <svg
            viewBox="0 0 24 24"
            aria-hidden="true"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          >
            <circle cx="12" cy="12" r="6.5" />
            <path d="M12 2v3.5M12 18.5V22M2 12h3.5M18.5 12H22" />
            <circle cx="12" cy="12" r="1.8" fill="currentColor" stroke="none" />
          </svg>
        </button>
      </div>
      <div
        className={`menu-backdrop${menuOpen ? " open" : ""}`}
        aria-hidden="true"
        onClick={() => setMenuOpen(false)}
      />
      <aside
        className={`menu-panel${menuOpen ? " open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label={t.menu}
        aria-hidden={!menuOpen}
        inert={!menuOpen}
      >
        <div className="menu-panel-head">
          <h2>{t.menu}</h2>
          <button
            ref={menuCloseRef}
            type="button"
            className="menu-close"
            aria-label={t.sheet.close}
            title={t.sheet.close}
            onClick={() => setMenuOpen(false)}
          >
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
            >
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>
        <div className="menu-panel-body">
          <div className="menu-row">
            <svg className="menu-row-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 3a8 8 0 0 1 8 8H4a8 8 0 0 1 8-8z" />
              <path d="M12 11v5.5a2.5 2.5 0 0 0 5 0" />
            </svg>
            <div className="menu-row-text">
              <span className="menu-row-label">{t.rainLayer}</span>
              <span className="menu-row-hint">{t.rainLayerHint}</span>
            </div>
            <button
              type="button"
              className="rain-switch"
              role="switch"
              aria-checked={rainLayerEnabled}
              aria-label={t.rainLayer}
              onClick={toggleRainLayer}
            >
              <span className="rain-switch-knob" />
            </button>
          </div>
          <div className="menu-row" style={{ alignItems: "center" }}>
            <div className="menu-row-text">
              <span className="menu-row-label">{t.language}</span>
            </div>
            <LanguageSelect variant="legal" />
          </div>
          <h3 className="menu-section">{t.legal.label}</h3>
          <nav className="menu-links" aria-label={t.legal.label}>
            <a href={`${basePath}/privacy/`} onClick={() => setMenuOpen(false)}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10z" />
                <path d="M9 11.5l2 2 4-4" />
              </svg>
              {t.legal.privacy}
            </a>
            <a href={`${basePath}/terms/`} onClick={() => setMenuOpen(false)}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <path d="M14 2v6h6" />
                <path d="M16 13H8M16 17H8" />
              </svg>
              {t.legal.terms}
            </a>
            <a href={`${basePath}/attribution/`} onClick={() => setMenuOpen(false)}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <ellipse cx="12" cy="5" rx="9" ry="3" />
                <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
                <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
              </svg>
              {t.legal.dataAndLicences}
            </a>
            <a
              href="https://github.com/iravan/realtime-hk-traffic/issues/new"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMenuOpen(false)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 21V4" />
                <path d="M5 4h11.5l-2.2 4 2.2 4H5" />
              </svg>
              {t.report}
            </a>
            <a
              href="https://discord.gg/P2UfqFJXew"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setMenuOpen(false)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                <path d="M20.317 4.37a19.79 19.79 0 0 0-4.885-1.515.074.074 0 0 0-.079.037c-.21.375-.444.864-.608 1.25a18.27 18.27 0 0 0-5.487 0 12.64 12.64 0 0 0-.617-1.25.077.077 0 0 0-.079-.037A19.74 19.74 0 0 0 3.677 4.37a.07.07 0 0 0-.032.027C.533 9.046-.32 13.58.099 18.057a.082.082 0 0 0 .031.056 19.9 19.9 0 0 0 5.993 3.03.078.078 0 0 0 .084-.028c.462-.63.874-1.295 1.226-1.994a.076.076 0 0 0-.041-.106 13.11 13.11 0 0 1-1.872-.892.077.077 0 0 1-.008-.128c.126-.094.252-.192.372-.291a.074.074 0 0 1 .078-.01c3.928 1.793 8.18 1.793 12.062 0a.074.074 0 0 1 .078.009c.12.099.246.198.373.292a.077.077 0 0 1-.006.128 12.3 12.3 0 0 1-1.873.891.077.077 0 0 0-.041.107c.36.698.772 1.363 1.225 1.993a.076.076 0 0 0 .084.028 19.84 19.84 0 0 0 6.002-3.03.077.077 0 0 0 .032-.054c.5-5.177-.838-9.674-3.549-13.66a.061.061 0 0 0-.031-.03zM8.02 15.33c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.418 2.157-2.418 1.21 0 2.176 1.095 2.157 2.418 0 1.334-.956 2.418-2.157 2.418zm7.975 0c-1.183 0-2.157-1.085-2.157-2.419 0-1.333.955-2.418 2.157-2.418 1.21 0 2.176 1.095 2.157 2.418 0 1.334-.946 2.418-2.157 2.418z" />
              </svg>
              Discord
            </a>
            <a
              href="mailto:ivan.personal@protonmail.com"
              aria-label={`${t.contactUs}: ivan.personal@protonmail.com`}
              title="ivan.personal@protonmail.com"
              onClick={() => setMenuOpen(false)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="14" rx="2" />
                <path d="M3 7l9 6 9-6" />
              </svg>
              {t.contactUs}
            </a>
          </nav>
          <button
            type="button"
            className="menu-share-native menu-share-button"
            onClick={() => {
              setLinkCopied(false);
              setMenuOpen(false);
              setShareOpen(true);
            }}
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="18" cy="5" r="3" />
              <circle cx="6" cy="12" r="3" />
              <circle cx="18" cy="19" r="3" />
              <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
            </svg>
            {t.shareApp}
          </button>
        </div>
      </aside>
      {shareOpen ? (
        <Modal title={t.shareApp} closeLabel={t.sheet.close} onClose={() => setShareOpen(false)}>
          {canNativeShare ? (
            <button type="button" className="menu-share-native" onClick={shareNatively}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="18" cy="5" r="3" />
                <circle cx="6" cy="12" r="3" />
                <circle cx="18" cy="19" r="3" />
                <path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4" />
              </svg>
              {t.sheet.share}
            </button>
          ) : null}
          <p className="share-preview">
            {t.shareText} <span className="share-preview-url">{shareUrl}</span>
          </p>
          <div className="share-grid" role="group" aria-label={t.shareApp}>
            <a className="share-tile share-whatsapp" href={shareLinks.whatsapp} target="_blank" rel="noopener noreferrer" onClick={() => setShareOpen(false)}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
                <path d="M21 11.5a8.5 8.5 0 0 1-12.4 7.5L3 21l2-5.4A8.5 8.5 0 1 1 21 11.5z" />
                <path fill="currentColor" stroke="none" transform="translate(4.8 4.8) scale(0.6)" d="M6.62 10.79c1.44 2.83 3.76 5.14 6.59 6.59l2.2-2.2c.27-.27.67-.36 1.02-.24 1.12.37 2.33.57 3.57.57.55 0 1 .45 1 1V20c0 .55-.45 1-1 1-9.39 0-17-7.61-17-17 0-.55.45-1 1-1h3.5c.55 0 1 .45 1 1 0 1.25.2 2.45.57 3.57.11.35.03.74-.25 1.02l-2.2 2.2z" />
              </svg>
              <span>WhatsApp</span>
            </a>
            <a className="share-tile share-facebook" href={shareLinks.facebook} target="_blank" rel="noopener noreferrer" onClick={() => setShareOpen(false)}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z" />
              </svg>
              <span>Facebook</span>
            </a>
            <a className="share-tile share-x" href={shareLinks.x} target="_blank" rel="noopener noreferrer" onClick={() => setShareOpen(false)}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor">
                <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231 5.451-6.231zm-1.161 17.52h1.833L7.084 4.126H5.117l11.966 15.644z" />
              </svg>
              <span>X</span>
            </a>
            <a className="share-tile share-threads" href={shareLinks.threads} target="_blank" rel="noopener noreferrer" onClick={() => setShareOpen(false)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <text x="12" y="17.5" textAnchor="middle" fontSize="17" fontWeight="700" fill="currentColor">
                  @
                </text>
              </svg>
              <span>Threads</span>
            </a>
            <button type="button" className="share-tile share-instagram" onClick={shareToInstagram}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="17.2" cy="6.8" r="1" fill="currentColor" stroke="none" />
              </svg>
              <span>Instagram</span>
            </button>
            <a className="share-tile share-line" href={shareLinks.line} target="_blank" rel="noopener noreferrer" onClick={() => setShareOpen(false)}>
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path fill="currentColor" d="M12 2.5C6.2 2.5 1.5 6.3 1.5 11.1c0 4.3 3.8 7.9 9 8.4.4 0 .9.3.9.8l-.4 2.3c0 .4.3.7.7.5 1.1-.7 6.2-3.7 8.4-6.3 1.5-1.6 2.4-3.5 2.4-5.7 0-4.8-4.7-8.6-10.5-8.6z" />
                <text x="12" y="13.4" textAnchor="middle" fontSize="5.4" fontWeight="800" fill="#fff" fontFamily="Arial, sans-serif">
                  LINE
                </text>
              </svg>
              <span>LINE</span>
            </a>
            <a className="share-tile share-sms" href={shareLinks.sms} onClick={() => setShareOpen(false)}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="5" width="18" height="12" rx="2" />
                <path d="M8 17v3l4.5-3" />
                <circle cx="7.5" cy="11" r="1" fill="currentColor" stroke="none" />
                <circle cx="12" cy="11" r="1" fill="currentColor" stroke="none" />
                <circle cx="16.5" cy="11" r="1" fill="currentColor" stroke="none" />
              </svg>
              <span>SMS</span>
            </a>
            <button type="button" className="share-tile share-copy" onClick={copyShareText}>
              <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M10 14a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7" />
                <path d="M14 10a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7" />
              </svg>
              <span>{linkCopied ? t.sheet.copied : t.sheet.copy}</span>
            </button>
          </div>
          <p className="share-hint">{t.shareHint}</p>
        </Modal>
      ) : null}
      {routeInfoOpen ? (
        <Modal
          title={t.routeInfo.title}
          closeLabel={t.sheet.close}
          onClose={() => setRouteInfoOpen(false)}
        >
          {routeInfoLoading ? (
            <>
              {(() => {
                const code = (routeInfoRoute || appliedQuery).trim().toUpperCase();
                const label = active === "minibus"
                  ? (() => {
                      const schedule = hours?.routes?.[`minibus:${code}`] ?? hours?.modes?.minibus;
                      return schedule?.length ? serviceSpanLabel(schedule, t.clock, t.nextDayHours) : null;
                    })()
                  : active === "bus"
                    ? busRouteHoursLabel(hours, code, t, t.clock, t.nextDayHours)
                    : null;
                if (!label) return null;
                return (
                  <p style={{ margin: 0, fontSize: "0.9rem" }}>
                    {t.routeInfo.serviceHours}: {label}
                  </p>
                );
              })()}
              <p>{t.routeInfo.loading}</p>
            </>
          ) : routeInfoDirections && routeInfoDirections.length ? (
            <div style={{ display: "grid", gap: "0.75rem" }}>
              <div style={{ display: "flex", gap: "0.4rem", flexWrap: "wrap" }}>
                {(() => {
                  const hasMultipleRegions =
                    active === "minibus" &&
                    new Set(routeInfoDirections.map((dir) => dir.region).filter(Boolean)).size > 1;
                  return routeInfoDirections.map((dir, index) => {
                    const operator = dir.operator ?? (active === "bus" ? busOperatorOf(dir.stops) : undefined);
                    const isSelected = routeInfoTab === index;
                    const isOtherRegion =
                      active === "minibus" &&
                      Boolean(dir.region) &&
                      routeInfoViewingRegions.size > 0 &&
                      !routeInfoViewingRegions.has(dir.region!);
                    const background = isSelected
                      ? isOtherRegion
                        ? "#767168"
                        : active === "bus"
                          ? "var(--bus)"
                          : "var(--minibus)"
                      : isOtherRegion
                        ? "rgba(28, 25, 21, 0.06)"
                        : "transparent";
                    const color = isSelected
                      ? "var(--paper)"
                      : isOtherRegion
                        ? "rgba(28, 25, 21, 0.55)"
                        : "inherit";
                    const border = isOtherRegion
                      ? "1px solid rgba(28, 25, 21, 0.14)"
                      : "1px solid rgba(28, 25, 21, 0.2)";
                    return (
                      <button
                        key={`${operator ?? ""}-${dir.region ?? ""}-${dir.label}-${index}`}
                        type="button"
                        className={`route-dir-tab${isOtherRegion ? " is-other-region" : ""}`}
                        onClick={() => setRouteInfoTab(index)}
                        aria-pressed={isSelected}
                        style={{
                          border,
                          borderRadius: "0.45rem",
                          padding: "0.35rem 0.6rem",
                          cursor: "pointer",
                          background,
                          color,
                          font: "inherit",
                          textAlign: "left",
                        }}
                      >
                        {operator ? (
                          <img
                            className="route-dir-bus"
                            src={busOperatorIcon(operator)}
                            alt={busOperatorLabel(operator, t)}
                          />
                        ) : null}
                        {hasMultipleRegions && dir.region ? (
                          <span className="route-dir-region">{t.routeInfo.regions[dir.region]}</span>
                        ) : null}
                        {dir.label}
                      </button>
                    );
                  });
                })()}
              </div>
              {routeInfoDirections[routeInfoTab]?.serviceHours ? (
                <p style={{ margin: 0, color: "var(--ink-soft, inherit)", fontSize: "0.9rem" }}>
                  {t.routeInfo.serviceHours}: {routeInfoDirections[routeInfoTab]?.serviceHours}
                </p>
              ) : null}
              <ol style={{ margin: 0, paddingLeft: "1.2rem", display: "grid", gap: "0.35rem", listStyle: "none" }}>
                {(routeInfoDirections[routeInfoTab]?.stops ?? []).map((stop, index) => (
                  <li key={`${stop.id}-${index}`} style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                    <span style={{ fontVariantNumeric: "tabular-nums", minWidth: "1.2rem" }}>{index + 1}.</span>
                    <button
                      type="button"
                      className="route-chip"
                      onClick={() => {
                        showStopRef.current?.(stop, true);
                        setRouteInfoOpen(false);
                      }}
                      style={{
                        cursor: "pointer",
                        fontWeight: selected?.id === stop.id ? 700 : 400,
                        textAlign: "left",
                        fontSize: "1rem",
                        background: selected?.id === stop.id ? (active === "bus" ? "var(--bus)" : "var(--minibus)") : "transparent",
                        color: selected?.id === stop.id ? "var(--paper)" : "inherit",
                        border: "1px solid rgba(28, 25, 21, 0.2)",
                        borderRadius: "0.4rem",
                        padding: "0.1rem 0.45rem",
                      }}
                    >
                      {(() => {
                        const named = applyStopNameOverride(stop, stopNameOverrides);
                        return localizeStopName(named.name, named.mode, locale, named.name_tc, named.name_en);
                      })()}
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ) : (
            <p>{t.routeInfo.noStops}</p>
          )}
        </Modal>
      ) : null}
      {selected ? (
        <StopSheet
          key={selected.id}
          id={selected.id}
          mode={selected.mode}
          name={applyStopNameOverride(selected, stopNameOverrides).name}
          nameTc={applyStopNameOverride(selected, stopNameOverrides).name_tc}
          nameEn={applyStopNameOverride(selected, stopNameOverrides).name_en}
          routes={selected.routes}
          latitude={selected.latitude}
          longitude={selected.longitude}
          taxi={selected.taxi}
          taxiType={selected.taxiType}
          taxiHours={selected.taxiHours}
          destinations={selected.destinations}
          timetable={selected.timetable}
          prioritizeRoute={appliedQuery}
          onOpenRoute={(route) => {
            setRouteInfoRoute(route);
            setRouteInfoOpen(true);
          }}
          bookmarked={bookmarks.has(selected.id)}
          onToggleBookmark={() => toggleBookmark(selected.id)}
          onOpenStop={(nextId) => {
            const stop = cataloguesRef.current.ferry?.find((entry) => entry.id === nextId);
            if (stop) showStopRef.current(stop, true);
          }}
          serviceHours={
            selected.mode === "ferry" && hours
              ? schedulesForStop(selected, hours)
                  .map((schedule) => serviceHoursLabel(schedule, t.clock, t.nextDayHours))
                  .join(", ") || null
              : null
          }
          onClose={() => {
            setSelected(null);
            setBoard(null);
            clearStopParam();
            clearFocusPadding();
          }}
        />
      ) : null}
    </div>
  );
}

function modeFromStopId(id: string): Mode | null {
  const mode = id.split(":")[0];
  return modes.includes(mode as Mode) ? (mode as Mode) : null;
}

// Keep the stop in the part of the map the details sheet does not cover, so
// the whole sign stays on screen. The padding lasts until the sheet closes.
function focusPadding(): { top: number; bottom: number; left: number; right: number } {
  const root = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const narrow = window.matchMedia("(max-width: 767px)").matches;
  if (narrow) {
    return {
      top: 96,
      bottom: Math.round(window.innerHeight * 0.52) + 16,
      left: 16,
      right: 16,
    };
  }
  return { top: 96, bottom: 24, left: 24, right: Math.round(22 * root + 12) + 24 };
}

function clearStopParam() {
  if (!linkedStopId()) return;
  writeStopLink(null);
}

const taxiStandById = new Map<string, ReturnType<typeof taxiStandInfo>>();
let taxiKindsLoaded: Promise<void> | null = null;

function loadTaxiKinds(): Promise<void> {
  if (taxiKindsLoaded) return taxiKindsLoaded;
  taxiKindsLoaded = loadCachedJson<{
    features?: {
      properties?: { OBJECTID?: number; Status_EN?: string; Status_TC?: string };
    }[];
  }>("taxi-stands", async () => {
    const response = await fetch(`${basePath}/taxi-stands.geojson`);
    if (!response.ok) throw new Error("taxi-stands");
    return response.json();
  })
    .then((body) => {
      for (const feature of body.features ?? []) {
        const id = feature.properties?.OBJECTID;
        const statusEn = feature.properties?.Status_EN;
        if (typeof id !== "number" || typeof statusEn !== "string") continue;
        taxiStandById.set(
          `taxi:${id}`,
          taxiStandInfo(statusEn, feature.properties?.Status_TC ?? ""),
        );
      }
    })
    .catch(() => {
      taxiKindsLoaded = null;
    });
  return taxiKindsLoaded;
}

async function withTaxiKinds(stops: Stop[]): Promise<Stop[]> {
  await loadTaxiKinds();
  if (taxiStandById.size === 0) return stops;
  return stops.map((stop) => {
    const info = taxiStandById.get(stop.id);
    if (!info) return { ...stop, taxi: "urban" as const };
    return { ...stop, taxi: info.kind, taxiType: info.type, taxiHours: info.hours };
  });
}

function applyStopNameOverride(
  stop: Stop,
  patches: { minibus?: Record<string, NamePatch>; bus?: Record<string, NamePatch> },
): Stop {
  const patch = patches[stop.mode as "minibus" | "bus"]?.[stop.id];
  if (!patch) return stop;
  const name_tc =
    patch.name_tc ?? stop.name_tc ?? (patch.name_en ? localizeBilingualName(stop.name, "zh-Hant") : undefined);
  const name_en =
    patch.name_en ?? stop.name_en ?? (patch.name_tc ? localizeBilingualName(stop.name, "en") : undefined);
  const derived = [name_tc, name_en].filter(Boolean).join(" ");
  return {
    ...stop,
    name: derived || stop.name,
    name_tc,
    name_en,
  };
}

function nearestStop(
  stops: Stop[],
  mode: Mode,
  latitude: number,
  longitude: number,
  hours: ServiceHours | null,
  now: Date,
): Stop | null {
  const scale = Math.cos((latitude * Math.PI) / 180);
  const metersPerDegree = 111_320;
  const radius = autoselectRadiusMeters[mode];
  let nearest: Stop | null = null;
  let best = Number.POSITIVE_INFINITY;
  for (const stop of stops) {
    if (stop.mode !== mode) continue;
    if (!isStopOpen(stop, hours, now)) continue;
    const dx = (stop.longitude - longitude) * scale * metersPerDegree;
    const dy = (stop.latitude - latitude) * metersPerDegree;
    const distance = Math.hypot(dx, dy);
    if (distance < best) {
      best = distance;
      nearest = stop;
    }
  }
  return best <= radius ? nearest : null;
}

function placeMe(map: MlMap, fix: Fix) {
  const source = map.getSource("me");
  if (!source || source.type !== "geojson") return;
  const feature: GeoJSON.Feature<GeoJSON.Point> = {
    type: "Feature",
    properties: {},
    geometry: { type: "Point", coordinates: [fix.longitude, fix.latitude] },
  };
  (source as GeoJSONSource).setData({
    type: "FeatureCollection",
    features: [feature],
  });
}

// Several feeds can publish one coordinate. The first stop owns the pin and
// the server merges the arrivals.
function uniqueStops(catalogue: Stop[], mode: Mode): Stop[] {
  const seen = new Set<string>();
  const stops: Stop[] = [];
  for (const stop of catalogue) {
    if (stop.mode !== mode) continue;
    const key = `${stop.latitude.toFixed(6)}:${stop.longitude.toFixed(6)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    stops.push(stop);
  }
  return stops;
}

type BoardItem = string | { label: string; color: StationColor | null };

function routeBoard(items: BoardItem[], color?: string): HTMLDivElement {
  const node = document.createElement("div");
  if (items.some((item) => typeof item !== "string")) {
    node.className = "ferry-board";
    for (const item of items) {
      const label = typeof item === "string" ? item : item.label;
      const color = typeof item === "string" ? null : item.color;
      const row = document.createElement("div");
      row.className = "ferry-board-row";
      const swatch = document.createElement("span");
      swatch.className = "ferry-board-swatch";
      swatch.style.background = color?.color ?? "var(--ferry)";
      const text = document.createElement("span");
      text.className = "ferry-board-label";
      text.textContent = label;
      row.append(swatch, text);
      node.appendChild(row);
    }
    return node;
  }
  node.className = "route-board";
  for (const item of items) {
    const chip = document.createElement("span");
    chip.className = "route-chip";
    chip.textContent = typeof item === "string" ? item : item.label;
    if (color) chip.style.background = color;
    node.appendChild(chip);
  }
  return node;
}

type StopFilter = { query: string; bookmarkOnly: boolean; bookmarks: Set<string> };

function stopsInView(map: MlMap, catalogue: Stop[], mode: Mode, filter: StopFilter): Stop[] {
  const bounds = map.getBounds();
  const south = bounds.getSouth();
  const north = bounds.getNorth();
  const west = bounds.getWest();
  const east = bounds.getEast();
  return uniqueStops(
    catalogue.filter((stop) => matchesFilter(stop, filter)),
    mode,
  ).filter(
    (stop) =>
      stop.latitude >= south &&
      stop.latitude <= north &&
      stop.longitude >= west &&
      stop.longitude <= east,
  );
}

// The bookmark toggle keeps only saved stops; the search text then applies to
// those. Both can be on at once.
function matchesFilter(stop: Stop, filter: StopFilter): boolean {
  if (filter.bookmarkOnly && !filter.bookmarks.has(stop.id)) return false;
  return matchesQuery(stop, filter.query);
}

// Bus and minibus stops match by route number, ferry piers by destination, tram
// stops by route name, and the rest by name. Matching ignores case and surrounding spaces, and an empty
// filter keeps every stop.
// A bookmark id is `mode:...`, so the mode prefix is enough to split the
// total across the category tabs. A shared bookmark keeps its mode.
function bookmarkedCount(bookmarks: Set<string>, mode: Mode): number {
  const prefix = `${mode}:`;
  let count = 0;
  for (const id of bookmarks) if (id.startsWith(prefix)) count++;
  return count;
}

function filterPlaceholder(mode: Mode, t: Messages): string {
  if (mode === "bus") return t.search.bus;
  if (mode === "minibus") return t.search.minibus;
  if (mode === "ferry") return t.search.ferry;
  if (mode === "tram") return t.search.tram;
  return t.search.other;
}

function matchesText(
  value: string | null | undefined,
  needle: string,
  simplifiedNeedle: string | null,
  japaneseNeedle: string | null,
): boolean {
  if (!value) return false;
  const lower = value.toLowerCase();
  if (lower.includes(needle)) return true;
  if (!/[\u3400-\u9fff]/.test(lower)) return false;
  if (simplifiedNeedle !== null && toSimplified(lower).includes(simplifiedNeedle)) return true;
  return japaneseNeedle !== null && toJapanese(lower).includes(japaneseNeedle);
}

function matchesQuery(stop: Stop, query: string): boolean {
  const needle = query.trim().toLowerCase();
  if (!needle) return true;
  const simplifiedNeedle = /[\u3400-\u9fff]/.test(needle) ? toSimplified(needle) : null;
  const japaneseNeedle = /[\u3400-\u9fff]/.test(needle) ? toJapanese(needle) : null;
  if (stop.mode === "bus" || stop.mode === "minibus") {
    if ((stop.routes ?? []).some((route) => route.trim().toLowerCase() === needle)) return true;
    // A route-number query should not fall back to stop names, otherwise
    // "1" would also match stops whose names merely contain "1".
    if (/^[0-9]+[a-z]*$/i.test(needle)) return false;
    return [stop.name, stop.name_tc, stop.name_en].some((name) =>
      matchesText(name, needle, simplifiedNeedle, japaneseNeedle),
    );
  }
  if (stop.mode === "ferry") {
    if (
      (stop.destinations ?? []).some((destination) =>
        matchesText(destination, needle, simplifiedNeedle, japaneseNeedle),
      )
    ) {
      return true;
    }
    return [stop.name, stop.name_tc, stop.name_en].some((name) =>
      matchesText(name, needle, simplifiedNeedle, japaneseNeedle),
    );
  }
  // Tram route names carry both languages and the terminus names, so a route
  // matches on any part of its label.
  if (
    stop.mode === "tram" &&
    (stop.routes ?? []).some((route) =>
      matchesText(route, needle, simplifiedNeedle, japaneseNeedle),
    )
  ) {
    return true;
  }
  return [stop.name, stop.name_tc, stop.name_en].some((name) =>
    matchesText(name, needle, simplifiedNeedle, japaneseNeedle),
  );
}

function highlightSelection(map: MlMap, stop: Stop | null, dots: boolean) {
  const source = map.getSource("selection");
  if (!source || source.type !== "geojson") return;
  const features: GeoJSON.Feature<GeoJSON.Point>[] = [];
  if (stop) {
    features.push({
      type: "Feature",
      properties: { image: selectionImage(map, stop, dots) },
      geometry: { type: "Point", coordinates: [stop.longitude, stop.latitude] },
    });
  }
  (source as GeoJSONSource).setData({ type: "FeatureCollection", features });
}

// A selected stop needs its own outline image: the mode sign, a minibus route
// board, or the ringed dot used when the stop is closed. Built on first use,
// then reused from the style.
function selectionImage(map: MlMap, stop: Stop, dots: boolean): string {
  const boat = stop.mode === "ferry" && !isStarFerry(stop.id);
  const citybus = stop.mode === "bus" && isCitybus(stop.id);
  const lantauBus = stop.mode === "bus" && isLantauBus(stop.id);
  const lightRail = stop.mode === "mtr" && isLightRail(stop.id);
  if (lightRail) {
    const image = "light-rail-sel";
    if (!map.hasImage(image)) {
      map.addImage(image, lightRailSignHighlight(), { pixelRatio: stopIconPixelRatio });
    }
    if (dots) return "light-rail"; // dots not used for light rail? keep simple
    return image;
  }
  if (dots) {
    const image = boat
      ? "ferry-boat-dot-sel"
      : citybus
        ? "citybus-dot-sel"
        : lantauBus
          ? "lantau-bus-dot-sel"
          : stop.mode === "taxi"
          ? `taxi-${stop.taxi ?? "urban"}-dot-sel`
          : `${stop.mode}-dot-sel`;
    if (!map.hasImage(image)) {
      map.addImage(
        image,
        boat
          ? stopDotHighlight("ferry", "#0c6e8a")
          : citybus
            ? stopDotHighlight("bus", "#FACC15")
            : stop.mode === "taxi"
              ? taxiDotHighlight(stop.taxi ?? "urban")
              : stopDotHighlight(stop.mode),
        { pixelRatio: stopIconPixelRatio },
      );
    }
    return image;
  }
  const image = boat
    ? "ferry-boat-sel"
    : citybus
      ? "citybus-sel"
      : lantauBus
        ? "lantau-bus-sel"
        : stop.mode === "taxi"
        ? `taxi-${stop.taxi ?? "urban"}-sel`
        : `${stop.mode}-sel`;
  if (!map.hasImage(image)) {
    map.addImage(
      image,
      boat
        ? ferryBoatSignHighlight()
        : citybus
          ? citybusSignHighlight()
          : lantauBus
            ? lantauBusSignHighlight()
            : stop.mode === "taxi"
            ? taxiSignHighlight(stop.taxi ?? "urban")
            : stopIconHighlight(stop.mode),
      { pixelRatio: stopIconPixelRatio },
    );
  }
  return image;
}
