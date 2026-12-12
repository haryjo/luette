import { requireOwner } from "@/lib/connections/guard";
import { jsonError } from "@/lib/http";
import { findProvider } from "@/lib/providers/registry";
import { encryptPin, listSpaces, newId, newPin, spaceDetail, summarizeSpace, writeSpace } from "@/lib/spaces/store";
import type { Space } from "@/lib/spaces/types";
import { spaceInputSchema } from "@/lib/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/spaces: test sessions, most recently active first (owner only). */
export async function GET() {
  const denied = await requireOwner();
  if (denied) return denied;
  return Response.json({ spaces: await listSpaces() }, { headers: { "Cache-Control": "no-store" } });
}

/** POST /api/spaces: creates a test session bound to one connection and model. */
export async function POST(request: Request) {
  const denied = await requireOwner();
  if (denied) return denied;

  const parsed = spaceInputSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return jsonError(400, parsed.error.issues[0]?.message ?? "Session invalide.");
  const input = parsed.data;
  const provider = findProvider(input.providerId);
  if (!provider || !provider.models.includes(input.model)) return jsonError(400, "Modèle non disponible.");

  const now = new Date().toISOString();
  const space: Space = {
    id: newId(),
    name: input.name,
    assistantName: input.assistantName,
    welcome: input.welcome,
    providerId: input.providerId,
    model: input.model,
    system: input.system,
    access: { open: true, pinRequired: input.pinRequired, pin: encryptPin(newPin()), version: 1 },
    testerCount: 0,
    createdAt: now,
    updatedAt: now,
  };
  await writeSpace(space);
  return Response.json({ space: spaceDetail(space), summary: await summarizeSpace(space) }, { status: 201 });
}
