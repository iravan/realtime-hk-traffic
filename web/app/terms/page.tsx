import type { Metadata } from "next";
import { LegalPage } from "../legal";

export const metadata: Metadata = {
  title: "使用條款 Terms of use",
  description:
    "Terms for using 港時間, an unofficial Hong Kong public-transport map. 港時間使用條款。本網站並非正式交通服務。",
  robots: { index: true, follow: true },
};

export default function TermsPage() {
  return <LegalPage kind="terms" />;
}
