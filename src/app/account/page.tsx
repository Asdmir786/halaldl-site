import type { Metadata } from "next";
import Link from "next/link";
import { ToolPageShell } from "@/components/fetch/tool-page-shell";
import { readSignedCookie, SESSION_COOKIE } from "@/lib/fetch/http";
import { buildQuotaSnapshot } from "@/lib/fetch/limits";
import { accountSnapshot } from "@/lib/fetch/service";
import { MONETAG } from "@/lib/monetag";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { absolute: "Account — HalalDL web fetch" },
  description: "Sign in with Google for a free HalalDL account and higher online download limits.",
  alternates: { canonical: "/account" },
  robots: { index: false, follow: true, googleBot: { index: false, follow: true } },
};

function mb(bytes: number) {
  return `${Math.round(bytes / 1048576)} MB`;
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const params = await searchParams;
  let account: Awaited<ReturnType<typeof accountSnapshot>> = { signedIn: false, quota: buildQuotaSnapshot("anonymous", 0) };
  try {
    account = await accountSnapshot(await readSignedCookie(SESSION_COOKIE));
  } catch {
    account = { signedIn: false, quota: buildQuotaSnapshot("anonymous", 0) };
  }
  const quota = account.quota;
  const resetLabel = new Date(quota.resetsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });

  return (
    <ToolPageShell
      currentPage="account"
      title="Account"
      lede="A free Google sign-in bumps you to a higher online download allowance, more concurrent links, and higher quality within the file-size limit."
    >
      {params.error ? <p className="mb-4 text-sm font-medium text-coral-strong">Sign-in did not finish. Try again.</p> : null}
      <div className="mb-6 rounded-2xl border border-line bg-paper/60 px-4 py-3 text-sm text-ink-soft">
        <p>
          <span className="font-semibold text-ink">{quota.signedIn ? "Signed in" : "Guest"}</span>
          {" · "}
          <span className="text-ink">{quota.remaining}</span> of {quota.dailyLimit} online downloads left today
        </p>
        <p className="mt-1 text-xs text-ink-muted">
          Up to {quota.maxHeight}p · {Math.round(quota.maxSeconds / 60)} min · {mb(quota.maxBytes)} · resets {resetLabel} UTC
        </p>
      </div>
      {account.signedIn ? (
        <div className="grid gap-6">
          <p className="text-sm text-ink-soft">
            Signed in as <strong className="text-ink">{account.email || account.name}</strong>.
          </p>
          <form action="/api/auth/logout" method="post">
            <button className="rounded-2xl border border-line px-4 py-2 text-sm font-semibold text-ink" type="submit">
              Sign out
            </button>
          </form>
          <p className="text-sm text-ink-soft">
            You’re set for public links in the browser. Prefer YouTube on your PC? Use the{" "}
            <Link href="/download" className="font-semibold text-ink underline underline-offset-2">
              Windows app
            </Link>
            .
          </p>
          <p className="text-sm text-ink-soft">
            Optional partner offers (new tab; not required for downloads):{" "}
            <a
              href={MONETAG.directLink}
              target="_blank"
              rel="noopener noreferrer sponsored"
              className="font-semibold text-ink underline underline-offset-2"
            >
              View offers
            </a>
            . Automatic credit grants for completed offers come next.
          </p>
        </div>
      ) : (
        <div className="grid gap-4">
          <a className="glass-cta inline-flex rounded-2xl px-5 py-3 text-sm font-semibold" href="/api/auth/google">
            Continue with Google
          </a>
          <p className="text-sm text-ink-soft">
            Right now sign-in is Google only — Apple, GitHub, and email login are not wired up yet. Signing in raises your fair-use daily limit. YouTube often works better in the{" "}
            <Link href="/download" className="font-semibold text-ink underline underline-offset-2">
              Windows app
            </Link>
            .
          </p>
        </div>
      )}
    </ToolPageShell>
  );
}
