import { mkdir, readFile, writeFile } from "node:fs/promises";

if (typeof Bun === "undefined" || typeof Bun.YAML?.parse !== "function") {
  throw new Error(
    "build-overrides.mjs requires Bun with built-in YAML support (run via `bun scripts/build-overrides.mjs`).",
  );
}

const outDir = new URL("../app/generated/", import.meta.url);
await mkdir(outDir, { recursive: true });

for (const mode of ["minibus", "bus"]) {
  const sourceUrl = new URL(`../data/${mode}-overrides.yaml`, import.meta.url);
  const raw = await readFile(sourceUrl, "utf8");
  const parsed = Bun.YAML.parse(raw) ?? {};
  if (typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error(`${sourceUrl.pathname}: top level must be a mapping`);
  }
  const prefix = `${mode}:`;
  const out = {};
  for (const [key, value] of Object.entries(parsed)) {
    if (key.startsWith("_")) continue;
    if (!key.startsWith(prefix)) {
      throw new Error(
        `${sourceUrl.pathname}: key ${JSON.stringify(key)} must start with ${prefix}`,
      );
    }
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      throw new Error(`${sourceUrl.pathname}: ${key} must be a mapping`);
    }
    const entry = {};
    for (const [field, fieldValue] of Object.entries(value)) {
      if (field !== "name_tc" && field !== "name_en") {
        throw new Error(
          `${sourceUrl.pathname}: ${key} has unknown field ${JSON.stringify(field)}`,
        );
      }
      if (typeof fieldValue !== "string" || !fieldValue.trim()) {
        throw new Error(
          `${sourceUrl.pathname}: ${key}.${field} must be a non-empty string`,
        );
      }
      entry[field] = fieldValue;
    }
    out[key] = entry;
  }
  const targetUrl = new URL(`${mode}-overrides.json`, outDir);
  await writeFile(targetUrl, JSON.stringify(out, null, 2) + "\n");
  console.log(`${mode}-overrides.json: ${Object.keys(out).length}`);
}
