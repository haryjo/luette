import { jsonError } from "@/lib/http";
import { canSeeConversation, resolveActor } from "@/lib/spaces/actor";
import { listConversations, newId, publicConversation, summarizeConversation, writeConversation } from "@/lib/spaces/store";
import type { Conversation } from "@/lib/spaces/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

const denied = () => jsonError(401, "Accès expiré. Scannez à nouveau le QR code.");

/** GET: the owner gets every conversation of the session, a tester only theirs. */
export async function GET(_request: Request, context: Context) {
  const resolved = await resolveActor((await context.params).id);
  if (!resolved) return denied();
  const { space, actor } = resolved;
  const conversations = await listConversations(space.id, (c) => canSeeConversation(actor, c));
  return Response.json({ conversations }, { headers: { "Cache-Control": "no-store" } });
}

/** POST: starts a conversation for the caller. */
export async function POST(_request: Request, context: Context) {
  const resolved = await resolveActor((await context.params).id);
  if (!resolved) return denied();
  const { space, actor } = resolved;

  const now = new Date().toISOString();
  const conversation: Conversation = {
    id: newId(),
    spaceId: space.id,
    title: "",
    author: { kind: actor.kind, sid: actor.sid, name: actor.name, number: actor.number },
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
  await writeConversation(conversation);
  return Response.json({ conversation: publicConversation(conversation), summary: summarizeConversation(conversation) }, { status: 201 });
}
