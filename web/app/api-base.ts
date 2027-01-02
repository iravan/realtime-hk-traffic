// On Fly.io (and local `next dev` / `next start`) the API is served by Next.js
// Route Handlers on the same origin under /api. A static host such as GitHub
// Pages (built with NEXT_PUBLIC_BASE_PATH) has no API unless NEXT_PUBLIC_API_BASE
// names one.
export const apiBase =
  process.env.NEXT_PUBLIC_API_BASE ||
  (process.env.NEXT_PUBLIC_BASE_PATH ? "" : "/api");
