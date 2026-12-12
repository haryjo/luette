"use client";

import { useState } from "react";
import { api } from "@/lib/client/api";
import { Dialog } from "./Dialog";

/** Changes the owner code chosen on first launch. */
export function OwnerCodeDialog({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (next !== confirm) return setError("Les deux nouveaux codes ne correspondent pas.");
    setPending(true);
    setError(null);
    try {
      await api.changeCode(current, next);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Modification impossible.");
    } finally {
      setPending(false);
    }
  };

  return (
    <Dialog title="Code d'accès" onClose={onClose} sheet>
      {done ? (
        <>
          <p>Code modifié. Les liens de partage déjà envoyés restent valables jusqu&apos;à leur expiration.</p>
          <button type="button" className="btn btn-brand btn-lg" onClick={onClose}>
            Fermer
          </button>
        </>
      ) : (
        <form className="form" onSubmit={submit}>
          <div className="field-group">
            <label className="label" htmlFor="code-current">
              Code actuel
            </label>
            <input id="code-current" className="field" type="password" autoComplete="current-password" value={current} onChange={(e) => setCurrent(e.target.value)} required />
          </div>
          <div className="field-group">
            <label className="label" htmlFor="code-next">
              Nouveau code (8 caractères minimum)
            </label>
            <input id="code-next" className="field" type="password" autoComplete="new-password" minLength={8} value={next} onChange={(e) => setNext(e.target.value)} required />
          </div>
          <div className="field-group">
            <label className="label" htmlFor="code-confirm">
              Confirmer le nouveau code
            </label>
            <input id="code-confirm" className="field" type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} required />
          </div>
          {error && <p className="alert">{error}</p>}
          <button type="submit" className="btn btn-brand btn-lg" disabled={pending}>
            {pending ? "Enregistrement…" : "Changer le code"}
          </button>
        </form>
      )}
    </Dialog>
  );
}
