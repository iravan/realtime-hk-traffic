import { ConverterFactory } from "opencc-js/core";
import { from, to } from "opencc-js/preset/t2cn";

const converter = ConverterFactory(from.hk, to.cn);
const hasCjk = /[\u3400-\u9fff]/;

// Converts Hong Kong Traditional Chinese text to Simplified Chinese via OpenCC.
// Non-CJK strings (such as URLs, route numbers, and English) pass through untouched.
export function toSimplified(text: string): string {
  if (!text || !hasCjk.test(text)) return text;
  return converter(text);
}
