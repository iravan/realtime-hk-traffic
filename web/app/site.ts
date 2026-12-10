import { brandZh } from "./brand";

// Single source for the site's origin/base path. The layout, sitemap,
// robots, and every localized segment page read their canonical URLs and
// OG image from here, so the values cannot drift between routes.
export const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "https://realtime-hk-traffic.vercel.app";
export const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
export const site = `${origin}${basePath}`;

export function siteUrl(path: string): string {
  return `${site}${path.startsWith("/") ? path : `/${path}`}`;
}

export const imageAlt =
  `${brandZh}, a live map of Hong Kong MTR, buses, minibuses, ferries, and taxi stands. ${brandZh}實時到站地圖。 香港のMTR・バス・ミニバス・フェリー・タクシー乗り場リアルタイムマップ。`;
export const imageAltJa =
  "香港のMTR・バス・ミニバス・フェリー・タクシー乗り場リアルタイムマップ。";

export function ogImage(alt: string) {
  return {
    url: `${site}/og.png`,
    secureUrl: `${site}/og.png`,
    type: "image/png",
    width: 1200,
    height: 630,
    alt,
  };
}
