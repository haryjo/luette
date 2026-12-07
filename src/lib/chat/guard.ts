import { settings } from "@/lib/config";
import { jsonError } from "@/lib/http";
import { clientIp } from "@/lib/security/ip";
import { rateLimit } from "@/lib/security/rate-limit";
import type { Viewer } from "@/lib/security/session";

/**
 * Rate limiting for anything that calls a model: per device (session) or IP,
 * plus a global ceiling. Returns an error response, or null when allowed.
 */
export function chatRateLimit(viewer: Viewer, request: Request): Response | null {
  const key = viewer.sid ? `chat:sid:${viewer.sid}` : `chat:ip:${clientIp(request)}`;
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
