"use client";

import {
  BrainIcon,
  CodeIcon,
  LockKeyIcon,
  PencilSimpleIcon,
  PlugsConnectedIcon,
  PlusIcon,
  WarningIcon,
} from "@phosphor-icons/react";
import { useCallback, useEffect, useState, type CSSProperties } from "react";
import { api } from "@/lib/client/api";
import type { ConnectionView } from "@/lib/connections/types";
import type { PublicProvider } from "@/lib/providers/types";
import { Logo } from "@/components/Logo";
import { ConnectionDialog, connectionLogo } from "./ConnectionDialog";
import { OwnerCodeDialog } from "./OwnerCodeDialog";

const TYPE_LABEL: Record<ConnectionView["type"], string> = {
  openai: "OpenAI",
  "openai-compatible": "Compatible OpenAI",
  anthropic: "Anthropic",
  custom: "API",
};

const SOURCE_LABEL: Record<ConnectionView["source"], string> = { ui: "", env: ".env", file: "providers.json" };

function ConnectionIcon({ connection }: { connection: ConnectionView }) {
  const logo = connectionLogo(connection);
  if (logo) return <Logo name={logo} size={22} />;
  return <span className="conn-icon">{connection.type === "custom" ? <CodeIcon size={18} /> : <BrainIcon size={18} />}</span>;
}

const typeLabel = (c: ConnectionView) => (c.preset ? "Agent" : TYPE_LABEL[c.type]);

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
  /** Changes each time the parent asks to open the "add" form. */
  formRequest?: number;
}

/** List of chat backends, with add / edit / enable. */
export function ConnectionsPanel({ canChangeCode, onProvidersChange, startWithForm, formRequest = 0 }: ConnectionsPanelProps) {
  const [connections, setConnections] = useState<ConnectionView[] | null>(null);
  const [editing, setEditing] = useState<ConnectionView | "new" | null>(startWithForm || formRequest > 0 ? "new" : null);
  const [seenRequest, setSeenRequest] = useState(formRequest);
  if (formRequest !== seenRequest) {
    // A new request from the parent while the page is already open.
    setSeenRequest(formRequest);
    setEditing("new");
  }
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

  const hasList = connections !== null;

  return (
    <div className="page">
      <div className="page-inner">
        <div className="page-head">
          <div>
            <h1>Connexions</h1>
            <p>Les modèles et les API avec lesquels on peut discuter. Les clés restent chiffrées sur le serveur.</p>
          </div>
          <button type="button" className="btn btn-brand" onClick={() => setEditing("new")}>
            <PlusIcon size={16} weight="bold" /> Ajouter
          </button>
        </div>

        {error && (
          <p className="alert" style={{ marginBottom: 16 }}>
            {error}
          </p>
        )}

        {hasList && (
          <div className="card-grid stagger">
            {connections.map((c, i) => {
              const readOnly = c.source !== "ui";
              return (
                <article
                  key={`${c.source}:${c.id}`}
                  className={`conn-card${c.enabled ? "" : " off"}`}
                  style={{ "--i": i } as CSSProperties}
                >
                  <div className="conn-card-head">
                    <ConnectionIcon connection={c} />
                    <div className="conn-card-title">
                      <strong>{c.label}</strong>
                      <span>{host(c.url ?? c.baseUrl) || "api.anthropic.com"}</span>
                    </div>
                    {!readOnly && (
                      <label className="switch" title={c.enabled ? "Désactiver" : "Activer"}>
                        <input type="checkbox" checked={c.enabled} onChange={() => toggle(c)} />
                        <span aria-hidden="true" />
                        <span className="sr-only">
                          {c.enabled ? "Désactiver" : "Activer"} {c.label}
                        </span>
                      </label>
                    )}
                  </div>
                  <div className="conn-card-foot">
                    <span className="tag">{typeLabel(c)}</span>
                    {c.models.length > 0 && (
                      <span className="tag">
                        {c.models.length} modèle{c.models.length > 1 ? "s" : ""}
                      </span>
                    )}
                    {c.broken && (
                      <span className="tag warn">
                        <WarningIcon size={11} /> clé à ressaisir
                      </span>
                    )}
                    {readOnly ? (
                      <span className="tag" title={`Définie dans ${SOURCE_LABEL[c.source]} : modifiez ce fichier.`}>
                        <LockKeyIcon size={11} /> {SOURCE_LABEL[c.source]}
                      </span>
                    ) : (
                      <button type="button" className="btn btn-sm" onClick={() => setEditing(c)}>
                        <PencilSimpleIcon size={14} /> Modifier
                      </button>
                    )}
                  </div>
                </article>
              );
            })}
            <button
              type="button"
              className="add-card"
              onClick={() => setEditing("new")}
              style={{ "--i": connections.length } as CSSProperties}
            >
              <span>
                <PlugsConnectedIcon size={24} />
                {connections.length ? "Ajouter une connexion" : "Ajoutez votre première connexion"}
                <small className="faint">Un modèle, un agent ou votre propre API</small>
              </span>
            </button>
          </div>
        )}

        {canChangeCode && (
          <div className="page-foot">
            <span>Le code d&apos;accès protège cet espace propriétaire.</span>
            <button type="button" className="btn" onClick={() => setCodeOpen(true)}>
              <LockKeyIcon size={16} /> Changer le code
            </button>
          </div>
        )}
      </div>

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
    </div>
  );
}
