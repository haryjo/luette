import { requireManager } from "@/lib/connections/guard";
import { resolveDraft } from "@/lib/connections/draft";
import { connectionDraftSchema } from "@/lib/connections/schema";
import { jsonError } from "@/lib/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** POST /api/connections/models: asks the API which models it offers (OpenAI-style or Anthropic). */
export async function POST(request: Request) {
  const denied = await requireManager();
  if (denied) return denied;

  const parsed = connectionDraftSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Connexion invalide.");
  const input = parsed.data.connection;
  if (input.type === "custom") return jsonError(400, "Une API personnalisée ne liste pas ses modèles.");

  const { stored, secrets } = resolveDraft(input, parsed.data.id);
  const apiKey = secrets.apiKey ?? undefined;
  const anthropic = input.type === "anthropic";
  const base = (stored.baseUrl ?? (anthropic ? "https://api.anthropic.com" : "https://api.openai.com/v1")).replace(/\/+$/, "");
  const url = anthropic ? `${base}/v1/models?limit=100` : `${base}/models`;

  try {
    const response = await fetch(url, {
      headers: anthropic
        ? { "x-api-key": apiKey ?? "", "anthropic-version": "2023-06-01" }
        : apiKey
          ? { Authorization: `Bearer ${apiKey}` }
          : {},
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) return jsonError(502, `L'API a répondu ${response.status}. Vérifiez l'URL et la clé.`);
    const json = (await response.json()) as { data?: { id?: string }[]; models?: { name?: string }[] };
    const ids = (json.data ?? []).map((m) => m.id).concat((json.models ?? []).map((m) => m.name));
    const models = [...new Set(ids.filter((id): id is string => typeof id === "string"))].sort().slice(0, 300);
    if (!models.length) return jsonError(502, "Aucun modèle trouvé dans la réponse.");
    return Response.json({ models });
  } catch {
    return jsonError(502, "Impossible de joindre l'API.");
  }
}
