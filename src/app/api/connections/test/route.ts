import { requireOwner } from "@/lib/connections/guard";
import { resolveDraft } from "@/lib/connections/draft";
import { connectionDraftSchema } from "@/lib/connections/schema";
import { jsonError } from "@/lib/http";
import { UpstreamError } from "@/lib/providers/errors";
import { createCustomProvider } from "@/lib/providers/custom";
import { buildProvider, configFromConnection } from "@/lib/providers/registry";
import type { DeferredState } from "@/lib/providers/types";
import { rateLimit } from "@/lib/security/rate-limit";
import { randomId } from "@/lib/security/token";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const MAX_CHARS = 2000;

/**
 * POST /api/connections/test: sends one short message with the draft
 * configuration and reports what came back (text, raw response, duration).
 */
export async function POST(request: Request) {
  const denied = await requireOwner();
  if (denied) return denied;
  if (!rateLimit("connections:test", 30, 60).ok) return jsonError(429, "Trop de tests, patientez une minute.");

  const parsed = connectionDraftSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Connexion invalide.");

  const { stored, secrets } = resolveDraft(parsed.data.connection, parsed.data.id);
  if (secrets.apiKey === null || secrets.headers.some((h) => h.value === null)) {
    return jsonError(400, "Une clé enregistrée est illisible : saisissez-la à nouveau.");
  }

  let raw = "";
  const config = configFromConnection(stored, secrets);
  const provider =
    config.type === "custom"
      ? createCustomProvider({ ...config, onRaw: (chunk) => (raw = (raw + chunk).slice(0, MAX_CHARS)) })
      : buildProvider(config);

  const started = Date.now();
  let text = "";
  let deferred: DeferredState | undefined;
  try {
    for await (const chunk of provider.stream({
      model: provider.defaultModel,
      messages: [{ role: "user", content: "Bonjour ! Réponds en une courte phrase pour un test de connexion." }],
      // New id per test: APIs that group messages by conversation (tickets…)
      // start fresh instead of answering with an older reply.
      conversationId: `connection-test-${randomId(4)}`,
      userName: "Test Luette",
      onDeferred: (state) => (deferred = state),
      signal: AbortSignal.any([request.signal, AbortSignal.timeout(30_000)]),
    })) {
      text += chunk;
      if (text.length > MAX_CHARS) break;
    }
  } catch (error) {
    const message =
      error instanceof UpstreamError
        ? error.message
        : error instanceof DOMException
          ? "Pas de réponse au bout de 30 secondes."
          : error instanceof TypeError
            ? "Impossible de joindre l'URL (réseau, DNS ou certificat)."
            : error instanceof Error
              ? error.message
              : "Erreur inattendue.";
    return Response.json({ ok: false, error: message, raw: raw || undefined, ms: Date.now() - started });
  }

  if (deferred && !text) {
    // Polls once right away to check the follow-up address.
    let check = "";
    try {
      const reply = await provider.poll?.(deferred, AbortSignal.timeout(10_000));
      check = reply ? ` Une réponse est déjà disponible : « ${reply.slice(0, 300)} »` : " Aucune réponse pour l'instant (normal juste après l'envoi).";
    } catch (error) {
      check = ` Attention, l'adresse de suivi répond en erreur : ${error instanceof Error ? error.message : "inconnue"}.`;
    }
    return Response.json({
      ok: true,
      text: `Message accepté, réponse différée : Luette interrogera ${deferred.url} toutes les ${deferred.intervalSeconds} s.${check}`,
      raw: raw || undefined,
      model: provider.defaultModel,
      ms: Date.now() - started,
    });
  }

  return Response.json({
    ok: text.trim().length > 0,
    text: text.slice(0, MAX_CHARS),
    raw: raw || undefined,
    model: provider.defaultModel,
    ms: Date.now() - started,
    error: text.trim() ? undefined : "La connexion répond, mais aucun texte n'a été trouvé dans la réponse.",
  });
}
