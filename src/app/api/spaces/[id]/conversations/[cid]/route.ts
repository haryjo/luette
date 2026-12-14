import { jsonError } from "@/lib/http";
import { canSeeConversation, resolveActor } from "@/lib/spaces/actor";
import {
  deleteConversation,
  publicConversation,
  readConversation,
  summarizeConversation,
  writeConversation,
} from "@/lib/spaces/store";
import { settleWaiting } from "@/lib/spaces/waiting";
import { renameSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string; cid: string }> };

/** Loads a conversation the caller may see. Same answer for "missing" and "not yours". */
async function load(context: Context) {
  const { id, cid } = await context.params;
  const resolved = await resolveActor(id);
  if (!resolved) return { error: jsonError(401, "Accès expiré. Scannez à nouveau le QR code.") };
  const conversation = await readConversation(id, cid);
  if (!conversation || !canSeeConversation(resolved.actor, conversation)) {
    return { error: jsonError(404, "Conversation introuvable.") };
  }
  return { conversation, ...resolved };
}

export async function GET(_request: Request, context: Context) {
  const result = await load(context);
  if ("error" in result) return result.error;
  // Fetches a reply validated later by a human, if one is awaited.
  const conversation = await settleWaiting(result.space, result.conversation);
  return Response.json({ conversation: publicConversation(conversation) }, { headers: { "Cache-Control": "no-store" } });
}

export async function PATCH(request: Request, context: Context) {
  const result = await load(context);
  if ("error" in result) return result.error;
  const parsed = renameSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, "Titre invalide.");
  const updated = { ...result.conversation, title: parsed.data.title };
  await writeConversation(updated);
  return Response.json({ conversation: publicConversation(updated), summary: summarizeConversation(updated) });
}

export async function DELETE(_request: Request, context: Context) {
  const result = await load(context);
  if ("error" in result) return result.error;
  await deleteConversation(result.space.id, result.conversation.id);
  return Response.json({ ok: true });
}
