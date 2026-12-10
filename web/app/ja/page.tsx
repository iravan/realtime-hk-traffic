import type { Metadata } from "next";
import Page from "../page";
import { brandEn, brandJaTitle, descriptionJa } from "../brand";
import { imageAltJa, ogImage, site } from "../site";

const jaUrl = `${site}/ja/`;

// Japanese landing route: indexed with Japanese title/description, and the
// path makes I18nProvider select Japanese (see preferredLocale in i18n.tsx).
export const metadata: Metadata = {
  title: brandJaTitle,
  description: descriptionJa,
  applicationName: brandEn,
  alternates: {
    canonical: jaUrl,
    languages: { ja: jaUrl, "x-default": site },
  },
  openGraph: {
    title: brandJaTitle,
    description: descriptionJa,
    locale: "ja_JP",
    alternateLocale: ["zh_HK", "en_HK"],
    type: "website",
    siteName: brandEn,
    url: jaUrl,
    images: [ogImage(imageAltJa)],
  },
  twitter: {
    card: "summary_large_image",
    title: brandJaTitle,
    description: descriptionJa,
    images: [ogImage(imageAltJa)],
  },
  robots: { index: true, follow: true },
};

export default function JaPage() {
  return <Page />;
}
