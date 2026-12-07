import type { Viewer } from "@/lib/security/session";
import type { Session } from "./types";

/** Owners (and everybody in open mode) see every session; guests only their own. */
export function canSee(viewer: Viewer, session: Session): boolean {
  if (!viewer.allowed) return false;
  if (viewer.canShare) return true;
  return Boolean(viewer.sid) && session.sid === viewer.sid;
}
