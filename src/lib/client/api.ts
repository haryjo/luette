/** Browser-side calls to the Luette API. */
import type { ConnectionInput } from "@/lib/connections/schema";
import type { ConnectionView } from "@/lib/connections/types";
import type { PublicProvider } from "@/lib/providers/types";
import type {
  ConversationSummary,
  PublicConversation,
  SpaceDetail,
  SpaceSummary,
} from "@/lib/spaces/types";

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

export interface SpaceInput {
  name: string;
  assistantName: string;
  welcome: string;
  system: string;
  providerId: string;
  model: string;
  pinRequired: boolean;
}

export interface Invite {
  url: string;
  svg: string;
  expiresAt: string;
  maxHours: number;
  pin: string | null;
  open: boolean;
}

const conv = (spaceId: string, id?: string) => `/api/spaces/${spaceId}/conversations${id ? `/${id}` : ""}`;

export const api = {
  listSpaces: () => request<{ spaces: SpaceSummary[] }>("/api/spaces"),
  getSpace: (id: string) => request<{ space: SpaceDetail }>(`/api/spaces/${id}`),
  createSpace: (input: SpaceInput) =>
    request<{ space: SpaceDetail; summary: SpaceSummary }>("/api/spaces", { method: "POST", body: JSON.stringify(input) }),
  updateSpace: (id: string, patch: Partial<SpaceInput> & { open?: boolean; regeneratePin?: true }) =>
    request<{ space: SpaceDetail; summary: SpaceSummary }>(`/api/spaces/${id}`, {
      method: "PATCH",
      body: JSON.stringify(patch),
    }),
  deleteSpace: (id: string) => request<{ ok: true }>(`/api/spaces/${id}`, { method: "DELETE" }),
  invite: (id: string, hours?: number) =>
    request<Invite>(`/api/spaces/${id}/invite`, { method: "POST", body: JSON.stringify(hours ? { hours } : {}) }),
  revoke: (id: string) =>
    request<{ space: SpaceDetail; summary: SpaceSummary }>(`/api/spaces/${id}/revoke`, { method: "POST" }),

  listConversations: (spaceId: string) => request<{ conversations: ConversationSummary[] }>(conv(spaceId)),
  getConversation: (spaceId: string, id: string) => request<{ conversation: PublicConversation }>(conv(spaceId, id)),
  createConversation: (spaceId: string) =>
    request<{ conversation: PublicConversation; summary: ConversationSummary }>(conv(spaceId), { method: "POST" }),
  renameConversation: (spaceId: string, id: string, title: string) =>
    request<{ conversation: PublicConversation; summary: ConversationSummary }>(conv(spaceId, id), {
      method: "PATCH",
      body: JSON.stringify({ title }),
    }),
  deleteConversation: (spaceId: string, id: string) => request<{ ok: true }>(conv(spaceId, id), { method: "DELETE" }),
  messagesUrl: (spaceId: string, id: string) => `${conv(spaceId, id)}/messages`,

  join: (t: string, name: string, pin: string) =>
    request<{ ok: true; redirect: string }>("/api/join", {
      method: "POST",
      body: JSON.stringify({ t, name: name || undefined, pin: pin || undefined }),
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
  onWaiting?: (note: string | null) => void,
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
    const event = JSON.parse(line) as { type: string; text?: string; message?: string; note?: string | null };
    if (event.type === "delta" && event.text) onDelta(event.text);
    else if (event.type === "waiting") onWaiting?.(event.note ?? null);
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
