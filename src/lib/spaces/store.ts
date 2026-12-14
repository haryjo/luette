import { randomBytes, randomInt } from "node:crypto";
import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { dataPath } from "@/lib/data-dir";
import { decrypt, encrypt } from "@/lib/security/crypto";
import type { Conversation, ConversationSummary, PublicConversation, Space, SpaceDetail, SpaceSummary } from "./types";

/*
 * File layout, one folder per test session:
 *   data/spaces/<spaceId>/space.json
 *   data/spaces/<spaceId>/conversations/<conversationId>.json
 * No database to run, easy to back up; fine for hundreds of conversations.
 */

const ID = /^[A-Za-z0-9_-]{8,40}$/;
const root = () => dataPath("spaces");

function spaceDir(id: string) {
  if (!ID.test(id)) throw new Error("Identifiant invalide.");
  return path.join(root(), id);
}

const conversationFile = (spaceId: string, id: string) => {
  if (!ID.test(id)) throw new Error("Identifiant invalide.");
  return path.join(spaceDir(spaceId), "conversations", `${id}.json`);
};

export const newId = (bytes = 9) => randomBytes(bytes).toString("base64url");
export const newPin = () => String(randomInt(0, 1_000_000)).padStart(6, "0");

/** Atomic write: temp file then rename, so a crash never leaves half a file. */
async function writeJson(file: string, data: unknown) {
  await mkdir(path.dirname(file), { recursive: true });
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temp, JSON.stringify(data, null, 2), { encoding: "utf8", mode: 0o600 });
  await rename(temp, file);
}

async function readJson<T>(file: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(file, "utf8")) as T;
  } catch {
    return null;
  }
}

// ---------------- spaces

export async function readSpace(id: string): Promise<Space | null> {
  if (!ID.test(id)) return null;
  return readJson<Space>(path.join(spaceDir(id), "space.json"));
}

export const writeSpace = (space: Space) => writeJson(path.join(spaceDir(space.id), "space.json"), space);

export async function deleteSpace(id: string) {
  await rm(spaceDir(id), { recursive: true, force: true });
}

export async function listSpaceIds(): Promise<string[]> {
  try {
    return (await readdir(root(), { withFileTypes: true })).filter((d) => d.isDirectory() && ID.test(d.name)).map((d) => d.name);
  } catch {
    return [];
  }
}

/** Owner view: decrypted PIN. */
export function spaceDetail(space: Space): SpaceDetail {
  return { ...space, access: { ...space.access, pin: decrypt(space.access.pin) ?? "" } };
}

export async function summarizeSpace(space: Space): Promise<SpaceSummary> {
  const conversations = await listConversations(space.id);
  const testers = new Set(conversations.filter((c) => c.author.kind === "tester").map((c) => c.author.number));
  return {
    id: space.id,
    name: space.name,
    assistantName: space.assistantName,
    providerId: space.providerId,
    model: space.model,
    open: space.access.open,
    pinRequired: space.access.pinRequired,
    testers: testers.size,
    conversations: conversations.length,
    lastActivity: conversations[0]?.updatedAt ?? space.updatedAt,
    createdAt: space.createdAt,
  };
}

export async function listSpaces(): Promise<SpaceSummary[]> {
  const spaces = (await Promise.all((await listSpaceIds()).map(readSpace))).filter((s): s is Space => s !== null);
  const summaries = await Promise.all(spaces.map(summarizeSpace));
  return summaries.sort((a, b) => b.lastActivity.localeCompare(a.lastActivity));
}

export function encryptPin(pin: string) {
  return encrypt(pin);
}

// ---------------- conversations

export const readConversation = (spaceId: string, id: string) =>
  ID.test(id) ? readJson<Conversation>(conversationFile(spaceId, id)) : Promise.resolve(null);

export const writeConversation = (conversation: Conversation) =>
  writeJson(conversationFile(conversation.spaceId, conversation.id), conversation);

export async function deleteConversation(spaceId: string, id: string) {
  await rm(conversationFile(spaceId, id), { force: true });
}

/** Conversation as sent to the browser: the author's device id stays on the server. */
export function publicConversation(c: Conversation): PublicConversation {
  return {
    ...c,
    author: { kind: c.author.kind, name: c.author.name, number: c.author.number },
    // The polling address and its baseline stay on the server.
    messages: c.messages.map(({ waiting, ...m }) => (waiting ? { ...m, waiting: { note: waiting.note, since: waiting.since } } : m)),
  };
}

export function summarizeConversation(c: Conversation): ConversationSummary {
  const last = c.messages.at(-1);
  return {
    id: c.id,
    title: c.title,
    author: { kind: c.author.kind, name: c.author.name, number: c.author.number },
    messageCount: c.messages.length,
    // Plain text preview: markdown markers removed.
    preview: (last?.waiting ? "En attente d'une réponse…" : last?.content || last?.error || "")
      .replace(/[*_`#>]+/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140),
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

/** Conversations of a session, most recent first; `filter` keeps the visible ones. */
export async function listConversations(
  spaceId: string,
  filter: (c: Conversation) => boolean = () => true,
): Promise<ConversationSummary[]> {
  let names: string[];
  try {
    names = (await readdir(path.join(spaceDir(spaceId), "conversations"))).filter((n) => n.endsWith(".json"));
  } catch {
    return [];
  }
  const items = await Promise.all(names.map((n) => readConversation(spaceId, n.slice(0, -5))));
  return items
    .filter((c): c is Conversation => c !== null && filter(c))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map(summarizeConversation);
}

/** First words of the first message, used as a default title. */
export function titleFrom(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > 60 ? `${clean.slice(0, 57).trimEnd()}…` : clean;
}

/** Per-session lock so two testers joining at once get different numbers. */
const locks = new Map<string, Promise<unknown>>();
export async function withSpaceLock<T>(id: string, task: () => Promise<T>): Promise<T> {
  const previous = locks.get(id) ?? Promise.resolve();
  const next = previous.then(task, task);
  locks.set(
    id,
    next.catch(() => undefined),
  );
  return next;
}
