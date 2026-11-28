import Link from "next/link";
import { SiteHeader } from "@/components/home/home-header";
import { HOME_FOOTER_GROUPS } from "@/components/home/home-footer-data";
import { FetchTool } from "@/components/fetch/fetch-tool";
import { FetchSeoSections } from "@/components/fetch/fetch-seo-sections";
import { FETCH_HUB_H1, FETCH_HUB_LEDE, type FetchSite } from "@/lib/fetch/sites";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-mint-strong";

export function FetchPageContent({
  siteKey,
  site,
}: {
  siteKey: string;
  site?: FetchSite;
}) {
  const title = site?.h1 ?? FETCH_HUB_H1;
  const lede = site?.lede ?? FETCH_HUB_LEDE;

  return (
    <main id="main-content" className="secondary-page overflow-x-hidden">
      <div className="mx-auto max-w-6xl px-5 pb-16 pt-8 sm:px-8 sm:pb-20">
        <SiteHeader currentPage="fetch" />
        <nav aria-label="Breadcrumb" className="mt-6 flex flex-wrap items-center gap-2 text-sm text-ink-muted">
          <Link href="/" className={`transition-colors hover:text-ink ${focus}`}>Home</Link>
          <span aria-hidden="true">/</span>
          {site ? (
            <>
              <Link href="/fetch" className={`transition-colors hover:text-ink ${focus}`}>Online downloader</Link>
              <span aria-hidden="true">/</span>
              <span className="font-medium text-ink">{site.name}</span>
            </>
          ) : (
            <span className="font-medium text-ink">Online downloader</span>
          )}
        </nav>

        <section className="mt-7" aria-labelledby="fetch-heading">
          <h1 id="fetch-heading" className="max-w-3xl font-display text-4xl font-semibold tracking-[-0.04em] text-ink text-balance sm:text-5xl">
            {title}
          </h1>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-soft text-pretty sm:text-lg">
            {lede}
          </p>
          <FetchTool siteKey={siteKey} site={site} />
        </section>

        <FetchSeoSections site={site} />

        <nav aria-label="Footer" className="mt-16 grid gap-6 border-t border-line pt-8 sm:grid-cols-2 lg:grid-cols-5">
          {HOME_FOOTER_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ink-muted">{group.label}</p>
              <ul className="mt-3 grid gap-2">
                {group.links.map((link) => (
                  <li key={link.label}>
                    {link.external ? (
                      <a className={`text-sm text-ink-soft hover:text-ink ${focus}`} href={link.href} rel="noreferrer" target="_blank">{link.label}</a>
                    ) : (
                      <Link className={`text-sm text-ink-soft hover:text-ink ${focus}`} href={link.href}>{link.label}</Link>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </nav>
      </div>
    </main>
  );
}
