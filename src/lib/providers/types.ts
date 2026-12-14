export type ChatRole = "user" | "assistant";

export interface ChatMessage {
  role: ChatRole;
  content: string;
}

/** What a provider receives for one turn of conversation. */
export interface ChatRequest {
  model: string;
  messages: ChatMessage[];
  system?: string;
  conversationId?: string;
  /** Who is chatting (tester's name), for APIs that want a customer name. */
  userName?: string;
  /**
   * Called when the API has accepted the message but the answer will come
   * later (a human validates it). The caller keeps the state and polls.
   */
  onDeferred?: (state: DeferredState) => void;
  signal: AbortSignal;
}

/** A reply that will be fetched later from the API (polling). */
export interface DeferredState {
  /** Address to poll, already filled with values of the first response. */
  url: string;
  /** Text found at the reply path when the message was sent: anything else is new. */
  baseline: string | null;
  /** Shown to the user while waiting. */
  note?: string;
  intervalSeconds: number;
  timeoutMinutes: number;
}

export type ProviderType = "openai" | "openai-compatible" | "anthropic" | "custom" | "demo";

/** A configured chat backend. `stream` yields text chunks as they arrive. */
export interface ChatProvider {
  id: string;
  label: string;
  type: ProviderType;
  models: string[];
  defaultModel: string;
  stream(request: ChatRequest): AsyncGenerator<string, void, undefined>;
  /** Fetches a deferred reply: its text once available, otherwise null. */
  poll?(state: DeferredState, signal: AbortSignal): Promise<string | null>;
}

/** Safe subset sent to the browser: never includes URLs, headers or keys. */
export interface PublicProvider {
  id: string;
  label: string;
  type: ProviderType;
  models: string[];
  defaultModel: string;
}
