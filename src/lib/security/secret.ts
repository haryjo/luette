import { randomBytes } from "node:crypto";
import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

/*
 * Server secret used to sign sessions and to encrypt stored API keys.
 * AUTH_SECRET wins when set; otherwise a random secret is generated once and
 * kept in DATA_DIR/secret.key, so a fresh install is secure with no setup.
 * This module avoids "@/lib/config" so the proxy can import it cheaply.
 */

let cached: string | null = null;

export function getSecret(): string {
  const fromEnv = process.env.AUTH_SECRET?.trim();
  if (fromEnv) return fromEnv;
  if (cached) return cached;

  const dir = path.resolve(/* turbopackIgnore: true */ process.cwd(), process.env.DATA_DIR?.trim() || "data");
  const file = path.join(dir, "secret.key");
  if (existsSync(file)) {
    cached = readFileSync(file, "utf8").trim();
  }
  if (!cached) {
    mkdirSync(dir, { recursive: true });
    cached = randomBytes(32).toString("base64url");
    writeFileSync(file, cached, { encoding: "utf8", flag: "wx" });
    try {
      chmodSync(file, 0o600);
    } catch {
      // not supported on every file system
    }
  }
  return cached;
}
