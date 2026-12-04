import type { Metadata } from "next";
import { LegalPage } from "../legal";
import { brandZh } from "../brand";

export const metadata: Metadata = {
  title: "資料與特許 Data and licences",
  description:
    `OpenStreetMap, data.gov.hk, operator, and Hong Kong Observatory attribution for ${brandZh}. ${brandZh}的地圖、公開數據及營辦商資料來源。`,
  robots: { index: true, follow: true },
};

export default function AttributionPage() {
  return <LegalPage kind="attribution" />;
}
