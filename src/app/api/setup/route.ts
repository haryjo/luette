import { z } from "zod";
import { settings } from "@/lib/config";
import { jsonError } from "@/lib/http";
import { getAccessMode, setOwnerCode } from "@/lib/security/access-mode";
import { clientIp } from "@/lib/security/ip";
import { rateLimit } from "@/lib/security/rate-limit";
import { isHttps, setSessionCookie } from "@/lib/security/session";
import { nowSeconds, randomId } from "@/lib/security/token";

export const runtime = "nodejs";

const schema = z.object({
  code: z.string().min(8, "Le code doit faire au moins 8 caractères.").max(200),
});

/** POST /api/setup: first launch, the owner chooses the access code and is signed in. */
export async function POST(request: Request) {
  if (getAccessMode() !== "setup") return jsonError(409, "Cette instance est déjà configurée.");
  if (!rateLimit(`setup:${clientIp(request)}`, 10, 600).ok) return jsonError(429, "Trop de tentatives.");

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Code invalide.");
  if (!setOwnerCode(parsed.data.code)) return jsonError(409, "Cette instance est déjà configurée.");

  await setSessionCookie(
    { r: "owner", sid: randomId(), exp: nowSeconds() + settings.ownerSessionHours * 3600 },
    isHttps(request),
  );
  return Response.json({ ok: true });
}
