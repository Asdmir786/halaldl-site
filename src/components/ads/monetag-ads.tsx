import Script from "next/script";
import { MONETAG, monetagAdsEnabled } from "@/lib/monetag";

/** Soft Monetag units only (vignette + in-page). Direct Link stays opt-in elsewhere. */
export function MonetagAds() {
  if (!monetagAdsEnabled()) return null;

  const vignette = `(function(s){s.dataset.zone=${JSON.stringify(MONETAG.vignette.zoneId)},s.src=${JSON.stringify(MONETAG.vignette.src)})([document.documentElement,document.body].filter(Boolean).pop().appendChild(document.createElement("script")))`;
  const inPage = `(function(s){s.dataset.zone=${JSON.stringify(MONETAG.inPagePush.zoneId)},s.src=${JSON.stringify(MONETAG.inPagePush.src)})([document.documentElement,document.body].filter(Boolean).pop().appendChild(document.createElement("script")))`;

  return (
    <>
      <Script id="monetag-vignette" strategy="lazyOnload">
        {vignette}
      </Script>
      <Script id="monetag-inpage" strategy="lazyOnload">
        {inPage}
      </Script>
    </>
  );
}
