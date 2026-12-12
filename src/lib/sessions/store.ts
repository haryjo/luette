import { mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { settings } from "@/lib/config";
import type { Session, SessionSummary } from "./types";

/*
 * File-based session store: one JSON file per session in DATA_DIR/sessions.
 * No database to run, easy to back up, and a Docker volume keeps it.
 * Fine for a testing tool (hundreds of sessions); swap this module for a
 * real database if you need more.
 */

// Read at runtime (Docker volume), so excluded from output tracing.
const dir = () => path.resolve(/* turbopackIgnore: true */ process.cwd(), settings.dataDir, "sessions");
const ID = /^[A-Za-z0-9_-]{8,40}$/;

const fileOf = (id: string) => {
  if (!ID.test(id)) throw new Error("Identifiant de session invalide.");
  return path.join(dir(), `${id}.json`);
};

export async function readSession(id: string): Promise<Session | null> {
  try {
    return JSON.parse(await readFile(fileOf(id), "utf8")) as Session;
  } catch {
    return null;
  }
}

/** Atomic write: temp file then rename, so a crash never leaves half a file. */
export async function writeSession(session: Session): Promise<void> {
  await mkdir(dir(), { recursive: true });
  const target = fileOf(session.id);
  const temp = `${target}.${process.pid}.tmp`;
  await writeFile(temp, JSON.stringify(session, null, 2), "utf8");
  await rename(temp, target);
}

export async function deleteSession(id: string): Promise<void> {
  await rm(fileOf(id), { force: true });
}

export function summarize(session: Session): SessionSummary {
  const last = session.messages.at(-1);
  return {
    id: session.id,
    title: session.title,
    providerId: session.providerId,
    model: session.model,
    testerName: session.testerName,
    createdBy: session.createdBy,
    createdAt: session.createdAt,
    updatedAt: session.updatedAt,
    messageCount: session.messages.length,
    // Plain text preview: markdown markers removed.
    preview: (last?.content || last?.error || "")
      .replace(/[*_`#>]+/g, "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140),
  };
}

/** Most recent sessions first. `filter` keeps only the ones a viewer may see. */
export async function listSessions(filter: (s: Session) => boolean, limit = 200): Promise<SessionSummary[]> {
  let names: string[];
  try {
    names = (await readdir(dir())).filter((n) => n.endsWith(".json"));
  } catch {
    return [];
  }
  const sessions = await Promise.all(names.map((n) => readSession(n.slice(0, -5))));
  return sessions
    .filter((s): s is Session => s !== null && filter(s))
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .slice(0, limit)
    .map(summarize);
}

/** First words of the first message, used as a default title. */
export function titleFrom(text: string): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > 60 ? `${clean.slice(0, 57).trimEnd()}…` : clean;
}
