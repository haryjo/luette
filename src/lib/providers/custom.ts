import { assertOk, UpstreamError } from "./errors";
import { readLines, readSse, readText, tryParseJson } from "./stream";
import { extractText, fallbackText, renderFromResponse, renderTemplate, textFromResponse } from "./template";
import type { ChatProvider, ChatRequest, DeferredState } from "./types";

export type CustomResponseMode = "json" | "text" | "sse" | "ndjson";

export interface CustomProviderOptions {
  id: string;
  label: string;
  url: string;
  method?: "POST" | "PUT";
  headers?: Record<string, string>;
  /** Names shown in the model picker; passed to the template as {{model}}. */
  models?: string[];
  /** JSON body template, see template.ts. */
  body?: unknown;
  response?: {
    mode?: CustomResponseMode;
    /** Dot path(s) to the text, e.g. "data.reply", "replies.-1.content" or "reply | message". */
    path?: string;
    /** json mode: text built from the response, e.g. "{{reply}}\n\nTicket {{reference}}". */
    template?: string;
    /** Shown when the response holds no text (e.g. the request waits for a human). */
    fallback?: string;
    /** For sse / ndjson: a data value that ends the stream. */
    doneMarker?: string;
  };
  /**
   * Replies that come later (a human validates them): after sending, Parley
   * polls `url` until a new text appears at `path`.
   */
  deferred?: DeferredOptions;
  /** Receives the raw response (used by the connection test to show what came back). */
  onRaw?: (raw: string) => void;
}

export interface DeferredOptions {
  /** "empty": wait only when the first response has no text; "always": ignore it and wait. */
  when: "empty" | "always";
  /** Address to poll (GET), e.g. "https://api.example.com/tickets/{{reference}}". */
  url: string;
  /** Path of the reply in the polled response, e.g. "messages[sender!=CUSTOMER].-1.content". */
  path: string;
  intervalSeconds?: number;
  timeoutMinutes?: number;
}

export const DEFAULT_CUSTOM_BODY = {
  message: "{{lastMessage}}",
  messages: "{{messages}}",
  conversationId: "{{conversationId}}",
};

/**
 * Any HTTP chat endpoint: your own agent, a webhook, an automation workflow…
 * The body is built from a template and the reply is read from JSON, plain
 * text, Server-Sent Events or newline-delimited JSON.
 */
export function createCustomProvider(options: CustomProviderOptions): ChatProvider {
  const models = options.models?.length ? options.models : ["default"];
  const mode = options.response?.mode ?? "json";
  const path = options.response?.path;
  const doneMarker = options.response?.doneMarker ?? "[DONE]";

  return {
    id: options.id,
    label: options.label,
    type: "custom",
    models,
    defaultModel: models[0],

    async *stream({ model, messages, system, conversationId, userName, onDeferred, signal }: ChatRequest) {
      const lastMessage = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
      const vars = {
        model,
        messages,
        lastMessage,
        system: system ?? "",
        conversationId: conversationId ?? "",
        userName: userName ?? "",
        // unique per call, handy as a de-duplication key
        messageId: crypto.randomUUID(),
        // messages including the system prompt, OpenAI style
        chatMessages: system ? [{ role: "system", content: system }, ...messages] : messages,
      };
      const body = renderTemplate(options.body ?? DEFAULT_CUSTOM_BODY, vars);

      const response = await fetch(options.url, {
        method: options.method ?? "POST",
        signal,
        headers: {
          "Content-Type": "application/json",
          Accept: mode === "sse" ? "text/event-stream" : mode === "json" ? "application/json" : "*/*",
          ...options.headers,
        },
        body: JSON.stringify(body),
      });
      await assertOk(response, options.label);
      if (!response.body) return;

      if (mode === "text") {
        for await (const chunk of readText(response.body)) {
          options.onRaw?.(chunk);
          yield chunk;
        }
        return;
      }

      if (mode === "json") {
        const raw = await response.text();
        options.onRaw?.(raw);
        const payload = tryParseJson(raw);
        const previous = [...messages].reverse().find((m) => m.role === "assistant")?.content.trim();
        // Text available right away (fallback left aside).
        let immediate = payload === undefined ? raw.trim() : textFromResponse(payload, { ...options.response, fallback: undefined });
        // Some APIs return the whole thread: when nothing new was produced (the
        // request now waits for a human), the latest reply is the previous one.
        if (immediate && previous && immediate.trim() === previous) immediate = undefined;

        const deferred = options.deferred;
        if (deferred && onDeferred && (deferred.when === "always" || !immediate)) {
          const scope = { ...vars, ...(payload && typeof payload === "object" ? payload : {}) };
          onDeferred({
            url: renderFromResponse(deferred.url, scope),
            baseline: (payload !== undefined && extractText(payload, deferred.path)?.trim()) || null,
            note: fallbackText(scope, options.response),
            intervalSeconds: Math.max(3, deferred.intervalSeconds ?? 5),
            timeoutMinutes: Math.max(1, deferred.timeoutMinutes ?? 24 * 60),
          });
          return;
        }

        const text = immediate || fallbackText(payload ?? {}, options.response);
        if (text === undefined) {
          throw new UpstreamError(
            `${options.label} a répondu sans texte. Indiquez le chemin du texte, un modèle de réponse ou un message par défaut dans la connexion.`,
          );
        }
        yield text;
        return;
      }

      const chunks =
        mode === "sse"
          ? mapAsync(readSse(response.body), (event) => event.data)
          : readLines(response.body);

      let yielded = false;
      let last: unknown;
      for await (const data of chunks) {
        options.onRaw?.(data + "\n");
        const line = data.trim();
        if (!line) continue;
        if (line === doneMarker) break;
        const payload = tryParseJson(line);
        if (payload !== undefined) last = payload;
        const text = payload === undefined ? line : extractText(payload, path);
        if (text) {
          yielded = true;
          yield text;
        }
      }
      if (!yielded) {
        const text = fallbackText(last, options.response);
        if (text) yield text;
      }
    },

    async poll(state: DeferredState, signal: AbortSignal) {
      if (!options.deferred) return null;
      const response = await fetch(state.url, {
        method: "GET",
        signal,
        headers: { Accept: "application/json", ...options.headers },
      });
      await assertOk(response, options.label);
      const payload = tryParseJson(await response.text());
      if (payload === undefined) return null;
      const text = extractText(payload, options.deferred.path)?.trim();
      return text && text !== (state.baseline ?? "") ? text : null;
    },
  };
}

async function* mapAsync<T, U>(source: AsyncIterable<T>, fn: (item: T) => U): AsyncGenerator<U> {
  for await (const item of source) yield fn(item);
}
