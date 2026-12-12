import { redirect } from "next/navigation";
import { Workspace } from "@/components/workspace/Workspace";
import { settings } from "@/lib/config";
import { hasRealProviders, publicProviders } from "@/lib/providers/registry";
import { isPrivate } from "@/lib/security/access-mode";
import { getViewer } from "@/lib/security/session";
import { canSee } from "@/lib/sessions/access";
import { listSessions } from "@/lib/sessions/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const viewer = await getViewer();
  if (viewer.mode === "setup") redirect("/setup");
  if (!viewer.allowed) redirect("/access");

  const sessions = await listSessions((s) => canSee(viewer, s));

  return (
    <Workspace
      providers={publicProviders()}
      initialSessions={sessions}
      canShare={viewer.canShare}
      isGuest={viewer.role === "guest"}
      privateMode={isPrivate(viewer.mode)}
      canChangeCode={viewer.mode === "stored" && viewer.role === "owner"}
      needsConnection={viewer.canShare && !hasRealProviders()}
      limits={{
        maxInputChars: settings.maxInputChars,
        maxSystemChars: settings.maxSystemChars,
        shareDefaultHours: settings.shareDefaultHours,
        shareMaxHours: settings.shareMaxHours,
      }}
    />
  );
}
