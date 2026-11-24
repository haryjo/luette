import { accessRequired, settings } from "@/lib/config";
import { jsonError } from "@/lib/http";
import { safeEqual } from "@/lib/security/compare";
import { clientIp } from "@/lib/security/ip";
import { rateLimit } from "@/lib/security/rate-limit";
import { clearSessionCookie, isHttps, setSessionCookie } from "@/lib/security/session";
import { nowSeconds, randomId } from "@/lib/security/token";
import { accessBodySchema } from "@/lib/validation";

export const runtime = "nodejs";

/** POST /api/access: exchanges the access code for an owner session. */
export async function POST(request: Request) {
  if (!accessRequired) return Response.json({ ok: true });

  // Brute-force protection: 5 attempts per 10 minutes and per client.
  const limit = rateLimit(`access:${clientIp(request)}`, 5, 600);
  if (!limit.ok) {
    return jsonError(429, `Trop de tentatives. Réessayez dans ${Math.ceil(limit.retryAfter / 60)} min.`, undefined, {
      "Retry-After": String(limit.retryAfter),
    });
  }

  const parsed = accessBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !safeEqual(parsed.data.code.trim(), settings.accessCode)) {
    return jsonError(401, "Code d'accès incorrect.");
  }

  await setSessionCookie(
    { r: "owner", sid: randomId(), exp: nowSeconds() + settings.ownerSessionHours * 3600 },
    isHttps(request),
  );
  return Response.json({ ok: true });
}

/** DELETE /api/access: signs out. */
export async function DELETE() {
  await clearSessionCookie();
  return Response.json({ ok: true });
}
