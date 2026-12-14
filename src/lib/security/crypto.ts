import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { getSecret } from "./secret";

/*
 * Encryption at rest for API keys and header values saved from the interface.
 * AES-256-GCM, key derived from the server secret. Format: v1.<iv>.<tag>.<data>
 * Changing AUTH_SECRET (or losing secret.key) makes stored keys unreadable:
 * they then have to be typed again.
 */

// The label keeps the project's former name: changing it would make every saved key unreadable.
const key = () => createHash("sha256").update(`parley:encryption:${getSecret()}`).digest();

export function encrypt(plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), data.toString("base64url")].join(".");
}

/** Returns null when the value cannot be decrypted (other secret, corrupted). */
export function decrypt(value: string): string | null {
  const [version, iv, tag, data] = value.split(".");
  if (version !== "v1" || !iv || !tag || data === undefined) return null;
  try {
    const decipher = createDecipheriv("aes-256-gcm", key(), Buffer.from(iv, "base64url"));
    decipher.setAuthTag(Buffer.from(tag, "base64url"));
    return Buffer.concat([decipher.update(Buffer.from(data, "base64url")), decipher.final()]).toString("utf8");
  } catch {
    return null;
  }
}

/** "sk-…a4F2": enough to recognise a key without revealing it. */
export function hint(secret: string): string {
  const clean = secret.trim();
  // Short values (passwords, short tokens) reveal nothing.
  if (clean.length < 16) return "••••••";
  return `${clean.slice(0, 3)}…${clean.slice(-4)}`;
}
