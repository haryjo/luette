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
  signal: AbortSignal;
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
}

/** Safe subset sent to the browser: never includes URLs, headers or keys. */
export interface PublicProvider {
  id: string;
  label: string;
  type: ProviderType;
  models: string[];
  defaultModel: string;
}
