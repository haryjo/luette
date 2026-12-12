"use client";

import { BrainIcon, CodeIcon, LockKeyIcon, PlugsConnectedIcon, PlusIcon, SparkleIcon, WarningIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import type { ConnectionView } from "@/lib/connections/types";
import type { PublicProvider } from "@/lib/providers/types";
import { ConnectionDialog } from "./ConnectionDialog";
import { OwnerCodeDialog } from "./OwnerCodeDialog";

const TYPE_LABEL: Record<ConnectionView["type"], string> = {
  openai: "OpenAI",
  "openai-compatible": "Compatible OpenAI",
  anthropic: "Anthropic",
  custom: "API personnalisée",
};

const SOURCE_LABEL: Record<ConnectionView["source"], string> = { ui: "", env: ".env", file: "providers.json" };

function TypeIcon({ type }: { type: ConnectionView["type"] }) {
  if (type === "custom") return <CodeIcon size={18} />;
  if (type === "anthropic") return <SparkleIcon size={18} />;
  return <BrainIcon size={18} />;
}

const host = (url?: string) => {
  try {
    return url ? new URL(url).host : "";
  } catch {
    return url ?? "";
  }
};

interface ConnectionsPanelProps {
  canChangeCode: boolean;
  onProvidersChange: (providers: PublicProvider[]) => void;
  /** Opens the "new connection" form right away (first launch). */
  startWithForm?: boolean;
}

/** List of chat backends, with add / edit / enable. */
export function ConnectionsPanel({ canChangeCode, onProvidersChange, startWithForm }: ConnectionsPanelProps) {
  const [connections, setConnections] = useState<ConnectionView[] | null>(null);
  const [editing, setEditing] = useState<ConnectionView | "new" | null>(startWithForm ? "new" : null);
  const [codeOpen, setCodeOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await api.listConnections();
      setConnections(res.connections);
      onProvidersChange(res.providers);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Chargement impossible.");
    }
  }, [onProvidersChange]);

  useEffect(() => {
    // Loading the list when the panel opens.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, [load]);

  const toggle = async (connection: ConnectionView) => {
    setConnections((list) => list?.map((c) => (c.id === connection.id ? { ...c, enabled: !c.enabled } : c)) ?? null);
    try {
      const res = await api.updateConnection(connection.id, { enabled: !connection.enabled });
      onProvidersChange(res.providers);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Modification impossible.");
      void load();
    }
  };

  return (
    <>
      <div className="panel-head">
        <h2>Connexions</h2>
        <button type="button" className="btn btn-brand" onClick={() => setEditing("new")}>
          <PlusIcon size={16} weight="bold" /> Ajouter
        </button>
      </div>
      <p className="panel-intro">Les modèles et les API avec lesquels on peut discuter. Les clés restent sur le serveur.</p>
      {error && (
        <p className="alert" style={{ margin: "0 16px 10px" }}>
          {error}
        </p>
      )}

      <div className="sessions">
        {connections?.length === 0 && (
          <div className="empty-list">
            <PlugsConnectedIcon size={26} />
            <p style={{ margin: "8px 0 12px" }}>Aucune connexion. Ajoutez une clé OpenAI, Anthropic, ou l&apos;URL de votre agent.</p>
            <button type="button" className="btn btn-brand" onClick={() => setEditing("new")}>
              Ajouter une connexion
            </button>
          </div>
        )}

        {connections?.map((c) => {
          const readOnly = c.source !== "ui";
          return (
            <div key={`${c.source}:${c.id}`} className={`conn-item${c.enabled ? "" : " off"}`}>
              <button
                type="button"
                className="conn-main"
                onClick={() => !readOnly && setEditing(c)}
                disabled={readOnly}
                title={readOnly ? `Défini dans ${SOURCE_LABEL[c.source]} : modifiez ce fichier.` : "Modifier"}
              >
                <span className="conn-icon">
                  <TypeIcon type={c.type} />
                </span>
                <span className="session-body">
                  <span className="session-title" style={{ display: "block" }}>
                    {c.label}
                  </span>
                  <span className="session-preview" style={{ display: "block" }}>
                    {TYPE_LABEL[c.type]} · {host(c.url ?? c.baseUrl) || "api.anthropic.com"}
                  </span>
                  <span className="session-meta">
                    {readOnly && (
                      <span className="tag">
                        <LockKeyIcon size={11} /> {SOURCE_LABEL[c.source]}
                      </span>
                    )}
                    <span className="tag">
                      {Math.max(c.models.length, 1)} modèle{c.models.length > 1 ? "s" : ""}
                    </span>
                    {c.broken && (
                      <span className="tag warn">
                        <WarningIcon size={11} /> clé à ressaisir
                      </span>
                    )}
                  </span>
                </span>
              </button>
              {!readOnly && (
                <label className="switch" title={c.enabled ? "Désactiver" : "Activer"}>
                  <input type="checkbox" checked={c.enabled} onChange={() => toggle(c)} />
                  <span aria-hidden="true" />
                  <span className="sr-only">{c.enabled ? "Désactiver" : "Activer"} {c.label}</span>
                </label>
              )}
            </div>
          );
        })}
      </div>

      {canChangeCode && (
        <div className="panel-foot">
          <button type="button" className="btn btn-block" onClick={() => setCodeOpen(true)}>
            <LockKeyIcon size={16} /> Changer le code d&apos;accès
          </button>
        </div>
      )}

      {editing && (
        <ConnectionDialog
          connection={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
          onSaved={(providers) => {
            onProvidersChange(providers);
            void load();
          }}
        />
      )}
      {codeOpen && <OwnerCodeDialog onClose={() => setCodeOpen(false)} />}
    </>
  );
}
