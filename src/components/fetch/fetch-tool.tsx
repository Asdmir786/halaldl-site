"use client";

import Link from "next/link";
import Image from "next/image";
import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, ClipboardPaste, Download, Link2, LoaderCircle, Play, Share2, X, AlertCircle, Clock3, MonitorDown } from "lucide-react";
import { TurnstileField } from "./turnstile-field";
import { activeJob, useFetchJobs, type Job } from "./use-fetch-jobs";
import { jobPresentation } from "@/lib/fetch/presentation";
import { FETCH_SITES, SITE_DISPLAY_NAMES, type FetchSite } from "@/lib/fetch/sites";
import type { DeliveryMode, PublicFormat } from "@/lib/fetch/formats";
import type { QuotaSnapshot } from "@/lib/fetch/limits";

const MODES: { value: DeliveryMode; label: string }[] = [
  { value: "video_audio", label: "Video + audio" },
  { value: "audio", label: "Audio only" },
  { value: "video_only", label: "Video only" },
  { value: "image", label: "Image" },
  { value: "archive", label: "All items · ZIP" },
];
const STEPS = ["Checking", "Choose file", "Preparing", "Ready"] as const;
const modeOf = (f: PublicFormat) =>
  f.deliveryMode ??
  (f.mediaType === "audio"
    ? "audio"
    : f.mediaType === "image"
      ? "image"
      : f.mediaType === "archive"
        ? "archive"
        : f.hasAudio
          ? "video_audio"
          : "video_only");
