import { settings } from "@/lib/config";
import { jsonError } from "@/lib/http";
import { clientIp } from "@/lib/security/ip";
import { rateLimit } from "@/lib/security/rate-limit";

/**
 * Rate limiting for anything that calls a model: per device (or IP when the
 * device is unknown), plus a global ceiling. Returns an error response, or null.
 */
export function chatRateLimit(deviceId: string | null, request: Request): Response | null {
  const key = deviceId ? `chat:sid:${deviceId}` : `chat:ip:${clientIp(request)}`;
  for (const [bucket, max] of [
    [key, settings.rateLimitMax],
    ["chat:global", settings.rateLimitGlobalMax],
  ] as const) {
    const limit = rateLimit(bucket, max, settings.rateLimitWindowSec);
    if (!limit.ok) {
      return jsonError(
        429,
        `Trop de messages. Réessayez dans ${limit.retryAfter} s.`,
        { retryAfter: limit.retryAfter },
        { "Retry-After": String(limit.retryAfter) },
      );
    }
  }
  return null;
}

/**
 * Replies generated at the same time across the whole instance. Above the
 * limit, new messages are refused instead of piling up on the provider (and
 * on your bill).
 */
let inFlight = 0;

export function acquireReplySlot(): boolean {
  if (inFlight >= settings.maxConcurrentReplies) return false;
  inFlight++;
  return true;
}

export function releaseReplySlot() {
  inFlight = Math.max(0, inFlight - 1);
}
