import { findProvider } from "@/lib/providers/registry";
import { readConversation, writeConversation } from "./store";
import type { Conversation, Space } from "./types";

/** Conversations being polled right now (one request at a time each). */
const polling = new Set<string>();

/**
 * Replies validated later by a human are fetched "on read": when someone
 * opens the conversation (the tester waiting, or the owner), Luette asks the
 * API again, at most once per interval. No background job to run, nothing
 * lost on restart, and nobody polls a conversation nobody looks at.
 */
export async function settleWaiting(space: Space, conversation: Conversation): Promise<Conversation> {
  const waiting = conversation.messages.findLast((m) => m.waiting)?.waiting;
  if (!waiting) return conversation;

  const key = `${space.id}/${conversation.id}`;
  const now = Date.now();
  const last = waiting.lastPoll ? Date.parse(waiting.lastPoll) : 0;
  if (polling.has(key) || now - last < waiting.intervalSeconds * 1000) return conversation;

  polling.add(key);
  try {
    let text: string | null = null;
    let expired = now - Date.parse(waiting.since) > waiting.timeoutMinutes * 60_000;
    if (!expired) {
      const provider = findProvider(space.providerId);
      if (!provider?.poll) expired = true;
      else {
        try {
          text = await provider.poll(waiting, AbortSignal.timeout(10_000));
        } catch (error) {
          // Temporary failure: keep waiting, try again at the next interval.
          console.warn("[luette] relève d'une réponse différée impossible :", error instanceof Error ? error.message : error);
        }
      }
    }

    // Apply on the latest version of the file (a message may have arrived meanwhile).
    const fresh = (await readConversation(space.id, conversation.id)) ?? conversation;
    const message = fresh.messages.findLast((m) => m.waiting);
    if (!message?.waiting) return fresh;
    const stamp = new Date().toISOString();
    if (text) {
      message.content = text;
      message.createdAt = stamp;
      delete message.waiting;
      fresh.updatedAt = stamp;
    } else if (expired) {
      message.error = "Aucune réponse reçue dans le délai prévu.";
      delete message.waiting;
      fresh.updatedAt = stamp;
    } else {
      message.waiting = { ...message.waiting, lastPoll: stamp };
    }
    await writeConversation(fresh);
    return fresh;
  } finally {
    polling.delete(key);
  }
}
