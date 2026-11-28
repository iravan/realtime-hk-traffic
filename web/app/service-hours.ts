import type { Mode } from "./stop-icon";

// One contiguous stretch of service. `days` are ISO weekdays (1 = Monday,
// 7 = Sunday) for the day the window opens. A `to` earlier than `from` runs
// past midnight into the next day.
export type ServiceWindow = {
  days: number[];
  from: string;
  to: string;
};

export type Schedule = ServiceWindow[];

// `web/public/service-hours.json` ships every mode default, every MTR
// station, and the green-minibus routes the catalogue knows. A franchised bus
// route is keyed by operator (`bus:KMB:1`), because KMB, Citybus and New Lantao
// reuse route numbers. A bus route the headway feed does not list has no entry;
// the route panel must not substitute the bus default. A stop without a matching
// entry keeps the mode default, so the file never has to list every street stop.
export type ServiceHours = {
  timezone?: string;
  modes?: Partial<Record<Mode, Schedule>>;
  stations?: Record<string, Schedule>;
  routes?: Record<string, Schedule>;
};

type TimedStop = {
  id: string;
  mode: Mode;
  routes?: string[];
  // Set for stops served by an overnight bus or minibus route: the route is
  // still running while the mode default is closed.
  night?: boolean;
};

type Clock = { day: number; minute: number };

const defaultTimezone = "Asia/Hong_Kong";
const weekdayIndex: Record<string, number> = {
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
  Sun: 7,
};

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timezone: string): Intl.DateTimeFormat {
  let formatter = formatters.get(timezone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    });
    formatters.set(timezone, formatter);
  }
  return formatter;
}

// Service hours belong to the operator's clock, not the visitor's. A browser in
// London must still grey a Hong Kong stop at 3 a.m. Hong Kong time.
export function clockAt(now: Date, timezone = defaultTimezone): Clock {
  const parts = formatterFor(timezone).formatToParts(now);
  let day = 1;
  let hour = 0;
  let minute = 0;
  for (const part of parts) {
    if (part.type === "weekday") day = weekdayIndex[part.value] ?? day;
    if (part.type === "hour") hour = Number(part.value) ?? 0;
    if (part.type === "minute") minute = Number(part.value) ?? 0;
  }
  return { day, minute: hour * 60 + minute };
}

export function minutesOf(value: string): number {
  const [hour, minute] = value.split(":");
  return Number(hour) * 60 + Number(minute);
}

export function isWindowOpen(window: ServiceWindow, clock: Clock): boolean {
  const start = minutesOf(window.from);
  const end = minutesOf(window.to);
  if (end === start) return true;
  if (end > start) {
    return window.days.includes(clock.day) && clock.minute >= start && clock.minute < end;
  }
  // The window opened on the previous day and has not reached its close yet.
  const previous = clock.day === 1 ? 7 : clock.day - 1;
  return (
    (window.days.includes(clock.day) && clock.minute >= start) ||
    (window.days.includes(previous) && clock.minute < end)
  );
}

export function isScheduleOpen(schedule: Schedule, clock: Clock): boolean {
  return schedule.some((window) => isWindowOpen(window, clock));
}

// Human label for a schedule's windows. Times are formatted by the caller.
// When the close is earlier than the open, `overnight` marks that end as the
// next day.
export function serviceHoursLabel(
  schedule: Schedule,
  formatTime: (value: string) => string,
  overnight: (from: string, to: string) => string,
): string {
  return schedule
    .map((window) => {
      const from = formatTime(window.from);
      const to = formatTime(window.to);
      if (minutesOf(window.to) < minutesOf(window.from)) return overnight(from, to);
      return `${from}–${to}`;
    })
    .join(", ");
}

// One span from the earliest departure to the latest, across every window of a
// route. Weekday and Sunday windows share the label the route panel shows.
export function serviceSpanLabel(
  schedule: Schedule,
  formatTime: (value: string) => string,
  overnight: (from: string, to: string) => string,
): string {
  const fromRaw = schedule.reduce((earliest, window) =>
    minutesOf(window.from) < minutesOf(earliest) ? window.from : earliest,
  schedule[0].from);
  const opened = minutesOf(fromRaw);
  const toRaw = schedule.reduce((latest, window) => {
    const latestMinutes = minutesOf(latest) < opened ? minutesOf(latest) + 1440 : minutesOf(latest);
    const windowMinutes = minutesOf(window.to) < opened ? minutesOf(window.to) + 1440 : minutesOf(window.to);
    return windowMinutes > latestMinutes ? window.to : latest;
  }, schedule[0].to);
  const from = formatTime(fromRaw);
  const to = formatTime(toRaw);
  const closes = minutesOf(toRaw) < opened ? minutesOf(toRaw) + 1440 : minutesOf(toRaw);
  return closes >= 1440 ? overnight(from, to) : `${from}–${to}`;
}

// Operators the headway feed distinguishes. A joint route has one window, not a
// KMB window and a Citybus window.
export const busOperators = ["KMB", "LWB", "CTB", "KMB+CTB", "LWB+CTB", "NLB"] as const;

export function busRouteSchedule(
  hours: ServiceHours | null,
  route: string,
  operators: readonly string[],
): Schedule | null {
  const known = hours?.routes;
  if (!known || !route) return null;
  for (const operator of operators) {
    const schedule = known[`bus:${operator}:${route}`];
    if (schedule?.length) return schedule;
  }
  return null;
}

// Resolution order: the station's own hours, then any route entry the stop
// carries, then the mode default. Routes without an entry widen the set toward
// the mode default so a gap in the static data never greys a running stop.
export function schedulesForStop(stop: TimedStop, hours: ServiceHours): Schedule[] {
  if (stop.mode === "mtr") {
    const code = stop.id.startsWith("mtr:") ? stop.id.slice(4) : "";
    const station = code ? hours.stations?.[code] : undefined;
    if (station?.length) return [station];
  }
  // Star Ferry piers have no route list. Their hours live in `routes` under
  // the stop id, ahead of the overnight ferry default.
  if (stop.mode === "ferry") {
    const pier = hours.routes?.[stop.id];
    if (pier?.length) return [pier];
  }
  if (stop.routes?.length) {
    const known: Schedule[] = [];
    let missing = false;
    for (const route of stop.routes) {
      const schedule = hours.routes?.[`${stop.mode}:${route}`];
      if (schedule?.length) known.push(schedule);
      else missing = true;
    }
    const fallback = hours.modes?.[stop.mode];
    if (!missing) return known;
    return fallback?.length ? [...known, fallback] : known;
  }
  const fallback = hours.modes?.[stop.mode];
  return fallback?.length ? [fallback] : [];
}

export function isStopOpen(_stop: TimedStop, _hours: ServiceHours | null, _now: Date): boolean {
  // Greyed-out (out-of-service) pins are disabled: every stop is treated as
  // open and clickable, regardless of service hours.
  return true;
}
