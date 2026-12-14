import { settings } from "@/lib/config";
import { UpstreamError } from "@/lib/providers/errors";
import type { ChatProvider, ChatRequest, DeferredState } from "@/lib/providers/types";

export interface StreamResult {
  text: string;
  error?: string;
  stopped?: boolean;
  /** The answer will come later (see ChatProvider.poll). */
  deferred?: DeferredState;
}

/**
 * Calls a provider and streams its reply as NDJSON events, one per line:
 *   {"type":"delta","text":"…"}  {"type":"waiting","note":"…"}  {"type":"error","message":"…"}  {"type":"done"}
 * The upstream call is aborted when the client leaves or the timeout hits.
 * `onFinish` receives the full text, e.g. to save it.
 */
export function streamReply(
  request: Request,
  provider: ChatProvider,
  input: Omit<ChatRequest, "signal">,
  onFinish?: (result: StreamResult) => Promise<void> | void,
): Response {
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(settings.upstreamTimeoutSec * 1000)]);
  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: object) => {
        try {
          controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));
        } catch {
          // client already gone
        }
      };
      const result: StreamResult = { text: "" };
      try {
        const onDeferred = (state: DeferredState) => {
          result.deferred = state;
          send({ type: "waiting", note: state.note ?? null });
        };
        for await (const text of provider.stream({ ...input, signal, onDeferred })) {
          result.text += text;
          send({ type: "delta", text });
        }
        send({ type: "done" });
      } catch (error) {
        if (request.signal.aborted) {
          result.stopped = true;
        } else {
          result.error = describeError(error);
          send({ type: "error", message: result.error });
        }
      } finally {
        try {
          await onFinish?.(result);
        } catch (error) {
          console.error("[luette] could not save reply:", error);
        }
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "application/x-ndjson; charset=utf-8",
      "Cache-Control": "no-store, no-transform",
      "X-Accel-Buffering": "no", // disable proxy buffering (nginx)
    },
  });
}

function describeError(error: unknown): string {
  if (error instanceof UpstreamError) return error.message;
  if (error instanceof DOMException && (error.name === "TimeoutError" || error.name === "AbortError")) {
    return "Le fournisseur a mis trop de temps à répondre.";
  }
  console.error("[luette] chat error:", error);
  if (error instanceof TypeError) return "Impossible de joindre le fournisseur (réseau ou URL).";
  return error instanceof Error ? error.message.slice(0, 300) : "Erreur inattendue.";
}
