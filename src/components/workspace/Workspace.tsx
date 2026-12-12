"use client";

import {
  ArrowLeftIcon,
  ChatsCircleIcon,
  DesktopIcon,
  DeviceMobileIcon,
  GearSixIcon,
  PlugsConnectedIcon,
  PlusIcon,
  QrCodeIcon,
  SignOutIcon,
  UserIcon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { Avatar } from "@/components/Avatar";
import { Brand } from "@/components/Brand";
import { ChatScreen } from "@/components/chat/ChatScreen";
import { useConversation } from "@/components/chat/useConversation";
import { ThemeToggle } from "@/components/ThemeToggle";
import { api } from "@/lib/client/api";
import { load, save } from "@/lib/client/storage";
import type { PublicProvider } from "@/lib/providers/types";
import type { ConversationSummary, SpaceDetail, SpaceSummary } from "@/lib/spaces/types";
import { ConnectionsPanel } from "./ConnectionsPanel";
import { ConversationList } from "./ConversationList";
import { ShareDialog } from "./ShareDialog";
import { SpaceDialog } from "./SpaceDialog";
import { SpaceList } from "./SpaceList";

export interface WorkspaceProps {
  providers: PublicProvider[];
  initialSpaces: SpaceSummary[];
  privateMode: boolean;
  /** Owner who chose the code in the interface: may change it. */
  canChangeCode: boolean;
  /** No real provider yet: open the connections screen. */
  needsConnection: boolean;
  limits: { maxInputChars: number; maxSystemChars: number; shareDefaultHours: number; shareMaxHours: number };
}

type Panel = "spaces" | "connections";
type MobileView = "spaces" | "space" | "chat" | "connections";
type Device = "phone" | "desktop";

const SUGGESTIONS = ["Bonjour ! Que sais-tu faire ?", "Explique-moi ton fonctionnement en deux phrases."];

// ---- layout breakpoint (null until mounted, to avoid a hydration mismatch)
const desktopQuery = "(min-width: 960px)";
function subscribeMedia(cb: () => void) {
  const mq = window.matchMedia(desktopQuery);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const useIsDesktop = () =>
  useSyncExternalStore<boolean | null>(subscribeMedia, () => window.matchMedia(desktopQuery).matches, () => null);

/**
 * Owner workspace: test sessions on the left, their conversations grouped by
 * tester next to it, the selected conversation in a device preview. On
 * phones it becomes sessions → session → conversation.
 */
export function Workspace(props: WorkspaceProps) {
  const { privateMode, canChangeCode, needsConnection, limits } = props;
  const isDesktop = useIsDesktop();

  const [providers, setProviders] = useState(props.providers);
  const [spaces, setSpaces] = useState(props.initialSpaces);
  const [spaceId, setSpaceId] = useState<string | null>(props.initialSpaces[0]?.id ?? null);
  const [space, setSpace] = useState<SpaceDetail | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [drafting, setDrafting] = useState(false);
  const [panel, setPanel] = useState<Panel>(needsConnection ? "connections" : "spaces");
  const [firstConnection] = useState(needsConnection);
  const [view, setView] = useState<MobileView>(needsConnection ? "connections" : "spaces");
  const [device, setDevice] = useState<Device>("phone");
  const [dialog, setDialog] = useState<"new" | "edit" | "share" | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const upsertConversation = useCallback((summary: ConversationSummary | null) => {
    if (!summary) return;
    setConversations((list) => [summary, ...list.filter((c) => c.id !== summary.id)]);
  }, []);

  const chat = useConversation({ spaceId, onSummary: upsertConversation });
  const { open: openConversation } = chat;

  // ---- preferences
  useEffect(() => {
    // Restoring the preview size saved by this browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setDevice(load<Device>("parley:device", "phone"));
  }, []);

  // ---- load the selected session and its conversations
  const loadConversations = useCallback(async (id: string) => {
    try {
      const res = await api.listConversations(id);
      setConversations(res.conversations);
    } catch {
      // keep the current list
    }
  }, []);

  useEffect(() => {
    if (!spaceId) return;
    let cancelled = false;
    api
      .getSpace(spaceId)
      .then(({ space }) => !cancelled && setSpace(space))
      .catch(() => !cancelled && setNotice("Cette session n'existe plus."));
    // Loading data when the selected session changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void loadConversations(spaceId);
    return () => {
      cancelled = true;
    };
  }, [spaceId, loadConversations]);

  // ---- live refresh: new testers and messages appear while you watch
  const refreshSpaces = useCallback(async () => {
    try {
      setSpaces((await api.listSpaces()).spaces);
    } catch {
      // offline or signed out: keep what we have
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      if (spaceId) void loadConversations(spaceId);
      void refreshSpaces();
    }, 10_000);
    return () => clearInterval(timer);
  }, [spaceId, loadConversations, refreshSpaces]);

  const readOnly = chat.conversation?.author.kind === "tester";
  const { refresh } = chat;
  useEffect(() => {
    if (!readOnly) return;
    const timer = setInterval(() => document.visibilityState === "visible" && void refresh(), 4_000);
    return () => clearInterval(timer);
  }, [readOnly, refresh]);

  // ---- navigation
  const selectSpace = (id: string) => {
    if (id !== spaceId) {
      setSpace(null);
      setConversations([]);
      openConversation(null);
      setDrafting(false);
      setSpaceId(id);
      setNotice(null);
    }
    setView("space");
    setPanel("spaces");
  };

  const selectConversation = (id: string) => {
    setDrafting(false);
    openConversation(id);
    setView("chat");
  };

  const testMyself = () => {
    openConversation(null);
    setDrafting(true);
    setView("chat");
  };

  const onSpaceSaved = (detail: SpaceDetail, summary: SpaceSummary) => {
    setSpaces((list) => [summary, ...list.filter((s) => s.id !== summary.id)]);
    if (detail.id === spaceId) setSpace(detail);
    else {
      selectSpace(detail.id);
      setSpace(detail);
    }
  };

  const onSpaceDeleted = (id: string) => {
    const rest = spaces.filter((s) => s.id !== id);
    setSpaces(rest);
    setSpace(null);
    setConversations([]);
    openConversation(null);
    setDrafting(false);
    setSpaceId(rest[0]?.id ?? null);
    setView("spaces");
  };

  const updateProviders = useCallback((next: PublicProvider[]) => setProviders(next), []);

  const signOut = async () => {
    await api.signOut().catch(() => undefined);
    window.location.replace(new URL("/access", window.location.origin).href);
  };

  const setDeviceMode = (mode: Device) => {
    setDevice(mode);
    save("parley:device", mode);
  };

  const hasReal = providers.some((p) => p.type !== "demo");
  const providerLabel = providers.find((p) => p.id === space?.providerId)?.label ?? "Connexion indisponible";
  const showChat = Boolean(space && (drafting || chat.conversationId));

  // ---- shared pieces
  const chatScreen = (mobile: boolean) =>
    space && (
      <ChatScreen
        key={chat.conversationId ?? "draft"}
        name={space.assistantName}
        status={readOnly ? `Conversation de ${chat.conversation?.author.name}` : `${providerLabel} · ${space.model}`}
        welcome={space.welcome || undefined}
        readOnly={readOnly ? `Lecture seule : conversation de ${chat.conversation?.author.name}, mise à jour en direct.` : undefined}
        showModels
        suggestions={SUGGESTIONS}
        messages={chat.messages}
        streaming={chat.streaming}
        loading={chat.loading && chat.messages.length === 0}
        maxInputChars={limits.maxInputChars}
        onSend={chat.send}
        onStop={chat.stop}
        onRegenerate={chat.regenerate}
        onRetry={chat.retry}
        onBack={mobile ? () => setView("space") : undefined}
      />
    );

  const demoBanner = !hasReal && (
    <button
      type="button"
      className="banner"
      onClick={() => {
        setPanel("connections");
        setView("connections");
      }}
    >
      <PlugsConnectedIcon size={18} />
      <span>
        Aucune connexion : seul le modèle démo est disponible. <strong>Ajouter une connexion</strong>
      </span>
    </button>
  );

  const noticeBar = notice && (
    <p className="alert" role="status" style={{ margin: "0 16px 10px" }}>
      {notice}
    </p>
  );

  const conversationsBlock = space && (
    <ConversationList
      conversations={conversations}
      activeId={chat.conversationId}
      groupByAuthor
      emptyText="Aucune conversation pour l'instant. Partagez le QR code ou testez vous-même."
      onSelect={selectConversation}
    />
  );

  const dialogs = (
    <>
      {dialog === "new" && (
        <SpaceDialog
          providers={providers}
          maxSystemChars={limits.maxSystemChars}
          onClose={() => setDialog(null)}
          onSaved={onSpaceSaved}
        />
      )}
      {dialog === "edit" && space && (
        <SpaceDialog
          providers={providers}
          space={space}
          maxSystemChars={limits.maxSystemChars}
          onClose={() => setDialog(null)}
          onSaved={onSpaceSaved}
          onDeleted={onSpaceDeleted}
        />
      )}
      {dialog === "share" && space && (
        <ShareDialog
          space={space}
          defaultHours={limits.shareDefaultHours}
          maxHours={limits.shareMaxHours}
          onClose={() => setDialog(null)}
          onChanged={onSpaceSaved}
        />
      )}
    </>
  );

  if (isDesktop === null) return <div className="app" aria-busy="true" />;

  // ---------------- phones
  if (!isDesktop) {
    return (
      <div className="mobile">
        {view === "connections" && (
          <>
            <div className="mobile-head">
              <button type="button" className="icon-btn" onClick={() => setView("spaces")} aria-label="Retour">
                <ArrowLeftIcon size={20} />
              </button>
              <span className="spacer" />
              <ThemeToggle />
            </div>
            <ConnectionsPanel canChangeCode={canChangeCode} onProvidersChange={updateProviders} startWithForm={firstConnection} />
          </>
        )}

        {view === "spaces" && (
          <>
            <div className="mobile-head">
              <Brand />
              <span className="spacer" />
              <button type="button" className="icon-btn" onClick={() => setView("connections")} aria-label="Connexions">
                <PlugsConnectedIcon size={20} />
              </button>
              <ThemeToggle />
              {privateMode && (
                <button type="button" className="icon-btn" onClick={signOut} aria-label="Se déconnecter">
                  <SignOutIcon size={19} />
                </button>
              )}
            </div>
            <div className="mobile-intro">
              <h1>Sessions</h1>
              <p>Chaque session a son assistant et son QR code.</p>
              <button type="button" className="btn btn-brand btn-lg btn-block" onClick={() => setDialog("new")}>
                <PlusIcon size={18} weight="bold" /> Nouvelle session
              </button>
            </div>
            {demoBanner}
            {noticeBar}
            <SpaceList spaces={spaces} providers={providers} activeId={spaceId} onSelect={selectSpace} onNew={() => setDialog("new")} />
          </>
        )}

        {view === "space" && space && (
          <>
            <div className="mobile-head">
              <button type="button" className="icon-btn" onClick={() => setView("spaces")} aria-label="Retour aux sessions">
                <ArrowLeftIcon size={20} />
              </button>
              <span className="spacer" />
              <button type="button" className="icon-btn" onClick={() => setDialog("edit")} aria-label="Paramètres">
                <GearSixIcon size={20} />
              </button>
            </div>
            <div className="mobile-intro">
              <h1>{space.name}</h1>
              <p>
                {providerLabel} · {space.model}
                {!space.access.open && " · fermée"}
              </p>
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn btn-brand btn-lg" style={{ flex: 1 }} onClick={() => setDialog("share")}>
                  <QrCodeIcon size={18} /> Partager
                </button>
                <button type="button" className="btn btn-lg" style={{ flex: 1 }} onClick={testMyself}>
                  <UserIcon size={18} /> Tester
                </button>
              </div>
            </div>
            {conversationsBlock}
          </>
        )}

        {view === "chat" && chatScreen(true)}
        {dialogs}
      </div>
    );
  }

  // ---------------- desktop
  return (
    <div className={`app${panel === "connections" ? " wide-left" : ""}`}>
      <header className="topbar">
        <Brand tag="Playground" />
        <span className="spacer" />
        {space && (
          <div className="topbar-title" title={space.name}>
            {space.name}
          </div>
        )}
        <span className="spacer" />
        {space && (
          <>
            <button type="button" className="btn" onClick={() => setDialog("edit")}>
              <GearSixIcon size={17} /> Paramètres
            </button>
            <button type="button" className="btn btn-brand" onClick={() => setDialog("share")}>
              <QrCodeIcon size={17} /> Partager
            </button>
          </>
        )}
        <ThemeToggle />
      </header>

      <nav className="rail" aria-label="Navigation">
        <button
          type="button"
          className={`icon-btn${panel === "spaces" ? " active" : ""}`}
          onClick={() => setPanel("spaces")}
          aria-label="Sessions"
          title="Sessions"
        >
          <ChatsCircleIcon size={21} />
        </button>
        <button
          type="button"
          className={`icon-btn${panel === "connections" ? " active" : ""}`}
          onClick={() => setPanel("connections")}
          aria-label="Connexions"
          title="Connexions"
        >
          <PlugsConnectedIcon size={21} />
        </button>
        <span className="grow" />
        {privateMode && (
          <button type="button" className="icon-btn" onClick={signOut} aria-label="Se déconnecter" title="Se déconnecter">
            <SignOutIcon size={20} />
          </button>
        )}
      </nav>

      {panel === "connections" ? (
        <aside className="panel panel-list span-2" aria-label="Connexions">
          <ConnectionsPanel canChangeCode={canChangeCode} onProvidersChange={updateProviders} startWithForm={firstConnection} />
        </aside>
      ) : (
        <>
          <aside className="panel panel-list" aria-label="Sessions">
            <div className="panel-head">
              <h2>Sessions</h2>
              <button type="button" className="btn btn-brand" onClick={() => setDialog("new")}>
                <PlusIcon size={16} weight="bold" /> Nouvelle
              </button>
            </div>
            {demoBanner}
            {noticeBar}
            <SpaceList spaces={spaces} providers={providers} activeId={spaceId} onSelect={selectSpace} onNew={() => setDialog("new")} />
          </aside>

          <aside className="panel panel-conversations" aria-label="Conversations">
            <div className="panel-head">
              <h2>Conversations</h2>
              {space && (
                <button type="button" className="btn" onClick={testMyself} title="Discuter vous-même avec l'assistant">
                  <UserIcon size={16} /> Tester
                </button>
              )}
            </div>
            {space ? conversationsBlock : <div className="empty-list">Choisissez ou créez une session.</div>}
          </aside>
        </>
      )}

      <main className="canvas">
        <div className="segmented" role="group" aria-label="Aperçu">
          <button type="button" aria-pressed={device === "desktop"} onClick={() => setDeviceMode("desktop")} title="Bureau">
            <DesktopIcon size={18} />
            <span className="sr-only">Bureau</span>
          </button>
          <button type="button" aria-pressed={device === "phone"} onClick={() => setDeviceMode("phone")} title="Téléphone">
            <DeviceMobileIcon size={18} />
            <span className="sr-only">Téléphone</span>
          </button>
        </div>
        <div className={`device ${device}`}>
          {showChat ? (
            chatScreen(false)
          ) : (
            <div className="chat-empty" style={{ height: "100%" }}>
              {space ? (
                <div>
                  <Avatar name={space.assistantName} size={56} color="var(--brand)" />
                  <h3>{space.assistantName}</h3>
                  <p>
                    {conversations.length
                      ? "Choisissez une conversation pour la relire, ou testez vous-même."
                      : "Partagez le QR code pour que d'autres personnes testent, ou essayez vous-même."}
                  </p>
                  <div className="chips">
                    <button type="button" className="btn btn-brand" onClick={() => setDialog("share")}>
                      <QrCodeIcon size={16} /> Afficher le QR code
                    </button>
                    <button type="button" className="btn" onClick={testMyself}>
                      <UserIcon size={16} /> Tester moi-même
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <h3>Créez votre première session</h3>
                  <p>Une session relie un assistant à un QR code. Chaque testeur y a ses propres conversations.</p>
                  <button type="button" className="btn btn-brand" onClick={() => setDialog("new")}>
                    <PlusIcon size={16} weight="bold" /> Nouvelle session
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </main>

      {dialogs}
    </div>
  );
}
