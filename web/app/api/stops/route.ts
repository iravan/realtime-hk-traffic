import { listStopsInBounds } from "@/lib/server/catalog";
import { jsonResponse, optionsResponse } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

export function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const south = Number(searchParams.get("south"));
  const west = Number(searchParams.get("west"));
  const north = Number(searchParams.get("north"));
  const east = Number(searchParams.get("east"));

  if (
    !searchParams.has("south") ||
    !searchParams.has("west") ||
    !searchParams.has("north") ||
    !searchParams.has("east") ||
    !Number.isFinite(south) ||
    !Number.isFinite(west) ||
    !Number.isFinite(north) ||
    !Number.isFinite(east) ||
    south >= north
  ) {
    return jsonResponse(request, { error: "bounds are invalid" }, { status: 400 });
  }

  const rawModes = searchParams.get("modes");
  const modes = rawModes
    ? rawModes
        .split(",")
        .map((mode) => mode.trim())
        .filter(Boolean)
    : undefined;

  const stops = listStopsInBounds(south, west, north, east, modes);
  return jsonResponse(
    request,
    { stops },
    { cacheControl: "public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400" },
  );
}
