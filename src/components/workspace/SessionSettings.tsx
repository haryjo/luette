"use client";

import { TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { formatDay, formatTime } from "@/lib/client/format";
import type { ClientSession } from "@/lib/client/api";
import type { PublicProvider } from "@/lib/providers/types";
import { testerLabel } from "./SessionList";

interface SessionSettingsProps {
  providers: PublicProvider[];
  providerId: string;
  model: string;
  system: string;
  maxSystemChars: number;
  /** null while the session is a draft (no message sent yet). */
  session: ClientSession | null;
  disabled?: boolean;
  onModelChange: (providerId: string, model: string) => void;
  onSystemChange: (system: string) => void;
  onRename: (title: string) => void;
  onDelete: () => void;
}

/** Model, instructions and details of the current session (inspector or sheet). */
export function SessionSettings(props: SessionSettingsProps) {
  const { providers, providerId, model, session, disabled, maxSystemChars } = props;
  // Local copies, saved on blur so we do not send a request per keystroke.
  // The parent remounts this component (key) when the session changes.
  const [system, setSystem] = useState(props.system);
  const [title, setTitle] = useState(session?.title ?? "");

  return (
    <>
      <div className="panel-section" style={{ borderTop: "none" }}>
        <h3>Modèle</h3>
        <label htmlFor="model" className="sr-only">
          Modèle
        </label>
        <select
          id="model"
          className="select"
          value={`${providerId}::${model}`}
          disabled={disabled}
          onChange={(e) => {
            const [pid, ...rest] = e.target.value.split("::");
            props.onModelChange(pid, rest.join("::"));
          }}
        >
          {!providers.some((p) => p.id === providerId && p.models.includes(model)) && (
            <option value={`${providerId}::${model}`} disabled>
              {model} (indisponible)
            </option>
          )}
          {providers.map((p) => (
            <optgroup key={p.id} label={p.label}>
              {p.models.map((m) => (
                <option key={m} value={`${p.id}::${m}`}>
                  {m}
                </option>
              ))}
            </optgroup>
          ))}
        </select>
        <p className="hint">Vous pouvez changer de modèle en cours de session.</p>
      </div>

      <div className="panel-section">
        <h3>
          <label htmlFor="system">Instructions système</label>
        </h3>
        <textarea
          id="system"
          className="textarea"
          placeholder="Ex. : Tu es l'assistant d'une boutique. Réponds en français, en trois phrases maximum."
          maxLength={maxSystemChars}
          value={system}
          disabled={disabled}
          onChange={(e) => setSystem(e.target.value)}
          onBlur={() => system !== props.system && props.onSystemChange(system)}
        />
        <p className="hint">Envoyées au modèle avant chaque message. Facultatif.</p>
      </div>

      {session && (
        <div className="panel-section">
          <h3>
            <label htmlFor="title">Session</label>
          </h3>
          <input
            id="title"
            className="field"
            placeholder="Nom de la session"
            maxLength={80}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            onBlur={() => title.trim() && title.trim() !== session.title && props.onRename(title.trim())}
            onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
          />
          <dl className="small" style={{ margin: 0, display: "grid", gridTemplateColumns: "auto 1fr", gap: "6px 12px" }}>
            <dt className="muted">Testée par</dt>
            <dd style={{ margin: 0 }}>{testerLabel(session)}</dd>
            <dt className="muted">Ouverte</dt>
            <dd style={{ margin: 0 }}>
              {formatDay(session.createdAt)}, {formatTime(session.createdAt)}
            </dd>
            <dt className="muted">Messages</dt>
            <dd style={{ margin: 0 }}>{session.messages.length}</dd>
          </dl>
          <button type="button" className="btn btn-danger" onClick={props.onDelete} disabled={disabled}>
            <TrashIcon size={16} /> Supprimer la session
          </button>
        </div>
      )}
    </>
  );
}
