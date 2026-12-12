import { cookies } from "next/headers";
import { getViewer } from "@/lib/security/session";
import { signToken, verifyToken, type TesterToken } from "@/lib/security/token";
import { readSpace } from "./store";
import type { Conversation, Space } from "./types";

/** Who is calling inside a given test session. */
export type Actor =
  | { kind: "owner"; sid: string; name: string; number: 0 }
  | { kind: "tester"; sid: string; name: string; number: number };

export const testerCookie = (spaceId: string) => `parley_t_${spaceId}`;

export const testerName = (name: string, number: number) => name.trim() || `Testeur ${number}`;

/**
 * Resolves the caller for a session: the owner always has access; a tester
 * needs a valid cookie for this very session, while it is open and its
 * access version has not changed (links regenerated = everybody out).
 */
export async function resolveActor(spaceId: string): Promise<{ space: Space; actor: Actor } | null> {
  const space = await readSpace(spaceId);
  if (!space) return null;

  const viewer = await getViewer();
  if (viewer.isOwner) return { space, actor: { kind: "owner", sid: viewer.sid ?? "owner", name: "Vous", number: 0 } };

  const store = await cookies();
  const token = await verifyToken(store.get(testerCookie(spaceId))?.value, "tester");
  if (!token || token.sp !== spaceId || token.v !== space.access.version || !space.access.open) return null;
  return { space, actor: { kind: "tester", sid: token.sid, name: testerName(token.nm, token.n), number: token.n } };
}

/** Owners see every conversation of the session; testers only theirs. */
export function canSeeConversation(actor: Actor, conversation: Conversation): boolean {
  if (actor.kind === "owner") return true;
  return conversation.author.kind === "tester" && conversation.author.sid === actor.sid;
}

export async function setTesterCookie(payload: Omit<TesterToken, "k">, secure: boolean) {
  const store = await cookies();
  store.set(testerCookie(payload.sp), await signToken({ ...payload, k: "tester" }), {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires: new Date(payload.exp * 1000),
  });
}
