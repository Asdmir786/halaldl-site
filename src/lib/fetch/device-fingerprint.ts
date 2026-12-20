"use client";

let cachedVisitorId: string | null = null;
let inflight: Promise<string | null> | null = null;

/** Open-source FingerprintJS visitor id for guest quota binding. */
export async function deviceVisitorId(): Promise<string | null> {
  if (typeof window === "undefined") return null;
  if (cachedVisitorId) return cachedVisitorId;
  if (inflight) return inflight;
  inflight = (async () => {
    try {
      const FingerprintJS = (await import("@fingerprintjs/fingerprintjs")).default;
      const agent = await FingerprintJS.load();
      const result = await agent.get();
      const id = typeof result.visitorId === "string" ? result.visitorId.trim().toLowerCase() : "";
      if (!/^[a-f0-9]{16,64}$/.test(id)) return null;
      cachedVisitorId = id;
      return id;
    } catch {
      return null;
    } finally {
      inflight = null;
    }
  })();
  return inflight;
}
