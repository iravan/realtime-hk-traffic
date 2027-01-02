import { jsonResponse, optionsResponse, rawJsonResponse } from "@/lib/server/http";
import { getCurrentWeather } from "@/lib/server/weather";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  const body = await getCurrentWeather();
  if (!body) {
    return jsonResponse(
      request,
      { error: "weather unavailable" },
      { status: 503, cacheControl: "no-store" },
    );
  }
  return rawJsonResponse(request, body, {
    status: 200,
    cacheControl: "public, max-age=300, s-maxage=600, stale-while-revalidate=300",
  });
}
