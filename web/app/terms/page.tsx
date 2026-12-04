import type { Metadata } from "next";
import { LegalPage } from "../legal";
import { brandZh } from "../brand";

export const metadata: Metadata = {
  title: "使用條款 Terms of use",
  description:
    `Terms for using ${brandZh}, an unofficial Hong Kong public-transport map. ${brandZh}使用條款。本網站並非正式交通服務。`,
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return <LegalPage kind="terms" />;
}
