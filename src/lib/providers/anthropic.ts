import { assertOk } from "./errors";
import { readSse, tryParseJson } from "./stream";
import type { ChatProvider, ChatRequest } from "./types";

export interface AnthropicProviderOptions {
  id: string;
  label: string;
  apiKey: string;
  models: string[];
  baseUrl?: string;
  maxTokens?: number;
  headers?: Record<string, string>;
  params?: Record<string, unknown>;
}

/** Anthropic Messages API, streamed. */
export function createAnthropicProvider(options: AnthropicProviderOptions): ChatProvider {
  const endpoint = `${(options.baseUrl ?? "https://api.anthropic.com").replace(/\/+$/, "")}/v1/messages`;

  return {
    id: options.id,
    label: options.label,
    type: "anthropic",
    models: options.models,
    defaultModel: options.models[0],

    async *stream({ model, messages, system, signal }: ChatRequest) {
      const response = await fetch(endpoint, {
        method: "POST",
        signal,
        headers: {
          "Content-Type": "application/json",
          "x-api-key": options.apiKey,
          "anthropic-version": "2023-06-01",
          ...options.headers,
        },
        body: JSON.stringify({
          max_tokens: options.maxTokens ?? 2048,
          ...options.params,
          model,
          stream: true,
          ...(system ? { system } : {}),
          messages,
        }),
      });
      await assertOk(response, options.label);
      if (!response.body) return;

      for await (const { event, data } of readSse(response.body)) {
        const payload = tryParseJson(data) as
          | { delta?: { type?: string; text?: string }; error?: { message?: string } }
          | undefined;
        if (event === "error") throw new Error(payload?.error?.message ?? "Erreur du flux Anthropic");
        if (event === "message_stop") return;
        if (event === "content_block_delta" && payload?.delta?.type === "text_delta" && payload.delta.text) {
          yield payload.delta.text;
        }
      }
    },
  };
}
