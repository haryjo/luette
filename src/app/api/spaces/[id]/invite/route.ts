import QRCode from "qrcode";
import { settings } from "@/lib/config";
import { requireOwner } from "@/lib/connections/guard";
import { baseUrl, jsonError } from "@/lib/http";
import { nowSeconds, signToken } from "@/lib/security/token";
import { readSpace, spaceDetail } from "@/lib/spaces/store";
import { inviteSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/spaces/:id/invite: link + QR code (SVG) to join this session.
 * The link carries a signed token: session id, access version, expiration.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await requireOwner();
  if (denied) return denied;
  const space = await readSpace((await context.params).id);
  if (!space) return jsonError(404, "Session introuvable.");

  const parsed = inviteSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return jsonError(400, "Durée invalide.");

  const exp = nowSeconds() + (parsed.data.hours ?? settings.shareDefaultHours) * 3600;
  const token = await signToken({ k: "invite", sp: space.id, v: space.access.version, exp });
  const url = `${baseUrl(request, settings.publicUrl)}/join?t=${encodeURIComponent(token)}`;
  const svg = await QRCode.toString(url, {
    type: "svg",
    margin: 1,
    errorCorrectionLevel: "M",
    color: { dark: "#111114ff", light: "#ffffffff" },
  });
  const detail = spaceDetail(space);

  return Response.json(
    {
      url,
      svg,
      expiresAt: new Date(exp * 1000).toISOString(),
      maxHours: settings.shareMaxHours,
      pin: detail.access.pinRequired ? detail.access.pin : null,
      open: detail.access.open,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
