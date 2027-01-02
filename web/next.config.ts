import type { NextConfig } from "next";

const basePath = process.env.NEXT_PUBLIC_BASE_PATH;
const isStaticExport = Boolean(basePath);

const isDev = process.env.NODE_ENV !== "production";

const CSP_HEADER =
  `default-src 'self'; script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob: https://tiles.openfreemap.org; connect-src 'self' https://tiles.openfreemap.org https://data.etagmb.gov.hk https://data.etabus.gov.hk https://rt.data.gov.hk; font-src 'self' https://tiles.openfreemap.org; worker-src 'self' blob:; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'`;

const STOP_MODES = ["mtr", "bus", "minibus", "ferry", "taxi", "tram"] as const;

const CACHEABLE_PUBLIC_FILES = [
  "/stops-bus.json",
  "/stops-ferry.json",
  "/stops-minibus.json",
  "/stops-mtr.json",
  "/stops-taxi.json",
  "/stops-tram.json",
  "/taxi-stands.geojson",
  "/service-hours.json",
  "/mtr-lines.geojson",
  "/facilities.json",
  "/ferry-links.json",
  "/maplibre-gl-worker.mjs",
  "/weather-icons.json",
  "/mtr-station-colors.json",
  "/ferry-destination-colors.json",
] as const;

const nextConfig: NextConfig = {
  output: isStaticExport ? "export" : "standalone",
  trailingSlash: true,
  skipTrailingSlashRedirect: true,
  ...(basePath ? { basePath } : {}),
  ...(!isStaticExport
    ? {
        outputFileTracingIncludes: {
          "/api/**/*": ["./data/*.json"],
        },
        async rewrites() {
          const modeRewrites = STOP_MODES.flatMap((mode) => [
            { source: `/${mode}`, destination: "/" },
            { source: `/${mode}/`, destination: "/" },
            { source: `/${mode}/:rest*`, destination: "/" },
          ]);
          return [
            { source: "/stops", destination: "/api/stops" },
            { source: "/stops/:id/arrivals", destination: "/api/stops/:id/arrivals" },
            { source: "/weather", destination: "/api/weather" },
            { source: "/holidays", destination: "/api/holidays" },
            ...modeRewrites,
          ];
        },
        async headers() {
          return [
            {
              source: "/:path*",
              headers: [
                { key: "X-Content-Type-Options", value: "nosniff" },
                { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
                { key: "X-Frame-Options", value: "DENY" },
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=63072000; includeSubDomains; preload",
                },
                {
                  key: "Permissions-Policy",
                  value: "camera=(), microphone=(), payment=(), usb=(), geolocation=(self)",
                },
                { key: "Content-Security-Policy", value: CSP_HEADER },
              ],
            },
            {
              source: "/sw.js",
              headers: [{ key: "Cache-Control", value: "no-cache" }],
            },
            {
              source: "/icons/:path*",
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=3600, stale-while-revalidate=86400",
                },
              ],
            },
            ...CACHEABLE_PUBLIC_FILES.map((file) => ({
              source: file,
              headers: [
                {
                  key: "Cache-Control",
                  value: "public, max-age=3600, stale-while-revalidate=86400",
                },
              ],
            })),
          ];
        },
      }
    : {}),
};

export default nextConfig;
