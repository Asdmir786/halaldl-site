export type FetchTier = "anonymous" | "free";

export type TierLimits = {
  dailyDownloads: number;
  dailyProbes: number;
  activeUrls: number;
  maxHeight: number;
  maxSeconds: number;
  maxBytes: number;
  maxCarouselItems: number;
};

export const TIER_LIMITS: Record<FetchTier, TierLimits> = {
  anonymous: {
    dailyDownloads: 15,
    dailyProbes: 40,
    activeUrls: 1,
    maxHeight: 1080,
    maxSeconds: 10 * 60,
    maxBytes: 200 * 1024 * 1024,
    maxCarouselItems: 10,
  },
  free: {
    dailyDownloads: 45,
    dailyProbes: 100,
    activeUrls: 3,
    maxHeight: 2160,
    maxSeconds: 30 * 60,
    maxBytes: 800 * 1024 * 1024,
    maxCarouselItems: 20,
  },

};

export const SERVER_LIMITS = {
  maxRunning: 1,
  minFreeDiskMb: 4 * 1024,
  minFreeMemoryMb: 3 * 1024,
  staleJobMs: 20 * 60 * 1000,
  fileTtlMs: 6 * 60 * 60 * 1000,
  recordTtlMs: 30 * 24 * 60 * 60 * 1000,
  gateTtlMs: 30 * 60 * 1000,
  linkTtlSeconds: 15 * 60,
  heartbeatTtlMs: 30 * 1000,
  probeGapMs: 8 * 1000,
};

export function startOfUtcDay(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

export function nextUtcDay(now = new Date()) {
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
}

export type QuotaSnapshot = {
  tier: FetchTier;
  signedIn: boolean;
  dailyLimit: number;
  used: number;
  remaining: number;
  resetsAt: string;
  maxHeight: number;
  maxSeconds: number;
  maxBytes: number;
  activeUrls: number;
};

export function buildQuotaSnapshot(tier: FetchTier, used: number, now = new Date()): QuotaSnapshot {
  const limits = TIER_LIMITS[tier];
  const spent = Math.max(0, Math.floor(used));
  return {
    tier,
    signedIn: tier === "free",
    dailyLimit: limits.dailyDownloads,
    used: spent,
    remaining: Math.max(0, limits.dailyDownloads - spent),
    resetsAt: nextUtcDay(now).toISOString(),
    maxHeight: limits.maxHeight,
    maxSeconds: limits.maxSeconds,
    maxBytes: limits.maxBytes,
    activeUrls: limits.activeUrls,
  };
}
