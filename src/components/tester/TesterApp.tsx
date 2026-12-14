"use client";

import { PlusIcon } from "@phosphor-icons/react";
import { useCallback, useState, useSyncExternalStore } from "react";
import { Avatar } from "@/components/Avatar";
import { ChatScreen } from "@/components/chat/ChatScreen";
import { useConversation } from "@/components/chat/useConversation";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ConversationList } from "@/components/workspace/ConversationList";
import type { ConversationSummary, PublicSpace } from "@/lib/spaces/types";

interface TesterAppProps {
  space: PublicSpace;
  testerName: string;
  initialConversations: ConversationSummary[];
  maxInputChars: number;
}

const wideQuery = "(min-width: 860px)";
function subscribe(cb: () => void) {
  const mq = window.matchMedia(wideQuery);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const useIsWide = () => useSyncExternalStore<boolean | null>(subscribe, () => window.matchMedia(wideQuery).matches, () => null);

/**
 * What a tester sees after scanning the QR code: their own conversations
 * with the session's assistant, nothing about the model or the instructions.
 */
export function TesterApp({ space, testerName, initialConversations, maxInputChars }: TesterAppProps) {
  const isWide = useIsWide();
  const [conversations, setConversations] = useState(initialConversations);
  // No conversation yet: open a new one straight away.
  const [view, setView] = useState<"list" | "chat">(initialConversations.length ? "list" : "chat");

  const upsert = useCallback((summary: ConversationSummary | null) => {
    if (summary) setConversations((list) => [summary, ...list.filter((c) => c.id !== summary.id)]);
  }, []);
  const chat = useConversation({ spaceId: space.id, onSummary: upsert });

  const open = (id: string | null) => {
    chat.open(id);
    setView("chat");
  };

  const list = (
    <>
      <div className="mobile-head">
        <Avatar name={space.assistantName} size={34} color="var(--brand)" />
        <div style={{ minWidth: 0 }}>
          <div className="chat-name">{space.assistantName}</div>
          <div className="chat-status">{space.name}</div>
        </div>
        <span className="spacer" />
        <ThemeToggle />
      </div>
      <div className="mobile-intro">
        <p className="small" style={{ marginBottom: 10 }}>
          Connecté en tant que <strong>{testerName}</strong>
        </p>
        <button type="button" className="btn btn-brand btn-lg btn-block" onClick={() => open(null)}>
          <PlusIcon size={18} weight="bold" /> Nouvelle conversation
        </button>
      </div>
      <ConversationList
        conversations={conversations}
        activeId={chat.conversationId}
        groupByAuthor={false}
        emptyText="Vos conversations apparaîtront ici."
        onSelect={(id) => open(id)}
      />
    </>
  );

  const screen = (back: boolean) => (
    <ChatScreen
      key={chat.conversationId ?? "draft"}
      name={space.assistantName}
      status={chat.streaming ? "écrit…" : "En ligne"}
      welcome={space.welcome || undefined}
      messages={chat.messages}
      streaming={chat.streaming}
      loading={chat.loading && chat.messages.length === 0}
      maxInputChars={maxInputChars}
      onSend={chat.send}
      onStop={chat.stop}
      onRegenerate={chat.regenerate}
      onRetry={chat.retry}
      onBack={back ? () => setView("list") : undefined}
    />
  );

  if (isWide === null) return <div className="mobile" aria-busy="true" />;

  if (isWide) {
    return (
      <div className="tester-wide">
        <aside className="panel tester-list">{list}</aside>
        <main className="tester-chat">{screen(false)}</main>
      </div>
    );
  }

  return (
    <div className="mobile">
      <div className={`view${view === "list" ? " back" : ""}`} key={view}>
        {view === "list" ? list : screen(true)}
      </div>
    </div>
  );
}
