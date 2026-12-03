import type { MetadataRoute } from "next";

export const dynamic = "force-static";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "HK transport time",
    short_name: "港時間",
    description: "Live Hong Kong public transport map. 香港公共交通實時地圖。",
    start_url: "/",
    display: "standalone",
    background_color: "#11254a",
    theme_color: "#11254a",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
