import { ConverterFactory } from "opencc-js/core";
import { from, to } from "opencc-js/preset/t2cn";
// opencc-js has no lean t2jp preset entry point: its full preset bundles every
// dictionary (including the ~400KB Simplified phrase table). Importing the
// Japanese dictionary directly keeps the bundle small; it is the same
// JPShinjitaiCharactersRev chain the upstream t2jp config uses.
import jpTo from "opencc-js/to/jp";

const simplifiedConverter = ConverterFactory(from.hk, to.cn);
const japaneseConverter = ConverterFactory(from.hk, jpTo);
const hasCjk = /[\u3400-\u9fff]/;

// Converts Hong Kong Traditional Chinese text to Simplified Chinese via OpenCC.
// Non-CJK strings (such as URLs, route numbers, and English) pass through untouched.
export function toSimplified(text: string): string {
  if (!text || !hasCjk.test(text)) return text;
  return simplifiedConverter(text);
}

// Converts Hong Kong Traditional Chinese text to Japanese kanji (shinjitai)
// via OpenCC, e.g. "廣場" -> "広場" and "學校" -> "学校". This is script
// conversion only, not translation: word order and vocabulary stay Chinese.
export function toJapanese(text: string): string {
  if (!text || !hasCjk.test(text)) return text;
  return japaneseConverter(text);
}

// Applies the script conversion a locale needs ("zh-Hans" -> Simplified,
// "ja" -> Japanese kanji); other locales keep the Traditional source text.
export function convertForLocale(text: string, locale: string): string {
  if (locale === "zh-Hans") return toSimplified(text);
  if (locale === "ja") return toJapanese(text);
  return text;
}
