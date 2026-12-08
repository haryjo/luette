import { jsonError } from "@/lib/http";
import { findProvider } from "@/lib/providers/registry";
import { getViewer } from "@/lib/security/session";
import { canSee } from "@/lib/sessions/access";
import { deleteSession, readSession, summarize, writeSession } from "@/lib/sessions/store";
import type { Session } from "@/lib/sessions/types";
import { updateSessionSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** Loads a session the viewer may see, or returns the error response. */
async function load(context: Context): Promise<{ session: Session } | { error: Response }> {
  const viewer = await getViewer();
  if (!viewer.allowed) return { error: jsonError(401, "Accès refusé.") };
  const { id } = await context.params;
  const session = await readSession(id);
  // Same answer for "missing" and "not yours": no way to probe other ids.
  if (!session || !canSee(viewer, session)) return { error: jsonError(404, "Session introuvable.") };
  return { session };
}

/** Never send the creator's device id to the browser. */
const publicSession = (session: Session) => ({ ...session, sid: undefined });

export async function GET(_request: Request, context: Context) {
  const result = await load(context);
  if ("error" in result) return result.error;
  return Response.json({ session: publicSession(result.session) }, { headers: { "Cache-Control": "no-store" } });
}

/** PATCH: rename, change model or system instructions. */
export async function PATCH(request: Request, context: Context) {
  const result = await load(context);
  if ("error" in result) return result.error;
  const { session } = result;

  const parsed = updateSessionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Requête invalide.");
  const patch = parsed.data;

  const providerId = patch.providerId ?? session.providerId;
  const model = patch.model ?? session.model;
  if (patch.providerId || patch.model) {
    const provider = findProvider(providerId);
    if (!provider || !provider.models.includes(model)) return jsonError(400, "Modèle non disponible.");
  }

  const updated: Session = {
    ...session,
    title: patch.title ?? session.title,
    system: patch.system ?? session.system,
    providerId,
    model,
    updatedAt: new Date().toISOString(),
  };
  await writeSession(updated);
  return Response.json({ session: publicSession(updated), summary: summarize(updated) });
}

export async function DELETE(_request: Request, context: Context) {
  const result = await load(context);
  if ("error" in result) return result.error;
  await deleteSession(result.session.id);
  return Response.json({ ok: true });
}
