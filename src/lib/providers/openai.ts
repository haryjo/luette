import { assertOk } from "./errors";
import { readSse, tryParseJson } from "./stream";
import type { ChatProvider, ChatRequest } from "./types";

export interface OpenAIProviderOptions {
  id: string;
  label: string;
  type: "openai" | "openai-compatible";
  baseUrl: string;
  apiKey?: string;
  models: string[];
  headers?: Record<string, string>;
  /** Extra fields merged into the request body (temperature, max_tokens…). */
  params?: Record<string, unknown>;
}

/**
 * OpenAI Chat Completions API, streamed. Works with any compatible server:
 * OpenAI, OpenRouter, Groq, Mistral, Ollama, LM Studio, vLLM…
 */
export function createOpenAIProvider(options: OpenAIProviderOptions): ChatProvider {
  const endpoint = `${options.baseUrl.replace(/\/+$/, "")}/chat/completions`;

  return {
    id: options.id,
    label: options.label,
    type: options.type,
    models: options.models,
    defaultModel: options.models[0],

    async *stream({ model, messages, system, signal }: ChatRequest) {
      const response = await fetch(endpoint, {
        method: "POST",
        signal,
        headers: {
          "Content-Type": "application/json",
          ...(options.apiKey ? { Authorization: `Bearer ${options.apiKey}` } : {}),
          ...options.headers,
        },
        body: JSON.stringify({
          ...options.params,
          model,
          stream: true,
          messages: system ? [{ role: "system", content: system }, ...messages] : messages,
        }),
      });
      await assertOk(response, options.label);
      if (!response.body) return;

      for await (const { data } of readSse(response.body)) {
        if (data === "[DONE]") return;
        const chunk = tryParseJson(data) as
          | { choices?: { delta?: { content?: string | null } }[]; error?: { message?: string } }
          | undefined;
        if (chunk?.error?.message) throw new Error(chunk.error.message);
        const text = chunk?.choices?.[0]?.delta?.content;
        if (text) yield text;
      }
    },
  };
}
