import { redirect } from "next/navigation";
import { Workspace } from "@/components/workspace/Workspace";
import { accessRequired, settings } from "@/lib/config";
import { publicProviders } from "@/lib/providers/registry";
import { getViewer } from "@/lib/security/session";
import { canSee } from "@/lib/sessions/access";
import { listSessions } from "@/lib/sessions/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const viewer = await getViewer();
  if (!viewer.allowed) redirect("/access");

  const sessions = await listSessions((s) => canSee(viewer, s));

  return (
    <Workspace
      providers={publicProviders()}
      initialSessions={sessions}
      canShare={viewer.canShare}
      isGuest={viewer.role === "guest"}
      privateMode={accessRequired}
      limits={{
        maxInputChars: settings.maxInputChars,
        maxSystemChars: settings.maxSystemChars,
        shareDefaultHours: settings.shareDefaultHours,
        shareMaxHours: settings.shareMaxHours,
      }}
    />
  );
}
