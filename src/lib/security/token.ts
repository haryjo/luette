/**
 * Tiny signed-token helper (HMAC-SHA256) built on Web Crypto, so it runs
 * the same in the proxy and in route handlers. Format: `<payload>.<signature>`,
 * both base64url encoded.
 */

import { getSecret } from "./secret";

/** Name of the session cookie. */
export const SESSION_COOKIE = "parley_session";

/** Owner signed in with the access code (session cookie). */
export interface OwnerToken {
  k: "session";
  r: "owner";
  /** Random id, used for per-device rate limiting. */
  sid: string;
  /** Expiration, seconds since epoch. */
  exp: number;
}

/** Link embedded in a QR code: lets people join one test session. */
export interface InviteToken {
  k: "invite";
  /** Test session id. */
  sp: string;
  /** Access version of the session: bumping it kills every link and tester. */
  v: number;
  exp: number;
}

/** Tester who joined a session (one cookie per session). */
export interface TesterToken {
  k: "tester";
  sp: string;
  v: number;
  sid: string;
  /** Tester number in the session ("Testeur 3") and optional name. */
  n: number;
  nm: string;
  exp: number;
}

export type AnyToken = OwnerToken | InviteToken | TesterToken;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function fromBase64Url(value: string): Uint8Array<ArrayBuffer> {
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(base64 + "=".repeat((4 - (base64.length % 4)) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

let cachedKey: { material: string; key: Promise<CryptoKey> } | null = null;

function getKey(): Promise<CryptoKey> {
  const material = getSecret();
  if (!cachedKey || cachedKey.material !== material) {
    cachedKey = {
      material,
      key: crypto.subtle.importKey(
        "raw",
        encoder.encode(material),
        { name: "HMAC", hash: "SHA-256" },
        false,
        ["sign", "verify"],
      ),
    };
  }
  return cachedKey.key;
}

export function randomId(bytes = 12): string {
  return toBase64Url(crypto.getRandomValues(new Uint8Array(bytes)));
}

export async function signToken(payload: AnyToken): Promise<string> {
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign("HMAC", await getKey(), encoder.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(signature))}`;
}

/** Returns the payload when the signature is valid, the kind matches and the token has not expired. */
export async function verifyToken<K extends AnyToken["k"]>(
  token: string | undefined | null,
  kind: K,
): Promise<Extract<AnyToken, { k: K }> | null> {
  if (!token || token.length > 2048) return null;
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra !== undefined) return null;

  try {
    // crypto.subtle.verify compares in constant time.
    const valid = await crypto.subtle.verify(
      "HMAC",
      await getKey(),
      fromBase64Url(signature),
      encoder.encode(body),
    );
    if (!valid) return null;

    const payload = JSON.parse(decoder.decode(fromBase64Url(body))) as Record<string, unknown>;
    if (payload.k !== kind) return null;
    if (typeof payload.exp !== "number" || payload.exp * 1000 <= Date.now()) return null;
    if (kind === "session" && (payload.r !== "owner" || typeof payload.sid !== "string")) return null;
    if (kind !== "session" && (typeof payload.sp !== "string" || typeof payload.v !== "number")) return null;
    if (kind === "tester" && (typeof payload.sid !== "string" || typeof payload.n !== "number")) return null;
    return payload as unknown as Extract<AnyToken, { k: K }>;
  } catch {
    return null;
  }
}

export const nowSeconds = () => Math.floor(Date.now() / 1000);
