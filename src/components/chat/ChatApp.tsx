"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Brand } from "@/components/Brand";
import { ArrowUpIcon, CheckIcon, CopyIcon, PlusIcon, RefreshIcon, SlidersIcon, StopIcon } from "@/components/icons";
import { ThemeToggle } from "@/components/ThemeToggle";
import { streamChat } from "@/lib/client/chat-stream";
import { load, save } from "@/lib/client/storage";
import type { PublicProvider } from "@/lib/providers/types";
import { Markdown } from "./Markdown";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** Provider / model that produced an assistant message. */
  source?: string;
  pending?: boolean;
  stopped?: boolean;
  error?: string;
}

interface Conversation {
  id: string;
  messages: Message[];
  system: string;
}

interface Selection {
  providerId: string;
  model: string;
}

interface ChatAppProps {
  providers: PublicProvider[];
  maxInputChars: number;
  maxHistoryMessages: number;
  maxSystemChars: number;
}

const STORAGE_CONVERSATION = "parley:conversation";
const STORAGE_SELECTION = "parley:selection";

const SUGGESTIONS = [
  "Présente-toi en deux phrases.",
  "Explique-moi ce qu'est un LLM simplement.",
  "Donne-moi 3 idées de questions pour tester un agent.",
];

const uid = () => (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2)).replace(/-/g, "").slice(0, 24);
const newConversation = (): Conversation => ({ id: uid(), messages: [], system: "" });

/**
 * Builds the history sent to the API: drops failed/empty replies, merges
 * consecutive messages of the same role (some APIs require alternation) and
 * keeps the most recent part of the conversation.
 */
function buildHistory(messages: Message[], max: number) {
  const history: { role: "user" | "assistant"; content: string }[] = [];
  for (const message of messages) {
    const content = message.content.trim();
    if (!content || message.error) continue;
    const previous = history[history.length - 1];
    if (previous?.role === message.role) previous.content += `\n\n${content}`;
    else history.push({ role: message.role, content });
  }
  const recent = history.slice(-max);
  while (recent.length && recent[0].role !== "user") recent.shift();
  return recent;
}

function isValidSelection(selection: Selection | null, providers: PublicProvider[]): selection is Selection {
  return Boolean(
    selection && providers.some((p) => p.id === selection.providerId && p.models.includes(selection.model)),
  );
}

