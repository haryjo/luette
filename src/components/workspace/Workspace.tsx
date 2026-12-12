"use client";

import {
  ArrowLeftIcon,
  ChatsCircleIcon,
  DesktopIcon,
  DeviceMobileIcon,
  PlugsConnectedIcon,
  PlusIcon,
  QrCodeIcon,
  SignOutIcon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Brand } from "@/components/Brand";
import { ChatScreen, type UiMessage } from "@/components/chat/ChatScreen";
import { ThemeToggle } from "@/components/ThemeToggle";
import { api, ApiError, streamNdjson, type ClientSession } from "@/lib/client/api";
import { load, save } from "@/lib/client/storage";
import type { PublicProvider } from "@/lib/providers/types";
import type { SessionSummary } from "@/lib/sessions/types";
import { ConnectionsPanel } from "./ConnectionsPanel";
import { Dialog } from "./Dialog";
import { NameDialog } from "./NameDialog";
import { SessionList } from "./SessionList";
import { SessionSettings } from "./SessionSettings";
import { ShareDialog } from "./ShareDialog";

export interface WorkspaceProps {
  providers: PublicProvider[];
  initialSessions: SessionSummary[];
  /** Owner (or open mode): sees every session and can share. */
  canShare: boolean;
  isGuest: boolean;
  privateMode: boolean;
  /** Owner who chose the code in the interface: may change it. */
  canChangeCode: boolean;
  /** Owner without any real provider yet: open the connections screen. */
  needsConnection: boolean;
  limits: { maxInputChars: number; maxSystemChars: number; shareDefaultHours: number; shareMaxHours: number };
}

interface Draft {
  providerId: string;
  model: string;
  system: string;
}

type View = "list" | "chat" | "connections";
type Panel = "sessions" | "connections";
type Device = "phone" | "desktop";

const uid = () => Math.random().toString(36).slice(2, 12);
const now = () => new Date().toISOString();

// ---- layout breakpoint (null until mounted, to avoid a hydration mismatch)
const desktopQuery = "(min-width: 960px)";
function subscribeMedia(cb: () => void) {
  const mq = window.matchMedia(desktopQuery);
  mq.addEventListener("change", cb);
  return () => mq.removeEventListener("change", cb);
}
const useIsDesktop = () =>
  useSyncExternalStore<boolean | null>(subscribeMedia, () => window.matchMedia(desktopQuery).matches, () => null);

const readSessionParam = () => new URLSearchParams(window.location.search).get("s");

/**
 * The playground: sessions on the left, the chat in a device preview in the
 * middle, settings on the right. On phones it becomes a list → chat flow.
 */
