import { settings } from "@/lib/config";

/**
 * Best-effort client IP. Forwarding headers are only trusted when
 * TRUST_PROXY=true, since any client can forge them otherwise.
 */
export function clientIp(request: Request): string {
  if (!settings.trustProxy) return "direct";
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim().slice(0, 64);
  return request.headers.get("x-real-ip")?.trim().slice(0, 64) || "unknown";
}
