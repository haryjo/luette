import { cookies } from "next/headers";
import { getAccessMode, isPrivate, type AccessMode } from "./access-mode";
import { SESSION_COOKIE, signToken, verifyToken, type Role, type TokenPayload } from "./token";

export { SESSION_COOKIE };

export interface Viewer {
  mode: AccessMode;
  /** True when the visitor may use the chat. */
  allowed: boolean;
  /** Owner (or open mode): sees every session, shares, manages connections. */
  canShare: boolean;
  role: Role | null;
  sid: string | null;
}

/** Resolves who is calling, from the session cookie and the access mode. */
export async function getViewer(): Promise<Viewer> {
  const mode = getAccessMode();
  const store = await cookies();
  const session = await verifyToken(store.get(SESSION_COOKIE)?.value, "session");

  if (mode === "setup") return { mode, allowed: false, canShare: false, role: null, sid: null };
  if (!isPrivate(mode)) {
    // Open mode: everybody can chat and share.
    return { mode, allowed: true, canShare: true, role: session?.r ?? null, sid: session?.sid ?? null };
  }
  return {
    mode,
    allowed: Boolean(session),
    canShare: session?.r === "owner",
    role: session?.r ?? null,
    sid: session?.sid ?? null,
  };
}

/** Writes the signed session cookie. Its lifetime matches the token expiration. */
export async function setSessionCookie(payload: Omit<TokenPayload, "k">, secure: boolean) {
  const token = await signToken({ ...payload, k: "session" });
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
