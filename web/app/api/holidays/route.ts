import { fetchHolidays } from "@/lib/server/holidays";
import { jsonResponse, optionsResponse } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export async function GET(request: Request) {
  const dates = await fetchHolidays();
  const cacheControl =
    dates.length === 0
      ? "no-store"
      : "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800";
  return jsonResponse(request, { dates }, { status: 200, cacheControl });
}