export function Workspace(props: WorkspaceProps) {
  const { initialSessions, canShare, isGuest, privateMode, canChangeCode, needsConnection, limits } = props;
  const isDesktop = useIsDesktop();
  const [providers, setProviders] = useState(props.providers);
  const [panel, setPanel] = useState<Panel>(needsConnection ? "connections" : "sessions");
  const [firstConnection] = useState(needsConnection);

  const [sessions, setSessions] = useState(initialSessions);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [active, setActive] = useState<ClientSession | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [draft, setDraft] = useState<Draft>({
    providerId: providers[0].id,
    model: providers[0].defaultModel,
    system: "",
  });
  const [view, setView] = useState<View>(needsConnection ? "connections" : "list");
  const [device, setDevice] = useState<Device>("phone");
  const [shareOpen, setShareOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [askName, setAskName] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const testerName = useRef("");

  // ---- restore preferences and the session from the URL
  useEffect(() => {
    const saved = load<Pick<Draft, "providerId" | "model"> | null>("parley:model", null);
    const valid = saved && providers.some((p) => p.id === saved.providerId && p.models.includes(saved.model));
    const tester = load<string | null>("parley:tester", null);
    testerName.current = tester ?? "";
    const id = readSessionParam();
    if (new URLSearchParams(window.location.search).has("welcome")) window.history.replaceState(null, "", "/");
    if (valid) setDraft((d) => ({ ...d, ...saved }));
    setDevice(load<Device>("parley:device", "phone"));
    if (isGuest && tester === null) setAskName(true);
    if (id) {
      setActiveId(id);
      setView("chat");
    }
  }, [providers, isGuest]);

  // ---- load the selected session
  useEffect(() => {
    if (!activeId) return;
    let cancelled = false;
    setLoading(true);
    api
      .getSession(activeId)
      .then(({ session }) => {
        if (cancelled) return;
        setActive(session);
        setMessages(session.messages);
      })
      .catch(() => {
        if (cancelled) return;
        setNotice("Cette session n'existe plus.");
        setActiveId(null);
        setActive(null);
        setMessages([]);
      })
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  // ---- keep the list fresh (testers' sessions appear while you watch)
  const refreshList = useCallback(async () => {
    try {
      setSessions((await api.listSessions()).sessions);
    } catch {
      // offline or signed out: keep what we have
    }
  }, []);

  useEffect(() => {
    const timer = setInterval(() => document.visibilityState === "visible" && void refreshList(), 20_000);
    return () => clearInterval(timer);
  }, [refreshList]);

  // ---- browser back button on phones
  useEffect(() => {
    const onPop = () => {
      const id = readSessionParam();
      abortRef.current?.abort();
      setActiveId(id);
      if (!id) {
        setActive(null);
        setMessages([]);
      }
      setView(id || window.location.hash === "#chat" ? "chat" : "list");
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const pushUrl = (id: string | null, chat: boolean, replace = false) => {
    const url = id ? `/?s=${id}` : chat ? "/#chat" : "/";
    if (replace) window.history.replaceState(null, "", url);
    else window.history.pushState(null, "", url);
  };

  // ---- selection
  const openSession = (id: string) => {
    if (id === activeId) {
      setView("chat");
      return;
    }
    abortRef.current?.abort();
    setMessages([]);
    setActive(null);
    setActiveId(id);
    setView("chat");
    setNotice(null);
    pushUrl(id, true);
  };

  const newSession = () => {
    abortRef.current?.abort();
    setActiveId(null);
    setActive(null);
    setMessages([]);
    setNotice(null);
    setView("chat");
    pushUrl(null, true);
  };

  const backToList = () => {
    abortRef.current?.abort();
    setView("list");
    pushUrl(null, false);
    setActiveId(null);
    setActive(null);
    setMessages([]);
  };

  /** New provider list after a connection change; keeps the draft model valid. */
  const updateProviders = useCallback((next: PublicProvider[]) => {
    setProviders(next);
    setDraft((d) =>
      next.some((p) => p.id === d.providerId && p.models.includes(d.model))
        ? d
        : { ...d, providerId: next[0].id, model: next[0].defaultModel },
    );
  }, []);

  const hasReal = providers.some((p) => p.type !== "demo");

  const upsertSummary = (summary: SessionSummary) =>
    setSessions((list) => [summary, ...list.filter((s) => s.id !== summary.id)]);

  const providerId = active?.providerId ?? draft.providerId;
  const model = active?.model ?? draft.model;
  // A saved session may point to a provider that was removed from the config.
  const provider = providers.find((p) => p.id === providerId);
  const providerName = provider?.label ?? `${providerId} (indisponible)`;

  // ---- messages
  const patch = (id: string, change: (m: UiMessage) => Partial<UiMessage>) =>
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, ...change(m) } : m)));

  /** Streams a reply into the placeholder `replyId`. */
  const stream = async (sessionId: string, body: object, replyId: string) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);
    let saved = true;
    try {
      await streamNdjson(
        `/api/sessions/${sessionId}/messages`,
        body,
        (text) => patch(replyId, (m) => ({ content: m.content + text })),
        controller.signal,
      );
    } catch (error) {
      if (controller.signal.aborted) {
        patch(replyId, () => ({ stopped: true }));
      } else {
        // 502 = the provider failed mid-stream (saved server-side); other codes = refused before saving.
        saved = error instanceof ApiError && error.status === 502;
        const message = error instanceof Error && error.message !== "Failed to fetch" ? error.message : "Connexion perdue.";
        patch(replyId, () => ({ error: message, unsent: !saved }));
      }
    } finally {
      patch(replyId, () => ({ pending: false }));
      setStreaming(false);
      if (abortRef.current === controller) abortRef.current = null;
    }

    // Sync with what the server stored (ids, times, final text).
    if (saved) {
      try {
        const { session } = await api.getSession(sessionId);
        if (readSessionParam() === sessionId || !readSessionParam()) {
          setActive(session);
          setMessages(session.messages);
        }
      } catch {
        // keep the local version
      }
    }
    void refreshList();
  };

  const send = async (text: string) => {
    if (streaming) return;
    const user: UiMessage = { id: uid(), role: "user", content: text, createdAt: now() };
    const reply: UiMessage = { id: uid(), role: "assistant", content: "", createdAt: now(), pending: true, model };
    setMessages((list) => [...list, user, reply]);

    let session = active;
    if (!session) {
      try {
        const created = await api.createSession({
          providerId: draft.providerId,
          model: draft.model,
          system: draft.system,
          testerName: testerName.current || undefined,
        });
        session = created.session;
        setActive(session);
        upsertSummary(created.summary);
        // Set the id last so the loader effect does not wipe the optimistic messages.
        pushUrl(session.id, true, true);
      } catch (error) {
        patch(reply.id, () => ({
          pending: false,
          unsent: true,
          error: error instanceof Error ? error.message : "Impossible d'ouvrir la session.",
        }));
        return;
      }
    }
    await stream(session.id, { content: text }, reply.id);
    if (!activeId) setActiveId(session.id);
  };

  const regenerate = () => {
    if (!active || streaming) return;
    const reply: UiMessage = { id: uid(), role: "assistant", content: "", createdAt: now(), pending: true, model };
    setMessages((list) => {
      const copy = [...list];
      while (copy.at(-1)?.role === "assistant") copy.pop();
      return [...copy, reply];
    });
    void stream(active.id, { regenerate: true }, reply.id);
  };

  const retry = (replyId: string) => {
    const index = messages.findIndex((m) => m.id === replyId);
    const failed = messages[index];
    if (!failed?.unsent) return regenerate();
    // Never reached the server: resend the question.
    const question = messages[index - 1];
    setMessages((list) => list.filter((m) => m.id !== replyId && m.id !== question?.id));
    if (question?.role === "user") void send(question.content);
  };

  const stop = () => abortRef.current?.abort();

  // ---- settings
  const changeModel = async (pid: string, m: string) => {
    save("parley:model", { providerId: pid, model: m });
    setDraft((d) => ({ ...d, providerId: pid, model: m }));
    if (!active) return;
    try {
      const { session, summary } = await api.updateSession(active.id, { providerId: pid, model: m });
      setActive((a) => (a ? { ...a, providerId: session.providerId, model: session.model } : a));
      upsertSummary(summary);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Modèle non enregistré.");
    }
  };

  const changeSystem = async (system: string) => {
    setDraft((d) => ({ ...d, system }));
    if (!active) return;
    try {
      const { session } = await api.updateSession(active.id, { system });
      setActive((a) => (a ? { ...a, system: session.system } : a));
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Instructions non enregistrées.");
    }
  };

  const rename = async (title: string) => {
    if (!active) return;
    try {
      const { session, summary } = await api.updateSession(active.id, { title });
      setActive((a) => (a ? { ...a, title: session.title } : a));
      upsertSummary(summary);
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Nom non enregistré.");
    }
  };

  const remove = async () => {
    if (!active || !window.confirm("Supprimer cette session ? Cette action est définitive.")) return;
    try {
      await api.deleteSession(active.id);
      setSessions((list) => list.filter((s) => s.id !== active.id));
      setSettingsOpen(false);
      if (isDesktop) newSession();
      else backToList();
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "Suppression impossible.");
    }
  };

  const signOut = async () => {
    await api.signOut().catch(() => undefined);
    window.location.replace(new URL("/access", window.location.origin).href);
  };

  const setDeviceMode = (mode: Device) => {
    setDevice(mode);
    save("parley:device", mode);
  };

  // ---- pieces shared by both layouts
  const settings = (
    <SessionSettings
      key={active ? `${active.id}:${active.title}` : "draft"}
      providers={providers}
      providerId={providerId}
      model={model}
      system={active?.system ?? draft.system}
      maxSystemChars={limits.maxSystemChars}
      session={active}
      disabled={streaming}
      onModelChange={changeModel}
      onSystemChange={changeSystem}
      onRename={rename}
      onDelete={remove}
    />
  );

  const chat = (mobile: boolean) => (
    <ChatScreen
      key={activeId ?? "draft"}
      name={providerName}
      model={model}
      messages={messages}
      streaming={streaming}
      loading={loading && messages.length === 0}
      maxInputChars={limits.maxInputChars}
      onSend={send}
      onStop={stop}
      onRegenerate={regenerate}
      onRetry={retry}
      onBack={mobile ? backToList : undefined}
      onOpenSettings={mobile ? () => setSettingsOpen(true) : undefined}
    />
  );

  const dialogs = (
    <>
      {shareOpen && (
        <ShareDialog
          privateMode={privateMode}
          defaultHours={limits.shareDefaultHours}
          maxHours={limits.shareMaxHours}
          onClose={() => setShareOpen(false)}
        />
      )}
      {askName && (
        <NameDialog
          onDone={(name) => {
            testerName.current = name;
            save("parley:tester", name);
            setAskName(false);
          }}
        />
      )}
    </>
  );

  const connectionsPanel = (
    <ConnectionsPanel
      canChangeCode={canChangeCode}
      onProvidersChange={updateProviders}
      startWithForm={firstConnection}
    />
  );

  const demoBanner = canShare && !hasReal && (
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
        Vous discutez avec le modèle démo. <strong>Ajouter une connexion</strong>
      </span>
    </button>
  );

  const noticeBar = notice && (
    <p className="alert" role="status" style={{ margin: "0 16px 10px" }}>
      {notice}
    </p>
  );

  if (isDesktop === null) return <div className="app" aria-busy="true" />;

  // ---------------- phones: list → chat
  if (!isDesktop) {
    return (
      <div className="mobile">
        {view === "connections" ? (
          <>
            <div className="mobile-head">
              <button type="button" className="icon-btn" onClick={() => setView("list")} aria-label="Retour aux sessions">
                <ArrowLeftIcon size={20} />
              </button>
              <span className="spacer" />
              <ThemeToggle />
            </div>
            {connectionsPanel}
          </>
        ) : view === "list" ? (
          <>
            <div className="mobile-head">
              <Brand />
              <span className="spacer" />
              {canShare && (
                <button type="button" className="icon-btn" onClick={() => setView("connections")} aria-label="Connexions">
                  <PlugsConnectedIcon size={20} />
                </button>
              )}
              {canShare && (
                <button type="button" className="icon-btn" onClick={() => setShareOpen(true)} aria-label="Partager par QR code">
                  <QrCodeIcon size={20} />
                </button>
              )}
              <ThemeToggle />
              {privateMode && (
                <button type="button" className="icon-btn" onClick={signOut} aria-label="Se déconnecter">
                  <SignOutIcon size={19} />
                </button>
              )}
            </div>
            <div className="mobile-intro">
              <h1>Sessions</h1>
              <p>{canShare ? "Testez vos chats et relisez les sessions de vos testeurs." : "Vos conversations de test."}</p>
              <button type="button" className="btn btn-brand btn-lg btn-block" onClick={newSession}>
                <PlusIcon size={18} weight="bold" /> Nouvelle session
              </button>
            </div>
            {demoBanner}
            {noticeBar}
            <SessionList
              sessions={sessions}
              providers={providers}
              activeId={activeId}
              showTester={canShare}
              onSelect={openSession}
            />
          </>
        ) : (
          chat(true)
        )}
        {settingsOpen && (
          <Dialog title="Réglages de la session" onClose={() => setSettingsOpen(false)} sheet>
            <div style={{ margin: "-14px -18px -18px" }}>{settings}</div>
          </Dialog>
        )}
        {dialogs}
      </div>
    );
  }

  // ---------------- desktop: rail | sessions | preview | settings
  return (
    <div className="app">
      <header className="topbar">
        <Brand tag="Playground" />
        <span className="spacer" />
        <div className="topbar-title" title={active?.title}>
          {active?.title || "Nouvelle session"}
        </div>
        <span className="spacer" />
        {canShare && (
          <button type="button" className="btn" onClick={() => setShareOpen(true)}>
            <QrCodeIcon size={17} /> Partager
          </button>
        )}
        <ThemeToggle />
      </header>

      <nav className="rail" aria-label="Navigation">
        <button
          type="button"
          className={`icon-btn${panel === "sessions" ? " active" : ""}`}
          onClick={() => setPanel("sessions")}
          aria-label="Sessions"
          title="Sessions"
        >
          <ChatsCircleIcon size={21} />
        </button>
        {canShare && (
          <button
            type="button"
            className={`icon-btn${panel === "connections" ? " active" : ""}`}
            onClick={() => setPanel("connections")}
            aria-label="Connexions"
            title="Connexions"
          >
            <PlugsConnectedIcon size={21} />
          </button>
        )}
        {canShare && (
          <button type="button" className="icon-btn" onClick={() => setShareOpen(true)} aria-label="Partager" title="Partager">
            <QrCodeIcon size={21} />
          </button>
        )}
        <span className="grow" />
        {privateMode && (
          <button type="button" className="icon-btn" onClick={signOut} aria-label="Se déconnecter" title="Se déconnecter">
            <SignOutIcon size={20} />
          </button>
        )}
      </nav>

      <aside className="panel panel-list" aria-label={panel === "sessions" ? "Sessions" : "Connexions"}>
        {panel === "connections" ? (
          connectionsPanel
        ) : (
          <>
            <div className="panel-head">
              <h2>Sessions</h2>
              <button type="button" className="btn btn-brand" onClick={newSession}>
                <PlusIcon size={16} weight="bold" /> Nouvelle
              </button>
            </div>
            {demoBanner}
            {noticeBar}
            <SessionList
              sessions={sessions}
              providers={providers}
              activeId={activeId}
              showTester={canShare}
              onSelect={openSession}
            />
          </>
        )}
      </aside>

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
        <div className={`device ${device}`}>{chat(false)}</div>
      </main>

      <aside className="panel panel-inspector" aria-label="Réglages">
        <div className="panel-head">
          <h2>Réglages</h2>
        </div>
        {settings}
      </aside>

      {dialogs}
    </div>
  );
}
