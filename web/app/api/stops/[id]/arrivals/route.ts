import { getArrivalsForStop } from "@/lib/server/arrivals";
import { jsonResponse, optionsResponse, rawJsonResponse } from "@/lib/server/http";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export function OPTIONS(request: Request) {
  return optionsResponse(request);
}

function decodeStopId(raw: string): string {
  try {
    return decodeURIComponent(raw);
  } catch {
    return raw;
  }
}

export async function GET(
  request: Request,
  ctx: { params: Promise<{ id: string }> },
) {
  const { id } = await ctx.params;
  const decoded = decodeStopId(id);
  const result = await getArrivalsForStop(decoded);
  if (result.status === 200) {
    return rawJsonResponse(request, result.body, {
      status: 200,
      cacheControl: "no-store",
    });
  }
  return jsonResponse(request, { error: result.error }, { status: 404, cacheControl: "no-store" });
}
