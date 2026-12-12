import { requireOwner } from "@/lib/connections/guard";
import { jsonError } from "@/lib/http";
import { findProvider } from "@/lib/providers/registry";
import {
  deleteSpace,
  encryptPin,
  newPin,
  readSpace,
  spaceDetail,
  summarizeSpace,
  withSpaceLock,
  writeSpace,
} from "@/lib/spaces/store";
import type { Space } from "@/lib/spaces/types";
import { spaceUpdateSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

/** GET: full session for the owner, PIN included. */
export async function GET(_request: Request, context: Context) {
  const denied = await requireOwner();
  if (denied) return denied;
  const space = await readSpace((await context.params).id);
  if (!space) return jsonError(404, "Session introuvable.");
  return Response.json({ space: spaceDetail(space) }, { headers: { "Cache-Control": "no-store" } });
}

/** PATCH: settings, open / close, PIN on / off or new PIN. */
export async function PATCH(request: Request, context: Context) {
  const denied = await requireOwner();
  if (denied) return denied;
  const { id } = await context.params;

  const parsed = spaceUpdateSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Modification invalide.");
  const patch = parsed.data;

  const result = await withSpaceLock(id, async () => {
    const space = await readSpace(id);
    if (!space) return jsonError(404, "Session introuvable.");

    const providerId = patch.providerId ?? space.providerId;
    const model = patch.model ?? space.model;
    if (patch.providerId || patch.model) {
      const provider = findProvider(providerId);
      if (!provider || !provider.models.includes(model)) return jsonError(400, "Modèle non disponible.");
    }

    const updated: Space = {
      ...space,
      name: patch.name ?? space.name,
      assistantName: patch.assistantName ?? space.assistantName,
      welcome: patch.welcome ?? space.welcome,
      system: patch.system ?? space.system,
      providerId,
      model,
      access: {
        ...space.access,
        open: patch.open ?? space.access.open,
        pinRequired: patch.pinRequired ?? space.access.pinRequired,
        pin: patch.regeneratePin ? encryptPin(newPin()) : space.access.pin,
      },
      updatedAt: new Date().toISOString(),
    };
    await writeSpace(updated);
    return updated;
  });
  if (result instanceof Response) return result;
  return Response.json({ space: spaceDetail(result), summary: await summarizeSpace(result) });
}

/** DELETE: removes the session and every conversation in it. */
export async function DELETE(_request: Request, context: Context) {
  const denied = await requireOwner();
  if (denied) return denied;
  const { id } = await context.params;
  if (!(await readSpace(id))) return jsonError(404, "Session introuvable.");
  await deleteSpace(id);
  return Response.json({ ok: true });
}
