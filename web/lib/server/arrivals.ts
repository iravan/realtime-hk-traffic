import { cache, singleflight } from "./cache";
import {
  arrivalDestination,
  combineName,
  getCatalog,
  getCityRoutes,
  getStop,
  mtrLabel,
} from "./catalog";
import { fetchJson, utcNowRfc3339Secs } from "./http";
import type { FerrySailing, Row, Snapshot, Stop } from "./types";

const ETA_TTL_SECS = 60;
const NLB_STOP_ROUTES_KEY = "nlb:stop_routes:v1";
const NLB_STOP_ROUTES_TTL_SECS = 24 * 60 * 60;
const HK_OFFSET_MS = 8 * 60 * 60 * 1000;

export type ArrivalsResult =
  | { status: 200; body: string }
  | { status: 404; error: "unknown stop" | "no arrivals" | "snapshot is gone" };

type NlbStopRouteMap = Record<string, Array<[number, string]>>;

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatHkHm(utcMs: number): string {
  const hk = new Date(utcMs + HK_OFFSET_MS);
  return `${pad2(hk.getUTCHours())}:${pad2(hk.getUTCMinutes())}`;
}

function arrivalClock(minutes: number): string {
  return formatHkHm(Date.now() + minutes * 60_000);
}

function minutesUntilIso(eta: string): number | null {
  const ms = Date.parse(eta);
  if (!Number.isFinite(ms)) return null;
  const seconds = Math.trunc((ms - Date.now()) / 1000);
  return Math.max(0, Math.trunc(seconds / 60));
}

function minutesFromMs(whenMs: number): number | null {
  const seconds = Math.trunc((whenMs - Date.now()) / 1000);
  if (seconds < -90) return null;
  return Math.max(0, Math.trunc(seconds / 60));
}

function parseHkStamp(date: string, clock: string): number | null {
  const dm = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const tm = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(clock.trim());
  if (!dm || !tm) return null;
  const year = Number(dm[1]);
  const month = Number(dm[2]);
  const day = Number(dm[3]);
  const hour = Number(tm[1]);
  const minute = Number(tm[2]);
  const second = tm[3] ? Number(tm[3]) : 0;
  if (hour > 23 || minute > 59 || second > 59) return null;
  return Date.UTC(year, month - 1, day, hour, minute, second) - HK_OFFSET_MS;
}

