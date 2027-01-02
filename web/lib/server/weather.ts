import { cache, singleflight } from "./cache";
import { fetchJson } from "./http";

const WEATHER_KEY = "weather:current:v6";
const WEATHER_TTL_SECS = 600;
const WEATHER_URL =
  "https://data.weather.gov.hk/weatherAPI/opendata/weather.php?dataType=rhrread&lang=en";
const RAIN_ICONS = new Set([62, 63, 64, 65]);

interface HkoWeatherResponse {
  rainfall?: { data?: Array<{ max?: number }> };
  icon?: number[];
  temperature?: { data?: Array<{ value?: number }> };
}

export async function getCurrentWeather(): Promise<string | null> {
  const cached = cache.get(WEATHER_KEY);
  if (cached) return cached;

  return singleflight("weather:current", async () => {
    const again = cache.get(WEATHER_KEY);
    if (again) return again;

    const parsed = await fetchJson<HkoWeatherResponse>(WEATHER_URL);
    if (!parsed) return null;

    const rainByValue = (parsed.rainfall?.data ?? []).some((d) => (d.max ?? 0) > 0);
    const icons = Array.isArray(parsed.icon) ? parsed.icon : [];
    const rainByIcon = icons.some((v) => RAIN_ICONS.has(v));
    const raining = rainByValue || rainByIcon;

    const temps = (parsed.temperature?.data ?? [])
      .map((d) => d.value)
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v));
    const temperature =
      temps.length === 0 ? null : temps.reduce((sum, v) => sum + v, 0) / temps.length;

    const icon = icons.length > 0 && typeof icons[0] === "number" ? icons[0] : null;
    const body = JSON.stringify({ raining, temperature, icon });
    cache.setEx(WEATHER_KEY, body, WEATHER_TTL_SECS);
    return body;
  });
}
