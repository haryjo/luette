import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { settings } from "@/lib/config";
import { dataPath } from "@/lib/data-dir";
import { safeEqual } from "./compare";

/*
 * How the instance is protected:
 *  - "env"    ACCESS_CODE is set in the environment;
 *  - "stored" the owner chose a code on first launch (hashed in settings.json);
 *  - "open"   OPEN_MODE=true, no code at all (local use);
 *  - "setup"  nothing configured yet: the first visitor must choose a code.
 */
export type AccessMode = "env" | "stored" | "open" | "setup";

interface StoredSettings {
  owner?: { salt: string; hash: string; createdAt: string };
}

const file = () => dataPath("settings.json");

function readSettings(): StoredSettings {
  try {
    return JSON.parse(readFileSync(file(), "utf8")) as StoredSettings;
  } catch {
    return {};
  }
}

function writeSettings(data: StoredSettings) {
  mkdirSync(path.dirname(file()), { recursive: true });
  const temp = `${file()}.tmp`;
  writeFileSync(temp, JSON.stringify(data, null, 2), { encoding: "utf8", mode: 0o600 });
  renameSync(temp, file());
}

export function getAccessMode(): AccessMode {
  if (settings.accessCode) return "env";
  if (existsSync(file()) && readSettings().owner) return "stored";
  if (settings.openMode) return "open";
  return "setup";
}

/** True when visitors need the owner code or a share link. */
export const isPrivate = (mode = getAccessMode()) => mode === "env" || mode === "stored";

const hashCode = (code: string, salt: string) => scryptSync(code, salt, 32).toString("base64url");

export function verifyOwnerCode(code: string): boolean {
  const mode = getAccessMode();
  if (mode === "env") return safeEqual(code, settings.accessCode);
  if (mode !== "stored") return false;
  const owner = readSettings().owner!;
  const expected = Buffer.from(owner.hash, "base64url");
  const actual = Buffer.from(hashCode(code, owner.salt), "base64url");
  return expected.length === actual.length && timingSafeEqual(expected, actual);
}

/** Saves the owner code chosen on first launch. Refused once a code exists. */
export function setOwnerCode(code: string): boolean {
  if (getAccessMode() !== "setup") return false;
  const salt = randomBytes(16).toString("base64url");
  writeSettings({ ...readSettings(), owner: { salt, hash: hashCode(code, salt), createdAt: new Date().toISOString() } });
  return true;
}

/** Changes the stored owner code (not possible when ACCESS_CODE comes from the environment). */
export function changeOwnerCode(code: string): boolean {
  if (getAccessMode() !== "stored") return false;
  const salt = randomBytes(16).toString("base64url");
  writeSettings({ ...readSettings(), owner: { salt, hash: hashCode(code, salt), createdAt: new Date().toISOString() } });
  return true;
}
