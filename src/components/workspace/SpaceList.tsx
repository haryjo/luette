"use client";

import { LockKeyIcon, PlusIcon } from "@phosphor-icons/react";
import { Avatar } from "@/components/Avatar";
import { formatListDate } from "@/lib/client/format";
import type { PublicProvider } from "@/lib/providers/types";
import type { SpaceSummary } from "@/lib/spaces/types";

interface SpaceListProps {
  spaces: SpaceSummary[];
  providers: PublicProvider[];
  activeId: string | null;
  onSelect: (id: string) => void;
  onNew: () => void;
}

/** Test sessions of the owner, most recently active first. */
export function SpaceList({ spaces, providers, activeId, onSelect, onNew }: SpaceListProps) {
  const label = (id: string) => providers.find((p) => p.id === id)?.label;

  return (
    <div className="sessions">
      {spaces.length === 0 && (
        <div className="empty-list">
          <p style={{ margin: "0 0 12px" }}>
            Une session relie un assistant (une connexion et un modèle) à un QR code que vous partagez.
          </p>
          <button type="button" className="btn btn-brand" onClick={onNew}>
            <PlusIcon size={16} weight="bold" /> Créer une session
          </button>
        </div>
      )}
      {spaces.map((s) => {
        const connection = label(s.providerId);
        return (
          <button
            key={s.id}
            type="button"
            className="session-item"
            aria-current={s.id === activeId}
            onClick={() => onSelect(s.id)}
          >
            <Avatar name={s.assistantName} size={38} color="var(--brand)" />
            <span className="session-body">
              <span className="session-line">
                <span className="session-title">{s.name}</span>
                <span className="session-time">{formatListDate(s.lastActivity)}</span>
              </span>
              <span className="session-preview" style={{ display: "block" }}>
                {connection ? `${connection} · ${s.model}` : "Connexion indisponible"}
              </span>
              <span className="session-meta">
                <span className={`tag ${s.open ? "live" : "warn"}`}>{s.open ? "Ouverte" : "Fermée"}</span>
                {s.pinRequired && (
                  <span className="tag">
                    <LockKeyIcon size={11} /> PIN
                  </span>
                )}
                <span className="tag">
                  {s.testers} testeur{s.testers > 1 ? "s" : ""}
                </span>
                <span className="tag">{s.conversations} conv.</span>
              </span>
            </span>
          </button>
        );
      })}
    </div>
  );
}
