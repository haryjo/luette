import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { dataPath } from "@/lib/data-dir";
import { decrypt, encrypt, hint } from "@/lib/security/crypto";
import type { ConnectionInput } from "./schema";
import type { ConnectionView, StoredConnection, StoredHeader } from "./types";

/*
 * One JSON file holds every connection created from the interface.
 * Reads are synchronous and cached by modification time, so the provider
 * registry always sees the latest version without a restart.
 */

const file = () => dataPath("connections.json");

let cache: { mtime: number; items: StoredConnection[] } | null = null;

export function readConnections(): StoredConnection[] {
  let mtime: number;
  try {
    mtime = statSync(file()).mtimeMs;
  } catch {
    return [];
  }
  if (cache && cache.mtime === mtime) return cache.items;
  try {
    const items = (JSON.parse(readFileSync(file(), "utf8")) as { connections: StoredConnection[] }).connections ?? [];
    cache = { mtime, items };
    return items;
  } catch (error) {
    console.error("[parley] connections.json illisible :", error);
    return [];
  }
}

function writeConnections(items: StoredConnection[]) {
  mkdirSync(path.dirname(file()), { recursive: true });
  const temp = `${file()}.tmp`;
  writeFileSync(temp, JSON.stringify({ connections: items }, null, 2), { encoding: "utf8", mode: 0o600 });
  renameSync(temp, file());
  cache = null;
}

/**
 * Builds the stored form of a connection. Secrets left empty keep their
 * previous value (the browser never receives them, so it cannot resend them).
 */
export function toStored(input: ConnectionInput, previous?: StoredConnection): StoredConnection {
  const now = new Date().toISOString();
  const base = {
    id: previous?.id ?? `c-${randomBytes(5).toString("hex")}`,
    type: input.type,
    label: input.label,
    enabled: input.enabled ?? previous?.enabled ?? true,
    models: input.models,
    createdAt: previous?.createdAt ?? now,
    updatedAt: now,
  };

  if (input.type === "custom") {
    const headers: StoredHeader[] = [];
    for (const header of input.headers ?? []) {
      const old = previous?.headers?.find((h) => h.name.toLowerCase() === header.name.toLowerCase());
      if (header.value) headers.push({ name: header.name, value: encrypt(header.value), hint: hint(header.value) });
      else if (old) headers.push({ ...old, name: header.name });
    }
    return {
      ...base,
      url: input.url,
      method: input.method,
      body: input.body,
      response: input.response,
      deferred: input.deferred,
      preset: input.preset,
      headers,
    };
  }

  const keepKey = !input.apiKey && previous?.type !== "custom" ? previous : undefined;
  return {
    ...base,
    baseUrl: input.baseUrl,
    apiKey: input.apiKey ? encrypt(input.apiKey) : keepKey?.apiKey,
    apiKeyHint: input.apiKey ? hint(input.apiKey) : keepKey?.apiKeyHint,
  };
}

export function createConnection(input: ConnectionInput): StoredConnection {
  const stored = toStored(input);
  writeConnections([...readConnections(), stored]);
  return stored;
}

export function updateConnection(id: string, input: ConnectionInput): StoredConnection | null {
  const items = readConnections();
  const previous = items.find((c) => c.id === id);
  if (!previous) return null;
  const stored = toStored(input, previous);
  writeConnections(items.map((c) => (c.id === id ? stored : c)));
  return stored;
}

export function setConnectionEnabled(id: string, enabled: boolean): boolean {
  const items = readConnections();
  if (!items.some((c) => c.id === id)) return false;
  writeConnections(items.map((c) => (c.id === id ? { ...c, enabled, updatedAt: new Date().toISOString() } : c)));
  return true;
}

export function deleteConnection(id: string): boolean {
  const items = readConnections();
  if (!items.some((c) => c.id === id)) return false;
  writeConnections(items.filter((c) => c.id !== id));
  return true;
}

export function findConnection(id: string): StoredConnection | undefined {
  return readConnections().find((c) => c.id === id);
}

/** Decrypted secrets, or null for a value that can no longer be read. */
export function revealSecrets(connection: StoredConnection) {
  return {
    apiKey: connection.apiKey ? decrypt(connection.apiKey) : undefined,
    headers: (connection.headers ?? []).map((h) => ({ name: h.name, value: decrypt(h.value) })),
  };
}

export function toView(connection: StoredConnection): ConnectionView {
  const secrets = revealSecrets(connection);
  const broken = secrets.apiKey === null || secrets.headers.some((h) => h.value === null);
  return {
    id: connection.id,
    type: connection.type,
    label: connection.label,
    enabled: connection.enabled,
    models: connection.models,
    baseUrl: connection.baseUrl,
    apiKeyHint: connection.apiKeyHint,
    url: connection.url,
    method: connection.method,
    body: connection.body,
    response: connection.response,
    deferred: connection.deferred,
    preset: connection.preset,
    headers: connection.headers?.map((h) => ({ name: h.name, hint: h.hint })),
    source: "ui",
    broken: broken || undefined,
    updatedAt: connection.updatedAt,
  };
}
