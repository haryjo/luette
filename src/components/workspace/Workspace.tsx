"use client";

import {
  ArrowLeftIcon,
  ChatCircleDotsIcon,
  ChatsCircleIcon,
  DesktopIcon,
  DeviceMobileIcon,
  GearSixIcon,
  LockKeyIcon,
  PlugsConnectedIcon,
  PlusIcon,
  QrCodeIcon,
  SignOutIcon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useState, useSyncExternalStore, type CSSProperties } from "react";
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
  // Bumped to ask the connections page to open its "add" form.
  const [formRequest, setFormRequest] = useState(0);
  const [view, setView] = useState<MobileView>(needsConnection ? "connections" : "spaces");
  const [back, setBack] = useState(false);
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
    setDevice(load<Device>("luette:device", "phone"));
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

  // ---- navigation (phones: screens slide in, going back fades)
  const go = (next: MobileView, backwards = false) => {
    setBack(backwards);
    setView(next);
  };

  const selectSpace = (id: string) => {
    if (id !== spaceId) {
      setSpace(null);
      setConversations([]);
      openConversation(null);
      setDrafting(false);
      setSpaceId(id);
      setNotice(null);
    }
    go("space");
    setPanel("spaces");
  };

  const selectConversation = (id: string) => {
    setDrafting(false);
    openConversation(id);
    go("chat");
  };

  const testMyself = () => {
    openConversation(null);
    setDrafting(true);
    go("chat");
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
    go("spaces", true);
  };

  const updateProviders = useCallback((next: PublicProvider[]) => setProviders(next), []);

  const signOut = async () => {
    await api.signOut().catch(() => undefined);
    window.location.replace(new URL("/access", window.location.origin).href);
  };

  const setDeviceMode = (mode: Device) => {
    setDevice(mode);
    save("luette:device", mode);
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
        onBack={mobile ? () => go("space", true) : undefined}
      />
    );

  /** Shows the connections; with nothing connected yet, opens the "add" form too. */
  const openConnections = (withForm = !hasReal) => {
    setPanel("connections");
    go("connections");
    if (withForm) setFormRequest((n) => n + 1);
  };

  const hasDemo = providers.some((p) => p.type === "demo");
  const demoBanner = !hasReal && (
    <button type="button" className="banner" onClick={() => openConnections(true)}>
      <PlugsConnectedIcon size={18} />
      <span>
        {hasDemo ? "Seul le modèle démo est disponible." : "Aucun modèle connecté."} <strong>Ajouter une connexion</strong>
      </span>
    </button>
  );

  const noticeBar = notice && (
    <p className="alert" role="status">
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

  const spaceMeta = space && (
    <>
      <span className={`tag${space.access.open ? " live" : " warn"}`}>
        <span className={`status-dot${space.access.open ? " on" : ""}`} style={space.access.open ? undefined : { background: "currentColor" }} />
        {space.access.open ? "Ouverte" : "Fermée"}
      </span>
      {space.access.pinRequired && (
        <span className="tag">
          <LockKeyIcon size={11} /> PIN
        </span>
      )}
      <span>
        {providerLabel} · {space.model}
      </span>
    </>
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

  if (isDesktop === null) return <div className="shell" aria-busy="true" />;

  // ---------------- phones
  if (!isDesktop) {
    return (
      <div className="mobile">
        <div className={`view${back ? " back" : ""}`} key={view}>
          {view === "connections" && (
            <>
              <div className="mobile-head">
                <button type="button" className="icon-btn" onClick={() => go("spaces", true)} aria-label="Retour">
                  <ArrowLeftIcon size={20} />
                </button>
                <span className="spacer" />
                <ThemeToggle />
              </div>
              <ConnectionsPanel canChangeCode={canChangeCode} onProvidersChange={updateProviders} startWithForm={firstConnection} formRequest={formRequest} />
            </>
          )}

          {view === "spaces" && (
            <>
              <div className="mobile-head">
                <Brand />
                <span className="spacer" />
                <button type="button" className="icon-btn" onClick={() => openConnections()} aria-label="Connexions">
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
              <div className="mobile-stack">
                {demoBanner}
                {noticeBar}
              </div>
              <div className="sessions">
                <SpaceList spaces={spaces} activeId={spaceId} onSelect={selectSpace} roomy />
              </div>
            </>
          )}

          {view === "space" && space && (
            <>
              <div className="mobile-head">
                <button type="button" className="icon-btn" onClick={() => go("spaces", true)} aria-label="Retour aux sessions">
                  <ArrowLeftIcon size={20} />
                </button>
                <span className="spacer" />
                <button type="button" className="icon-btn" onClick={() => setDialog("edit")} aria-label="Paramètres">
                  <GearSixIcon size={20} />
                </button>
              </div>
              <div className="mobile-intro">
                <h1>{space.name}</h1>
                <div className="main-meta" style={{ marginBottom: 14 }}>
                  {spaceMeta}
                </div>
                <div className="row" style={{ gap: 8 }}>
                  <button type="button" className="btn btn-brand btn-lg" style={{ flex: 1 }} onClick={() => setDialog("share")}>
                    <QrCodeIcon size={18} /> Partager
                  </button>
                  <button type="button" className="btn btn-lg" style={{ flex: 1 }} onClick={testMyself}>
                    <ChatCircleDotsIcon size={18} /> Tester
                  </button>
                </div>
              </div>
              {conversationsBlock}
            </>
          )}

          {view === "chat" && chatScreen(true)}
        </div>
        {dialogs}
      </div>
    );
  }

  // ---------------- desktop
  return (
    <div className="shell">
      <aside className="sidebar" aria-label="Navigation">
        <div className="sidebar-top">
          <Brand />
        </div>

        <button type="button" className="btn btn-brand btn-block" onClick={() => setDialog("new")}>
          <PlusIcon size={16} weight="bold" /> Nouvelle session
        </button>

        <div className="side-scroll">
          <div className="side-label">Sessions</div>
          <SpaceList spaces={spaces} activeId={panel === "spaces" ? spaceId : null} onSelect={selectSpace} />
        </div>

        <div className="sidebar-bottom">
          {demoBanner}
          <button type="button" className={`side-item${panel === "connections" ? " active" : ""}`} onClick={() => openConnections()}>
            <PlugsConnectedIcon size={19} />
            <span className="side-item-body">
              <span className="side-item-title">Connexions</span>
            </span>
            <span className="side-count">{providers.filter((p) => p.type !== "demo").length}</span>
          </button>
          <div className="side-footer">
            <span className="faint">Luette</span>
            <ThemeToggle />
            {privateMode && (
              <button type="button" className="icon-btn" onClick={signOut} aria-label="Se déconnecter" title="Se déconnecter">
                <SignOutIcon size={19} />
              </button>
            )}
          </div>
        </div>
      </aside>

      {panel === "connections" ? (
        <main className="main" key="connections">
          <ConnectionsPanel canChangeCode={canChangeCode} onProvidersChange={updateProviders} startWithForm={firstConnection} formRequest={formRequest} />
        </main>
      ) : space ? (
        <main className="main" key={space.id}>
          <header className="main-head">
            <Avatar name={space.assistantName} kind="assistant" size={40} />
            <div className="main-title">
              <h1 title={space.name}>{space.name}</h1>
              <div className="main-meta">{spaceMeta}</div>
            </div>
            <div className="main-actions">
              <button type="button" className="icon-btn" onClick={() => setDialog("edit")} aria-label="Paramètres de la session" title="Paramètres">
                <GearSixIcon size={19} />
              </button>
              <button type="button" className="btn" onClick={testMyself}>
                <ChatCircleDotsIcon size={17} /> Tester
              </button>
              <button type="button" className="btn btn-brand" onClick={() => setDialog("share")}>
                <QrCodeIcon size={17} /> Partager
              </button>
            </div>
          </header>

          <div className="split">
            <section className="conv-pane" aria-label="Conversations">
              <div className="pane-head">
                <h2>Conversations</h2>
                <span className="side-count">{conversations.length}</span>
              </div>
              {noticeBar && <div style={{ padding: "0 16px 10px" }}>{noticeBar}</div>}
              {conversationsBlock}
            </section>

            <section className="preview-pane" aria-label="Aperçu">
              <div className="preview-bar">
                <span>{readOnly ? "Lecture d'une conversation" : showChat ? "Vous testez l'assistant" : "Aperçu"}</span>
                <div className="segmented" role="group" aria-label="Taille de l'aperçu">
                  <button type="button" aria-pressed={device === "phone"} onClick={() => setDeviceMode("phone")} title="Téléphone">
                    <DeviceMobileIcon size={16} />
                    <span className="sr-only">Téléphone</span>
                  </button>
                  <button type="button" aria-pressed={device === "desktop"} onClick={() => setDeviceMode("desktop")} title="Bureau">
                    <DesktopIcon size={16} />
                    <span className="sr-only">Bureau</span>
                  </button>
                </div>
              </div>
              <div className={`device ${device}`}>
                {showChat ? (
                  chatScreen(false)
                ) : (
                  <div className="chat-empty" style={{ height: "100%" }}>
                    <div>
                      <Avatar name={space.assistantName} kind="assistant" size={56} />
                      <h3>{space.assistantName}</h3>
                      <p>
                        {conversations.length
                          ? "Choisissez une conversation à gauche pour la relire, ou testez vous-même."
                          : "Partagez le QR code pour faire tester, ou essayez vous-même."}
                      </p>
                      <div className="chips">
                        <button type="button" className="btn btn-brand" onClick={testMyself}>
                          <ChatCircleDotsIcon size={16} /> Commencer un test
                        </button>
                        <button type="button" className="btn btn-ghost" onClick={() => setDialog("share")}>
                          <QrCodeIcon size={16} /> Afficher le QR code
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </div>
        </main>
      ) : (
        <main className="main" key="welcome">
          <div className="welcome">
            <div className="welcome-card">
              <span className="empty-icon">
                <ChatsCircleIcon size={26} />
              </span>
              <h2>Faites tester un assistant en trois étapes</h2>
              <p>Une session relie un assistant à un QR code. Chaque testeur y a ses propres conversations.</p>
              <ol className="welcome-steps stagger">
                <li style={{ "--i": 0 } as CSSProperties}>
                  <span className="step-num">1</span>
                  <span>
                    <strong>Connectez un modèle ou votre API</strong>
                    OpenAI, Anthropic, Ollama ou n&apos;importe quel endpoint.
                  </span>
                </li>
                <li style={{ "--i": 1 } as CSSProperties}>
                  <span className="step-num">2</span>
                  <span>
                    <strong>Créez une session</strong>
                    Un nom, un assistant, des instructions.
                  </span>
                </li>
                <li style={{ "--i": 2 } as CSSProperties}>
                  <span className="step-num">3</span>
                  <span>
                    <strong>Partagez le QR code</strong>
                    Les testeurs discutent depuis leur téléphone, vous lisez tout ici.
                  </span>
                </li>
              </ol>
              <div className="row" style={{ justifyContent: "center" }}>
                {!hasReal && (
                  <button type="button" className="btn" onClick={() => openConnections()}>
                    <PlugsConnectedIcon size={16} /> Ajouter une connexion
                  </button>
                )}
                <button type="button" className="btn btn-brand" onClick={() => setDialog("new")}>
                  <PlusIcon size={16} weight="bold" /> Nouvelle session
                </button>
              </div>
            </div>
          </div>
        </main>
      )}

      {dialogs}
    </div>
  );
}
