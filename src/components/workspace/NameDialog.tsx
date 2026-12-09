"use client";

import { useState } from "react";
import { Dialog } from "./Dialog";

/** Asked once to testers who arrive with a QR code, so sessions are easy to review. */
export function NameDialog({ onDone }: { onDone: (name: string) => void }) {
  const [name, setName] = useState("");

  return (
    <Dialog title="Bienvenue" onClose={() => onDone("")} sheet>
      <p>On vous a invité à tester un assistant. Comment vous appelez-vous ? C&apos;est facultatif.</p>
      <form
        style={{ display: "grid", gap: 10 }}
        onSubmit={(e) => {
          e.preventDefault();
          onDone(name.trim());
        }}
      >
        <label htmlFor="tester-name" className="sr-only">
          Votre prénom
        </label>
        <input
          id="tester-name"
          className="field"
          placeholder="Votre prénom"
          maxLength={40}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoComplete="given-name"
          autoFocus
        />
        <button type="submit" className="btn btn-brand btn-lg">
          Commencer
        </button>
      </form>
    </Dialog>
  );
}
