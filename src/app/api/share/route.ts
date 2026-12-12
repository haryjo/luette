import QRCode from "qrcode";
import { settings } from "@/lib/config";
import { isPrivate } from "@/lib/security/access-mode";
import { baseUrl, jsonError } from "@/lib/http";
import { getViewer } from "@/lib/security/session";
import { nowSeconds, randomId, signToken } from "@/lib/security/token";
import { shareBodySchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/share: creates a share link and its QR code (SVG).
 * In private mode the link carries a signed, expiring token; only owners
 * (signed in with the access code) can create one.
 */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer.canShare) return jsonError(403, "Seul le propriétaire peut créer un lien de partage.");

  const parsed = shareBodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return jsonError(400, "Durée invalide.");

  const origin = baseUrl(request, settings.publicUrl);
  let url = `${origin}/`;
  let expiresAt: string | null = null;

  if (isPrivate(viewer.mode)) {
    const hours = parsed.data.hours ?? settings.shareDefaultHours;
    const exp = nowSeconds() + hours * 3600;
    const token = await signToken({ k: "share", r: "guest", exp, sid: randomId() });
    url = `${origin}/join?t=${encodeURIComponent(token)}`;
    expiresAt = new Date(exp * 1000).toISOString();
  }

  const svg = await QRCode.toString(url, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#0b0b0fff", light: "#ffffffff" },
  });

  return Response.json(
    { url, svg, expiresAt, maxHours: settings.shareMaxHours },
    { headers: { "Cache-Control": "no-store" } },
  );
}
