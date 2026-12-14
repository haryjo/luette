"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { api, ApiError, streamNdjson } from "@/lib/client/api";
import type { ConversationSummary, PublicConversation } from "@/lib/spaces/types";
import type { UiMessage } from "./ChatScreen";

const uid = () => Math.random().toString(36).slice(2, 12);
const now = () => new Date().toISOString();

interface Options {
  spaceId: string | null;
  /** Called when a conversation is created or receives messages (to refresh lists). */
  onSummary?: (summary: ConversationSummary | null) => void;
}

/**
 * State of one conversation in a test session: loading, sending, streaming,
 * regenerating. A null id is a draft: the conversation is created on the
 * first message, so empty conversations are never saved.
 */
export function useConversation({ spaceId, onSummary }: Options) {
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [conversation, setConversation] = useState<PublicConversation | null>(null);
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [streaming, setStreaming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  // Id of the conversation the user is looking at, to ignore late answers.
  const currentRef = useRef<string | null>(null);
  const onSummaryRef = useRef(onSummary);
  useEffect(() => {
    onSummaryRef.current = onSummary;
  }, [onSummary]);

  const load = useCallback(
    async (id: string, quiet = false) => {
      if (!spaceId) return;
      if (!quiet) setLoading(true);
      try {
        const { conversation } = await api.getConversation(spaceId, id);
        if (currentRef.current !== id) return;
        setConversation(conversation);
        setMessages(conversation.messages);
        setError(null);
      } catch (err) {
        if (currentRef.current === id && !quiet) setError(err instanceof Error ? err.message : "Chargement impossible.");
      } finally {
        if (!quiet) setLoading(false);
      }
    },
    [spaceId],
  );

  /** Opens a saved conversation, or a draft with `null`. */
  const open = useCallback(
    (id: string | null) => {
      abortRef.current?.abort();
      currentRef.current = id;
      setConversationId(id);
      setConversation(null);
      setMessages([]);
      setError(null);
      if (id) void load(id);
    },
    [load],
  );

  const patch = (id: string, change: (m: UiMessage) => Partial<UiMessage>) =>
    setMessages((list) => list.map((m) => (m.id === id ? { ...m, ...change(m) } : m)));

  const stream = async (cid: string, body: object, replyId: string) => {
    if (!spaceId) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setStreaming(true);
    let saved = true;
    try {
      await streamNdjson(
        api.messagesUrl(spaceId, cid),
        body,
        (text) => patch(replyId, (m) => ({ content: m.content + text })),
        controller.signal,
        (note) => patch(replyId, () => ({ waiting: { note: note ?? undefined, since: now() } })),
      );
    } catch (err) {
      if (controller.signal.aborted) {
        patch(replyId, () => ({ stopped: true }));
      } else {
        // 502 = the provider failed mid-stream (saved server-side); other codes = refused before saving.
        saved = err instanceof ApiError && err.status === 502;
        const message = err instanceof Error && err.message !== "Failed to fetch" ? err.message : "Connexion perdue.";
        patch(replyId, () => ({ error: message, unsent: !saved }));
      }
    } finally {
      patch(replyId, () => ({ pending: false }));
      setStreaming(false);
      if (abortRef.current === controller) abortRef.current = null;
    }
    if (saved && currentRef.current === cid) {
      // Give the server a moment to save an interrupted reply.
      if (controller.signal.aborted) await new Promise((r) => setTimeout(r, 400));
      await load(cid, true);
    }
    try {
      const { conversation } = await api.getConversation(spaceId, cid);
      const last = conversation.messages.at(-1);
      onSummaryRef.current?.({
        id: conversation.id,
        title: conversation.title,
        author: conversation.author,
        messageCount: conversation.messages.length,
        preview: (last?.content || last?.error || "").replace(/[*_`#>]+/g, "").replace(/\s+/g, " ").trim().slice(0, 140),
        createdAt: conversation.createdAt,
        updatedAt: conversation.updatedAt,
      });
    } catch {
      // list refresh is best effort
    }
  };

  const send = async (text: string) => {
    if (streaming || !spaceId) return;
    const user: UiMessage = { id: uid(), role: "user", content: text, createdAt: now() };
    const reply: UiMessage = { id: uid(), role: "assistant", content: "", createdAt: now(), pending: true };
    setMessages((list) => [...list, user, reply]);

    let cid = conversationId;
    if (!cid) {
      try {
        const created = await api.createConversation(spaceId);
        cid = created.conversation.id;
        currentRef.current = cid;
        setConversationId(cid);
        setConversation(created.conversation);
        onSummaryRef.current?.(created.summary);
      } catch (err) {
        patch(reply.id, () => ({
          pending: false,
          unsent: true,
          error: err instanceof Error ? err.message : "Impossible de démarrer la conversation.",
        }));
        return;
      }
    }
    await stream(cid, { content: text }, reply.id);
  };

  const regenerate = () => {
    if (!conversationId || streaming) return;
    const reply: UiMessage = { id: uid(), role: "assistant", content: "", createdAt: now(), pending: true };
    setMessages((list) => {
      const copy = [...list];
      while (copy.at(-1)?.role === "assistant") copy.pop();
      return [...copy, reply];
    });
    void stream(conversationId, { regenerate: true }, reply.id);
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

  useEffect(() => () => abortRef.current?.abort(), []);

  /** Reloads the open conversation without spinner (live view). */
  const refresh = useCallback(() => {
    if (conversationId && !streaming) void load(conversationId, true);
  }, [conversationId, streaming, load]);

  // A reply validated later by a human: check again every few seconds
  // (each read also asks the API on the server side).
  const awaiting = messages.some((m) => m.waiting);
  useEffect(() => {
    if (!awaiting || streaming) return;
    const timer = setInterval(() => document.visibilityState === "visible" && refresh(), 5_000);
    return () => clearInterval(timer);
  }, [awaiting, streaming, refresh]);

  return {
    conversationId,
    conversation,
    messages,
    loading,
    streaming,
    error,
    open,
    send,
    regenerate,
    retry,
    stop,
    refresh,
  };
}