function nearestClock(generatedMs: number, clock: string, offsetMs: number): number | null {
  const tm = /^(\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(clock.trim());
  if (!tm) return null;
  const hour = Number(tm[1]);
  const minute = Number(tm[2]);
  const second = tm[3] ? Number(tm[3]) : 0;
  if (hour > 23 || minute > 59 || second > 59) return null;
  const local = new Date(generatedMs + offsetMs);
  const year = local.getUTCFullYear();
  const month = local.getUTCMonth();
  const day = local.getUTCDate();

  let best: number | null = null;
  let bestAbs = Number.POSITIVE_INFINITY;
  for (const delta of [-1, 0, 1]) {
    const candidateMs = Date.UTC(year, month, day + delta, hour, minute, second) - offsetMs;
    const abs = Math.abs(candidateMs - generatedMs);
    if (abs < bestAbs) {
      bestAbs = abs;
      best = candidateMs;
    }
  }
  return best;
}

function parseRfc3339OffsetMs(stamp: string): number {
  if (stamp.endsWith("Z") || stamp.endsWith("z")) return 0;
  const m = /([+-])(\d{2}):(\d{2})$/.exec(stamp);
  if (!m) return HK_OFFSET_MS;
  const sign = m[1] === "-" ? -1 : 1;
  return sign * (Number(m[2]) * 60 + Number(m[3])) * 60_000;
}

function jsonInt(val: unknown): number | null {
  if (typeof val === "number" && Number.isFinite(val)) return Math.trunc(val);
  if (typeof val === "string") {
    const n = Number.parseInt(val, 10);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  fn: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let nextIndex = 0;
  const workerCount = Math.min(limit, items.length);
  await Promise.all(
    Array.from({ length: workerCount }, async () => {
      while (nextIndex < items.length) {
        const idx = nextIndex++;
        results[idx] = await fn(items[idx]);
      }
    }),
  );
  return results;
}

function emptySnapshot(): Snapshot {
  return {
    fetched_at: utcNowRfc3339Secs(),
    live: true,
    rows: [],
  };
}

function mergeSnapshots(parts: Snapshot[]): Snapshot | null {
  if (parts.length === 0) return null;
  const rows: Row[] = [];
  const seen = new Set<string>();
  let status: string | undefined;
  let live = false;
  for (const part of parts) {
    live = live || part.live;
    if (!status && part.status) status = part.status;
    for (const row of part.rows) {
      const key = `${row.route}|${row.destination}|${row.minutes ?? ""}|${row.time ?? ""}`;
      if (!seen.has(key)) {
        seen.add(key);
        rows.push(row);
      }
    }
  }
  const snapshot: Snapshot = {
    fetched_at: utcNowRfc3339Secs(),
    live,
    rows,
  };
  if (status) snapshot.status = status;
  return snapshot;
}

async function mtrArrivals(stop: Stop): Promise<Snapshot | null> {
  const code = stop.mtrCode;
  if (!code) return null;
  const fetched = await Promise.all(
    stop.mtrLines.map(async (line) => {
      const url = `https://rt.data.gov.hk/v1/transport/mtr/getSchedule.php?line=${encodeURIComponent(line)}&sta=${encodeURIComponent(code)}`;
      const parsed = await fetchJson<{
        isdelay?: string;
        data?: Record<
          string,
          {
            UP?: Array<{ valid?: string; dest?: string; ttnt?: string; time?: string }>;
            DOWN?: Array<{ valid?: string; dest?: string; ttnt?: string; time?: string }>;
          }
        >;
      }>(url);
      return { line, parsed };
    }),
  );

  const rows: Row[] = [];
  let delayed = false;
  for (const { line, parsed } of fetched) {
    if (!parsed) continue;
    if (parsed.isdelay === "Y") delayed = true;
    const entry = parsed.data;
    if (!entry) continue;
    for (const trains of Object.values(entry)) {
      for (const direction of ["UP", "DOWN"] as const) {
        const list = trains?.[direction];
        if (!Array.isArray(list)) continue;
        for (const train of list) {
          if (train.valid === "N") continue;
          const dest = train.dest ?? "";
          const ttnt = train.ttnt !== undefined ? Number.parseInt(train.ttnt, 10) : Number.NaN;
          const minutes = Number.isFinite(ttnt) ? ttnt : undefined;
          const rawTime = train.time;
          const time = rawTime ? (rawTime.split(" ")[1] ?? rawTime) : undefined;
          const row: Row = {
            route: line,
            destination: mtrLabel(dest),
          };
          if (minutes !== undefined) row.minutes = minutes;
          if (time !== undefined) row.time = time;
          rows.push(row);
        }
      }
    }
  }

  rows.sort((a, b) => {
    const byRoute = a.route.localeCompare(b.route);
    if (byRoute !== 0) return byRoute;
    const byDest = a.destination.localeCompare(b.destination);
    if (byDest !== 0) return byDest;
    return (a.minutes ?? Number.MAX_SAFE_INTEGER) - (b.minutes ?? Number.MAX_SAFE_INTEGER);
  });
  rows.length = Math.min(rows.length, 16);

  const snapshot: Snapshot = {
    fetched_at: utcNowRfc3339Secs(),
    live: true,
    rows,
  };
  if (delayed) snapshot.status = "delayed";
  return snapshot;
}

async function lrtArrivals(stop: Stop): Promise<Snapshot | null> {
  const stationId = stop.mtrCode ?? stop.id.replace(/^mtr:LRT:/, "");
  const url = `https://rt.data.gov.hk/v1/transport/mtr/lrt/getSchedule?station_id=${encodeURIComponent(stationId)}&with_special=1`;
  const parsed = await fetchJson<{
    platform_list?: Array<{
      route_list?: Array<{
        route_no?: string;
        dest_ch?: string;
        dest_en?: string;
        time_en?: string;
        time_ch?: string;
      }>;
    }>;
  }>(url);
  if (!parsed) return null;

  const rows: Row[] = [];
  for (const platform of parsed.platform_list ?? []) {
    for (const route of platform.route_list ?? []) {
      const destTc = (route.dest_ch ?? "").trim();
      const destEn = (route.dest_en ?? "").trim();
      const row: Row = {
        route: route.route_no ?? "",
        destination: combineName(destTc, destEn),
      };
      const time = route.time_en ?? route.time_ch;
      if (time) row.time = time;
      rows.push(row);
    }
  }
  rows.length = Math.min(rows.length, 16);
  return {
    fetched_at: utcNowRfc3339Secs(),
    live: true,
    rows,
  };
}

interface EtaItem {
  route?: string;
  dir?: string;
  seq?: number;
  eta_seq?: number;
  eta?: string;
  dest?: string;
  dest_tc?: string;
  dest_en?: string;
}

function citybusRowKey(item: EtaItem): string {
  return `${item.route ?? ""}|${item.dir ?? ""}|${item.seq ?? 0}|${item.eta_seq ?? 0}|${item.eta ?? ""}`;
}

async function etaRows(url: string): Promise<EtaItem[] | null> {
  const parsed = await fetchJson<{ data?: EtaItem[] }>(url);
  return Array.isArray(parsed?.data) ? parsed.data : null;
}

async function getNlbRoutesForStop(stopId: number): Promise<Array<[number, string]> | null> {
  const cached = cache.get(NLB_STOP_ROUTES_KEY);
  if (cached) {
    try {
      const map = JSON.parse(cached) as NlbStopRouteMap;
      if (Object.keys(map).length > 0) {
        return map[String(stopId)] ?? [];
      }
    } catch {
      // Refetch below.
    }
  }

  const map = await singleflight("nlb:stop_routes", async () => {
    const again = cache.get(NLB_STOP_ROUTES_KEY);
    if (again) {
      try {
        const parsed = JSON.parse(again) as NlbStopRouteMap;
        if (Object.keys(parsed).length > 0) return parsed;
      } catch {
        // Refetch below.
      }
    }

    const routesRes = await fetchJson<{ routes?: Array<{ routeId?: unknown; routeNo?: string }> }>(
      "https://rt.data.gov.hk/v2/transport/nlb/route.php?action=list",
    );
    const routeList = routesRes?.routes;
    if (!Array.isArray(routeList)) return null;

    const pairs: Array<[number, string]> = [];
    for (const r of routeList) {
      const routeId = jsonInt(r.routeId);
      if (routeId === null) continue;
      pairs.push([routeId, r.routeNo ?? ""]);
    }

    const fetched = await mapWithConcurrency(pairs, 8, async ([routeId, routeNo]) => {
      const res = await fetchJson<{ stops?: Array<{ stopId?: unknown }> }>(
        `https://rt.data.gov.hk/v2/transport/nlb/stop.php?action=list&routeId=${routeId}`,
      );
      if (!Array.isArray(res?.stops)) return null;
      const stopIds = res.stops
        .map((s) => jsonInt(s.stopId))
        .filter((id): id is number => id !== null);
      return { routeId, routeNo, stopIds };
    });

    const nextMap: NlbStopRouteMap = {};
    for (const entry of fetched) {
      if (!entry) continue;
      for (const sid of entry.stopIds) {
        const key = String(sid);
        const list = (nextMap[key] ??= []);
        if (!list.some(([id]) => id === entry.routeId)) {
          list.push([entry.routeId, entry.routeNo]);
        }
      }
    }
    if (Object.keys(nextMap).length === 0) return null;
    cache.setEx(NLB_STOP_ROUTES_KEY, JSON.stringify(nextMap), NLB_STOP_ROUTES_TTL_SECS);
    return nextMap;
  });

  if (!map) return null;
  return map[String(stopId)] ?? [];
}

async function nlbArrivals(stop: Stop): Promise<Snapshot | null> {
  const stopId = Number.parseInt(stop.id.slice("bus:nlb:".length), 10);
  if (!Number.isFinite(stopId)) return null;
  const routes = await getNlbRoutesForStop(stopId);
  if (!routes) return null;

  const fetched = await Promise.all(
    routes.map(async ([routeId, routeNo]) => {
      const res = await fetchJson<{
        estimatedArrivals?: Array<{ estimatedArrivalTime?: string; departed?: unknown }>;
      }>(
        `https://rt.data.gov.hk/v2/transport/nlb/stop.php?action=estimatedArrivals&routeId=${routeId}&stopId=${stopId}&language=en`,
      );
      return Array.isArray(res?.estimatedArrivals) ? { routeNo, arrivals: res.estimatedArrivals } : null;
    }),
  );

  const rows: Row[] = [];
  for (const entry of fetched) {
    if (!entry) continue;
    for (const a of entry.arrivals) {
      const timeStr = a.estimatedArrivalTime ?? "";
      const match = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(timeStr);
      if (!match) continue;
      const whenMs = parseHkStamp(match[1], match[2]);
      if (whenMs === null) continue;
      const minutes = Math.max(0, Math.trunc((whenMs - Date.now()) / 1000 / 60));
      const departed = jsonInt(a.departed) ?? 0;
      const row: Row = {
        route: entry.routeNo,
        destination: "",
        minutes,
      };
      if (departed === 0) row.not_departed = true;
      rows.push(row);
    }
  }
  rows.sort((a, b) => (a.minutes ?? Number.MAX_SAFE_INTEGER) - (b.minutes ?? Number.MAX_SAFE_INTEGER));
  rows.length = Math.min(rows.length, 16);
  return {
    fetched_at: utcNowRfc3339Secs(),
    live: true,
    rows,
  };
}

async function busArrivals(stop: Stop): Promise<Snapshot | null> {
  if (stop.id.startsWith("bus:nlb:")) return nlbArrivals(stop);
  const raw = stop.id.split(":")[2];
  if (!raw) return null;
  const isCitybus = stop.id.startsWith("bus:ctb:");
  const catalog = getCatalog();
  const routes = isCitybus ? await getCityRoutes() : undefined;
  const places = isCitybus ? catalog.cityPlaces : [];

  let rowsIn: EtaItem[] | null;
  const chineseDest = new Map<string, string>();
  if (isCitybus) {
    const [english, chinese] = await Promise.all([
      etaRows(`https://rt.data.gov.hk/v1/transport/batch/stop-eta/CTB/${encodeURIComponent(raw)}?lang=en`),
      etaRows(
        `https://rt.data.gov.hk/v1/transport/batch/stop-eta/CTB/${encodeURIComponent(raw)}?lang=zh-Hant`,
      ),
    ]);
    rowsIn = english;
    if (chinese) {
      for (const item of chinese) {
        if (typeof item.dest === "string") {
          chineseDest.set(citybusRowKey(item), item.dest);
        }
      }
    }
  } else {
    rowsIn = await etaRows(`https://data.etabus.gov.hk/v1/transport/kmb/stop-eta/${encodeURIComponent(raw)}`);
  }
  if (!rowsIn) return null;

  const rows: Row[] = [];
  for (const item of rowsIn) {
    const route = item.route ?? "";
    const paired = chineseDest.get(citybusRowKey(item));
    const tc = paired ?? item.dest_tc ?? "";
    const en = item.dest_en ?? item.dest ?? "";
    const dir = item.dir ?? "";
    const destination = arrivalDestination(routes?.get(route), places, dir, tc, en);
    const eta = item.eta ?? "";
    if (!eta) continue;
    const minutes = minutesUntilIso(eta);
    if (minutes === null) continue;
    rows.push({
      route,
      destination,
      minutes,
      time: arrivalClock(minutes),
    });
  }
  rows.sort((a, b) => (a.minutes ?? Number.MAX_SAFE_INTEGER) - (b.minutes ?? Number.MAX_SAFE_INTEGER));
  rows.length = Math.min(rows.length, 16);
  return {
    fetched_at: utcNowRfc3339Secs(),
    live: true,
    rows,
  };
}

function gmbNotDeparted(remark: string): boolean {
  return remark === "未開出" || remark === "未开出";
}

async function fetchGmbDirections(routeIds: number[]): Promise<Map<string, string>> {
  const catalog = getCatalog();
  const missing = [...new Set(routeIds.filter((id) => !catalog.gmbDirections.has(id)))];
  if (missing.length > 0) {
    const fetched = await Promise.all(
      missing.map(async (id) => {
        const parsed = await fetchJson<{
          data?: Array<{
            directions?: Array<{ route_seq?: number; dest_tc?: string; dest_en?: string }>;
          }>;
        }>(`https://data.etagmb.gov.hk/route/${id}`);
        if (!parsed?.data) return null;
        const map = new Map<number, string>();
        for (const variant of parsed.data) {
          for (const dir of variant.directions ?? []) {
            if (typeof dir.route_seq !== "number") continue;
            const dest = combineName((dir.dest_tc ?? "").trim(), (dir.dest_en ?? "").trim());
            if (dest) map.set(dir.route_seq, dest);
          }
        }
        return { id, map };
      }),
    );
    for (const item of fetched) {
      if (item && !catalog.gmbDirections.has(item.id)) {
        catalog.gmbDirections.set(item.id, item.map);
      }
    }
  }
  const destinations = new Map<string, string>();
  for (const id of routeIds) {
    const dirs = catalog.gmbDirections.get(id);
    if (!dirs) continue;
    for (const [seq, dest] of dirs) {
      destinations.set(`${id}:${seq}`, dest);
    }
  }
  return destinations;
}

async function minibusArrivals(stop: Stop): Promise<Snapshot | null> {
  const raw = stop.id.slice("minibus:".length);
  if (!raw) return null;
  const parsed = await fetchJson<{
    data?: Array<{
      route_id?: number;
      route_seq?: number;
      eta?: Array<{ diff?: number; remarks_tc?: string }>;
    }>;
  }>(`https://data.etagmb.gov.hk/eta/stop/${encodeURIComponent(raw)}`);
  if (!Array.isArray(parsed?.data)) return null;

  const routeIds = parsed.data
    .map((g) => g.route_id)
    .filter((id): id is number => typeof id === "number");
  const destinations = await fetchGmbDirections(routeIds);
  const gmbRoutes = getCatalog().gmbRoutes;

  const rows: Row[] = [];
  for (const group of parsed.data) {
    const route = typeof group.route_id === "number" ? (gmbRoutes.get(group.route_id) ?? "") : "";
    const destination =
      typeof group.route_id === "number" && typeof group.route_seq === "number"
        ? (destinations.get(`${group.route_id}:${group.route_seq}`) ?? "")
        : "";
    for (const eta of group.eta ?? []) {
      const minutes = typeof eta.diff === "number" ? eta.diff : undefined;
      const row: Row = { route, destination };
      if (minutes !== undefined) {
        row.minutes = minutes;
        row.time = arrivalClock(minutes);
      }
      if (gmbNotDeparted(eta.remarks_tc ?? "")) {
        row.not_departed = true;
      }
      rows.push(row);
    }
  }
  rows.sort((a, b) => (a.minutes ?? Number.MAX_SAFE_INTEGER) - (b.minutes ?? Number.MAX_SAFE_INTEGER));
  rows.length = Math.min(rows.length, 16);
  return {
    fetched_at: utcNowRfc3339Secs(),
    live: true,
    rows,
  };
}

function hkkfShown(item: { date?: string; session_time?: string; ETA?: string }): number | null {
  if (typeof item.date === "string" && typeof item.session_time === "string") {
    const departs = parseHkStamp(item.date, item.session_time);
    if (departs !== null && minutesFromMs(departs) !== null) {
      return departs;
    }
  }
  if (typeof item.ETA === "string") {
    const etaMs = Date.parse(item.ETA);
    return Number.isFinite(etaMs) ? etaMs : null;
  }
  return null;
}

function sunShown(item: {
  date_timestamp?: string;
  eta?: string;
  depart_time?: string;
}): number | null {
  if (typeof item.date_timestamp !== "string") return null;
  const generatedMs = Date.parse(item.date_timestamp);
  if (!Number.isFinite(generatedMs)) return null;
  const offsetMs = parseRfc3339OffsetMs(item.date_timestamp);

  for (const key of ["eta", "depart_time"] as const) {
    const clock = item[key];
    if (typeof clock !== "string" || !clock) continue;
    const whenMs = clock.includes("T")
      ? (() => {
          const ms = Date.parse(clock);
          return Number.isFinite(ms) ? ms : null;
        })()
      : nearestClock(generatedMs, clock, offsetMs);
    if (whenMs === null) continue;
    if (Math.trunc((whenMs - generatedMs) / 1000) >= -90) {
      return whenMs;
    }
  }
  return null;
}

async function fetchFerrySailing(sailing: FerrySailing): Promise<Row[] | null> {
  const url =
    sailing.op === "hkkf"
      ? `https://www.hkkfeta.com/opendata/eta/${encodeURIComponent(sailing.route)}/${encodeURIComponent(sailing.direction ?? "")}`
      : sailing.op === "sun"
        ? `https://www.sunferry.com.hk/eta/?route=${encodeURIComponent(sailing.route)}`
        : null;
  if (!url) return null;

  const parsed = await fetchJson<{ data?: Array<Record<string, unknown>> }>(url);
  if (!Array.isArray(parsed?.data)) return null;

  const rows: Row[] = [];
  for (const item of parsed.data) {
    const whenMs =
      sailing.op === "hkkf"
        ? hkkfShown(item as { date?: string; session_time?: string; ETA?: string })
        : sunShown(item as { date_timestamp?: string; eta?: string; depart_time?: string });
    if (whenMs === null) continue;
    const minutes = minutesFromMs(whenMs);
    if (minutes === null) continue;
    rows.push({
      route: sailing.label,
      destination: sailing.destination,
      minutes,
      time: formatHkHm(whenMs),
      operator: sailing.op,
    });
  }
  return rows;
}

async function ferryArrivals(stop: Stop): Promise<Snapshot | null> {
  const pier = stop.id.slice("ferry:".length);
  const sailings = getCatalog().ferrySailings.get(pier) ?? [];
  if (sailings.length === 0) return emptySnapshot();

  const fetched = await Promise.all(sailings.map(fetchFerrySailing));
  if (fetched.every((part) => part === null)) return null;

  const rows: Row[] = [];
  for (const part of fetched) {
    if (part) rows.push(...part);
  }
  rows.sort((a, b) => (a.minutes ?? Number.MAX_SAFE_INTEGER) - (b.minutes ?? Number.MAX_SAFE_INTEGER));
  rows.length = Math.min(rows.length, 16);
  return {
    fetched_at: utcNowRfc3339Secs(),
    live: true,
    rows,
  };
}

async function fetchArrivalsForMember(stop: Stop): Promise<Snapshot | null> {
  switch (stop.mode) {
    case "mtr":
      return stop.id.startsWith("mtr:LRT:") ? lrtArrivals(stop) : mtrArrivals(stop);
    case "bus":
      return busArrivals(stop);
    case "minibus":
      return minibusArrivals(stop);
    case "ferry":
      return ferryArrivals(stop);
    default:
      return null;
  }
}

export async function getArrivalsForStop(rawId: string): Promise<ArrivalsResult> {
  const found = getStop(rawId);
  if (!found) {
    return { status: 404, error: "unknown stop" };
  }
  const { id, stop } = found;
  if (stop.mode === "taxi") {
    return { status: 404, error: "no arrivals" };
  }

  const cacheKey = `arrivals:${id}`;
  const cached = cache.get(cacheKey);
  if (cached) {
    return { status: 200, body: cached };
  }

  const body = await singleflight(cacheKey, async () => {
    const again = cache.get(cacheKey);
    if (again) return again;

    const fetched = await Promise.all(
      stop.memberIds.map((memberId) =>
        fetchArrivalsForMember({ ...stop, id: memberId, memberIds: [memberId] }),
      ),
    );
    const parts = fetched.filter((part): part is Snapshot => part !== null);
    const snapshot = mergeSnapshots(parts);
    if (!snapshot) return null;

    const serialized = JSON.stringify(snapshot);
    cache.setEx(cacheKey, serialized, ETA_TTL_SECS);
    return serialized;
  });

  if (!body) {
    return { status: 404, error: "snapshot is gone" };
  }
  return { status: 200, body };
}
