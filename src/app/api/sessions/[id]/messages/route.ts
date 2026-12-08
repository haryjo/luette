import { settings } from "@/lib/config";
import { chatRateLimit } from "@/lib/chat/guard";
import { buildHistory } from "@/lib/chat/history";
import { streamReply } from "@/lib/chat/stream-response";
import { jsonError } from "@/lib/http";
import { findProvider } from "@/lib/providers/registry";
import { getViewer } from "@/lib/security/session";
import { randomId } from "@/lib/security/token";
import { canSee } from "@/lib/sessions/access";
import { readSession, titleFrom, writeSession } from "@/lib/sessions/store";
import type { StoredMessage } from "@/lib/sessions/types";
import { sendMessageSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Sessions currently generating a reply (one stream at a time per session). */
const busy = new Set<string>();

/**
 * POST /api/sessions/:id/messages
 * Body: {"content":"…"} to send a message, or {"regenerate":true} to redo the
 * last reply. The user message is saved right away, the reply is streamed as
 * NDJSON and saved when it ends (even if interrupted).
 */
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const viewer = await getViewer();
  if (!viewer.allowed) return jsonError(401, "Session expirée. Rescannez le QR code ou saisissez le code d'accès.");

  const { id } = await context.params;
  const session = await readSession(id);
  if (!session || !canSee(viewer, session)) return jsonError(404, "Session introuvable.");
  if (busy.has(id)) return jsonError(409, "Une réponse est déjà en cours pour cette session.");

  const limited = chatRateLimit(viewer, request);
  if (limited) return limited;

  const parsed = sendMessageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Requête invalide.");

  const provider = findProvider(session.providerId);
  if (!provider || !provider.models.includes(session.model)) {
    return jsonError(400, "Le modèle de cette session n'est plus disponible. Choisissez-en un autre.");
  }

  const now = new Date().toISOString();
  if ("regenerate" in parsed.data) {
    while (session.messages.at(-1)?.role === "assistant") session.messages.pop();
    if (session.messages.at(-1)?.role !== "user") return jsonError(400, "Rien à régénérer.");
  } else {
    if (session.messages.length >= settings.maxSessionMessages) {
      return jsonError(400, "Cette session est pleine. Ouvrez-en une nouvelle.");
    }
    session.messages.push({ id: randomId(), role: "user", content: parsed.data.content, createdAt: now });
    if (!session.title) session.title = titleFrom(parsed.data.content);
  }
  session.updatedAt = now;
  await writeSession(session);

  busy.add(id);
  const assistantId = randomId();
  return streamReply(
    request,
    provider,
    {
      model: session.model,
      system: session.system.trim() || undefined,
      conversationId: session.id,
      messages: buildHistory(session.messages, settings.maxHistoryMessages),
    },
    async ({ text, error, stopped }) => {
      try {
        // Re-read: the title or settings may have changed during the stream.
        const fresh = (await readSession(id)) ?? session;
        const reply: StoredMessage = {
          id: assistantId,
          role: "assistant",
          content: text,
          createdAt: new Date().toISOString(),
          providerId: provider.id,
          model: session.model,
          ...(error ? { error } : {}),
          ...(stopped ? { stopped: true } : {}),
        };
        if (text || error) fresh.messages.push(reply);
        fresh.updatedAt = reply.createdAt;
        await writeSession(fresh);
      } finally {
        busy.delete(id);
      }
    },
  );
}
