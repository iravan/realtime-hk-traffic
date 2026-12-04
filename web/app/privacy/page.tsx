import type { Metadata } from "next";
import { LegalPage } from "../legal";
import { brandZh } from "../brand";

export const metadata: Metadata = {
  title: "私隱聲明 Privacy notice",
  description:
    `How ${brandZh} handles location, device storage, and optional analytics under the Personal Data (Privacy) Ordinance. ${brandZh}如何按《個人資料（私隱）條例》處理位置、裝置儲存及可選統計。`,
  robots: { index: true, follow: true },
};

export default function PrivacyPage() {
  return <LegalPage kind="privacy" />;
}
