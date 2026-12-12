/** Browser-side calls to the Parley API. */
import type { ConnectionInput } from "@/lib/connections/schema";
import type { ConnectionView } from "@/lib/connections/types";
import type { PublicProvider } from "@/lib/providers/types";
import type { Session, SessionSummary } from "@/lib/sessions/types";

/** Session as sent to the browser (without the creator's device id). */
export type ClientSession = Omit<Session, "sid">;

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
  }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: { "Content-Type": "application/json", ...init?.headers },
  });
  const json = await response.json().catch(() => ({}));
  if (!response.ok) throw new ApiError(json.error ?? `Erreur ${response.status}`, response.status);
  return json as T;
}

export const api = {
  listSessions: () => request<{ sessions: SessionSummary[] }>("/api/sessions"),
  getSession: (id: string) => request<{ session: ClientSession }>(`/api/sessions/${id}`),
  createSession: (body: { providerId: string; model: string; system?: string; testerName?: string }) =>
    request<{ session: ClientSession; summary: SessionSummary }>("/api/sessions", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  updateSession: (id: string, body: Partial<Pick<Session, "title" | "system" | "providerId" | "model">>) =>
    request<{ session: ClientSession; summary: SessionSummary }>(`/api/sessions/${id}`, {
      method: "PATCH",
      body: JSON.stringify(body),
    }),
  deleteSession: (id: string) => request<{ ok: true }>(`/api/sessions/${id}`, { method: "DELETE" }),
  share: (hours?: number) =>
    request<{ url: string; svg: string; expiresAt: string | null; maxHours: number }>("/api/share", {
      method: "POST",
      body: JSON.stringify(hours ? { hours } : {}),
    }),
  signOut: () => request<{ ok: true }>("/api/access", { method: "DELETE" }),
  changeCode: (current: string, next: string) =>
    request<{ ok: true }>("/api/access", { method: "PUT", body: JSON.stringify({ current, next }) }),

  listConnections: () =>
    request<{ connections: ConnectionView[]; providers: PublicProvider[] }>("/api/connections"),
  createConnection: (connection: ConnectionInput) =>
    request<{ connection: ConnectionView; providers: PublicProvider[] }>("/api/connections", {
      method: "POST",
      body: JSON.stringify(connection),
    }),
  updateConnection: (id: string, connection: ConnectionInput | { enabled: boolean }) =>
    request<{ connection: ConnectionView; providers: PublicProvider[] }>(`/api/connections/${id}`, {
      method: "PATCH",
      body: JSON.stringify(connection),
    }),
  deleteConnection: (id: string) =>
    request<{ ok: true; providers: PublicProvider[] }>(`/api/connections/${id}`, { method: "DELETE" }),
  testConnection: (connection: ConnectionInput, id?: string) =>
    request<ConnectionTestResult>("/api/connections/test", {
      method: "POST",
      body: JSON.stringify({ connection, id }),
    }),
  fetchModels: (connection: ConnectionInput, id?: string) =>
    request<{ models: string[] }>("/api/connections/models", {
      method: "POST",
      body: JSON.stringify({ connection, id }),
    }),
};

export interface ConnectionTestResult {
  ok: boolean;
  text?: string;
  raw?: string;
  model?: string;
  error?: string;
  ms: number;
}

/**
 * POSTs to a streaming endpoint and reads NDJSON events:
 * {"type":"delta","text"} / {"type":"error","message"} / {"type":"done"}.
 */
export async function streamNdjson(
  url: string,
  body: unknown,
  onDelta: (text: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok || !response.body) {
    const json = await response.json().catch(() => ({}));
    throw new ApiError(json.error ?? `Erreur ${response.status}`, response.status);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  const handle = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as { type: string; text?: string; message?: string };
    if (event.type === "delta" && event.text) onDelta(event.text);
    else if (event.type === "error") throw new ApiError(event.message ?? "Erreur du fournisseur.", 502);
  };

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let index: number;
    while ((index = buffer.indexOf("\n")) >= 0) {
      handle(buffer.slice(0, index));
      buffer = buffer.slice(index + 1);
    }
  }
  handle(buffer + decoder.decode());
}
