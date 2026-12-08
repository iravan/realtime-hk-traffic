import { mkdir, readFile, rm, writeFile } from "node:fs/promises";

const modes = ["mtr", "bus", "minibus", "ferry", "taxi", "tram"];
const byMode = {};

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
  byMode[mode] = stops;
  await writeFile(new URL(`../public/stops-${mode}.json`, import.meta.url), sourceText);
  console.log(`stops-${mode}.json: ${stops.length}`);
}

await rm(new URL("../public/stops.json", import.meta.url), { force: true });

const readServerJson = async (filename) =>
  JSON.parse(
    await readFile(new URL(`../../server/data/${filename}`, import.meta.url), "utf8"),
  );

const [lrtStops, mtrMeta, gmbRoutes, ferryDepartures] = await Promise.all([
  readServerJson("lrt-stops.json"),
  readServerJson("mtr.json"),
  readServerJson("gmb-routes.json"),
  readServerJson("ferry-departures.json"),
]);

const busStops = byMode.bus;
const minibusStops = byMode.minibus;
const ferryStops = byMode.ferry;
const tramStops = byMode.tram;

const stats = {
  mtr: {
    stations: byMode.mtr.length,
    lines: new Set(mtrMeta.flatMap((station) => station.lines ?? [])).size,
    lightRailStops: lrtStops.length,
  },
  bus: {
    total: busStops.length,
    kmb: busStops.filter((stop) => stop.id.startsWith("bus:kmb:")).length,
    ctb: busStops.filter((stop) => stop.id.startsWith("bus:ctb:")).length,
    nlb: busStops.filter((stop) => stop.id.startsWith("bus:nlb:")).length,
  },
  minibus: {
    stops: minibusStops.length,
    routes: new Set(minibusStops.flatMap((stop) => stop.routes ?? [])).size,
    routeVariants: Object.keys(gmbRoutes).length,
  },
  ferry: {
    piers: ferryStops.length,
    withTimetable: ferryStops.filter((stop) => Boolean(stop.timetable?.length)).length,
    withLiveEta: Object.keys(ferryDepartures).length,
  },
  taxi: {
    stands: byMode.taxi.length,
  },
  tram: {
    stops: tramStops.length,
    routes: new Set(tramStops.flatMap((stop) => stop.routes ?? [])).size,
  },
  totalStops:
    byMode.mtr.length +
    lrtStops.length +
    busStops.length +
    minibusStops.length +
    ferryStops.length +
    byMode.taxi.length +
    tramStops.length,
};

const generatedDir = new URL("../app/generated/", import.meta.url);
await mkdir(generatedDir, { recursive: true });
await writeFile(
  new URL("catalogue-stats.json", generatedDir),
  JSON.stringify(stats, null, 2) + "\n",
);
