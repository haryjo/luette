import { settings } from "@/lib/config";
import { chatRateLimit } from "@/lib/chat/guard";
import { streamReply } from "@/lib/chat/stream-response";
import { jsonError } from "@/lib/http";
import { findProvider } from "@/lib/providers/registry";
import { getViewer } from "@/lib/security/session";
import { chatBodySchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/chat: stateless chat, nothing is saved. Handy to check a
 * provider with curl. The interface uses /api/sessions/:id/messages.
 */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer.allowed) return jsonError(401, "Accès refusé. Scannez un QR code valide ou saisissez le code d'accès.");

  const limited = chatRateLimit(viewer, request);
  if (limited) return limited;

  const parsed = chatBodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Requête invalide.");
  const body = parsed.data;

  const provider = findProvider(body.providerId);
  if (!provider) return jsonError(404, "Fournisseur inconnu.");
  if (!provider.models.includes(body.model)) return jsonError(400, "Modèle non disponible pour ce fournisseur.");

  return streamReply(request, provider, {
    model: body.model,
    messages: body.messages.slice(-settings.maxHistoryMessages),
    system: body.system?.trim() || undefined,
    conversationId: body.conversationId,
  });
}
