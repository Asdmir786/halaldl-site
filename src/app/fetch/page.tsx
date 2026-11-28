import type { Metadata } from "next";
import { FetchPageContent } from "@/components/fetch/fetch-page-content";
import { getGuideFaqSchema } from "@/lib/guides";
import { FETCH_HUB_DESCRIPTION, FETCH_HUB_FAQS, FETCH_HUB_TITLE } from "@/lib/fetch/sites";
import { getSocialImage } from "@/lib/site";
import { getBreadcrumbSchema, getWebApplicationSchema, serializeJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: { absolute: FETCH_HUB_TITLE },
  description: FETCH_HUB_DESCRIPTION,
  alternates: { canonical: "/fetch" },
  openGraph: {
    title: FETCH_HUB_TITLE,
    description: FETCH_HUB_DESCRIPTION,
    url: "/fetch",
    type: "website",
    siteName: "HalalDL",
    images: getSocialImage("HalalDL online video downloader social preview"),
  },
  twitter: {
    card: "summary_large_image",
    title: FETCH_HUB_TITLE,
    description: FETCH_HUB_DESCRIPTION,
    images: ["/social/halaldl-social-preview.png"],
  },
};

export default function FetchPage() {
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: "Home", path: "/" },
    { name: "Online downloader", path: "/fetch" },
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(getWebApplicationSchema()) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(getGuideFaqSchema(FETCH_HUB_FAQS)) }}
      />
      <FetchPageContent siteKey={siteKey} />
    </>
  );
}
