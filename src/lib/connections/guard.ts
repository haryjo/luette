import { jsonError } from "@/lib/http";
import { getViewer } from "@/lib/security/session";

/** Only the owner (or anybody in open mode) may manage connections. */
export async function requireManager(): Promise<Response | null> {
  const viewer = await getViewer();
  if (!viewer.allowed) return jsonError(401, "Accès refusé.");
  if (!viewer.canShare) return jsonError(403, "Réservé au propriétaire.");
  return null;
}
