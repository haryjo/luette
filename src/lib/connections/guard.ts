import { jsonError } from "@/lib/http";
import { getViewer } from "@/lib/security/session";

/** Only the owner (or anybody in open mode) may manage connections and sessions. */
export async function requireOwner(): Promise<Response | null> {
  const viewer = await getViewer();
  if (!viewer.isOwner) return jsonError(401, "Réservé au propriétaire. Connectez-vous avec le code d'accès.");
  return null;
}
