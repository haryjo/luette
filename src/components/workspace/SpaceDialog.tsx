"use client";

import { TrashIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { api, type SpaceInput } from "@/lib/client/api";
import type { PublicProvider } from "@/lib/providers/types";
import type { SpaceDetail, SpaceSummary } from "@/lib/spaces/types";
import { Dialog } from "./Dialog";

interface SpaceDialogProps {
  providers: PublicProvider[];
  /** Session to edit; undefined to create one. */
  space?: SpaceDetail;
  maxSystemChars: number;
  onClose: () => void;
  onSaved: (space: SpaceDetail, summary: SpaceSummary) => void;
  onDeleted?: (id: string) => void;
}

/** Create or edit a test session: assistant, connection, model, instructions, access. */
export function SpaceDialog({ providers, space, maxSystemChars, onClose, onSaved, onDeleted }: SpaceDialogProps) {
  const real = providers.filter((p) => p.type !== "demo");
  const first = (real.length ? real : providers)[0];
  const [form, setForm] = useState<SpaceInput & { open: boolean }>({
    name: space?.name ?? "",
    assistantName: space?.assistantName ?? "",
    welcome: space?.welcome ?? "",
    system: space?.system ?? "",
    providerId: space?.providerId ?? first.id,
    model: space?.model ?? first.defaultModel,
    pinRequired: space?.access.pinRequired ?? true,
    open: space?.access.open ?? true,
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const set = (patch: Partial<typeof form>) => setForm((f) => ({ ...f, ...patch }));

  const valid = providers.some((p) => p.id === form.providerId && p.models.includes(form.model));

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const input: SpaceInput = {
        name: form.name.trim(),
        assistantName: form.assistantName.trim() || form.name.trim(),
        welcome: form.welcome,
        system: form.system,
        providerId: form.providerId,
        model: form.model,
        pinRequired: form.pinRequired,
      };
      const res = space
        ? await api.updateSpace(space.id, { ...input, open: form.open })
        : await api.createSpace(input);
      onSaved(res.space, res.summary);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Enregistrement impossible.");
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!space) return;
    if (!window.confirm(`Supprimer « ${space.name} » et toutes ses conversations ? Action définitive.`)) return;
    setBusy(true);
    try {
      await api.deleteSpace(space.id);
      onDeleted?.(space.id);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Suppression impossible.");
      setBusy(false);
    }
  };

  return (
    <Dialog title={space ? "Paramètres de la session" : "Nouvelle session de test"} onClose={onClose} sheet wide>
      <form className="form" onSubmit={save}>
        <div className="form-row">
          <div className="field-group">
            <label className="label" htmlFor="sp-name">
              Nom de la session
            </label>
            <input
              id="sp-name"
              className="field"
              placeholder="Ex. : SmartDesk, recette client"
              maxLength={80}
              value={form.name}
              onChange={(e) => set({ name: e.target.value })}
              required
              autoFocus={!space}
            />
          </div>
          <div className="field-group">
            <label className="label" htmlFor="sp-assistant">
              Nom de l&apos;assistant
            </label>
            <input
              id="sp-assistant"
              className="field"
              placeholder={form.name || "Ex. : SmartDesk"}
              maxLength={60}
              value={form.assistantName}
              onChange={(e) => set({ assistantName: e.target.value })}
            />
          </div>
        </div>
        <p className="hint" style={{ marginTop: -8 }}>
          Les testeurs voient seulement le nom de l&apos;assistant : ni le modèle, ni la connexion, ni les instructions.
        </p>

        <div className="field-group">
          <label className="label" htmlFor="sp-model">
            Connexion et modèle
          </label>
          <select
            id="sp-model"
            className="select"
            value={`${form.providerId}::${form.model}`}
            onChange={(e) => {
              const [providerId, ...rest] = e.target.value.split("::");
              set({ providerId, model: rest.join("::") });
            }}
          >
            {!valid && (
              <option value={`${form.providerId}::${form.model}`} disabled>
                {form.model} (indisponible)
              </option>
            )}
            {providers.map((p) => (
              <optgroup key={p.id} label={p.label}>
                {p.models.map((m) => (
                  <option key={m} value={`${p.id}::${m}`}>
                    {p.label} · {m}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </div>

        <div className="field-group">
          <label className="label" htmlFor="sp-welcome">
            Message d&apos;accueil <span className="faint">(facultatif)</span>
          </label>
          <textarea
            id="sp-welcome"
            className="textarea"
            rows={2}
            style={{ minHeight: 64 }}
            maxLength={1000}
            placeholder="Ex. : Bonjour ! Je suis l'assistant SAV. Posez-moi une question sur votre commande."
            value={form.welcome}
            onChange={(e) => set({ welcome: e.target.value })}
          />
          <p className="hint">Affiché aux testeurs en premier message, jamais envoyé au modèle.</p>
        </div>

        <div className="field-group">
          <label className="label" htmlFor="sp-system">
            Instructions système <span className="faint">(facultatif)</span>
          </label>
          <textarea
            id="sp-system"
            className="textarea"
            rows={3}
            maxLength={maxSystemChars}
            placeholder="Ex. : Tu es l'assistant d'une boutique. Réponds en français, en trois phrases maximum."
            value={form.system}
            onChange={(e) => set({ system: e.target.value })}
          />
        </div>

        <div className="toggle-row">
          <div>
            <strong>Code PIN requis</strong>
            <p className="hint" style={{ margin: 0 }}>
              Après le scan, les testeurs saisissent un code à 6 chiffres, comme une réunion Zoom.
            </p>
          </div>
          <label className="switch">
            <input type="checkbox" checked={form.pinRequired} onChange={(e) => set({ pinRequired: e.target.checked })} />
            <span aria-hidden="true" />
            <span className="sr-only">Code PIN requis</span>
          </label>
        </div>

        {space && (
          <div className="toggle-row">
            <div>
              <strong>Session ouverte</strong>
              <p className="hint" style={{ margin: 0 }}>
                Fermée, plus personne ne peut entrer ni écrire. Les conversations sont gardées.
              </p>
            </div>
            <label className="switch">
              <input type="checkbox" checked={form.open} onChange={(e) => set({ open: e.target.checked })} />
              <span aria-hidden="true" />
              <span className="sr-only">Session ouverte</span>
            </label>
          </div>
        )}

        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}

        <div className="form-actions">
          {space && (
            <button type="button" className="btn btn-danger" onClick={remove} disabled={busy}>
              <TrashIcon size={16} />
              <span className="hide-sm">Supprimer</span>
            </button>
          )}
          <span className="grow" />
          <button type="button" className="btn" onClick={onClose}>
            Annuler
          </button>
          <button type="submit" className="btn btn-brand" disabled={busy || !form.name.trim()}>
            {busy ? "Enregistrement…" : space ? "Enregistrer" : "Créer la session"}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
