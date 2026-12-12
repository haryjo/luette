"use client";

import { ArrowRightIcon } from "@phosphor-icons/react";
import { useState } from "react";

export function SetupForm() {
  const [code, setCode] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (code !== confirm) return setError("Les deux codes ne correspondent pas.");
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/setup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error ?? "Impossible d'enregistrer le code.");
      // Full reload: the page is rendered again with the new session cookie.
      window.location.replace(new URL("/?welcome=1", window.location.origin).href);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur réseau.");
      setPending(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <div className="field-group">
        <label htmlFor="setup-code" className="label">
          Code d&apos;accès (8 caractères minimum)
        </label>
        <input
          id="setup-code"
          className="field"
          type="password"
          autoComplete="new-password"
          minLength={8}
          value={code}
          onChange={(e) => setCode(e.target.value)}
          autoFocus
          required
        />
      </div>
      <div className="field-group">
        <label htmlFor="setup-confirm" className="label">
          Confirmer le code
        </label>
        <input
          id="setup-confirm"
          className="field"
          type="password"
          autoComplete="new-password"
          minLength={8}
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
          required
        />
      </div>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-brand btn-lg" disabled={pending}>
        {pending ? "Enregistrement…" : "Créer mon espace"} {!pending && <ArrowRightIcon size={17} />}
      </button>
    </form>
  );
}
