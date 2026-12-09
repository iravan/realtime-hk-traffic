import { localizedText, type Locale } from "./i18n";
import { toSimplified } from "./opencc";
import type { Mode } from "./stop-icon";

// Names are stored as one bilingual string: "金鐘 Admiralty". The English half
// can itself contain " / ", as in "海麗邨／南昌站 Hoi Lai Estate / Nam Cheong
// Station". A " / " starts a second place only when that next piece has
// Chinese of its own, as in "羅湖 Lo Wu / 落馬洲 Lok Ma Chau".
const bilingual = /^(.*[\u3400-\u9fff][^\u3400-\u9fffA-Za-z]*?)\s+([A-Za-z].*)$/;

function bilingualParts(name: string): string[] {
  const parts: string[] = [];
  let rest = name.trim();
  while (rest) {
    const at = rest.indexOf(" / ");
    if (at === -1) {
      parts.push(rest);
      break;
    }
    const next = rest.slice(at + 3);
    if (/[\u3400-\u9fff]/.test(next.split(" / ")[0] ?? "")) {
      parts.push(rest.slice(0, at));
      rest = next.trim();
    } else {
      parts.push(rest);
      break;
    }
  }
  return parts;
}

export function localizeBilingualName(name: string, locale: Locale): string {
  const localized = bilingualParts(name)
    .map((part) => {
      const match = bilingual.exec(part.trim());
      if (!match) return part.trim();
      return (locale === "en" ? match[2] : match[1]).trim();
    })
    .join(" / ");
  return locale === "zh-Hans" ? toSimplified(localized) : localized;
}

const KEEP_UPPER = new Set([
  "MTR",
  "HK",
  "HKU",
  "HKUST",
  "CUHK",
  "TKO",
  "NEO",
  "D2",
  "I",
  "II",
  "III",
  "IIIA",
  "IIIB",
  "IV",
  "V",
  "VI",
  "SKH",
  "PLK",
  "TWGHS",
  "HKMLC",
  "LVGEM",
  "COMO",
  "NOVO",
  "LAND",
  "WALK",
  "KOLOUR",
  "GMB",
  "PTI",
  "BBI",
  "NO",
  "ST",
  "RD",
]);

const SMALL_WORDS = new Set(["of", "and", "the", "for"]);

function toHalfwidth(value: string): string {
  let out = "";
  for (const ch of value) {
    const code = ch.charCodeAt(0);
    if (code === 0x3000) {
      out += " ";
    } else if (
      (code >= 0xff10 && code <= 0xff19) ||
      (code >= 0xff21 && code <= 0xff3a) ||
      (code >= 0xff41 && code <= 0xff5a)
    ) {
      out += String.fromCharCode(code - 0xfee0);
    } else if (ch === "（") {
      out += "(";
    } else if (ch === "）") {
      out += ")";
    } else {
      out += ch;
    }
  }
  return out;
}

function titleCaseWord(word: string, index: number): string {
  if (word.includes("-")) {
    return word
      .split("-")
      .map((part, partIndex) => titleCaseWord(part, index + partIndex))
      .join("-");
  }
  const stripped = word.replace(/^[().,/]+|[().,/]+$/g, "");
  if (KEEP_UPPER.has(stripped) || /^[0-9]+[A-Z]?$/.test(stripped)) {
    return word;
  }
  const lower = word.toLowerCase();
  if (index > 0 && SMALL_WORDS.has(lower)) {
    return lower;
  }
  return word.replace(/[A-Za-z]+('[A-Za-z]+)?/, (match) => {
    return match.charAt(0).toUpperCase() + match.slice(1).toLowerCase();
  });
}

function titleCaseCapsSegment(segment: string): string {
  const letters = segment.replace(/[^A-Za-z]/g, "");
  if (letters.length < 4 || letters !== letters.toUpperCase()) {
    return segment;
  }
  if (segment === "NOVO LAND" || segment === "NOVO WALK" || segment === "COMO COMO") {
    return segment;
  }
  const words = segment.split(" ");
  if (words.length < 2 && KEEP_UPPER.has(segment)) {
    return segment;
  }
  return words.map((word, index) => titleCaseWord(word, index)).join(" ");
}

