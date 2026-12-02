import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = process.env.NEXT_PUBLIC_SITE_URL ?? "https://realtime-hk-traffic.vercel.app";
  const basePath = process.env.NEXT_PUBLIC_BASE_PATH ?? "";
  const site = `${origin}${basePath}`;
  const lastModified = new Date();
  return [
    {
      url: site.endsWith("/") ? site : `${site}/`,
      lastModified,
      changeFrequency: "daily",
      priority: 1,
    },
    ...(["privacy", "terms", "attribution"] as const).map((path) => ({
      url: `${site}/${path}/`,
      lastModified,
      changeFrequency: "yearly" as const,
      priority: 0.3,
    })),
  ];
}