export function ChatApp({ providers, maxInputChars, maxHistoryMessages, maxSystemChars }: ChatAppProps) {
  const [conversation, setConversation] = useState<Conversation>(newConversation);
  const [selection, setSelection] = useState<Selection>({
    providerId: providers[0].id,
    model: providers[0].defaultModel,
  });
  const [input, setInput] = useState("");
  const [streaming, setStreaming] = useState(false);
  const [showSystem, setShowSystem] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const restored = useRef(false);

  const { messages, system } = conversation;

  // Restore the last conversation and model choice (client only, after hydration).
  useEffect(() => {
    const saved = load<Conversation | null>(STORAGE_CONVERSATION, null);
    const savedSelection = load<Selection | null>(STORAGE_SELECTION, null);
    /* eslint-disable react-hooks/set-state-in-effect */
    if (saved?.id && Array.isArray(saved.messages)) {
      setConversation({
        ...saved,
        // A reply interrupted by a reload cannot resume.
        messages: saved.messages.map((m) => (m.pending ? { ...m, pending: false, stopped: true } : m)),
      });
    }
    if (isValidSelection(savedSelection, providers)) setSelection(savedSelection);
    /* eslint-enable react-hooks/set-state-in-effect */
    restored.current = true;
  }, [providers]);

  useEffect(() => {
    if (restored.current) save(STORAGE_CONVERSATION, conversation);
  }, [conversation]);

  useEffect(() => {
    if (restored.current) save(STORAGE_SELECTION, selection);
  }, [selection]);

  // Follow the stream, unless the user scrolled up to read.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  useEffect(() => () => abortRef.current?.abort(), []);

  const onScroll = () => {
    const el = scrollRef.current;
    if (el) stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
  };

  const updateMessage = useCallback((id: string, patch: (m: Message) => Partial<Message>) => {
    setConversation((c) => ({
      ...c,
      messages: c.messages.map((m) => (m.id === id ? { ...m, ...patch(m) } : m)),
    }));
  }, []);

  const provider = providers.find((p) => p.id === selection.providerId) ?? providers[0];

  /** Streams an answer into the assistant message `assistantId`. */
  const run = async (history: Message[], assistantId: string) => {
    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);
    stickToBottom.current = true;

    try {
      await streamChat(
        {
          providerId: selection.providerId,
          model: selection.model,
          conversationId: conversation.id,
          system: system.trim() || undefined,
          messages: buildHistory(history, maxHistoryMessages),
        },
        (text) => updateMessage(assistantId, (m) => ({ content: m.content + text })),
        controller.signal,
      );
    } catch (error) {
      if (controller.signal.aborted) {
        updateMessage(assistantId, () => ({ stopped: true }));
      } else {
        const message = error instanceof Error && error.message !== "Failed to fetch" ? error.message : "Connexion perdue.";
        updateMessage(assistantId, () => ({ error: message }));
      }
    } finally {
      updateMessage(assistantId, () => ({ pending: false }));
      abortRef.current = null;
      setStreaming(false);
    }
  };

  const send = (raw: string) => {
    const text = raw.trim();
    if (!text || streaming || text.length > maxInputChars) return;

    const user: Message = { id: uid(), role: "user", content: text };
    const assistant: Message = {
      id: uid(),
      role: "assistant",
      content: "",
      pending: true,
      source: `${provider.label} · ${selection.model}`,
    };
    const history = [...messages, user];
    setConversation((c) => ({ ...c, messages: [...c.messages, user, assistant] }));
    setInput("");
    requestAnimationFrame(() => resize(textareaRef.current));
    void run(history, assistant.id);
  };

  /** Re-asks the question that produced `assistantId` with the current model. */
  const retry = (assistantId: string) => {
    if (streaming) return;
    const index = messages.findIndex((m) => m.id === assistantId);
    if (index < 0) return;
    const source = `${provider.label} · ${selection.model}`;
    updateMessage(assistantId, () => ({ content: "", error: undefined, stopped: false, pending: true, source }));
    void run(messages.slice(0, index), assistantId);
  };

  const stop = () => abortRef.current?.abort();

  const reset = () => {
    stop();
    setConversation((c) => ({ ...newConversation(), system: c.system }));
    setInput("");
    textareaRef.current?.focus();
  };

  const copy = async (message: Message) => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      setTimeout(() => setCopiedId(null), 1500);
    } catch {
      // clipboard not available
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // On touch devices Enter inserts a new line; the send button submits.
    const touch = window.matchMedia("(hover: none)").matches;
    if (event.key === "Enter" && !event.shiftKey && !touch && !event.nativeEvent.isComposing) {
      event.preventDefault();
      send(input);
    }
  };

  const lastAssistantId = [...messages].reverse().find((m) => m.role === "assistant")?.id;
  const tooLong = input.length > maxInputChars;

  return (
    <div className="chat">
      <header className="chat-header">
        <Brand />
        <div className="spacer" />
        <label htmlFor="model" className="sr-only">
          Modèle
        </label>
        <select
          id="model"
          className="select model-select"
          value={`${selection.providerId}::${selection.model}`}
          disabled={streaming}
          onChange={(e) => {
            const [providerId, ...rest] = e.target.value.split("::");
            setSelection({ providerId, model: rest.join("::") });
          }}
        >
          {providers.map((p) => (
            <optgroup key={p.id} label={p.label}>
              {p.models.map((model) => (
                <option key={model} value={`${p.id}::${model}`}>
                  {providers.length > 1 && p.models.length === 1 ? p.label : model}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setShowSystem((v) => !v)}
          aria-pressed={showSystem}
          aria-label="Instructions système"
          title="Instructions système"
        >
          <SlidersIcon size={17} />
        </button>
        <button type="button" className="icon-btn" onClick={reset} aria-label="Nouvelle conversation" title="Nouvelle conversation">
          <PlusIcon />
        </button>
        <ThemeToggle />
      </header>

      {showSystem && (
        <div className="system-panel">
          <div className="system-panel-inner">
            <label htmlFor="system">Instructions système (optionnel)</label>
            <textarea
              id="system"
              value={system}
              placeholder="Ex. : Tu es un assistant concis qui répond en français."
              maxLength={maxSystemChars}
              onChange={(e) => setConversation((c) => ({ ...c, system: e.target.value }))}
            />
          </div>
        </div>
      )}

      <div className="messages" ref={scrollRef} onScroll={onScroll}>
        <div className="messages-inner" aria-live="polite">
          {messages.length === 0 ? (
            <div className="empty">
              <div>
                <h1>Que voulez-vous tester ?</h1>
                <p>
                  Vous discutez avec <strong>{provider.label}</strong> · {selection.model}. Changez de modèle en haut à
                  droite.
                </p>
                <div className="suggestions">
                  {SUGGESTIONS.map((s) => (
                    <button key={s} type="button" className="suggestion" onClick={() => send(s)}>
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          ) : (
            messages.map((m) =>
              m.role === "user" ? (
                <div key={m.id} className="msg msg-user">
                  <div className="msg-body">{m.content}</div>
                </div>
              ) : (
                <div key={m.id} className="msg msg-assistant">
                  <div className="msg-body">
                    {m.content ? (
                      <>
                        <Markdown text={m.content} />
                        {m.pending && <span className="caret" aria-hidden="true" />}
                      </>
                    ) : m.pending ? (
                      <span className="typing" aria-label="Réponse en cours">
                        <span />
                        <span />
                        <span />
                      </span>
                    ) : null}
                  </div>
                  {m.error && (
                    <div className="msg-error" role="alert">
                      <span style={{ flex: 1 }}>{m.error}</span>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => retry(m.id)} disabled={streaming}>
                        <RefreshIcon size={14} /> Réessayer
                      </button>
                    </div>
                  )}
                  {!m.pending && !m.error && (
                    <div className="msg-meta">
                      <span>
                        {m.source}
                        {m.stopped && " · interrompu"}
                      </span>
                      {m.content && (
                        <button type="button" className="icon-btn" onClick={() => copy(m)} aria-label="Copier la réponse">
                          {copiedId === m.id ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                        </button>
                      )}
                      {m.id === lastAssistantId && (
                        <button
                          type="button"
                          className="icon-btn"
                          onClick={() => retry(m.id)}
                          disabled={streaming}
                          aria-label="Régénérer la réponse"
                        >
                          <RefreshIcon size={14} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ),
            )
          )}
        </div>
      </div>

      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          send(input);
        }}
      >
        <div className="composer-box">
          <label htmlFor="prompt" className="sr-only">
            Votre message
          </label>
          <textarea
            id="prompt"
            ref={textareaRef}
            rows={1}
            value={input}
            placeholder="Écrivez un message…"
            onChange={(e) => {
              setInput(e.target.value);
              resize(e.target);
            }}
            onKeyDown={onKeyDown}
            enterKeyHint="send"
            autoFocus
          />
          {streaming ? (
            <button type="button" className="send-btn stop" onClick={stop} aria-label="Arrêter la génération">
              <StopIcon />
            </button>
          ) : (
            <button type="submit" className="send-btn" disabled={!input.trim() || tooLong} aria-label="Envoyer">
              <ArrowUpIcon />
            </button>
          )}
        </div>
        <p className="composer-hint">
          {tooLong ? (
            <span style={{ color: "var(--danger)" }}>
              {input.length} / {maxInputChars} caractères
            </span>
          ) : (
            <>
              <span className="kbd-hint">Entrée pour envoyer, Maj + Entrée pour aller à la ligne · </span>
              Les réponses d&apos;une IA peuvent contenir des erreurs.
            </>
          )}
        </p>
      </form>
    </div>
  );
}

function resize(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
}
