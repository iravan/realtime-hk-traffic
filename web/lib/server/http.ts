const DEFAULT_TIMEOUT_MS = 20_000;
const USER_AGENT = "realtime-hk-traffic";

const DEFAULT_CORS_ORIGINS = [
  "http://localhost:3000",
  "http://127.0.0.1:3000",
  "http://localhost:3002",
  "http://127.0.0.1:3002",
];

let cachedAllowedOrigins: Set<string> | null = null;

function allowedOrigins(): Set<string> {
  if (cachedAllowedOrigins) return cachedAllowedOrigins;
  const raw = process.env.CORS_ORIGINS;
  const list = raw
    ? raw
        .split(",")
        .map((origin) => origin.trim())
        .filter(Boolean)
    : DEFAULT_CORS_ORIGINS;
  cachedAllowedOrigins = new Set(list);
  return cachedAllowedOrigins;
}

export function corsHeaders(request: Request): Record<string, string> {
  const origin = request.headers.get("origin");
  if (!origin || !allowedOrigins().has(origin)) {
    return {};
  }
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    Vary: "Origin",
  };
}

export function optionsResponse(request: Request): Response {
  return new Response(null, {
    status: 204,
    headers: corsHeaders(request),
  });
}

export function jsonResponse(
  request: Request,
  body: unknown,
  init: { status?: number; cacheControl?: string } = {},
): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": init.cacheControl ?? "no-store",
    ...corsHeaders(request),
  };
  return new Response(JSON.stringify(body), {
    status: init.status ?? 200,
    headers,
  });
}

export function rawJsonResponse(
  request: Request,
  body: string,
  init: { status?: number; cacheControl?: string } = {},
): Response {
  const headers: Record<string, string> = {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": init.cacheControl ?? "no-store",
    ...corsHeaders(request),
  };
  return new Response(body, {
    status: init.status ?? 200,
    headers,
  });
}

export async function fetchUpstream(
  url: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<Response | null> {
  try {
    return await fetch(url, {
      headers: { "User-Agent": USER_AGENT },
      signal: AbortSignal.timeout(timeoutMs),
      cache: "no-store",
    });
  } catch {
    return null;
  }
}

export async function fetchJson<T = unknown>(
  url: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<T | null> {
  const response = await fetchUpstream(url, timeoutMs);
  if (!response || !response.ok) return null;
  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

export function utcNowRfc3339Secs(): string {
  return new Date().toISOString().replace(/\.\d{3}Z$/, "Z");
}
