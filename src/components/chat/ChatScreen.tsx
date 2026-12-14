"use client";

import {
  ArrowClockwiseIcon,
  ArrowLeftIcon,
  ArrowUpIcon,
  ChecksIcon,
  CopyIcon,
  CheckIcon,
  SlidersHorizontalIcon,
  StopIcon,
  WarningCircleIcon,
} from "@phosphor-icons/react";
import { Fragment, useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { formatDay, formatTime, sameDay } from "@/lib/client/format";
import type { PublicMessage } from "@/lib/spaces/types";
import { Markdown } from "./Markdown";

export interface UiMessage extends PublicMessage {
  /** Reply still streaming. */
  pending?: boolean;
  /** The request failed before reaching the server: resend instead of regenerate. */
  unsent?: boolean;
}

interface ChatScreenProps {
  /** Assistant name shown in the header. */
  name: string;
  /** Line under the name (model for the owner, session name for testers). */
  status: string;
  /** First assistant message shown to testers (never sent to the model). */
  welcome?: string;
  /** Reading someone else's conversation: no composer, no actions. */
  readOnly?: string;
  /** Show which model wrote each reply. */
  showModels?: boolean;
  /** Prompt ideas shown in an empty conversation. */
  suggestions?: string[];
  messages: UiMessage[];
  streaming: boolean;
  loading?: boolean;
  maxInputChars: number;
  onSend: (text: string) => void;
  onStop: () => void;
  onRegenerate: () => void;
  onRetry: (messageId: string) => void;
  onBack?: () => void;
  onOpenSettings?: () => void;
}


/** A messenger-style conversation: header, bubbles, composer. */
export function ChatScreen(props: ChatScreenProps) {
  const { name, status, messages, streaming, loading, maxInputChars, readOnly, welcome } = props;
  const suggestions = props.suggestions ?? [];
  const [input, setInput] = useState("");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const stick = useRef(true);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Follow new content unless the reader scrolled up.
  useEffect(() => {
    const el = scrollRef.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  const submit = (text: string) => {
    const value = text.trim();
    if (!value || streaming || value.length > maxInputChars) return;
    stick.current = true;
    props.onSend(value);
    setInput("");
    requestAnimationFrame(() => resize(textareaRef.current));
  };

  const copy = async (message: UiMessage) => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopiedId(message.id);
      setTimeout(() => setCopiedId(null), 1400);
    } catch {
      // clipboard not available
    }
  };

  const lastReply = [...messages].reverse().find((m) => m.role === "assistant");
  const tooLong = input.length > maxInputChars;

  return (
    <section className="chat" aria-label={`Conversation avec ${name}`}>
      <header className="chat-header">
        {props.onBack && (
          <button type="button" className="icon-btn" onClick={props.onBack} aria-label="Retour">
            <ArrowLeftIcon size={20} />
          </button>
        )}
        <div className="chat-who">
          <Avatar name={name} size={38} color="var(--brand)" />
          <div className="chat-who-text">
            <div className="chat-name">{name}</div>
            <div className={`chat-status${streaming ? " typing" : ""}`}>
              {streaming ? (
                "écrit…"
              ) : (
                <>
                  <span className="dot" /> {status}
                </>
              )}
            </div>
          </div>
        </div>
        {props.onOpenSettings && (
          <button type="button" className="icon-btn" onClick={props.onOpenSettings} aria-label="Réglages de la session">
            <SlidersHorizontalIcon size={20} />
          </button>
        )}
      </header>

      <div
        className="messages"
        ref={scrollRef}
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80;
        }}
      >
        {loading ? null : messages.length === 0 && !welcome ? (
          <div className="chat-empty" style={{ height: "100%" }}>
            <div>
              <Avatar name={name} size={56} color="var(--brand)" />
              <h3>{name}</h3>
              <p>
                {readOnly
                  ? "Cette conversation est vide."
                  : "Envoyez un premier message : la conversation sera enregistrée et visible dans la session."}
              </p>
              <div className="chips">
                {(readOnly ? [] : suggestions).map((s) => (
                  <button key={s} type="button" className="chip" onClick={() => submit(s)}>
                    {s}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div className="messages-inner" aria-live="polite">
            {welcome && (
              <div className="bubble in">
                <Markdown text={welcome} />
              </div>
            )}
            {welcome && messages.length === 0 && !readOnly && suggestions.length > 0 && (
              <div className="chips" style={{ alignItems: "flex-start" }}>
                {suggestions.map((s) => (
                  <button key={s} type="button" className="chip" onClick={() => submit(s)}>
                    {s}
                  </button>
                ))}
              </div>
            )}
            {messages.map((m, i) => (
              <Fragment key={m.id}>
                {(i === 0 || !sameDay(messages[i - 1].createdAt, m.createdAt)) && (
                  <span className="day">{formatDay(m.createdAt)}</span>
                )}

                {m.role === "user" ? (
                  <div className="bubble out">
                    {m.content}
                    <div className="bubble-foot">
                      {formatTime(m.createdAt)}
                      <ChecksIcon size={14} weight="bold" aria-label="Envoyé" />
                    </div>
                  </div>
                ) : (
                  <>
                    {m.waiting && !m.content && (
                      <div className="bubble in waiting" role="status">
                        <span className="typing-dots" aria-hidden="true">
                          <span />
                          <span />
                          <span />
                        </span>
                        <span className="waiting-note">{m.waiting.note || "Réponse en attente, elle s'affichera ici dès qu'elle est envoyée."}</span>
                      </div>
                    )}

                    {(m.content || (m.pending && !m.waiting)) && (
                      <div className="bubble in">
                        {m.content ? (
                          <Markdown text={m.content} />
                        ) : (
                          <span className="typing-dots" aria-label="Réponse en cours">
                            <span />
                            <span />
                            <span />
                          </span>
                        )}
                        {!m.pending && (
                          <div className="bubble-foot">
                            {m.stopped && "interrompu · "}
                            {formatTime(m.createdAt)}
                          </div>
                        )}
                      </div>
                    )}

                    {m.error && (
                      <div className="bubble-error" role="alert">
                        <WarningCircleIcon size={18} />
                        <span style={{ flex: 1 }}>{m.error}</span>
                        {!readOnly && (
                          <button
                            type="button"
                            className="btn"
                            style={{ height: 30 }}
                            onClick={() => props.onRetry(m.id)}
                            disabled={streaming}
                          >
                            Réessayer
                          </button>
                        )}
                      </div>
                    )}

                    {!m.pending && !m.error && !m.waiting && m.content && (
                      <div className="bubble-actions">
                        <button type="button" className="icon-btn" onClick={() => copy(m)} aria-label="Copier la réponse">
                          {copiedId === m.id ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                        </button>
                        {m.id === lastReply?.id && !readOnly && (
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={props.onRegenerate}
                            disabled={streaming}
                            aria-label="Régénérer la réponse"
                          >
                            <ArrowClockwiseIcon size={15} />
                          </button>
                        )}
                        {props.showModels && m.model && m.model !== "default" && <span>{m.model}</span>}
                      </div>
                    )}
                  </>
                )}
              </Fragment>
            ))}
          </div>
        )}
      </div>

      {readOnly ? (
        <div className="readonly-bar">{readOnly}</div>
      ) : (
      <form
        className="composer"
        onSubmit={(e) => {
          e.preventDefault();
          submit(input);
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
            placeholder="Écrivez votre message…"
            enterKeyHint="send"
            onChange={(e) => {
              setInput(e.target.value);
              resize(e.target);
            }}
            onKeyDown={(e) => {
              // On touch screens Enter adds a line; the send button submits.
              const touch = window.matchMedia("(hover: none)").matches;
              if (e.key === "Enter" && !e.shiftKey && !touch && !e.nativeEvent.isComposing) {
                e.preventDefault();
                submit(input);
              }
            }}
          />
          <div className="composer-tools">
            {props.onOpenSettings && (
              <button type="button" className="icon-btn" onClick={props.onOpenSettings} aria-label="Instructions système">
                <SlidersHorizontalIcon size={19} />
              </button>
            )}
            <button
              type="button"
              className="icon-btn"
              onClick={props.onRegenerate}
              disabled={streaming || !lastReply}
              aria-label="Régénérer la dernière réponse"
              title="Régénérer"
            >
              <ArrowClockwiseIcon size={19} />
            </button>
            <span className="grow" />
            {tooLong && (
              <span className="composer-count">
                {input.length} / {maxInputChars}
              </span>
            )}
            {streaming ? (
              <button type="button" className="send-btn" onClick={props.onStop} aria-label="Arrêter la réponse">
                <StopIcon size={15} weight="fill" />
              </button>
            ) : (
              <button type="submit" className="send-btn" disabled={!input.trim() || tooLong} aria-label="Envoyer">
                <ArrowUpIcon size={17} weight="bold" />
              </button>
            )}
          </div>
        </div>
      </form>
      )}
    </section>
  );
}

function resize(el: HTMLTextAreaElement | null) {
  if (!el) return;
  el.style.height = "auto";
  el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
}
