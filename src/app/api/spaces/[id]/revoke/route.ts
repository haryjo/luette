import { requireOwner } from "@/lib/connections/guard";
import { jsonError } from "@/lib/http";
import { encryptPin, newPin, readSpace, spaceDetail, summarizeSpace, withSpaceLock, writeSpace } from "@/lib/spaces/store";

export const runtime = "nodejs";

/**
 * POST /api/spaces/:id/revoke: every QR code and link stops working and
 * every tester is signed out. A new PIN is drawn too. Conversations are kept.
 */
export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const denied = await requireOwner();
  if (denied) return denied;
  const { id } = await context.params;
  const space = await withSpaceLock(id, async () => {
    const current = await readSpace(id);
    if (!current) return null;
    const updated = {
      ...current,
      access: { ...current.access, version: current.access.version + 1, pin: encryptPin(newPin()) },
      updatedAt: new Date().toISOString(),
    };
    await writeSpace(updated);
    return updated;
  });
  if (!space) return jsonError(404, "Session introuvable.");
  return Response.json({ space: spaceDetail(space), summary: await summarizeSpace(space) });
}
