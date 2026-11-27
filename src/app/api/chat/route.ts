import { settings } from "@/lib/config";
import { jsonError } from "@/lib/http";
import { UpstreamError } from "@/lib/providers/errors";
import { findProvider } from "@/lib/providers/registry";
import { clientIp } from "@/lib/security/ip";
import { rateLimit } from "@/lib/security/rate-limit";
import { getViewer } from "@/lib/security/session";
import { chatBodySchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/chat
 * Streams the reply as NDJSON events, one per line:
 *   {"type":"delta","text":"…"}  {"type":"error","message":"…"}  {"type":"done"}
 */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer.allowed) return jsonError(401, "Accès refusé. Scannez un QR code valide ou saisissez le code d'accès.");

  // Rate limiting: per device (session) or IP, plus a global ceiling.
  const key = viewer.sid ? `chat:sid:${viewer.sid}` : `chat:ip:${clientIp(request)}`;
  for (const [bucket, max] of [
    [key, settings.rateLimitMax],
    ["chat:global", settings.rateLimitGlobalMax],
  ] as const) {
    const limit = rateLimit(bucket, max, settings.rateLimitWindowSec);
    if (!limit.ok) {
      return jsonError(
        429,
        `Trop de messages. Réessayez dans ${limit.retryAfter} s.`,
        { retryAfter: limit.retryAfter },
        { "Retry-After": String(limit.retryAfter) },
      );
    }
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return jsonError(400, "Corps de requête JSON invalide.");
  }
  const parsed = chatBodySchema.safeParse(raw);
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Requête invalide.");
  const body = parsed.data;

  const provider = findProvider(body.providerId);
  if (!provider) return jsonError(404, "Fournisseur inconnu.");
  if (!provider.models.includes(body.model)) return jsonError(400, "Modèle non disponible pour ce fournisseur.");

  // Abort upstream when the client disconnects or the timeout is reached.
  const signal = AbortSignal.any([request.signal, AbortSignal.timeout(settings.upstreamTimeoutSec * 1000)]);
  const encoder = new TextEncoder();
  const send = (controller: ReadableStreamDefaultController, event: object) =>
    controller.enqueue(encoder.encode(JSON.stringify(event) + "\n"));

  const stream = new ReadableStream({
    async start(controller) {
      try {
        for await (const text of provider.stream({
          model: body.model,
          messages: body.messages,
          system: body.system?.trim() || undefined,
          conversationId: body.conversationId,
          signal,
        })) {
          send(controller, { type: "delta", text });
        }
        send(controller, { type: "done" });
      } catch (error) {
        if (request.signal.aborted) return; // client left, nothing to report
        send(controller, { type: "error", message: describeError(error) });
      } finally {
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
  console.error("[parley] chat error:", error);
  if (error instanceof TypeError) return "Impossible de joindre le fournisseur (réseau ou URL).";
  return error instanceof Error ? error.message.slice(0, 300) : "Erreur inattendue.";
}
