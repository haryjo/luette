"use client";

import { CheckIcon, CopyIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/client/api";
import { Dialog } from "./Dialog";

const DURATIONS = [
  { hours: 1, label: "1 heure" },
  { hours: 24, label: "24 heures" },
  { hours: 72, label: "3 jours" },
  { hours: 168, label: "7 jours" },
];

interface ShareDialogProps {
  privateMode: boolean;
  defaultHours: number;
  maxHours: number;
  onClose: () => void;
}

/** QR code to let other people test from their phone. */
export function ShareDialog({ privateMode, defaultHours, maxHours, onClose }: ShareDialogProps) {
  const durations = DURATIONS.filter((d) => d.hours <= maxHours);
  const [hours, setHours] = useState(
    durations.find((d) => d.hours === defaultHours)?.hours ?? durations.at(-1)?.hours ?? 1,
  );
  const [data, setData] = useState<{ url: string; svg: string; expiresAt: string | null } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const generate = useCallback(async (h: number) => {
    setData(null);
    setError(null);
    try {
      setData(await api.share(h));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de créer le lien.");
    }
  }, []);

  useEffect(() => {
    // Loading the QR code when the dialog opens or the duration changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void generate(hours);
  }, [generate, hours]);

  const copy = async () => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // clipboard unavailable (plain http on a phone): the link stays visible
    }
  };

  const expires = data?.expiresAt
    ? new Date(data.expiresAt).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })
    : null;

  return (
    <Dialog title="Partager le chat" onClose={onClose} sheet>
      <p>
        {privateMode
          ? "Faites scanner ce code : la personne arrive directement dans le chat, sans code d'accès, jusqu'à l'expiration du lien."
          : "Faites scanner ce code pour ouvrir le chat sur un téléphone."}
      </p>

      {/* SVG produced server-side by the qrcode library from our own URL. */}
      {data ? (
        <div className="qr" role="img" aria-label="QR code du lien" dangerouslySetInnerHTML={{ __html: data.svg }} />
      ) : (
        <div className="qr">{error ? <p className="alert">{error}</p> : <div className="qr-loading" />}</div>
      )}

      {data && (
        <div className="link-row">
          <span title={data.url}>{data.url}</span>
          <button type="button" className="btn" onClick={copy}>
            {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
            {copied ? "Copié" : "Copier"}
          </button>
        </div>
      )}

      {privateMode && (
        <div className="row">
          <label htmlFor="share-hours" className="muted">
            Lien valable
          </label>
          <select
            id="share-hours"
            className="select"
            style={{ width: 150 }}
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
          >
            {durations.map((d) => (
              <option key={d.hours} value={d.hours}>
                {d.label}
              </option>
            ))}
          </select>
        </div>
      )}
      {expires && <p className="small">Expire le {expires}.</p>}
    </Dialog>
  );
}
