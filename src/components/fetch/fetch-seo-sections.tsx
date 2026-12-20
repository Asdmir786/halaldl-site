import Link from "next/link";
import { ArrowRight, ChevronRight, MonitorDown } from "lucide-react";
import { ScrollReveal } from "@/components/ui/scroll-reveal";
import {
  FETCH_HUB_FAQS,
  FETCH_HUB_OUTPUTS,
  FETCH_HUB_STEPS,
  FETCH_LIMIT_ROWS,
  FETCH_SITES,
  type FetchFaq,
  type FetchOutput,
  type FetchSite,
} from "@/lib/fetch/sites";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-mint-strong";

function HowTo({
  heading,
  steps,
}: {
  heading: string;
  steps: { title: string; body: string }[];
}) {
  return (
    <section className="pt-16 sm:pt-20" aria-labelledby="fetch-howto-heading">
      <div className="section-divider mb-10" />
      <h2 id="fetch-howto-heading" className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink text-balance">
        {heading}
      </h2>
      <ol className="mt-8 grid gap-4 sm:grid-cols-3">
        {steps.map((step, index) => (
          <li key={step.title} className="rounded-[1.4rem] border border-line bg-paper/70 p-5">
            <p className="text-xs font-semibold tabular-nums text-ink-muted">{index + 1}</p>
            <h3 className="mt-3 text-sm font-semibold text-ink">{step.title}</h3>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft text-pretty">{step.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

function OutputTable({ rows }: { rows: FetchOutput[] }) {
  return (
    <section className="pt-14 sm:pt-16" aria-labelledby="fetch-outputs-heading">
      <h2 id="fetch-outputs-heading" className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink text-balance">
        What you can download
      </h2>
      <div className="mt-6 overflow-x-auto rounded-[1.4rem] border border-line">
        <table className="w-full min-w-[36rem] text-left text-sm">
          <thead className="bg-paper-strong/80 text-ink">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Content</th>
              <th scope="col" className="px-4 py-3 font-semibold">File</th>
              <th scope="col" className="px-4 py-3 font-semibold">What you get</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.content} className="border-t border-line">
                <th scope="row" className="px-4 py-3 font-medium text-ink">{row.content}</th>
                <td className="px-4 py-3 font-medium tabular-nums text-ink-soft">{row.file}</td>
                <td className="px-4 py-3 leading-relaxed text-ink-soft text-pretty">{row.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function LimitsTable() {
  return (
    <section className="pt-14 sm:pt-16" aria-labelledby="fetch-limits-heading">
      <h2 id="fetch-limits-heading" className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink text-balance">
        Limits
      </h2>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-soft text-pretty">
        Guest limits apply with no account. A free Google sign-in on the{" "}
        <Link href="/account" className={`font-semibold text-ink underline underline-offset-2 ${focus}`}>
          account page
        </Link>{" "}
        raises the daily cap, quality, length, and size.
      </p>
      <div className="mt-6 overflow-x-auto rounded-[1.4rem] border border-line">
        <table className="w-full min-w-[28rem] text-left text-sm">
          <thead className="bg-paper-strong/80 text-ink">
            <tr>
              <th scope="col" className="px-4 py-3 font-semibold">Limit</th>
              <th scope="col" className="px-4 py-3 font-semibold">Guest</th>
              <th scope="col" className="px-4 py-3 font-semibold">Signed in</th>
            </tr>
          </thead>
          <tbody>
            {FETCH_LIMIT_ROWS.map((row) => (
              <tr key={row[0]} className="border-t border-line">
                <th scope="row" className="px-4 py-3 font-medium text-ink">{row[0]}</th>
                <td className="px-4 py-3 tabular-nums text-ink-soft">{row[1]}</td>
                <td className="px-4 py-3 tabular-nums text-ink-soft">{row[2]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function FaqList({ items }: { items: FetchFaq[] }) {
  return (
    <section className="pt-14 sm:pt-16" aria-labelledby="fetch-faq-heading">
      <h2 id="fetch-faq-heading" className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink text-balance">
        Common questions
      </h2>
      <div className="mt-6 grid gap-3">
        {items.map((item) => (
          <details key={item.question} className="faq-item group rounded-2xl p-5">
            <summary className="flex cursor-pointer items-start justify-between gap-4">
              <span className="font-display text-base font-semibold text-ink">{item.question}</span>
              <ChevronRight className="mt-0.5 size-4 shrink-0 text-ink-muted transition-transform group-open:rotate-90" aria-hidden="true" />
            </summary>
            <div className="faq-answer-grid">
              <p className="faq-answer-content text-sm leading-relaxed text-ink-soft text-pretty">{item.answer}</p>
            </div>
          </details>
        ))}
      </div>
    </section>
  );
}

function WindowsCta() {
  return (
    <section className="pt-16 sm:pt-20">
      <ScrollReveal className="grid gap-6 rounded-[1.75rem] border border-line bg-paper/70 p-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:p-7">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink text-balance">
            Playlists and files you want to keep belong on the PC.
          </h2>
          <p className="mt-4 text-base leading-relaxed text-ink-soft text-pretty">
            This page saves one public file for six hours. HalalDL for Windows keeps the file, the playlist, and the history on your machine.
          </p>
        </div>
        <Link
          href="/download"
          className={`inline-flex items-center justify-center gap-2 rounded-2xl bg-ink px-5 py-3.5 text-sm font-semibold text-paper transition-opacity hover:opacity-90 ${focus}`}
        >
          <MonitorDown className="size-4" aria-hidden="true" />
          Download for Windows
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </ScrollReveal>
    </section>
  );
}

function RelatedSites({ current }: { current?: FetchSite }) {
  const sites = current ? FETCH_SITES.filter((item) => item.slug !== current.slug) : FETCH_SITES;
  const guideHref = current ? `/guides/${current.guideSlug}` : "/guides/web-fetch";
  const guideLabel = current ? `How to save a ${current.name} link` : "How this page works";

  return (
    <section className="pt-14 sm:pt-16" aria-labelledby="fetch-related-heading">
      <h2 id="fetch-related-heading" className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink text-balance">
        {current ? "Other sites" : "Supported sites"}
      </h2>
      <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-soft text-pretty">
        Each page uses the same tool. The copy below it matches the link that site accepts.
      </p>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {sites.map((item) => (
          <li key={item.slug}>
            <Link
              href={`/fetch/${item.slug}`}
              className={`flex min-h-11 items-center justify-between gap-3 rounded-2xl border border-line bg-paper/70 px-4 py-3 text-sm font-semibold text-ink transition-colors hover:bg-paper ${focus}`}
            >
              {item.name}
              <ArrowRight className="size-4 shrink-0 text-ink-muted" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-6">
        <Link href={guideHref} className={`inline-flex items-center gap-2 text-sm font-semibold text-ink ${focus}`}>
          {guideLabel}
          <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </p>
    </section>
  );
}

export function FetchSeoSections({ site }: { site?: FetchSite }) {
  const steps = site?.howTo ?? FETCH_HUB_STEPS;
  const outputs = site?.outputs ?? FETCH_HUB_OUTPUTS;
  const faqs = site?.faqs ?? FETCH_HUB_FAQS;
  const howToHeading = site ? `How to download a ${site.name} ${site.slug === "soundcloud" ? "track" : "video"}` : "How to download a public video";

  return (
    <>
      {site?.linkPatterns ? (
        <section className="pt-16 sm:pt-20" aria-labelledby="fetch-links-heading">
          <div className="section-divider mb-10" />
          <h2 id="fetch-links-heading" className="font-display text-3xl font-semibold tracking-[-0.03em] text-ink text-balance">
            Which {site.name} links work
          </h2>
          {site.note ? <p className="mt-3 max-w-2xl text-base leading-relaxed text-ink-soft text-pretty">{site.note}</p> : null}
          <ul className="mt-6 grid gap-2 text-sm leading-relaxed text-ink-soft">
            {site.linkPatterns.map((item) => (
              <li key={item} className="flex gap-2">
                <span className="mt-2 size-1.5 shrink-0 rounded-full bg-ink-muted" aria-hidden="true" />
                <span className="text-pretty">{item}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <HowTo heading={howToHeading} steps={steps} />
      <OutputTable rows={outputs} />
      <LimitsTable />
      <FaqList items={faqs} />
      <WindowsCta />
      <RelatedSites current={site} />
    </>
  );
}
