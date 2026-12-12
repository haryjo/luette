import { settings } from "@/lib/config";
import { jsonError } from "@/lib/http";
import { changeOwnerCode, getAccessMode, isPrivate, verifyOwnerCode } from "@/lib/security/access-mode";
import { clientIp } from "@/lib/security/ip";
import { rateLimit } from "@/lib/security/rate-limit";
import { clearSessionCookie, getViewer, isHttps, setSessionCookie } from "@/lib/security/session";
import { nowSeconds, randomId } from "@/lib/security/token";
import { accessBodySchema, changeCodeSchema } from "@/lib/validation";

export const runtime = "nodejs";

/** POST /api/access: exchanges the access code for an owner session. */
export async function POST(request: Request) {
  const mode = getAccessMode();
  if (mode === "setup") return jsonError(409, "Choisissez d'abord un code propriétaire.");
  if (!isPrivate(mode)) return Response.json({ ok: true });

  // Brute-force protection: 5 attempts per 10 minutes and per client.
  const limit = rateLimit(`access:${clientIp(request)}`, 5, 600);
  if (!limit.ok) {
    return jsonError(429, `Trop de tentatives. Réessayez dans ${Math.ceil(limit.retryAfter / 60)} min.`, undefined, {
      "Retry-After": String(limit.retryAfter),
    });
  }

  const parsed = accessBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !verifyOwnerCode(parsed.data.code.trim())) {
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

/** PUT /api/access: the owner changes the code chosen on first launch. */
export async function PUT(request: Request) {
  const viewer = await getViewer();
  if (viewer.role !== "owner") return jsonError(403, "Réservé au propriétaire.");
  if (getAccessMode() !== "stored") return jsonError(409, "Le code est défini par ACCESS_CODE : modifiez-le dans .env.");
  if (!rateLimit(`access:${clientIp(request)}`, 5, 600).ok) return jsonError(429, "Trop de tentatives.");

  const parsed = changeCodeSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Code invalide.");
  if (!verifyOwnerCode(parsed.data.current)) return jsonError(401, "Code actuel incorrect.");
  changeOwnerCode(parsed.data.next);
  return Response.json({ ok: true });
}
