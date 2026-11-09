import type { Metadata } from "next";
import { ChatApp } from "@/components/chat/ChatApp";
import { settings } from "@/lib/config";
import { publicProviders } from "@/lib/providers/registry";

export const metadata: Metadata = { title: "Chat" };
export const dynamic = "force-dynamic";

export default async function ChatPage() {
  return (
    <ChatApp
      providers={publicProviders()}
      maxInputChars={settings.maxInputChars}
      maxHistoryMessages={settings.maxHistoryMessages}
    />
  );
}