const ERRORS: Record<string, string> = {
  public_only: "Only public links work. Private posts and Stories are not supported.",
  too_long: "This video is too long.",
  too_big: "This file is too large. Try a smaller quality.",
  too_many_items: "This carousel has too many items for the online tool. Try fewer items, or use the Windows app.",
  no_format: "No playable file fits the current limits.",
  expired: "This file has expired. Recheck the link to prepare a new file.",
  blocked: "The source refused this cloud download. Try again later, or use the Windows app for a local save.",
  source_challenge: "YouTube blocked this cloud request (bot check). Retry in a bit, or use the Windows app on your PC as a backup.",
  no_audio: "This link has no playable audio.",
  failed: "The download could not finish. You can retry this link.",
  unsupported: "This type of link is not supported.",
  daily_limit: "You’ve used today’s online downloads. The count resets at the next UTC midnight.",
};
const focus = "focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-mint-strong";
const primary = `inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-ink px-4 py-2.5 text-sm font-semibold text-paper hover:opacity-85 disabled:cursor-not-allowed disabled:opacity-45 ${focus}`;
const secondary = `inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-line-strong px-3 py-2 text-sm font-semibold text-ink hover:bg-paper disabled:cursor-not-allowed disabled:opacity-45 ${focus}`;
const size = (bytes?: number | null) => {
  if (!bytes) return "Size not provided";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1048576) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1048576).toFixed(bytes >= 10 * 1048576 ? 0 : 1)} MB`;
};
const duration = (s: number | null) => (s == null ? "" : `${Math.floor(s / 60)}:${Math.floor(s % 60).toString().padStart(2, "0")}`);
const siteName = (platform: string) => SITE_DISPLAY_NAMES[platform] ?? "Link";
const mb = (bytes: number) => `${Math.round(bytes / 1048576)} MB`;
const stillMedia = (formats: PublicFormat[]) =>
  formats.length > 0 && formats.every((format) => modeOf(format) === "image" || modeOf(format) === "archive");
function youtubeChallenge(job: Job | null) {
  return !!job && job.platform === "youtube" && (job.errorCode === "source_challenge" || job.errorCode === "blocked");
}
function QuotaStrip({ quota }: { quota?: QuotaSnapshot }) {
  if (!quota) return null;
  const resetLabel = new Date(quota.resetsAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", timeZone: "UTC" });
  return (
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-line bg-paper/60 px-3 py-2.5 text-xs text-ink-soft" role="status" aria-live="polite">
      <p>
        <span className="font-semibold text-ink">{quota.signedIn ? "Signed in" : "Guest"}</span>
        {" · "}
        <span className="text-ink">{quota.remaining}</span> of {quota.dailyLimit} online downloads left today
        {" · "}
        {quota.activeUrls > 1 ? `up to ${quota.activeUrls} links at once · ` : "1 link at a time · "}
        up to {quota.maxHeight}p · {Math.round(quota.maxSeconds / 60)} min · {mb(quota.maxBytes)}
      </p>
      <p className="text-ink-muted">
        Resets {resetLabel} UTC
        {!quota.signedIn ? (
          <>
            {" · "}
            <Link href="/account" className={`font-semibold text-ink underline underline-offset-2 ${focus}`}>
              Sign in for 45 a day · 3 links at once
            </Link>
          </>
        ) : null}
      </p>
    </div>
  );
}

function stepIndex(job: Job) {
  if (job.ready || job.status === "ready") return 3;
  if (job.status === "downloading" || (job.status === "queued" && job.kind === "download")) return 2;
  if (job.status === "waiting_choice") return 1;
  if (["queued", "probing"].includes(job.status)) return 0;
  return -1;
}

function Source({ job, compact = false }: { job: Job; compact?: boolean }) {
  const title = job.title || "Checking this link…";
  if (compact) {
    return (
      <div className="flex min-w-0 items-center gap-3">
        {job.thumbnail ? (
          <Image key={`${job.id}:${job.thumbnail}`} unoptimized width={96} height={54} src={job.thumbnail} alt="" referrerPolicy="no-referrer" className="h-10 w-16 shrink-0 rounded-md bg-paper object-cover" />
        ) : (
          <span className="grid size-10 shrink-0 place-items-center rounded-md border border-line text-ink-muted">
            <Link2 className="size-4" aria-hidden="true" />
          </span>
        )}
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-ink">{title}</p>
          <p className="mt-0.5 truncate text-xs text-ink-soft">
            {siteName(job.platform)}
            {duration(job.duration) ? ` · ${duration(job.duration)}` : ""}
          </p>
        </div>
      </div>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-[minmax(11rem,16rem)_minmax(0,1fr)] sm:items-start">
      {job.thumbnail ? (
        <Image
          key={`${job.id}:${job.thumbnail}`}
          unoptimized
          width={320}
          height={180}
          src={job.thumbnail}
          alt=""
          referrerPolicy="no-referrer"
          className="aspect-video w-full rounded-xl bg-paper object-cover"
        />
      ) : (
        <span className="grid aspect-video w-full place-items-center rounded-xl border border-line bg-paper text-ink-muted">
          <Link2 className="size-6" aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0">
        <p className="text-xs text-ink-soft">
          {siteName(job.platform)}
          {duration(job.duration) ? ` · ${duration(job.duration)}` : ""}
        </p>
        <p className="mt-1 break-words text-lg font-semibold text-ink">{title}</p>
        <a
          href={job.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className={`mt-2 block break-all text-xs text-ink-soft underline decoration-line-strong underline-offset-2 ${focus}`}
          aria-label={`Open source: ${job.sourceUrl}`}
        >
          {job.sourceUrl}
        </a>
      </div>
    </div>
  );
}

function Stepper({ job }: { job: Job }) {
  const current = stepIndex(job);
  if (current < 0) return null;
  return (
    <ol aria-label="Download steps" className="mb-4 flex flex-wrap gap-x-3 gap-y-1 text-xs font-semibold">
      {STEPS.map((label, index) => {
        const done = index < current;
        const active = index === current;
        return (
          <li key={label} className={`flex items-center gap-1.5 ${active ? "text-mint-strong" : done ? "text-ink" : "text-ink-muted"}`}>
            <span className={`grid size-5 place-items-center rounded-full text-[0.65rem] tabular-nums ${active ? "bg-mint text-ink" : done ? "bg-paper-strong text-ink" : "border border-line text-ink-muted"}`}>
              {done ? <Check className="size-3" aria-hidden="true" /> : index + 1}
            </span>
            {label}
          </li>
        );
      })}
    </ol>
  );
}

export function FetchTool({ siteKey, site }: { siteKey: string; site?: FetchSite }) {
  const f = useFetchJobs();
  const { job, health, busy } = f;
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (job?.id) document.getElementById("fetch-current-job")?.focus();
  }, [job?.id]);
  const [previewError, setPreviewError] = useState("");
  const [notify, setNotify] = useState(false);
  const [urlFocused, setUrlFocused] = useState(false);
  const seen = useRef<string | null>(null);
  useEffect(() => {
    if (!job) return;
    if (activeJob(job)) {
      seen.current = job.id;
      return;
    }
    if (notify && seen.current === job.id && typeof Notification !== "undefined" && Notification.permission === "granted") {
      seen.current = null;
      try {
        new Notification(job.ready ? "Your file is ready" : "Your download needs attention", { body: "Return to HalalDL to view your download." });
      } catch {}
    }
  }, [job, notify]);
  const active = activeJob(job);
  const available = !!health?.available && (!!health.cleared || !!siteKey);
  const cleared = !!health?.cleared || !!f.token;
  const selected = job?.formats.find((item) => item.formatId === f.formatId) ?? job?.formats[0];
  const mode = selected ? modeOf(selected) : "video_audio";
  const state = job
    ? jobPresentation(
        job.status,
        ["probing", "downloading"].includes(job.status) ? !!health?.workerConnected : job.kind === "download" ? !!health?.canDownload : !!health?.available,
        job.queuePosition,
      )
    : null;
  const Icon = state?.moving ? LoaderCircle : job?.ready ? Check : job && ["failed", "expired"].includes(job.status) ? AlertCircle : Clock3;
  const canRestart = !busy && available && cleared;
  const wantCheck = urlFocused || !!f.url.trim();
  const showTurnstile = !!siteKey && !!health?.available && !health.cleared && wantCheck;
  const listed = job?.formats.filter((format) => modeOf(format) === mode) ?? [];
  const showYoutubeBridge = youtubeChallenge(job);
  const lookingYoutube = site?.slug === "youtube" || /youtube\.com|youtu\.be/i.test(f.url) || job?.platform === "youtube";
  const quotaEmpty = (health?.quota?.remaining ?? 1) <= 0;
  async function paste() {
    try {
      f.newLink((await navigator.clipboard.readText()).slice(0, 2048));
      input.current?.focus();
    } catch {
      f.setMessage("Clipboard is blocked. Paste the link into the field.");
    }
  }
  function another() {
    f.newLink();
    input.current?.focus();
  }
  const errorText = job?.errorCode || (job && ["failed", "expired"].includes(job.status)) ? ERRORS[job.errorCode ?? job.status] ?? ERRORS.failed : "";

  return (
    <div className="mt-8">
      <QuotaStrip quota={health?.quota} />
      {showTurnstile ? <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" /> : null}
      <div className="fetch-panel rounded-[1.6rem] p-5 sm:p-6">
        <form
          onSubmit={(event) => {
            event.preventDefault();
            if (!job) void f.probe();
          }}
          className="grid gap-3"
        >
          <label htmlFor="fetch-url" className="text-sm font-semibold text-ink">
            Public link
          </label>
          <div className="flex min-w-0 flex-col gap-2 sm:flex-row">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-xl border border-line-strong bg-paper px-3 focus-within:border-mint-strong focus-within:ring-2 focus-within:ring-mint-strong/30">
              <Link2 className="size-4 shrink-0 text-ink-soft" aria-hidden="true" />
              <input
                ref={input}
                id="fetch-url"
                aria-invalid={f.message.startsWith("Two links") || undefined}
                aria-describedby={f.message ? "fetch-message" : lookingYoutube ? "fetch-youtube-hint" : undefined}
                type="url"
                inputMode="url"
                autoComplete="off"
                spellCheck={false}
                required
                maxLength={2048}
                value={f.url}
                onChange={(e) => f.newLink(e.target.value)}
                onFocus={() => setUrlFocused(true)}
                onPaste={(e) => {
                  e.preventDefault();
                  f.newLink(e.clipboardData.getData("text"));
                }}
                placeholder={site?.placeholder ?? "Paste a public link"}
                disabled={!!busy || active}
                className="min-h-12 w-0 min-w-0 flex-1 bg-transparent text-base text-ink outline-none placeholder:text-ink-muted disabled:opacity-60"
              />
              <button type="button" aria-label="Paste link" disabled={!!busy || active} onClick={() => void paste()} className={`grid min-h-11 min-w-9 place-items-center rounded-lg text-ink disabled:opacity-40 ${focus}`}>
                <ClipboardPaste className="size-4" aria-hidden="true" />
              </button>
              {f.url ? (
                <button type="button" aria-label="Clear link" disabled={!!busy || active} onClick={another} className={`grid min-h-11 min-w-9 place-items-center rounded-lg text-ink disabled:opacity-40 ${focus}`}>
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>
            {!job ? (
              <button type="submit" disabled={!!busy || !f.rights || !f.url.trim() || !available || !cleared || quotaEmpty} className={`${primary} w-full sm:w-auto sm:min-w-36`}>
                {busy === "probe" ? <LoaderCircle className="size-4 animate-spin motion-reduce:animate-none" aria-hidden="true" /> : <Download className="size-4" aria-hidden="true" />}
                {busy === "probe" ? "Checking…" : "Download"}
              </button>
            ) : null}
          </div>
          {lookingYoutube && !job ? (
            <p id="fetch-youtube-hint" className="text-xs leading-relaxed text-ink-soft">
              Try YouTube here first. If the source bot-checks the cloud IP, retry later or use the{" "}
              <Link href="/download" className={`font-semibold text-ink underline underline-offset-2 ${focus}`}>
                Windows app
              </Link>{" "}
              as a backup.
            </p>
          ) : null}
          {!job ? (
            <label className="flex items-start gap-2.5 text-xs leading-relaxed text-ink-soft">
              <input type="checkbox" required checked={f.rights} onChange={(e) => f.setRights(e.target.checked)} className="mt-0.5 size-4 accent-mint-strong" />
              <span>
                I have the right to download this.{" "}
                <Link href="/legal/terms" className={`underline underline-offset-2 ${focus}`}>
                  Terms
                </Link>
              </span>
            </label>
          ) : null}
          {health && !health.available ? (
            <p role="status" className="rounded-xl border border-line-strong bg-paper px-4 py-3 text-sm leading-relaxed text-ink">
              {health.message ?? "The download service is unavailable. We’ll check again automatically."}
            </p>
          ) : null}
          {quotaEmpty ? (
            <p role="status" className="rounded-xl border border-coral-strong/40 bg-coral px-4 py-3 text-sm text-ink">
              You’ve used today’s online downloads. The count resets at the next UTC midnight
              {health?.quota?.signedIn ? "." : (
                <>
                  {" — or "}
                  <Link href="/account" className={`font-semibold underline underline-offset-2 ${focus}`}>
                    sign in
                  </Link>{" "}
                  for a higher daily limit.
                </>
              )}
            </p>
          ) : null}
          {showTurnstile ? <TurnstileField siteKey={siteKey} resetKey={f.reset} onToken={f.acceptToken} /> : null}
        </form>
        <nav aria-label="Supported sites" className="mt-4 flex flex-wrap gap-2">
          {FETCH_SITES.map((item) => {
            const current = site?.slug === item.slug;
            return (
              <Link
                key={item.slug}
                href={`/fetch/${item.slug}`}
                aria-current={current ? "page" : undefined}
                className={`inline-flex min-h-9 items-center rounded-full border px-3 text-xs font-semibold transition-colors ${focus} ${
                  current ? "border-mint-strong bg-mint text-ink" : "border-line text-ink-soft hover:border-line-strong hover:text-ink"
                }`}
              >
                {item.name}
              </Link>
            );
          })}
        </nav>
        <p className="mt-3 text-xs leading-relaxed text-ink-muted">
          No install · Files kept for 6 hours · Daily limit shown above · Use this page first; the{" "}
          <Link href="/download" className={`underline underline-offset-2 ${focus}`}>
            Windows app
          </Link>{" "}
          is a backup when a source blocks the cloud.
        </p>
        {f.message ? (
          <p id="fetch-message" role="alert" className="mt-4 rounded-lg border border-coral-strong/40 bg-coral px-3 py-2 text-sm text-ink">
            {f.message}
          </p>
        ) : null}
        {f.connection ? (
          <p role="status" className="mt-3 text-sm text-ink-soft">
            {f.connection}
          </p>
        ) : null}
        {job && state ? (
            <section key={job.id} id="fetch-current-job" tabIndex={-1} aria-label="Download result" className="mt-5 min-h-40 border-t border-line-strong pt-5 outline-none" aria-busy={!!busy}>
              <Stepper job={job} />
              <div role="status" aria-live="polite" className="mb-4 flex items-center gap-2.5">
                <Icon className={`size-5 shrink-0 text-ink ${state.moving ? "animate-spin motion-reduce:animate-none" : ""}`} aria-hidden="true" />
                <div>
                  <h2 className="text-sm font-semibold text-ink">{state.label}</h2>
                  {state.detail ? <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">{state.detail}</p> : null}
                </div>
              </div>
              <Source job={job} />
              {errorText ? (
                <div role="alert" className="mt-4 rounded-xl border border-coral-strong/40 bg-coral px-4 py-3">
                  <p className="text-sm text-ink">{errorText}</p>
                </div>
              ) : null}
              {showYoutubeBridge ? (
                <div className="mt-4 grid gap-2 rounded-xl border border-line-strong bg-paper px-4 py-3">
                  <p className="text-sm text-ink">Cloud YouTube hit a source bot check. HalalDL for Windows downloads on your PC with yt-dlp and usually handles YouTube better.</p>
                  <div className="flex flex-wrap gap-2">
                    <Link href="/download" className={primary}>
                      <MonitorDown className="size-4" aria-hidden="true" />
                      Get Windows HalalDL
                    </Link>
                    <button type="button" disabled={!canRestart} onClick={() => void f.restart(job, "retry")} className={secondary}>
                      Retry in cloud
                    </button>
                  </div>
                </div>
              ) : null}
              {job.status === "waiting_choice" ? (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void f.confirm();
                  }}
                  className="mt-5 grid gap-4"
                >
                  {(() => {
                    const availableModes = MODES.filter((item) => job.formats.some((format) => modeOf(format) === item.value));
                    if (availableModes.length <= 1) return null;
                    return (
                      <fieldset disabled={!!busy}>
                        <legend className="mb-2 text-xs font-semibold text-ink-soft">File</legend>
                        <div className="flex flex-wrap gap-2">
                          {availableModes.map((item) => {
                            const first = job.formats.find((format) => modeOf(format) === item.value);
                            return (
                              <label
                                key={item.value}
                                className={`flex min-h-11 items-center gap-2 rounded-lg border px-3 py-2 text-sm ${
                                  mode === item.value ? "border-mint-strong bg-paper font-semibold text-ink" : "border-line-strong text-ink"
                                }`}
                              >
                                <input
                                  type="radio"
                                  name="file-mode"
                                  checked={mode === item.value}
                                  disabled={!first}
                                  onChange={() => first && f.setFormatId(first.formatId)}
                                  className="accent-mint-strong"
                                />
                                {item.label}
                              </label>
                            );
                          })}
                        </div>
                      </fieldset>
                    );
                  })()}
                  <fieldset disabled={!!busy}>
                    <legend className="mb-2 text-xs font-semibold text-ink-soft">
                      {mode === "audio" ? "Audio" : mode === "image" ? "Image" : mode === "archive" ? "Archive" : "Quality"}
                    </legend>
                    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                      {listed.map((format) => {
                        const checked = f.formatId === format.formatId;
                        return (
                          <li key={format.formatId}>
                            <label className={`flex min-h-12 cursor-pointer items-center justify-between gap-3 px-4 py-3 text-sm ${checked ? "bg-mint/40" : "bg-paper hover:bg-paper-strong/60"}`}>
                              <span className="flex min-w-0 items-center gap-3">
                                <input
                                  type="radio"
                                  name="fetch-quality"
                                  checked={checked}
                                  onChange={() => f.setFormatId(format.formatId)}
                                  aria-label={`${format.label} ${format.ext.toUpperCase()}`}
                                  className="accent-mint-strong"
                                />
                                <span className="font-semibold text-ink">{format.label}</span>
                                <span className="tabular-nums text-ink-soft">{format.ext.toUpperCase()}</span>
                              </span>
                              <span className="shrink-0 tabular-nums text-ink-soft">{size(format.filesize)}</span>
                            </label>
                          </li>
                        );
                      })}
                    </ul>
                  </fieldset>
                  <button type="submit" disabled={!!busy || !canRestart || !health?.canDownload || !f.formatId || quotaEmpty} className={`${primary} w-full sm:w-auto`}>
                    {busy === "confirm" ? "Starting…" : "Prepare download"}
                    <ArrowRight className="size-4" aria-hidden="true" />
                  </button>
                  {stillMedia(job.formats)
                    ? null
                    : !job.formats.some((format) => format.hasAudio)
                      ? <p className="text-xs text-ink-soft">No audio on this link.</p>
                      : mode === "video_only"
                        ? <p className="text-xs text-ink-soft">Video without audio.</p>
                        : null}
                  {!health?.canDownload ? (
                    <p role="status" className="text-sm text-ink-soft">
                      File preparation is temporarily paused. Your link and choices are saved.
                    </p>
                  ) : null}
                </form>
              ) : null}
              {job.ready ? (
                <div className="mt-5">
                  <p className="text-sm text-ink-soft">
                    {job.extension === "zip"
                      ? "Carousel ZIP"
                      : ["jpg", "jpeg", "png", "webp", "gif"].includes(job.extension ?? "")
                        ? "Image"
                        : (MODES.find((item) => item.value === job.deliveryMode)?.label ?? "File")}
                    {job.quality ? ` · ${job.quality}` : ""} · {size(job.bytes)} · {job.extension?.toUpperCase()}
                    {job.expiresAt ? ` · Expires ${new Date(job.expiresAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}` : ""}
                  </p>
                  {f.preview?.id === job.id ? (
                    <div className="mt-3">
                      {job.deliveryMode === "audio" ? (
                        <audio key={`${job.id}:${f.preview.url}`} controls preload="metadata" src={f.preview.url} aria-label="Audio preview" className="w-full" onError={() => setPreviewError("Preview could not play. Try downloading the file.")} />
                      ) : ["jpg", "jpeg", "png", "webp", "gif"].includes(job.extension ?? "") ? (
                        // Preview uses a signed R2 URL outside next/image's host allowlist.
                        // eslint-disable-next-line @next/next/no-img-element
                        <img key={`${job.id}:${f.preview.url}`} src={f.preview.url} alt="" className="max-h-80 w-full rounded-lg object-contain bg-paper" onError={() => setPreviewError("Preview could not load. Try downloading the file.")} />
                      ) : (
                        <video key={`${job.id}:${f.preview.url}`} controls playsInline preload="metadata" src={f.preview.url} aria-label="Video preview" className="max-h-80 w-full rounded-lg bg-black" onError={() => setPreviewError("Preview could not play. Try downloading the file.")} />
                      )}
                      {previewError ? (
                        <p role="status" className="mt-2 text-xs text-ink-soft">
                          {previewError}
                        </p>
                      ) : null}
                    </div>
                  ) : null}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <button type="button" disabled={!!busy} onClick={() => void f.media(job)} className={primary}>
                      <Download className="size-4" aria-hidden="true" />
                      Download
                    </button>
                    {job.extension !== "zip" ? (
                      <button
                        type="button"
                        disabled={!!busy}
                        onClick={() => {
                          setPreviewError("");
                          void f.media(job, true);
                        }}
                        className={secondary}
                      >
                        <Play className="size-4" aria-hidden="true" />
                        Preview
                      </button>
                    ) : null}
                    <button type="button" disabled={!!busy || job.extension === "zip"} onClick={() => void f.share(job)} className={secondary}>
                      <Share2 className="size-4" aria-hidden="true" />
                      {busy === "share" ? "Sharing…" : "Share"}
                    </button>
                    <button type="button" disabled={!canRestart} onClick={() => void f.restart(job, "change_quality")} className={secondary}>
                      {["jpg", "jpeg", "png", "webp", "gif", "zip"].includes(job.extension ?? "") || job.deliveryMode === "image" || job.deliveryMode === "archive"
                        ? "Change file"
                        : "Change quality"}
                    </button>
                  </div>
                </div>
              ) : null}
              <div className="mt-4 flex flex-wrap gap-2">
                {active ? (
                  <>
                    <button type="button" disabled={!!busy} onClick={() => void f.cancel()} className={secondary}>
                      {busy === "cancel" ? "Cancelling…" : "Cancel"}
                    </button>
                    <button type="button" disabled={!!busy} onClick={() => void f.cancel(true).then(() => input.current?.focus())} className={secondary}>
                      Cancel & change link
                    </button>
                  </>
                ) : (
                  <>
                    {!job.ready ? (
                      <button type="button" disabled={!canRestart} onClick={() => void f.restart(job, "retry")} className={primary}>
                        {job.status === "expired" ? "Recheck link" : "Retry this link"}
                      </button>
                    ) : null}
                    <button type="button" disabled={!!busy} onClick={another} className={secondary}>
                      Another link
                    </button>
                  </>
                )}
                {active && !notify ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof Notification !== "undefined") void Notification.requestPermission().then((value) => setNotify(value === "granted"));
                    }}
                    className={`min-h-11 px-2 text-xs text-ink-soft underline ${focus}`}
                  >
                    Notify me
                  </button>
                ) : null}
              </div>
            </section>
        ) : null}
      </div>
      <section aria-labelledby="fetch-history-heading" className="mt-10">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="fetch-history-heading" className="font-display text-2xl font-semibold tracking-[-0.03em] text-ink">
              Recent downloads
            </h2>
            <p className="mt-2 text-sm text-ink-soft">Guest history stays with this browser. Signed-in history follows your account.</p>
          </div>
          <p className="text-xs text-ink-muted">Latest 20 · Files last 6 hours</p>
        </div>
        {f.historyError ? (
          <p role="status" className="mb-3 text-sm text-ink-soft">
            {f.historyError}
          </p>
        ) : null}
        {f.history.filter((item) => item.id !== job?.id).length ? (
          <ul className="divide-y divide-line overflow-hidden rounded-[1.2rem] border border-line">
            {f.history
              .filter((item) => item.id !== job?.id)
              .map((entry) => (
                <li key={entry.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                  <Source job={entry} compact />
                  <div className="flex items-center gap-3">
                    <span className="text-xs text-ink-soft">{jobPresentation(entry.status, true).label}</span>
                    {entry.ready ? (
                      <button type="button" disabled={!!busy} onClick={() => void f.media(entry)} className={secondary}>
                        Download again
                      </button>
                    ) : (
                      <button type="button" disabled={!!busy} onClick={() => void f.open(entry)} className={secondary}>
                        View
                      </button>
                    )}
                  </div>
                </li>
              ))}
          </ul>
        ) : (
          <p className="rounded-xl border border-dashed border-line-strong px-4 py-5 text-sm text-ink-soft">
            {job ? "Your current link is above. Earlier downloads will appear here." : "Your recent links will appear here."}
          </p>
        )}
      </section>
    </div>
  );
}
