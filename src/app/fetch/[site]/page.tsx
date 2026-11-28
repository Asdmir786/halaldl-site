import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { FetchPageContent } from "@/components/fetch/fetch-page-content";
import { getGuideFaqSchema } from "@/lib/guides";
import { FETCH_SITES, FETCH_SITE_BY_SLUG, isSiteSlug } from "@/lib/fetch/sites";
import { getSocialImage } from "@/lib/site";
import { getBreadcrumbSchema, getWebApplicationSchema, serializeJsonLd } from "@/lib/seo";

type SitePageProps = {
  params: Promise<{ site: string }>;
};

export const dynamicParams = false;

export function generateStaticParams() {
  return FETCH_SITES.map((site) => ({ site: site.slug }));
}

export async function generateMetadata({ params }: SitePageProps): Promise<Metadata> {
  const { site: slug } = await params;
  if (!isSiteSlug(slug)) return { title: "Online downloader" };
  const site = FETCH_SITE_BY_SLUG[slug];
  const path = `/fetch/${site.slug}`;

  return {
    title: { absolute: site.title },
    description: site.description,
    alternates: { canonical: path },
    openGraph: {
      title: site.title,
      description: site.description,
      url: path,
      type: "website",
      siteName: "HalalDL",
      images: getSocialImage(`${site.name} downloader social preview`),
    },
    twitter: {
      card: "summary_large_image",
      title: site.title,
      description: site.description,
      images: ["/social/halaldl-social-preview.png"],
    },
  };
}

export default async function FetchSitePage({ params }: SitePageProps) {
  const { site: slug } = await params;
  if (!isSiteSlug(slug)) notFound();
  const site = FETCH_SITE_BY_SLUG[slug];
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim() ?? "";
  const path = `/fetch/${site.slug}`;
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: "Home", path: "/" },
    { name: "Online downloader", path: "/fetch" },
    { name: site.name, path },
  ]);

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonLd(breadcrumbSchema) }} />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            getWebApplicationSchema({
              name: site.title.replace(" — HalalDL", ""),
              path,
              description: site.description,
            }),
          ),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializeJsonLd(getGuideFaqSchema(site.faqs)) }}
      />
      <FetchPageContent siteKey={siteKey} site={site} />
    </>
  );
}
