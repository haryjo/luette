"use client";

import { ArrowRightIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { api } from "@/lib/client/api";

export function JoinForm({ token, pinRequired }: { token: string; pinRequired: boolean }) {
  const [name, setName] = useState("");
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setPending(true);
    setError(null);
    try {
      const res = await api.join(token, name.trim(), pin.replace(/\D/g, ""));
      window.location.replace(new URL(res.redirect, window.location.origin).href);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur réseau.");
      setPending(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      {pinRequired && (
        <div className="field-group">
          <label htmlFor="join-pin" className="label">
            Code PIN de la session
          </label>
          <input
            id="join-pin"
            className="field pin-input"
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9 ]*"
            maxLength={7}
            placeholder="000 000"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            autoFocus
            required
          />
        </div>
      )}
      <div className="field-group">
        <label htmlFor="join-name" className="label">
          Votre prénom <span className="faint">(facultatif)</span>
        </label>
        <input
          id="join-name"
          className="field"
          autoComplete="given-name"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus={!pinRequired}
        />
        <p className="hint">Sinon vous apparaîtrez comme « Testeur » suivi d&apos;un numéro.</p>
      </div>
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-brand btn-lg" disabled={pending || (pinRequired && pin.replace(/\D/g, "").length !== 6)}>
        {pending ? "Connexion…" : "Commencer"} {!pending && <ArrowRightIcon size={17} />}
      </button>
    </form>
  );
}
