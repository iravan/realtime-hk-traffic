import { readFile, writeFile } from "node:fs/promises";

const modes = ["mtr", "bus", "minibus", "ferry", "taxi", "tram"];
const sourceUrl = new URL("../../server/data/stops.json", import.meta.url);
let sourceText;
try {
  sourceText = await readFile(sourceUrl, "utf8");
} catch (error) {
  console.error(
    `Cannot read the canonical catalogue at ${sourceUrl.pathname}. ` +
      "Run this script from a full checkout of the repository.",
  );
  throw error;
}
const source = JSON.parse(sourceText);

// Keep a generated copy in public for static hosts and for code that still
// expects the full catalogue. The canonical file is the server one.
await writeFile(
  new URL("../public/stops.json", import.meta.url),
  sourceText,
);

for (const mode of modes) {
  const stops = source.stops.filter((stop) => stop.mode === mode);
  await writeFile(
    new URL(`../public/stops-${mode}.json`, import.meta.url),
    JSON.stringify({ stops }, null, 2) + "\n",
  );
  console.log(`stops-${mode}.json: ${stops.length}`);
}
