"use client";

import { LockKeyIcon } from "@phosphor-icons/react";
import type { CSSProperties } from "react";
import { Avatar } from "@/components/Avatar";
import { formatListDate } from "@/lib/client/format";
import type { SpaceSummary } from "@/lib/spaces/types";

interface SpaceListProps {
  spaces: SpaceSummary[];
  activeId: string | null;
  onSelect: (id: string) => void;
  /** Phones: larger rows with the last activity. */
  roomy?: boolean;
}

/** Test sessions of the owner, most recently active first. */
export function SpaceList({ spaces, activeId, onSelect, roomy }: SpaceListProps) {
  if (spaces.length === 0) {
    return <p className="side-empty">Aucune session pour l&apos;instant.</p>;
  }

  return (
    <div className={`side-list stagger${roomy ? " roomy" : ""}`}>
      {spaces.map((s, i) => (
        <button
          key={s.id}
          type="button"
          className="side-item"
          aria-current={roomy ? undefined : s.id === activeId}
          onClick={() => onSelect(s.id)}
          style={{ "--i": i } as CSSProperties}
        >
          <Avatar name={s.assistantName} size={roomy ? 40 : 32} color="var(--brand)" />
          <span className="side-item-body">
            <span className="side-item-title">{s.name}</span>
            <span className="side-item-meta">
              <span className={`status-dot${s.open ? " on" : ""}`} title={s.open ? "Ouverte" : "Fermée"} />
              {s.open ? "" : "Fermée · "}
              {s.testers === 0 ? "Aucun testeur" : `${s.testers} testeur${s.testers > 1 ? "s" : ""}`}
              {s.pinRequired && <LockKeyIcon size={11} aria-label="Code PIN" />}
              {roomy && ` · ${formatListDate(s.lastActivity)}`}
            </span>
          </span>
          {s.conversations > 0 && (
            <span className="side-count" title={`${s.conversations} conversation${s.conversations > 1 ? "s" : ""}`}>
              {s.conversations}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}