function cleanMinibusTc(raw: string): string {
  let s = toHalfwidth(raw).trim();
  s = s.replace(/\s*與其近(.+?)的交界/g, ", $1");
  s = s.replace(/^近+\s*/, "");
  s = s.replace(/[,，]\s*近+\s*/g, ", ");
  s = s.replace(/近+\s*[,，]\s*/g, ", ");
  s = s.replace(/\(\s*近+\s*([^)]+?)\s*\)/g, ", $1");
  s = s.replace(/邨\s*近+\s*(第)/g, "邨$1");
  s = s.replace(/([路道街段線行西東南北)])\s*近+\s*/g, "$1, ");
  s = s.replace(/\s+近+\s*/g, ", ");
  s = s.replace(
    /(?:對面|外)(?:的)?(?=\s*(?:現有)?(?:九巴\w+)?(?:迴旋處)?(?:巴士|巴\u2F20)?(?:停車灣|停車處|站|灣))/g,
    "",
  );
  s = s.replace(/(?:對面|外)(?=\s*[)(,，\s]|$)/g, "");
  s = s.replace(/\s*[,，]\s*/g, ", ");
  s = s.replace(/(?:,\s*){2,}/g, ", ");
  s = s.replace(/\s{2,}/g, " ");
  return s.replace(/^[ ,]+|[ ,]+$/g, "");
}

function cleanMinibusEn(raw: string): string {
  let s = toHalfwidth(raw).trim();
  // Handles stacked prepositions like "Near opposite of Sing Woo Building"
  s = s.replace(/^(?:\s*(?:near|naer|outside|oustide|opposite?(?:\s+(?:to|of))?|opp\.?)\s+)+/i, "");
  s = s.replace(/,\s*(?:\b(?:near|naer|outside|oustide|opposite?(?:\s+(?:to|of))?|opp\.?)\s+)+/gi, ", ");
  s = s.replace(
    /\s*\(\s*(?:\b(?:near|naer|outside|oustide|opposite?(?:\s+(?:to|of))?|opp\.?)\s+)+([^)]+?)\s*\)/gi,
    ", $1",
  );
  s = s.replace(/(?:\s+|-)(?:\b(?:near|naer|outside|oustide|opposite?(?:\s+(?:to|of))?|opp\.?)\s+)+/gi, ", ");
  s = s.replace(/\s*,\s*/g, ", ");
  s = s.replace(/(?:,\s*){2,}/g, ", ");
  s = s
    .split(",")
    .map((part) => titleCaseCapsSegment(part.trim()))
    .filter(Boolean)
    .join(", ");
  s = s.replace(/\s{2,}/g, " ");
  return s.replace(/^[ ,]+|[ ,]+$/g, "");
}

export function cleanMinibusStopName(value: string, locale: Locale): string {
  return locale === "en" ? cleanMinibusEn(value) : cleanMinibusTc(value);
}

export function localizeStopName(
  name: string,
  mode: Mode,
  locale: Locale,
  nameTc?: string | null,
  nameEn?: string | null,
): string {
  // Feeds that publish the Chinese and English names separately (bus, and the
  // Light Rail stops) use them directly, so a name with Latin letters in its
  // Chinese half ("太古廣場 (A1)") still splits cleanly.
  // MTR, ferry, green-minibus, taxi and older bus catalogues store Chinese and
  // English in one string, so they fall back to the same split.
  // Resolve and clean minibus suffixes in Traditional Chinese before
  // converting to Simplified Chinese, because cleanMinibusTc matches
  // Traditional characters (e.g. 與其近, 對面, 迴旋處).
  const baseLocale: Locale = locale === "en" ? "en" : "zh-Hant";
  const resolved =
    nameTc || nameEn
      ? localizedText(baseLocale, nameTc, nameEn) || name
      : mode === "mtr" || mode === "ferry" || mode === "minibus" || mode === "bus" || mode === "taxi"
        ? localizeBilingualName(name, baseLocale)
        : name;
  const cleaned = mode === "minibus" ? cleanMinibusStopName(resolved, baseLocale) : resolved;
  return locale === "zh-Hans" ? toSimplified(cleaned) : cleaned;
}
