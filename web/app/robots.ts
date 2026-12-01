import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function robots(): MetadataRoute.Robots {
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "https://realtime-hk-traffic.vercel.app";
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const site = `${origin}${basePath}`;
  return {
    rules: { userAgent: "*", allow: "/" },
    sitemap: `${site}/sitemap.xml`,
  };
}
