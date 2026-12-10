import type { Metadata } from "next";
import { brandZh } from "../brand";
import { imageAlt, imageAltJa, ogImage, site } from "../site";
import type { LegalKind } from "./content";

type LegalLocale = "root" | "ja";

// Title/description copy for the legal routes, in one place. The root pages
// carry the bilingual (Chinese + English) wording with Japanese appended;
// the /ja/ pages carry the Japanese wording.
const COPY: Record<LegalKind, Record<LegalLocale, { title: string; description: string }>> = {
  privacy: {
    root: {
      title: "私隱聲明 Privacy notice プライバシー声明",
      description: `How ${brandZh} handles location, device storage, and optional analytics under the Personal Data (Privacy) Ordinance. ${brandZh}如何按《個人資料（私隱）條例》處理位置、裝置儲存及可選統計。 プライバシー声明：位置情報、デバイス保存、任意の分析の取り扱い。`,
    },
    ja: {
      title: "プライバシー声明",
      description: `${brandZh}が位置情報、デバイス保存、任意の分析を個人情報（プライバシ）条例に基づいてどのように扱うか。`,
    },
  },
  terms: {
    root: {
      title: "使用條款 Terms of use 利用規約",
      description: `Terms for using ${brandZh}, an unofficial Hong Kong public-transport map. ${brandZh}使用條款。本網站並非正式交通服務。 香港の公共交通マップ「${brandZh}」の利用規約。公式サービスではありません。`,
    },
    ja: {
      title: "利用規約",
      description: `${brandZh}（Kong Time）の利用条件。公式の香港公共交通サービスではありません。`,
    },
  },
  attribution: {
    root: {
      title: "資料與特許 Data and licences データとライセンス",
      description: `OpenStreetMap, data.gov.hk, operator, and Hong Kong Observatory attribution for ${brandZh}. ${brandZh}的地圖、公開數據及營辦商資料來源。 地図・オープンデータ・事業者情報の出典とライセンス。`,
    },
    ja: {
      title: "データとライセンス",
      description: `${brandZh}の地図・オープンデータ・事業者情報の出典（OpenStreetMap、DATA.GOV.HK、香港天文台など）。`,
    },
  },
};

// Metadata for a legal route in either tree: /privacy/ (root, also the
// x-default) and /ja/privacy/. The two link to each other with hreflang.
export function legalMetadata(kind: LegalKind, locale: LegalLocale): Metadata {
  const copy = COPY[kind][locale];
  const ja = locale === "ja";
  const path = ja ? `/ja/${kind}/` : `/${kind}/`;
  return {
    title: copy.title,
    description: copy.description,
    alternates: {
      canonical: `${site}${path}`,
      languages: { ja: `${site}/ja/${kind}/`, "x-default": `${site}/${kind}/` },
    },
    openGraph: {
      title: copy.title,
      description: copy.description,
      locale: ja ? "ja_JP" : "zh_HK",
      alternateLocale: ja ? ["zh_HK", "en_HK"] : ["en_HK", "zh_CN", "ja_JP"],
      type: "website",
      url: `${site}${path}`,
      images: [ogImage(ja ? imageAltJa : imageAlt)],
    },
    robots: { index: true, follow: true },
  };
}
