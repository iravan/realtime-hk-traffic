import type { Metadata } from "next";
import { LegalPage } from "../legal";

export const metadata: Metadata = {
  title: "資料與特許 Data and licences",
  description:
    "OpenStreetMap, data.gov.hk, operator, and Hong Kong Observatory attribution for 港時間. 港時間的地圖、公開數據及營辦商資料來源。",
  robots: { index: true, follow: true },
};

export default function AttributionPage() {
  return <LegalPage kind="attribution" />;
}
