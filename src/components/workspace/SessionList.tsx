"use client";

import { MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { Avatar } from "@/components/Avatar";
import { formatGroup, formatListDate } from "@/lib/client/format";
import type { PublicProvider } from "@/lib/providers/types";
import type { SessionSummary } from "@/lib/sessions/types";

interface SessionListProps {
  sessions: SessionSummary[];
  providers: PublicProvider[];
  activeId: string | null;
  /** Owners see who ran each session. */
  showTester: boolean;
  onSelect: (id: string) => void;
}

/** Name shown for whoever ran a session. */
export function testerLabel(session: Pick<SessionSummary, "testerName" | "createdBy">): string {
  if (session.testerName) return session.testerName;
  if (session.createdBy === "owner") return "Vous";
  if (session.createdBy === "guest") return "Invité";
  return "Anonyme";
}

export function SessionList({ sessions, providers, activeId, showTester, onSelect }: SessionListProps) {
  const [query, setQuery] = useState("");

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q
      ? sessions.filter((s) =>
          [s.title, s.preview, s.testerName, s.model].some((v) => v.toLowerCase().includes(q)),
        )
      : sessions;
    const map = new Map<string, SessionSummary[]>();
    for (const session of filtered) {
      const group = formatGroup(session.updatedAt);
      map.set(group, [...(map.get(group) ?? []), session]);
    }
    return [...map.entries()];
  }, [sessions, query]);

  const providerLabel = (id: string) => providers.find((p) => p.id === id)?.label ?? id;

  return (
    <>
      {sessions.length > 0 && (
        <div className="search">
          <MagnifyingGlassIcon size={16} />
          <label htmlFor="session-search" className="sr-only">
            Rechercher une session
          </label>
          <input
            id="session-search"
            className="field"
            placeholder="Rechercher"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      )}

      <div className="sessions">
        {sessions.length === 0 && (
          <div className="empty-list">
            Aucune session pour l&apos;instant. Écrivez un premier message pour en ouvrir une.
          </div>
        )}
        {sessions.length > 0 && groups.length === 0 && <div className="empty-list">Aucun résultat.</div>}

        {groups.map(([group, items]) => (
          <div key={group}>
            <div className="session-group">{group}</div>
            {items.map((s) => {
              const who = testerLabel(s);
              return (
                <button
                  key={s.id}
                  type="button"
                  className="session-item"
                  aria-current={s.id === activeId}
                  onClick={() => onSelect(s.id)}
                >
                  <Avatar name={showTester ? who : providerLabel(s.providerId)} size={36} />
                  <span className="session-body">
                    <span className="session-line">
                      <span className="session-title">{s.title || "Session sans titre"}</span>
                      <span className="session-time">{formatListDate(s.updatedAt)}</span>
                    </span>
                    <span className="session-preview" style={{ display: "block" }}>
                      {s.preview || "Pas encore de message"}
                    </span>
                    <span className="session-meta">
                      {showTester && <span className={`tag${s.createdBy === "guest" ? " guest" : ""}`}>{who}</span>}
                      <span className="tag">{s.model}</span>
                      <span className="tag">{s.messageCount} msg</span>
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        ))}
      </div>
    </>
  );
}
