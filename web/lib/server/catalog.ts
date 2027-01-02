import { readFileSync } from "node:fs";
import path from "node:path";
import { fetchJson } from "./http";
import type { FerrySailing, RouteEnds, Stop, StopOut } from "./types";

interface BundledStop {
  id: string;
  mode: string;
  name: string;
  name_tc?: string;
  name_en?: string;
  latitude: number;
  longitude: number;
}

interface MtrStation {
  code: string;
  name_tc: string;
  name_en: string;
  lat: number;
  lng: number;
  lines: string[];
}

interface LrtStop {
  id: string;
  name_tc: string;
  name_en: string;
  lat: number;
  lng: number;
  stop_id: string;
}

interface CityRouteName {
  route: string;
  orig_tc?: string;
  orig_en?: string;
  dest_tc?: string;
  dest_en?: string;
}

export interface CatalogState {
  byId: Map<string, Stop>;
  byLocation: Map<string, string>;
  byMember: Map<string, string>;
  mtrLabels: Map<string, string>;
  gmbRoutes: Map<number, string>;
  gmbDirections: Map<number, Map<number, string>>;
  cityRoutes: Map<string, RouteEnds>;
  cityPlaces: Array<[string, string]>;
  ferrySailings: Map<string, FerrySailing[]>;
}

const BUNDLED_STOP_FILES = [
  "stops-mtr.json",
  "stops-bus.json",
  "stops-minibus.json",
  "stops-ferry.json",
  "stops-taxi.json",
  "stops-tram.json",
] as const;

const globalForCatalog = globalThis as typeof globalThis & {
  __hkTrafficCatalog?: CatalogState;
};

function dataDir(): string {
  return path.join(process.cwd(), "data");
}

function readDataJson<T>(filename: string): T {
  const raw = readFileSync(path.join(dataDir(), filename), "utf8");
  return JSON.parse(raw) as T;
}

export function combineName(tc: string, en: string): string {
  if (!tc) return en;
  if (!en) return tc;
  return `${tc} ${en}`;
}

function makeStop(
  id: string,
  mode: string,
  name: string,
  latitude: number,
  longitude: number,
  tc?: string,
  en?: string,
): Stop {
  const nameTc = tc?.trim() || undefined;
  const nameEn = en?.trim() || undefined;
  return {
    id,
    mode,
    name,
    nameTc,
    nameEn,
    latitude,
    longitude,
    mtrLines: [],
    memberIds: [id],
  };
}

function locationKey(stop: Stop): string {
  return `${stop.mode}:${stop.latitude.toFixed(6)}:${stop.longitude.toFixed(6)}`;
}

function indexStops(state: CatalogState, stops: Stop[]): void {
  for (const stop of stops) {
    const key = locationKey(stop);
    const owner = state.byLocation.get(key);
    const kept = owner ? state.byId.get(owner) : undefined;
    if (owner && kept) {
      const ownsLocation = stop.id === owner;
      for (const member of stop.memberIds) {
        state.byMember.set(member, owner);
        if (!kept.memberIds.includes(member)) {
          kept.memberIds.push(member);
        }
      }
      const hasLiveNames = ownsLocation && Boolean(stop.nameTc || stop.nameEn);
      if (stop.mtrLines.length > 0) {
        kept.mtrLines = stop.mtrLines;
        kept.mtrCode = stop.mtrCode;
        kept.name = stop.name;
      } else if (hasLiveNames) {
        kept.name = stop.name;
      }
      if (hasLiveNames) {
        kept.nameTc = stop.nameTc;
        kept.nameEn = stop.nameEn;
      }
      if (!kept.mtrCode && stop.mtrCode) {
        kept.mtrCode = stop.mtrCode;
      }
    } else {
      state.byLocation.set(key, stop.id);
      state.byMember.set(stop.id, stop.id);
      state.byId.set(stop.id, stop);
    }
  }
}

