/** Connections created from the interface (saved in DATA_DIR/connections.json). */

export type ConnectionType = "openai" | "openai-compatible" | "anthropic" | "custom";
export type AgentPreset = "langgraph" | "crewai" | "n8n";
export type ResponseMode = "json" | "text" | "sse" | "ndjson";

export interface DeferredConfig {
  when: "empty" | "always";
  url: string;
  path: string;
  intervalSeconds?: number;
  timeoutMinutes?: number;
}

export interface ResponseFormat {
  mode?: ResponseMode;
  path?: string;
  template?: string;
  fallback?: string;
}

/** Header as stored: the value is encrypted. */
export interface StoredHeader {
  name: string;
  value: string;
  hint: string;
}

export interface StoredConnection {
  id: string;
  type: ConnectionType;
  label: string;
  enabled: boolean;
  models: string[];
  /** openai, openai-compatible, anthropic */
  baseUrl?: string;
  /** Encrypted API key and its visible hint. */
  apiKey?: string;
  apiKeyHint?: string;
  /** custom */
  url?: string;
  method?: "POST" | "PUT";
  body?: unknown;
  response?: ResponseFormat;
  deferred?: DeferredConfig;
  preset?: AgentPreset;
  headers?: StoredHeader[];
  createdAt: string;
  updatedAt: string;
}

/** What the browser receives: secrets replaced by hints. */
export interface ConnectionView {
  id: string;
  type: ConnectionType;
  label: string;
  enabled: boolean;
  models: string[];
  baseUrl?: string;
  apiKeyHint?: string;
  url?: string;
  method?: "POST" | "PUT";
  body?: unknown;
  response?: ResponseFormat;
  deferred?: DeferredConfig;
  preset?: AgentPreset;
  headers?: { name: string; hint: string }[];
  /** "ui" can be edited; "env" / "file" come from configuration and are read-only. */
  source: "ui" | "env" | "file";
  /** A stored secret could not be decrypted (AUTH_SECRET changed). */
  broken?: boolean;
  updatedAt?: string;
}
