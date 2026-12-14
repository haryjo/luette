"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useMemo, useState, type CSSProperties } from "react";
import { Avatar } from "@/components/Avatar";
import { formatGroup, formatListDate } from "@/lib/client/format";
import type { ConversationSummary } from "@/lib/spaces/types";

interface ConversationListProps {
  conversations: ConversationSummary[];
  activeId: string | null;
  /** Owner view: grouped by tester. Tester view: one flat list. */
  groupByAuthor: boolean;
  emptyText: string;
  onSelect: (id: string) => void;
}

const authorKey = (c: ConversationSummary) =>
  c.author.kind === "owner" ? "owner" : `t${c.author.number}`;

export function ConversationList({
  conversations,
  activeId,
  groupByAuthor,
  emptyText,
  onSelect,
}: ConversationListProps) {
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? conversations.filter((c) =>
          [c.title, c.preview, c.author.name].some((v) =>
            v.toLowerCase().includes(q),
          ),
        )
      : conversations;
    const map = new Map<
      string,
      { label: string; owner: boolean; items: ConversationSummary[] }
    >();
    for (const c of filtered) {
      const key = groupByAuthor ? authorKey(c) : formatGroup(c.updatedAt);
      const label = groupByAuthor
        ? c.author.kind === "owner"
          ? "Vous"
          : c.author.name
        : key;
      const group = map.get(key) ?? {
        label,
        owner: c.author.kind === "owner",
        items: [],
      };
      group.items.push(c);
      map.set(key, group);
    }
    return [...map.values()];
  }, [conversations, query, groupByAuthor]);

  return (
    <>
      {conversations.length > 3 && (
        <div className="pane-search">
          <div className="search">
            <MagnifyingGlassIcon size={16} />
            <label htmlFor="conv-search" className="sr-only">
              Rechercher
            </label>
            <input
              id="conv-search"
              className="field"
              placeholder={
                groupByAuthor
                  ? "Rechercher un testeur, un message"
                  : "Rechercher"
              }
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        </div>
      )}
      <div className="sessions">
        {conversations.length === 0 && (
          <div className="empty-list">{emptyText}</div>
        )}
        {conversations.length > 0 && groups.length === 0 && (
          <div className="empty-list">Aucun résultat.</div>
        )}
        {groups.map((group, i) => (
          <div
            key={group.label}
            className={`stagger-one${groupByAuthor ? " author-group" : ""}`}
            style={{ "--i": i } as CSSProperties}
          >
            {groupByAuthor ? (
              <div className="author-head">
                <Avatar name={group.label} kind={group.owner ? "owner" : "person"} size={28} />
                <span>{group.label}</span>
                <span className="faint small">
                  {group.items.length} conversation
                  {group.items.length > 1 ? "s" : ""}
                </span>
              </div>
            ) : (
              <div className="session-group">{group.label}</div>
            )}
            {group.items.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`session-item${groupByAuthor ? " nested" : ""}`}
                aria-current={c.id === activeId}
                onClick={() => onSelect(c.id)}
              >
                <span className="session-body">
                  <span className="session-line">
                    <span className="session-title">
                      {c.title || "Nouvelle conversation"}
                    </span>
                    <span className="session-time">
                      {formatListDate(c.updatedAt)}
                    </span>
                  </span>
                  <span
                    className="session-preview"
                    style={{ display: "block" }}
                  >
                    {c.preview || "Pas encore de message"}
                  </span>
                </span>
              </button>
            ))}
          </div>
        ))}
      </div>
    </>
  );
}
