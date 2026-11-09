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

export const settings = {
  maxInputChars: int("MAX_INPUT_CHARS", 4000, 100, 100_000),
  maxHistoryMessages: int("MAX_HISTORY_MESSAGES", 40, 2, 500),
  maxSystemChars: int("MAX_SYSTEM_CHARS", 4000, 0, 100_000),
  upstreamTimeoutSec: int("UPSTREAM_TIMEOUT_SECONDS", 90, 5, 600),

  providersConfigPath: process.env.PROVIDERS_CONFIG?.trim() || "config/providers.json",
} as const;
