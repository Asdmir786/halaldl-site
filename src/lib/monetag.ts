/** Public Monetag zone config (IDs appear in the page; not secrets). */

export const MONETAG = {
  vignette: {
    zoneId: "12542004",
    src: "https://n6wxm.com/vignette.min.js",
  },
  inPagePush: {
    zoneId: "12542008",
    src: "https://nap5k.com/tag.min.js",
  },
  /** Opt-in only — never auto-open. Used later for earn-credits. */
  directLink: "https://uplcm.com/4/12542016",
} as const;

export function monetagAdsEnabled() {
  if (process.env.NEXT_PUBLIC_MONETAG_ADS === "0") return false;
  if (process.env.NEXT_PUBLIC_MONETAG_ADS === "1") return true;
  return process.env.NODE_ENV === "production";
}