export function getCatalog(): CatalogState {
  if (globalForCatalog.__hkTrafficCatalog) {
    return globalForCatalog.__hkTrafficCatalog;
  }

  const state: CatalogState = {
    byId: new Map(),
    byLocation: new Map(),
    byMember: new Map(),
    mtrLabels: new Map(),
    gmbRoutes: new Map(),
    gmbDirections: new Map(),
    cityRoutes: new Map(),
    cityPlaces: [],
    ferrySailings: new Map(),
  };

  for (const filename of BUNDLED_STOP_FILES) {
    try {
      const parsed = readDataJson<{ stops: BundledStop[] }>(filename);
      const stops = parsed.stops.map((s) =>
        makeStop(s.id, s.mode, s.name, s.latitude, s.longitude, s.name_tc, s.name_en),
      );
      indexStops(state, stops);
    } catch (error) {
      console.error(`bundled ${filename} unreadable:`, error);
    }
  }

  try {
    const stations = readDataJson<MtrStation[]>("mtr.json");
    const mtrStops: Stop[] = [];
    for (const station of stations) {
      const label = combineName(station.name_tc, station.name_en);
      state.mtrLabels.set(station.code, label);
      const stop = makeStop(`mtr:${station.code}`, "mtr", label, station.lat, station.lng);
      stop.mtrCode = station.code;
      stop.mtrLines = station.lines;
      mtrStops.push(stop);
    }
    indexStops(state, mtrStops);
  } catch (error) {
    console.error("bundled mtr.json unreadable:", error);
  }

  try {
    const lrtRaw = readDataJson<LrtStop[]>("lrt-stops.json");
    const lrtStops: Stop[] = lrtRaw.map((stop) => {
      const s = makeStop(
        stop.id,
        "mtr",
        combineName(stop.name_tc, stop.name_en),
        stop.lat,
        stop.lng,
        stop.name_tc,
        stop.name_en,
      );
      s.mtrCode = stop.stop_id;
      return s;
    });
    indexStops(state, lrtStops);
  } catch (error) {
    console.error("bundled lrt-stops.json unreadable:", error);
  }

  try {
    const gmbRaw = readDataJson<Record<string, string>>("gmb-routes.json");
    for (const [id, code] of Object.entries(gmbRaw)) {
      const num = Number.parseInt(id, 10);
      if (Number.isFinite(num)) {
        state.gmbRoutes.set(num, code);
      }
    }
  } catch (error) {
    console.error("bundled gmb-routes.json unreadable:", error);
  }

  try {
    const ferryRaw = readDataJson<Record<string, FerrySailing[]>>("ferry-departures.json");
    for (const [pier, sailings] of Object.entries(ferryRaw)) {
      state.ferrySailings.set(pier, sailings);
    }
  } catch (error) {
    console.error("bundled ferry-departures.json unreadable:", error);
  }

  // Precompute Citybus stop name pairs once for destination translation.
  for (const stop of state.byId.values()) {
    if (!stop.id.startsWith("bus:ctb:")) continue;
    if (stop.nameTc && stop.nameEn) {
      state.cityPlaces.push([stop.nameTc, stop.nameEn]);
    } else {
      const split = bilingualName(stop.name);
      if (split) state.cityPlaces.push(split);
    }
  }

  globalForCatalog.__hkTrafficCatalog = state;
  return state;
}

export function ownerId(id: string): string {
  return getCatalog().byMember.get(id) ?? id;
}

export function getStop(id: string): { id: string; stop: Stop } | null {
  const catalog = getCatalog();
  const resolvedId = catalog.byMember.get(id) ?? id;
  const stop = catalog.byId.get(resolvedId);
  if (!stop) return null;
  return { id: resolvedId, stop };
}

export function mtrLabel(code: string): string {
  return getCatalog().mtrLabels.get(code) ?? code;
}

export function listStopsInBounds(
  south: number,
  west: number,
  north: number,
  east: number,
  modes?: string[],
): StopOut[] {
  const catalog = getCatalog();
  const allowed = modes && modes.length > 0 ? new Set(modes) : null;
  const matched: StopOut[] = [];
  for (const stop of catalog.byId.values()) {
    if (allowed && !allowed.has(stop.mode)) continue;
    if (!inBox(stop.latitude, stop.longitude, south, west, north, east)) continue;
    const out: StopOut = {
      id: stop.id,
      mode: stop.mode,
      name: stop.name,
      latitude: stop.latitude,
      longitude: stop.longitude,
    };
    if (stop.nameTc) out.name_tc = stop.nameTc;
    if (stop.nameEn) out.name_en = stop.nameEn;
    matched.push(out);
  }
  return matched;
}

function inBox(
  lat: number,
  lng: number,
  south: number,
  west: number,
  north: number,
  east: number,
): boolean {
  if (lat < south || lat > north) return false;
  return west <= east ? lng >= west && lng <= east : lng >= west || lng <= east;
}

