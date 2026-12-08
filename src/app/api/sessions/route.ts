import { jsonError } from "@/lib/http";
import { findProvider } from "@/lib/providers/registry";
import { getViewer } from "@/lib/security/session";
import { randomId } from "@/lib/security/token";
import { canSee } from "@/lib/sessions/access";
import { listSessions, summarize, writeSession } from "@/lib/sessions/store";
import type { Session } from "@/lib/sessions/types";
import { createSessionSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/sessions: sessions the viewer may see, most recent first. */
export async function GET() {
  const viewer = await getViewer();
  if (!viewer.allowed) return jsonError(401, "Accès refusé.");
  const sessions = await listSessions((s) => canSee(viewer, s));
  return Response.json({ sessions }, { headers: { "Cache-Control": "no-store" } });
}

/** POST /api/sessions: opens a new test session. */
export async function POST(request: Request) {
  const viewer = await getViewer();
  if (!viewer.allowed) return jsonError(401, "Accès refusé.");

  const parsed = createSessionSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Requête invalide.");
  const { providerId, model, system, testerName } = parsed.data;

  const provider = findProvider(providerId);
  if (!provider || !provider.models.includes(model)) return jsonError(400, "Modèle non disponible.");

  const now = new Date().toISOString();
  const session: Session = {
    id: randomId(12),
    title: "",
    providerId,
    model,
    system: system?.trim() ?? "",
    testerName: testerName ?? "",
    createdBy: viewer.role ?? "open",
    sid: viewer.sid ?? "",
    createdAt: now,
    updatedAt: now,
    messages: [],
  };
  await writeSession(session);
  return Response.json({ session: { ...session, sid: undefined }, summary: summarize(session) }, { status: 201 });
}
