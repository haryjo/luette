"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { ArrowRightIcon } from "@/components/icons";

export function AccessForm({ next }: { next: string }) {
  const router = useRouter();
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
      router.replace(next);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur réseau.");
      setPending(false);
    }
  };

  return (
    <form onSubmit={submit} style={{ display: "grid", gap: 12 }}>
      <label htmlFor="code" className="sr-only">
        Code d&apos;accès
      </label>
      <input
        id="code"
        className="field"
        type="password"
        autoComplete="current-password"
        placeholder="Code d'accès"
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
      <button type="submit" className="btn btn-primary" disabled={pending || !code.trim()}>
        {pending ? "Vérification…" : "Entrer"} {!pending && <ArrowRightIcon size={18} />}
      </button>
    </form>
  );
}
