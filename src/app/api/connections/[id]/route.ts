import { z } from "zod";
import { requireManager } from "@/lib/connections/guard";
import { connectionInputSchema } from "@/lib/connections/schema";
import {
  deleteConnection,
  findConnection,
  setConnectionEnabled,
  toView,
  updateConnection,
} from "@/lib/connections/store";
import { jsonError } from "@/lib/http";
import { publicProviders } from "@/lib/providers/registry";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

const toggleSchema = z.object({ enabled: z.boolean() });

/** PATCH: either {"enabled": bool} or the full connection form. */
export async function PATCH(request: Request, context: Context) {
  const denied = await requireManager();
  if (denied) return denied;
  const { id } = await context.params;
  if (!findConnection(id)) return jsonError(404, "Connexion introuvable ou en lecture seule.");

  const body = await request.json().catch(() => null);
  const toggle = toggleSchema.strict().safeParse(body);
  if (toggle.success) {
    setConnectionEnabled(id, toggle.data.enabled);
    return Response.json({ connection: toView(findConnection(id)!), providers: publicProviders() });
  }

  const parsed = connectionInputSchema.safeParse(body);
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Connexion invalide.");
  const connection = updateConnection(id, parsed.data)!;
  return Response.json({ connection: toView(connection), providers: publicProviders() });
}

export async function DELETE(_request: Request, context: Context) {
  const denied = await requireManager();
  if (denied) return denied;
  const { id } = await context.params;
  if (!deleteConnection(id)) return jsonError(404, "Connexion introuvable ou en lecture seule.");
  return Response.json({ ok: true, providers: publicProviders() });
}
