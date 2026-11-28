// Manual fixes for Green Minibus stop names returned by the official GMB feed.
// Keys are stop ids without the "minibus:" prefix (the same id used in
// web/public/stops-minibus.json). Values override the feed's name_tc/name_en
// when they are missing or mistranslated.
export const MINIBUS_STOP_NAME_OVERRIDES: Record<
  string,
  { tc?: string; en?: string }
> = {
  // Example:
  // "20013745": {
  //   tc: "筲箕灣道，近 Island Residence",
  //   en: "SHAU KEI WAN ROAD, near Island Residence",
  // },
};
