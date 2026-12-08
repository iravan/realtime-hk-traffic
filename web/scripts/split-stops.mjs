import { readFile, rm, writeFile } from "node:fs/promises";

const modes = ["mtr", "bus", "minibus", "ferry", "taxi", "tram"];

for (const mode of modes) {
  const sourceUrl = new URL(`../../server/data/stops-${mode}.json`, import.meta.url);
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
  const { stops } = JSON.parse(sourceText);
  await writeFile(new URL(`../public/stops-${mode}.json`, import.meta.url), sourceText);
  console.log(`stops-${mode}.json: ${stops.length}`);
}

await rm(new URL("../public/stops.json", import.meta.url), { force: true });
