import type { MetadataRoute } from "next";
import { site } from "./site";

export const dynamic = "force-static";

export default function sitemap(): MetadataRoute.Sitemap {
  const root = site.endsWith("/") ? site : `${site}/`;
  const lastModified = new Date();
  const legal = ["privacy", "terms", "attribution"] as const;
  return [
    {
      url: root,
      lastModified,
      changeFrequency: "daily",
      priority: 1,
      alternates: { languages: { ja: `${site}/ja/`, "x-default": root } },
    },
    ...legal.map((path) => ({
      url: `${site}/${path}/`,
      lastModified,
      changeFrequency: "yearly" as const,
      priority: 0.3,
      alternates: {
        languages: { ja: `${site}/ja/${path}/`, "x-default": `${site}/${path}/` },
      },
    })),
    {
      url: `${site}/ja/`,
      lastModified,
      changeFrequency: "daily",
      priority: 0.9,
      alternates: { languages: { ja: `${site}/ja/`, "x-default": root } },
    },
    ...legal.map((path) => ({
      url: `${site}/ja/${path}/`,
      lastModified,
      changeFrequency: "yearly" as const,
      priority: 0.3,
      alternates: {
        languages: { ja: `${site}/ja/${path}/`, "x-default": `${site}/${path}/` },
      },
    })),
  ];
}
