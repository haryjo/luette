/**
 * Server-side settings read from environment variables.
 * Every value has a safe default so the app boots with an empty `.env`.
 */

function int(name: string, fallback: number, min = 1, max = Number.MAX_SAFE_INTEGER): number {
  const raw = process.env[name];
  const value = raw ? Number.parseInt(raw, 10) : Number.NaN;
  if (!Number.isFinite(value)) return fallback;
  return Math.min(Math.max(value, min), max);
}

function bool(name: string, fallback = false): boolean {
  const raw = process.env[name]?.trim().toLowerCase();
  if (!raw) return fallback;
  return ["1", "true", "yes", "on"].includes(raw);
}

export const settings = {
  /** Owner code set by environment (otherwise it is chosen on first launch). */
  accessCode: process.env.ACCESS_CODE?.trim() || "",
  /** Skip the owner code entirely: everybody can chat and configure. Local use only. */
  openMode: bool("OPEN_MODE"),
  /** Public base URL used in share links / QR codes (e.g. http://192.168.1.20:3000). */
  publicUrl: process.env.PUBLIC_URL?.trim().replace(/\/+$/, "") || "",
  /** Trust X-Forwarded-For / X-Real-IP (enable only behind a reverse proxy you control). */
  trustProxy: bool("TRUST_PROXY"),

  ownerSessionHours: int("SESSION_TTL_HOURS", 12, 1, 24 * 30),
  shareDefaultHours: int("SHARE_TTL_HOURS", 24, 1, 24 * 30),
  shareMaxHours: int("SHARE_MAX_TTL_HOURS", 720, 1, 24 * 90),

  rateLimitMax: int("RATE_LIMIT_MAX", 20),
  rateLimitWindowSec: int("RATE_LIMIT_WINDOW_SECONDS", 60),
  rateLimitGlobalMax: int("RATE_LIMIT_GLOBAL_MAX", 300),
  /** Replies streamed at the same time, all testers together. */
  maxConcurrentReplies: int("MAX_CONCURRENT_REPLIES", 20, 1, 1000),

  maxInputChars: int("MAX_INPUT_CHARS", 4000, 100, 100_000),
  maxHistoryMessages: int("MAX_HISTORY_MESSAGES", 40, 2, 500),
  maxSystemChars: int("MAX_SYSTEM_CHARS", 4000, 0, 100_000),
  upstreamTimeoutSec: int("UPSTREAM_TIMEOUT_SECONDS", 90, 5, 600),

  providersConfigPath: process.env.PROVIDERS_CONFIG?.trim() || "config/providers.json",
  /** Folder where test sessions are saved (one JSON file per session). */
  dataDir: process.env.DATA_DIR?.trim() || "data",
  maxConversationMessages: int("MAX_CONVERSATION_MESSAGES", 200, 2, 5000),
  enableDemoProvider: bool("ENABLE_DEMO_PROVIDER"),
} as const;
