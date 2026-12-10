"use client";

import { ArrowRightIcon } from "@phosphor-icons/react";
import { useState } from "react";

export function AccessForm({ next }: { next: string }) {
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!code.trim()) return;
    setPending(true);
    setError(null);
    try {
      const res = await fetch("/api/access", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error ?? "Code refusé.");
      }
      // Full reload so the server renders the page with the new session cookie.
      window.location.replace(new URL(next, window.location.origin).href);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur réseau.");
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 10 }}>
      <label htmlFor="code" className="label" style={{ marginBottom: 0 }}>
        Code d&apos;accès du propriétaire
      </label>
      <input
        id="code"
        className="field"
        type="password"
        autoComplete="current-password"
        value={code}
        onChange={(e) => setCode(e.target.value)}
        autoFocus
        maxLength={200}
      />
      {error && (
        <p className="alert" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="btn btn-brand btn-lg" disabled={pending || !code.trim()}>
        {pending ? "Vérification…" : "Entrer"} {!pending && <ArrowRightIcon size={17} />}
      </button>
      <p className="small muted" style={{ margin: 0 }}>
        Vous testez pour quelqu&apos;un ? Scannez simplement le QR code qu&apos;il vous a envoyé.
      </p>
    </form>
  );
}
