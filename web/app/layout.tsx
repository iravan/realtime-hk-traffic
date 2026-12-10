import type { Metadata } from "next";
import { Consent } from "./consent";
import { I18nProvider } from "./i18n";
import { brandBilingual, brandEn, brandJaTitle, brandZh, descriptionJa } from "./brand";
import { imageAlt, ogImage, origin, site } from "./site";
import "./globals.css";

const description =
  "Live Hong Kong public transport map. Next MTR train, KMB, LWB, Citybus and New Lantao Bus arrivals, green minibus, ferry departures, and taxi stands. 香港交通實時到站：港鐵下班車、九巴、龍運、城巴、新大嶼山巴士、綠色小巴、渡輪、的士站。 " +
  descriptionJa;

const title = brandBilingual;
const image = ogImage(imageAlt);

export const viewport = {
  width: "device-width",
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(origin),
  title: brandZh,
  description,
  applicationName: brandEn,
  alternates: {
    canonical: site,
    languages: { ja: `${site}/ja/`, "x-default": site },
  },
  keywords: [
    "Hong Kong traffic",
    "Hong Kong public transport",
    "Hong Kong transport map",
    "realtime Hong Kong bus",
    "Hong Kong bus ETA",
    "bus arrival time",
    "MTR",
    "MTR next train",
    "next train Hong Kong",
    "KMB",
    "Kowloon Motor Bus",
    "LWB",
    "Long Win Bus",
    "Citybus",
    "New Lantao Bus",
    "NLB",
    "green minibus",
    "Hong Kong minibus",
    "Hong Kong ferry",
    "ferry timetable",
    "ferry departure",
    "Star Ferry",
    "Hong Kong taxi stand",
    "香港交通",
    "香港公共交通",
    "香港交通地圖",
    "實時交通",
    "實時巴士",
    "巴士到站時間",
    "巴士預計到達",
    "港鐵",
    "港鐵下班車",
    "九巴",
    "九巴到站",
    "龍運",
    "龍運巴士",
    "城巴",
    "城巴到站",
    "新大嶼山巴士",
    "綠色小巴",
    "專線小巴",
    "小巴到站",
    "渡輪",
    "渡輪時間表",
    "渡輪班次",
    "天星小輪",
    "的士站",
    "香港交通",
    "香港公共交通マップ",
    "香港バス",
    "香港バス到着時間",
    "リアルタイム交通情報",
    "MTR次列車",
    "港鐵次列車",
    "九巴到着情報",
    "龍運バス",
    "シティバス",
    "新大嶼山バス",
    "グリーンミニバス",
    "フェリー時刻表",
    "スターフェリー",
    "タクシー乗り場",
    "香港路面電車",
    "香港旅行",
    "香港観光",
  ],
  openGraph: {
    title,
    description,
    locale: "zh_HK",
    alternateLocale: ["en_HK", "zh_CN", "ja_JP"],
    type: "website",
    siteName: brandEn,
    url: site,
    images: [image],
  },
  twitter: {
    card: "summary_large_image",
    title,
    description,
    images: [image],
  },
  appleWebApp: {
    capable: true,
    title: brandZh,
    statusBarStyle: "black-translucent",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: brandZh,
  alternateName: [brandEn, brandZh, brandJaTitle],
  description,
  url: site,
  image: image.url,
  applicationCategory: "TravelApplication",
  operatingSystem: "Web",
  inLanguage: ["zh-Hant", "zh-Hans", "en", "ja"],
  offers: { "@type": "Offer", price: "0", priceCurrency: "HKD" },
  termsOfService: `${site}/terms/`,
  privacyPolicy: `${site}/privacy/`,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-Hant">
      <body>
        <meta itemProp="name" content={title} />
        <meta itemProp="description" content={description} />
        <meta itemProp="image" content={image.url} />
        <link rel="image_src" href={image.url} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <I18nProvider>
          {children}
          <Consent />
        </I18nProvider>
      </body>
    </html>
  );
}
