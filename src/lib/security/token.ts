/**
 * Tiny signed-token helper (HMAC-SHA256) built on Web Crypto, so it runs
 * the same in the proxy and in route handlers. Format: `<payload>.<signature>`,
 * both base64url encoded.
 */

/** Name of the session cookie. */
export const SESSION_COOKIE = "parley_session";

export type Role = "owner" | "guest";

export interface TokenPayload {
  /** "session" = cookie, "share" = link embedded in the QR code. */
  k: "session" | "share";
  r: Role;
  /** Expiration, seconds since epoch. */
  exp: number;
  /** Random id, used for per-device rate limiting. */
  sid: string;
}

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

/**
 * The signing secret. AUTH_SECRET is recommended; otherwise a key is derived
 * from ACCESS_CODE so that tokens still survive restarts.
 */
function secretMaterial(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (secret) return secret;
  return `parley:derived:${process.env.ACCESS_CODE ?? ""}`;
}

let cachedKey: { material: string; key: Promise<CryptoKey> } | null = null;

function getKey(): Promise<CryptoKey> {
  const material = secretMaterial();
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

export async function signToken(payload: TokenPayload): Promise<string> {
  const body = toBase64Url(encoder.encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign("HMAC", await getKey(), encoder.encode(body));
  return `${body}.${toBase64Url(new Uint8Array(signature))}`;
}

/** Returns the payload when the signature is valid and the token is not expired. */
export async function verifyToken(
  token: string | undefined | null,
  kind: TokenPayload["k"],
): Promise<TokenPayload | null> {
  if (!token || token.length > 1024) return null;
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

    const payload = JSON.parse(decoder.decode(fromBase64Url(body))) as Partial<TokenPayload>;
    if (payload.k !== kind) return null;
    if (payload.r !== "owner" && payload.r !== "guest") return null;
    if (typeof payload.exp !== "number" || payload.exp * 1000 <= Date.now()) return null;
    if (typeof payload.sid !== "string") return null;
    return payload as TokenPayload;
  } catch {
    return null;
  }
}

export const nowSeconds = () => Math.floor(Date.now() / 1000);
