import { cookies } from "next/headers";
import { getAccessMode, isPrivate, type AccessMode } from "./access-mode";
import { SESSION_COOKIE, signToken, verifyToken, type OwnerToken } from "./token";

export { SESSION_COOKIE };

export interface Viewer {
  mode: AccessMode;
  /** Signed in with the owner code (or anybody in open mode). */
  isOwner: boolean;
  /** Device id from the owner cookie, for rate limiting. */
  sid: string | null;
}

/** Resolves whether the caller is the owner, from the session cookie and the access mode. */
export async function getViewer(): Promise<Viewer> {
  const mode = getAccessMode();
  const store = await cookies();
  const session = await verifyToken(store.get(SESSION_COOKIE)?.value, "session");
  if (mode === "setup") return { mode, isOwner: false, sid: null };
  if (!isPrivate(mode)) return { mode, isOwner: true, sid: session?.sid ?? null };
  return { mode, isOwner: Boolean(session), sid: session?.sid ?? null };
}

/** Writes the owner session cookie. Its lifetime matches the token expiration. */
export async function setSessionCookie(payload: Omit<OwnerToken, "k" | "r">, secure: boolean) {
  const token = await signToken({ ...payload, k: "session", r: "owner" });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure,
    path: "/",
    expires: new Date(payload.exp * 1000),
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

/** Cookies are marked `Secure` only when the request came over HTTPS. */
export function isHttps(request: Request): boolean {
  const forwarded = request.headers.get("x-forwarded-proto");
  if (forwarded) return forwarded.split(",")[0].trim() === "https";
  return new URL(request.url).protocol === "https:";
}
