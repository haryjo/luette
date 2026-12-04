import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ChatApp } from "@/components/chat/ChatApp";
import { settings } from "@/lib/config";
import { publicProviders } from "@/lib/providers/registry";
import { getViewer } from "@/lib/security/session";

export const metadata: Metadata = { title: "Chat" };
export const dynamic = "force-dynamic";

export default async function ChatPage() {
  const viewer = await getViewer();
  if (!viewer.allowed) redirect("/access?next=/chat");

  return (
    <ChatApp
      providers={publicProviders()}
      maxInputChars={settings.maxInputChars}
      maxHistoryMessages={settings.maxHistoryMessages}
      maxSystemChars={settings.maxSystemChars}
    />
  );
}
