import { redirect } from "next/navigation";
import { Workspace } from "@/components/workspace/Workspace";
import { settings } from "@/lib/config";
import { hasRealProviders, publicProviders } from "@/lib/providers/registry";
import { isPrivate } from "@/lib/security/access-mode";
import { getViewer } from "@/lib/security/session";
import { listSpaces } from "@/lib/spaces/store";

export const dynamic = "force-dynamic";

/** Owner workspace. Testers never land here: their QR code leads to /t/<session>. */
export default async function HomePage() {
  const viewer = await getViewer();
  if (viewer.mode === "setup") redirect("/setup");
  if (!viewer.isOwner) redirect("/access");

  return (
    <Workspace
      providers={publicProviders()}
      initialSpaces={await listSpaces()}
      privateMode={isPrivate(viewer.mode)}
      canChangeCode={viewer.mode === "stored"}
      needsConnection={!hasRealProviders()}
      limits={{
        maxInputChars: settings.maxInputChars,
        maxSystemChars: settings.maxSystemChars,
        shareDefaultHours: settings.shareDefaultHours,
        shareMaxHours: settings.shareMaxHours,
      }}
    />
  );
}
