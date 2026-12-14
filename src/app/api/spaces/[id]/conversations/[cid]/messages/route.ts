import { settings } from "@/lib/config";
import { acquireReplySlot, chatRateLimit, releaseReplySlot } from "@/lib/chat/guard";
import { buildHistory } from "@/lib/chat/history";
import { streamReply } from "@/lib/chat/stream-response";
import { jsonError } from "@/lib/http";
import { findProvider } from "@/lib/providers/registry";
import { randomId } from "@/lib/security/token";
import { resolveActor } from "@/lib/spaces/actor";
import { readConversation, titleFrom, writeConversation } from "@/lib/spaces/store";
import type { StoredMessage } from "@/lib/spaces/types";
import { sendMessageSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Conversations currently generating a reply (one stream at a time per conversation). */
const busy = new Set<string>();

/**
 * POST /api/spaces/:id/conversations/:cid/messages
 * Body: {"content":"…"} or {"regenerate":true}. Only the author may write
 * (the owner reads testers' conversations, never writes in them). The model,
 * connection and instructions always come from the session, never from the
 * browser. The reply streams as NDJSON and is saved when it ends.
 */
export async function POST(request: Request, context: { params: Promise<{ id: string; cid: string }> }) {
  const { id, cid } = await context.params;
  const resolved = await resolveActor(id);
  if (!resolved) return jsonError(401, "Accès expiré. Scannez à nouveau le QR code.");
  const { space, actor } = resolved;

  const conversation = await readConversation(id, cid);
  if (!conversation || conversation.author.sid !== actor.sid || conversation.author.kind !== actor.kind) {
    return jsonError(404, "Conversation introuvable.");
  }
  const key = `${id}/${cid}`;
  if (busy.has(key)) return jsonError(409, "Une réponse est déjà en cours dans cette conversation.");

  const limited = chatRateLimit(`${id}:${actor.sid}`, request);
  if (limited) return limited;

  const parsed = sendMessageSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Requête invalide.");

  const provider = findProvider(space.providerId);
  if (!provider || !provider.models.includes(space.model)) {
    return jsonError(503, "L'assistant de cette session est momentanément indisponible.");
  }

  const now = new Date().toISOString();
  if ("regenerate" in parsed.data) {
    while (conversation.messages.at(-1)?.role === "assistant") conversation.messages.pop();
    if (conversation.messages.at(-1)?.role !== "user") return jsonError(400, "Rien à régénérer.");
  } else {
    if (conversation.messages.length >= settings.maxConversationMessages) {
      return jsonError(400, "Cette conversation est pleine. Commencez-en une nouvelle.");
    }
    // A new question replaces answers still awaited for the previous ones:
    // the API answers the conversation as a whole.
    conversation.messages = conversation.messages.filter((m) => !(m.waiting && !m.content));
    conversation.messages.push({ id: randomId(), role: "user", content: parsed.data.content, createdAt: now });
    if (!conversation.title) conversation.title = titleFrom(parsed.data.content);
  }

  // Protects the provider (and the bill) when many testers write at once.
  if (!acquireReplySlot()) return jsonError(503, "Beaucoup de monde en ce moment : réessayez dans quelques secondes.");

  conversation.updatedAt = now;
  await writeConversation(conversation);
  busy.add(key);

  return streamReply(
    request,
    provider,
    {
      model: space.model,
      system: space.system.trim() || undefined,
      conversationId: conversation.id,
      userName: conversation.author.name,
      messages: buildHistory(conversation.messages, settings.maxHistoryMessages),
    },
    async ({ text, error, stopped, deferred }) => {
      try {
        // Re-read: the title may have changed during the stream.
        const fresh = (await readConversation(id, cid)) ?? conversation;
        const reply: StoredMessage = {
          id: randomId(),
          role: "assistant",
          content: text,
          createdAt: new Date().toISOString(),
          model: space.model,
          ...(error ? { error } : {}),
          ...(stopped ? { stopped: true } : {}),
          ...(deferred && !text ? { waiting: { ...deferred, since: new Date().toISOString() } } : {}),
        };
        if (text || error || reply.waiting) fresh.messages.push(reply);
        fresh.updatedAt = reply.createdAt;
        await writeConversation(fresh);
      } finally {
        busy.delete(key);
        releaseReplySlot();
      }
    },
  );
}