export async function getCityRoutes(): Promise<Map<string, RouteEnds>> {
  const catalog = getCatalog();
  if (catalog.cityRoutes.size > 0) return catalog.cityRoutes;
  const parsed = await fetchJson<{ data?: CityRouteName[] }>(
    "https://rt.data.gov.hk/v2/transport/citybus/route/CTB",
  );
  if (!parsed?.data) return catalog.cityRoutes;
  if (catalog.cityRoutes.size === 0) {
    for (const route of parsed.data) {
      catalog.cityRoutes.set(route.route, {
        originTc: route.orig_tc ?? "",
        originEn: route.orig_en ?? "",
        destTc: route.dest_tc ?? "",
        destEn: route.dest_en ?? "",
      });
    }
  }
  return catalog.cityRoutes;
}

/**
 * Catalogue names are one string, e.g. "半島酒店 The Peninsula". The English
 * half starts at the first Latin word after the last CJK character.
 */
export function bilingualName(name: string): [string, string] | null {
  const trimmed = name.trim();
  let afterCjk: number | null = null;
  for (let i = 0; i < trimmed.length; i++) {
    const code = trimmed.codePointAt(i);
    if (code === undefined) continue;
    const width = code > 0xffff ? 2 : 1;
    if (code >= 0x3400 && code <= 0x9fff) {
      afterCjk = i + width;
    }
    if (width === 2) i++;
  }
  if (afterCjk === null) return null;
  let index = afterCjk;
  while (index < trimmed.length) {
    const ch = trimmed[index];
    if (/\s/.test(ch) || /[A-Za-z]/.test(ch)) break;
    index++;
  }
  const chinese = trimmed.slice(0, index).trim();
  const english = trimmed.slice(index).trim();
  if (!chinese || !/^[A-Za-z]/.test(english)) return null;
  return [chinese, english];
}

function plainPlace(value: string): string {
  let out = "";
  let spaced = false;
  for (const ch of value) {
    if (ch === "(" || ch === ")" || ch === "（" || ch === "）" || /\s/.test(ch)) {
      spaced = out.length > 0;
      continue;
    }
    if (spaced) {
      out += " ";
      spaced = false;
    }
    out += ch.toLowerCase();
  }
  return out;
}

function samePlace(full: string, short: string): boolean {
  const f = plainPlace(full);
  const s = plainPlace(short);
  if (!s || !f) return false;
  return f === s || f.startsWith(`${s} `) || f.startsWith(`${s}/`) || f.startsWith(`${s} /`);
}

function stripParenGroups(value: string): string {
  let out = "";
  let depth = 0;
  for (const ch of value) {
    if (ch === "(" || ch === "（") {
      depth++;
    } else if ((ch === ")" || ch === "）") && depth > 0) {
      depth--;
    } else if (depth === 0) {
      out += ch;
    }
  }
  return out;
}

function parenthetical(eta: string, routeEn: string): boolean {
  const bare = plainPlace(stripParenGroups(eta));
  const route = plainPlace(routeEn);
  return bare.length > 0 && bare === route && plainPlace(eta) !== route;
}

function matchRouteEnds(ends: RouteEnds, dir: string, english: string): string | null {
  const inbound = dir.toUpperCase() === "I" || dir.toLowerCase() === "inbound";
  const first: [string, string] = inbound
    ? [ends.originTc, ends.originEn]
    : [ends.destTc, ends.destEn];
  const second: [string, string] = inbound
    ? [ends.destTc, ends.destEn]
    : [ends.originTc, ends.originEn];
  for (const [tc, en] of [first, second]) {
    if (samePlace(en, english)) return combineName(tc, en);
  }
  for (const [tc, en] of [first, second]) {
    if (parenthetical(english, en)) return combineName(tc, english);
  }
  return null;
}

function matchPlace(places: Array<[string, string]>, english: string): string | null {
  let bestLen = 0;
  let best: string | null = null;
  let conflict = false;
  for (const [chinese, place] of places) {
    if (!samePlace(english, place) && !samePlace(place, english)) continue;
    if (place.length > bestLen) {
      bestLen = place.length;
      best = chinese;
      conflict = false;
    } else if (place.length === bestLen && best !== chinese) {
      conflict = true;
    }
  }
  return conflict ? null : best;
}

export function arrivalDestination(
  ends: RouteEnds | undefined,
  places: Array<[string, string]>,
  dir: string,
  tc: string,
  en: string,
): string {
  const t = tc.trim();
  const e = en.trim();
  if (t && e) return combineName(t, e);
  if (t) return t;
  if (ends) {
    const matched = matchRouteEnds(ends, dir, e);
    if (matched) return matched;
  }
  const chinese = matchPlace(places, e);
  if (chinese) return combineName(chinese, e);
  return e;
}
