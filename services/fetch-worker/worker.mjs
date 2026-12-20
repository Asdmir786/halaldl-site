import { createReadStream } from "node:fs";
import { mkdir, mkdtemp, readFile, readdir, realpath, rename, rm, stat, statfs, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { availableParallelism, freemem, loadavg } from "node:os";
import { basename, extname, isAbsolute, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { DeleteObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { createEgressProxy } from "./egress.mjs";
import { run } from "./process.mjs";
import { MEDIA_EXTENSIONS, verifyMedia } from "./media.mjs";
import { createWorkerApi, retryDelay } from "./api.mjs";

const GiB = 1024 ** 3;
const MAX_BYTES = 800 * 1024 ** 2;
const log = (event, detail = {}) => console.log(JSON.stringify({ time: new Date().toISOString(), event, ...detail }));

export function canProcess({ receiptPending, memoryFreeBytes, hostDiskFreeBytes, workDiskFreeBytes }) {
  // Host load includes unrelated applications. This worker's CPU/memory/tasks
  // are already bounded by its required cgroup, so load alone must not stall it.
  // Work files are confined to the separately mounted 3 GiB volume. Retain
  // 4 GiB on the host (more than that volume can grow), plus 2 GiB in it.
  return !receiptPending && memoryFreeBytes >= 3 * GiB && hostDiskFreeBytes >= 4 * GiB && workDiskFreeBytes >= 2 * GiB;
}

export function durationForProbe(value, maximum) {
  if (value == null) return null;
  if (!Number.isFinite(value) || value <= 0) throw new Error("unsupported");
  if (value > maximum) throw new Error("too_long");
  return value;
}

export function extractorFailure(platform, stderr = "") {
  return platform === "youtube" && /sign in to confirm (?:you[’']re|you are) not a bot/i.test(stderr) ? "source_challenge" : "blocked";
}

export function validateJob(job) {
  if (!job || !/^[a-f0-9-]{36}$/.test(job.id) || job.protocolVersion !== 2) throw new Error("unsupported");
  if ("cookies" in job || "proxy" in job || job.private_job) throw new Error("public_only");
  const u = new URL(job.url);
  let inspected = job.url;
  for (let pass = 0; pass < 3; pass++) {
    if ((inspected.match(/https?:\/\//gi) ?? []).length !== 1) throw new Error("unsupported");
    inspected = inspected.replace(/%([0-9a-f]{2})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
  }
  if (u.protocol !== "https:" || u.username || u.password || u.port) throw new Error("unsupported");
  if (!Number.isInteger(job.maxBytes) || job.maxBytes < 1 || job.maxBytes > MAX_BYTES || !Number.isFinite(job.maxSeconds) || job.maxSeconds > 1800 || job.maxSeconds < 1) throw new Error("unsupported");
  if (!Number.isInteger(job.maxHeight) || job.maxHeight < 1 || job.maxHeight > 2160) throw new Error("unsupported");
  if (!["probe", "download"].includes(job.kind)) throw new Error("unsupported");
  const imageExt = ["jpg", "jpeg", "png", "webp", "gif"].includes(job.extension);
  if (job.kind === "download") {
    if (!/^[A-Za-z0-9][A-Za-z0-9._-]*(?:\+[A-Za-z0-9][A-Za-z0-9._-]*)?$/.test(job.formatSelector ?? "") || !MEDIA_EXTENSIONS.includes(job.extension)) throw new Error("unsupported");
    if (job.extension === "zip") {
      if (job.mediaType !== "archive" || job.deliveryMode !== "archive") throw new Error("unsupported");
    } else if (imageExt) {
      if (job.mediaType !== "image" || job.deliveryMode !== "image") throw new Error("unsupported");
    } else if (!["video", "audio"].includes(job.mediaType)) {
      throw new Error("unsupported");
    } else if (job.deliveryMode != null && (!["video_audio", "video_only", "audio"].includes(job.deliveryMode) || (job.deliveryMode === "audio") !== (job.mediaType === "audio"))) {
      throw new Error("unsupported");
    }
  } else if (job.deliveryMode != null && !["video_audio", "video_only", "audio", "image", "archive"].includes(job.deliveryMode)) {
    throw new Error("unsupported");
  }
  return job;
}

export async function withJobCancellation(id, call, signal, operation, intervalMs = 3000) {
  const controller = new AbortController();
  let checking = false;
  const timer = setInterval(async () => {
    if (checking || controller.signal.aborted) return;
    checking = true;
    try { if ((await call("GET", undefined, id)).active === false) controller.abort(); }
    catch { /* A transient API outage is not cancellation; receipt checks remain authoritative. */ }
    finally { checking = false; }
  }, intervalMs);
  try { return await operation(AbortSignal.any([signal, controller.signal])); }
  finally { clearInterval(timer); controller.abort(); }
}

export async function sandboxPreflight(workRoot, cgroupRoot = "/sys/fs/cgroup") {
  if (process.platform !== "linux") throw new Error("A Linux resource sandbox is required");
  const group = (await readFile("/proc/self/cgroup", "utf8")).split("\n").find(line => line.startsWith("0::"))?.slice(3);
  if (!group) throw new Error("cgroup v2 is required");
  const base = join(cgroupRoot, group);
  const memory = Number((await readFile(join(base, "memory.max"), "utf8")).trim());
  const tasks = Number((await readFile(join(base, "pids.max"), "utf8")).trim());
  const [quota, period] = (await readFile(join(base, "cpu.max"), "utf8")).trim().split(/\s+/).map(Number);
  const disk = await statfs(workRoot);
  if (!Number.isFinite(memory) || memory > 1.5 * GiB || !Number.isFinite(tasks) || tasks > 64 || !Number.isFinite(quota) || quota / period > 1 || disk.blocks * disk.bsize > 3 * GiB) throw new Error("Worker resource limits are missing or too large");
}

export async function handleJob(job, { ytDlp, ffmpeg, ffprobe, workRoot, upload, receipt, signal, blockedAddresses = [], proxyPort = 0 }) {
  if (!job || !/^[a-f0-9-]{36}$/.test(job.id)) throw new Error("invalid_job_id");
  const started = Date.now();
  let stage = "validate";
  let directory, proxy;
  let result;
  try {
    validateJob(job);
    directory = await mkdtemp(join(workRoot, "job-"));
    proxy = await createEgressProxy({ blocked: blockedAddresses, port: proxyPort });
    const args = ["--ignore-config", "--no-plugin-dirs", "--no-cache-dir", "--no-playlist", "--no-warnings", "--no-progress", "--socket-timeout", "20", "--retries", "2", "--fragment-retries", "2", "--concurrent-fragments", "1", "--js-runtimes", `node:${process.execPath}`, "--proxy", proxy.url];
    if (job.kind === "probe") {
      stage = "probe";
      const probe = await run(ytDlp, [...args, "--dump-single-json", "--skip-download", "--", job.url], { timeoutMs: 180_000, cwd: directory, signal });
      if (probe.code !== 0) throw new Error(probe.reason === "timeout" ? "failed" : extractorFailure(job.platform, probe.stderr));
      const payload = JSON.parse(probe.stdout);
      if (payload.is_live || payload._type === "playlist" || payload._type === "multi_video" || Array.isArray(payload.entries)) throw new Error("too_many_items");
      const duration = durationForProbe(payload.duration, job.maxSeconds);
      const fields = ["format_id", "ext", "width", "height", "fps", "filesize", "filesize_approx", "vcodec", "acodec", "abr", "tbr"];
      const formats = (payload.formats ?? []).slice(0, 500).map(f => Object.fromEntries(fields.filter(k => k in f).map(k => [k, f[k]])));
      result = { ok: true, title: String(payload.title ?? "").slice(0, 250), thumbnail: typeof payload.thumbnail === "string" ? payload.thumbnail.slice(0, 2048) : undefined, duration, itemCount: 1, formats };
    } else {
      stage = "download";
      const output = join(directory, `${job.id}.%(ext)s`);
      const merge = job.formatSelector.includes("+") ? ["--merge-output-format", job.extension] : [];
      const command = [...args, "--downloader", "native", "--hls-prefer-native", "--ffmpeg-location", ffmpeg, "--postprocessor-args", "ffmpeg:-threads 1", "-f", job.formatSelector, "--max-filesize", String(job.maxBytes), ...merge, "--print", "after_move:%(filepath)j", "-o", output, "--", job.url];
      const download = await run(ytDlp, command, { timeoutMs: 18 * 60_000, maxOutput: 256 * 1024, cwd: directory, signal });
      if (download.code !== 0) throw new Error(extractorFailure(job.platform, download.stderr));
      const filepath = JSON.parse(download.stdout.trim().split("\n").at(-1));
      if (typeof filepath !== "string" || !isAbsolute(filepath)) throw new Error("failed");
      let actual = await realpath(filepath);
      const rel = relative(directory, actual);
      if (rel.startsWith("..") || isAbsolute(rel) || basename(actual).split(".")[0] !== job.id) throw new Error("failed");
      let info = await stat(actual);
      if (!info.isFile() || info.size < 1 || info.size > job.maxBytes) throw new Error("too_big");
      // Explicit modes copy only the requested track. No transcoding, network
      // inputs, or client-provided ffmpeg arguments are accepted here.
      if (job.deliveryMode === "video_only" || job.deliveryMode === "audio") {
        stage = "extract_track";
        const target = join(directory, `${job.id}-selected.${job.extension}`);
        const tracks = job.deliveryMode === "audio" ? ["-map", "0:a:0", "-vn", "-c:a", "copy"] : ["-map", "0:v:0", "-an", "-c:v", "copy"];
        const copy = await run(ffmpeg, ["-nostdin", "-v", "error", "-protocol_whitelist", "file,pipe", "-i", actual, ...tracks, "-map_metadata", "-1", "-threads", "1", "-y", target], { timeoutMs: 120_000, maxOutput: 64 * 1024, cwd: directory, signal });
        if (copy.code !== 0) throw new Error("no_format");
        await rm(actual);
        actual = target;
        info = await stat(actual);
        if (!info.isFile() || info.size < 1 || info.size > job.maxBytes) throw new Error("too_big");
      }
      const extension = extname(actual).slice(1).toLowerCase();
      if (extension !== job.extension) throw new Error("failed");
      stage = "verify";
      const probe = await run(ffprobe, ["-v", "error", "-protocol_whitelist", "file,pipe", "-show_entries", "stream=codec_type,width,height:format=duration,format_name", "-of", "json", actual], { timeoutMs: 20_000, maxOutput: 64 * 1024, cwd: directory, signal });
      if (probe.code !== 0) throw new Error("no_format");
      const media = JSON.parse(probe.stdout);
      verifyMedia(media, job);
      const objectKey = `fetch/${job.id}-${randomUUID()}`;
      stage = "upload";
      await upload(objectKey, actual, info.size, signal);
      result = { ok: true, objectKey, bytes: info.size, extension, duration: Number(media.format.duration) };
    }
  } catch (error) {
    const code = ["too_long", "too_big", "public_only", "unsupported", "too_many_items", "blocked", "source_challenge", "no_audio", "no_format"].includes(error.message) ? error.message : "failed";
    result = { ok: false, errorCode: code };
    log("job_failed", { jobId: job.id, stage, errorCode: code, errorName: error.name, httpStatus: error.$metadata?.httpStatusCode ?? null });
  } finally {
    await proxy?.close();
    if (directory) await rm(directory, { recursive: true, force: true });
  }
  await receipt(job.id, result);
  log("job_finished", { jobId: job.id, kind: job.kind, ok: result.ok, errorCode: result.errorCode ?? null, durationMs: Date.now() - started });
}

export async function main() {
  const api = process.env.FETCH_API_URL?.replace(/\/$/, "");
  const token = process.env.WORKER_TOKEN?.trim();
  const workRoot = resolve(process.env.FETCH_WORK_ROOT || "/var/lib/halaldl-fetch/work");
  const spool = resolve(process.env.FETCH_RECEIPT_ROOT || "/var/lib/halaldl-fetch/receipts");
  if (!api || new URL(api).protocol !== "https:" || !token) throw new Error("Configure the HTTPS API and worker token");
  await mkdir(workRoot, { recursive: true, mode: 0o700 }); await mkdir(spool, { recursive: true, mode: 0o700 });
  await sandboxPreflight(workRoot);
  const guard = await stat("/run/halaldl-fetch-egress/ready");
  if (guard.uid !== 0 || (guard.mode & 0o022)) throw new Error("Managed egress policy is required");
  if (process.argv.includes("--preflight")) { log("preflight_passed"); return; }
  const stop = new AbortController();
  for (const sig of ["SIGTERM", "SIGINT"]) process.once(sig, () => stop.abort());
  const state = { running: 0, receiptPending: false };
  const pause = ms => new Promise(resolvePause => { const t = setTimeout(done, ms); function done() { clearTimeout(t); stop.signal.removeEventListener("abort", done); resolvePause(); } stop.signal.addEventListener("abort", done, { once: true }); if (stop.signal.aborted) done(); });
  const call = createWorkerApi({ api, token, bypassToken: process.env.VERCEL_AUTOMATION_BYPASS_SECRET, signal: stop.signal });
  async function flushReceipts() {
    const files = (await readdir(spool)).filter(f => /^[a-f0-9-]{36}\.json$/.test(f));
    state.receiptPending = files.length > 0;
    for (const file of files) {
      const filePath = join(spool, file);
      if ((await stat(filePath)).size > 512_000) throw new Error("receipt_too_large");
      const body = JSON.parse(await readFile(filePath, "utf8"));
      try { await call("PATCH", body); }
      catch (error) {
        if (![404, 409, 410].includes(error.status)) throw error;
        // An idempotent accepted receipt returns 200. Terminal rejection means
        // this upload was not attached; delete only this job's own object.
        if (body.objectKey?.startsWith(`fetch/${body.id}-`) && /^fetch\/[a-f0-9-]+$/.test(body.objectKey)) {
          await s3.send(new DeleteObjectCommand({ Bucket: process.env.R2_BUCKET, Key: body.objectKey }));
        }
      }
      await rm(filePath);
    }
    state.receiptPending = false;
  }
  const s3 = new S3Client({ region: "auto", endpoint: `https://${process.env.R2_ACCOUNT_ID}.r2.cloudflarestorage.com`, credentials: { accessKeyId: process.env.R2_ACCESS_KEY_ID, secretAccessKey: process.env.R2_SECRET_ACCESS_KEY } });
  async function upload(key, filepath, length, signal) {
    const stream = createReadStream(filepath);
    try { await s3.send(new PutObjectCommand({ Bucket: process.env.R2_BUCKET, Key: key, Body: stream, ContentLength: length }), { abortSignal: AbortSignal.any([signal, AbortSignal.timeout(120_000)]) }); }
    finally { stream.destroy(); }
  }
  let lastCapacity = null;
  async function heartbeat() {
    const disk = await statfs(workRoot);
    const parentDisk = await statfs("/var/lib");
    const healthy = canProcess({ receiptPending: state.receiptPending, memoryFreeBytes: freemem(), hostDiskFreeBytes: parentDisk.bavail * parentDisk.bsize, workDiskFreeBytes: disk.bavail * disk.bsize });
    const paused = process.env.FETCH_INTAKE_PAUSED === "true";
    const accepting = healthy && !paused;
    const capacity = paused ? "updating" : state.receiptPending ? "receipt_pending" : freemem() < 3 * GiB ? "low_memory" : parentDisk.bavail * parentDisk.bsize < 4 * GiB ? "low_host_disk" : disk.bavail * disk.bsize < 2 * GiB ? "low_work_disk" : "ready";
    if (capacity !== lastCapacity) { log("processing_capacity", { capacity, hostDiskFreeMb: Math.round(parentDisk.bavail * parentDisk.bsize / 1048576), workDiskFreeMb: Math.round(disk.bavail * disk.bsize / 1048576) }); lastCapacity = capacity; }
    await call("POST", { protocolVersion: 2, runningJobs: state.running, waitingJobs: 0, loadAverage: loadavg()[0], memoryFreeMb: Math.round(freemem() / 1048576), diskFreeMb: Math.round(parentDisk.bavail * parentDisk.bsize / 1048576), cpuCount: availableParallelism(), accepting, transcoding: false, detail: paused ? "updating" : accepting ? null : state.running ? "processing" : "high-limit" });
    // New requests can remain queued during maintenance; pause new claims.
    return healthy && !paused;
  }
  const upkeep = (async () => { let cleanupAt = 0, failures = 0; while (!stop.signal.aborted) { try { await heartbeat(); if (Date.now() >= cleanupAt) { await call("DELETE"); cleanupAt = Date.now() + 5 * 60_000; } failures = 0; } catch (error) { failures++; if (!stop.signal.aborted) log("upkeep_retry", { errorName: error.name, httpStatus: error.status ?? null, mitigation: error.mitigation ?? null, retryMs: retryDelay(failures) }); } await pause(failures ? retryDelay(failures) : 15_000); } })();
  let failures = 0;
  try {
    while (!stop.signal.aborted) {
      try {
        await flushReceipts();
        if (!await heartbeat()) { await pause(5000); continue; }
        const { job } = await call("PUT");
        failures = 0;
        if (!job) { await pause(15_000); continue; }
        state.running = 1;
        await withJobCancellation(job.id, call, stop.signal, jobSignal => handleJob(job, { ytDlp: process.env.YT_DLP_PATH || "/opt/halaldl-fetch/bin/yt-dlp", ffmpeg: process.env.FFMPEG_PATH || "/usr/bin/ffmpeg", ffprobe: process.env.FFPROBE_PATH || "/usr/bin/ffprobe", workRoot, proxyPort: 18656, signal: jobSignal, blockedAddresses: (process.env.FETCH_BLOCKED_ADDRESSES || "").split(",").filter(Boolean), upload, receipt: async (id, result) => { const next = join(spool, `${id}.next`); await writeFile(next, JSON.stringify({ id, ...result }), { mode: 0o600 }); await rename(next, join(spool, `${id}.json`)); state.receiptPending = true; } }));
        state.running = 0;
      } catch (error) { state.running = 0; failures++; if (!stop.signal.aborted) log("worker_retry", { errorName: error.name, httpStatus: error.status ?? null, mitigation: error.mitigation ?? null, retryMs: retryDelay(failures) }); await pause(retryDelay(failures)); }
    }
  } finally { stop.abort(); await upkeep; s3.destroy(); }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) main().catch(() => { log("worker_start_failed"); process.exitCode = 1; });
