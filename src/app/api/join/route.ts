import { jsonError } from "@/lib/http";
import { decrypt } from "@/lib/security/crypto";
import { safeEqual } from "@/lib/security/compare";
import { clientIp } from "@/lib/security/ip";
import { rateLimit } from "@/lib/security/rate-limit";
import { isHttps } from "@/lib/security/session";
import { randomId, verifyToken } from "@/lib/security/token";
import { setTesterCookie } from "@/lib/spaces/actor";
import { readSpace, withSpaceLock, writeSpace } from "@/lib/spaces/store";
import { joinSchema } from "@/lib/validation";

export const runtime = "nodejs";

/**
 * POST /api/join: a tester who scanned a QR code enters the session.
 * Checks the signed link, the session state and the PIN, then sets a tester
 * cookie valid for this session only, until the link expires.
 */
export async function POST(request: Request) {
  const parsed = joinSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Requête invalide.");
  const { t, name, pin } = parsed.data;

  const invite = await verifyToken(t, "invite");
  const space = invite ? await readSpace(invite.sp) : null;
  if (!invite || !space || invite.v !== space.access.version) {
    return jsonError(410, "Ce lien est invalide ou a expiré. Demandez un nouveau QR code.");
  }
  if (!space.access.open) return jsonError(403, "Cette session est fermée pour le moment.");

  if (space.access.pinRequired) {
    // Brute-force protection: per device and per session.
    const ip = clientIp(request);
    const perDevice = rateLimit(`pin:${space.id}:${ip}`, 5, 600);
    const perSpace = rateLimit(`pin:${space.id}`, 50, 600);
    if (!perDevice.ok || !perSpace.ok) {
      return jsonError(429, "Trop d'essais. Réessayez dans quelques minutes.");
    }
    const expected = decrypt(space.access.pin);
    if (!pin) return jsonError(401, "Saisissez le code PIN de la session.", { pinRequired: true });
    if (!expected || !safeEqual(pin, expected)) return jsonError(401, "Code PIN incorrect.", { pinRequired: true });
  }

  const number = await withSpaceLock(space.id, async () => {
    const fresh = (await readSpace(space.id)) ?? space;
    const updated = { ...fresh, testerCount: fresh.testerCount + 1 };
    await writeSpace(updated);
    return updated.testerCount;
  });

  await setTesterCookie(
    { sp: space.id, v: space.access.version, sid: randomId(), n: number, nm: name ?? "", exp: invite.exp },
    isHttps(request),
  );
  return Response.json({ ok: true, redirect: `/t/${space.id}` });
}
