/** Client side of POST /api/chat: reads the NDJSON event stream. */

export interface ChatPayload {
  providerId: string;
  model: string;
  conversationId: string;
  system?: string;
  messages: { role: "user" | "assistant"; content: string }[];
}

type ServerEvent = { type: "delta"; text: string } | { type: "error"; message: string } | { type: "done" };

export class ChatRequestError extends Error {}

export async function streamChat(
  payload: ChatPayload,
  onDelta: (text: string) => void,
  signal: AbortSignal,
): Promise<void> {
  const response = await fetch("/api/chat", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
    signal,
  });

  if (!response.ok || !response.body) {
    const json = await response.json().catch(() => ({}));
    if (response.status === 401) throw new ChatRequestError("Session expirée. Rescannez le QR code ou saisissez le code d'accès.");
    throw new ChatRequestError(json.error ?? `Erreur ${response.status}`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  const handle = (line: string) => {
    if (!line.trim()) return;
    const event = JSON.parse(line) as ServerEvent;
    if (event.type === "delta") onDelta(event.text);
    else if (event.type === "error") throw new ChatRequestError(event.message);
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
