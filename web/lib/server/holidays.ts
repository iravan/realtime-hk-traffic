import { cache, singleflight } from "./cache";
import { fetchUpstream } from "./http";

const HOLIDAY_URL = "https://www.1823.gov.hk/common/ical/en.json";
const HOLIDAYS_KEY = "holidays:dates";
const REFRESH_KEY = "holidays:refreshed";
const REFRESH_DEBOUNCE_SECS = 24 * 60 * 60;
const REFRESH_RETRY_DEBOUNCE_SECS = 60 * 60;
const STALE_REFRESH_TIMEOUT_MS = 5_000;

interface HolidayMemState {
  savedAt: number;
  dates: string[];
}

const globalForHolidays = globalThis as typeof globalThis & {
  __hkTrafficHolidays?: HolidayMemState;
};

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function refreshHolidays(): Promise<string[]> {
  let dates: string[] = [];
  for (let attempt = 0; attempt < 3; attempt++) {
    if (attempt > 0) await sleep(1000);
    const response = await fetchUpstream(HOLIDAY_URL);
    if (!response || !response.ok) continue;
    let text: string;
    try {
      text = (await response.text()).replace(/^\uFEFF/, "");
    } catch {
      continue;
    }
    try {
      const data = JSON.parse(text) as {
        vcalendar?: Array<{ vevent?: Array<{ dtstart?: string[] }> }>;
      };
      const events = data.vcalendar?.[0]?.vevent ?? [];
      const parsed: string[] = [];
      for (const event of events) {
        const dateStr = event.dtstart?.[0];
        if (typeof dateStr === "string" && dateStr.length === 8) {
          parsed.push(`${dateStr.slice(0, 4)}-${dateStr.slice(4, 6)}-${dateStr.slice(6, 8)}`);
        }
      }
      if (parsed.length > 0) {
        dates = parsed;
        break;
      }
    } catch {
      continue;
    }
  }

  // Never poison cache with an empty list after transient upstream errors.
  if (dates.length > 0) {
    cache.set(HOLIDAYS_KEY, JSON.stringify(dates));
    cache.setEx(REFRESH_KEY, "1", REFRESH_DEBOUNCE_SECS);
    globalForHolidays.__hkTrafficHolidays = { savedAt: Date.now(), dates };
  }
  return dates;
}

export async function fetchHolidays(): Promise<string[]> {
  const mem = globalForHolidays.__hkTrafficHolidays;
  if (mem && mem.dates.length > 0 && Date.now() - mem.savedAt < REFRESH_DEBOUNCE_SECS * 1000) {
    return mem.dates;
  }

  const cachedRaw = cache.get(HOLIDAYS_KEY);
  if (cachedRaw) {
    try {
      const dates = JSON.parse(cachedRaw) as string[];
      if (Array.isArray(dates) && dates.length > 0) {
        globalForHolidays.__hkTrafficHolidays = { savedAt: Date.now(), dates };
        if (!cache.exists(REFRESH_KEY)) {
          cache.setEx(REFRESH_KEY, "1", REFRESH_RETRY_DEBOUNCE_SECS);
          try {
            const fresh = await Promise.race([
              singleflight("holidays:refresh", refreshHolidays),
              new Promise<string[]>((resolve) =>
                setTimeout(() => resolve([]), STALE_REFRESH_TIMEOUT_MS),
              ),
            ]);
            if (fresh.length > 0) return fresh;
          } catch {
            // Fall through to cached dates.
          }
        }
        return dates;
      }
    } catch {
      // Ignore malformed cache entry.
    }
  }

  return singleflight("holidays:refresh", refreshHolidays);
}
