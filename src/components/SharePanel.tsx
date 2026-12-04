"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { CheckIcon, CopyIcon, LockIcon, RefreshIcon } from "./icons";

interface ShareData {
  url: string;
  svg: string;
  expiresAt: string | null;
}

const DURATIONS = [
  { hours: 1, label: "1 heure" },
  { hours: 24, label: "24 heures" },
  { hours: 72, label: "3 jours" },
  { hours: 168, label: "7 jours" },
];

interface SharePanelProps {
  canShare: boolean;
  /** True when the app is protected by an access code (links then expire). */
  privateMode: boolean;
  defaultHours: number;
  maxHours: number;
}

/** QR code card on the home page. Owners can pick how long the link stays valid. */
export function SharePanel({ canShare, privateMode, defaultHours, maxHours }: SharePanelProps) {
  const durations = DURATIONS.filter((d) => d.hours <= maxHours);
  const [hours, setHours] = useState(
    durations.find((d) => d.hours === defaultHours)?.hours ?? durations.at(-1)?.hours ?? 1,
  );
  const [data, setData] = useState<ShareData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const generate = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hours }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "Impossible de créer le lien.");
      setData(json);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur réseau.");
    } finally {
      setLoading(false);
    }
  }, [hours]);

  useEffect(() => {
    // Fetching on mount (and when the duration changes) is the intended effect here.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (canShare) void generate();
  }, [canShare, generate]);

  const copy = async () => {
    if (!data) return;
    try {
      await navigator.clipboard.writeText(data.url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // clipboard unavailable (http on mobile…): the link stays visible
    }
  };

  if (!canShare) {
    return (
      <section className="card share" aria-labelledby="share-title">
        <div className="share-head">
          <div>
            <h2 id="share-title">Partager par QR code</h2>
            <p>Réservé au propriétaire de cet espace.</p>
          </div>
        </div>
        <div className="qr-placeholder">
          <div>
            <LockIcon size={28} />
            <p style={{ margin: "10px 0 16px" }}>Saisissez le code d&apos;accès pour générer un QR code temporaire.</p>
            <Link href="/access?next=/" className="btn btn-ghost btn-sm">
              J&apos;ai un code
            </Link>
          </div>
        </div>
      </section>
    );
  }

  const expires = data?.expiresAt
    ? new Date(data.expiresAt).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })
    : null;

  return (
    <section className="card share" aria-labelledby="share-title">
      <div className="share-head">
        <div>
          <h2 id="share-title">Scanner pour tester</h2>
          <p>{privateMode ? "Lien sécurisé, valable pour une durée limitée." : "Ouvrez le chat depuis un téléphone."}</p>
        </div>
        <button type="button" className="icon-btn" onClick={generate} disabled={loading} aria-label="Régénérer le lien">
          <RefreshIcon size={16} />
        </button>
      </div>

      {data && !loading ? (
        // SVG generated server-side by the qrcode library from our own URL.
        <div className="qr-frame" role="img" aria-label="QR code du lien de partage" dangerouslySetInnerHTML={{ __html: data.svg }} />
      ) : (
        <div className="qr-frame" aria-busy="true">
          {error ? <p className="alert">{error}</p> : <div className="qr-skeleton" />}
        </div>
      )}

      {data && (
        <div className="share-link">
          <span title={data.url}>{data.url}</span>
          <button type="button" className="btn btn-primary btn-sm" onClick={copy}>
            {copied ? <CheckIcon size={16} /> : <CopyIcon size={16} />}
            {copied ? "Copié" : "Copier"}
          </button>
        </div>
      )}

      {privateMode && (
        <div className="share-controls">
          <label htmlFor="share-duration">Validité</label>
          <select
            id="share-duration"
            className="select"
            value={hours}
            onChange={(e) => setHours(Number(e.target.value))}
          >
            {durations.map((d) => (
              <option key={d.hours} value={d.hours}>
                {d.label}
              </option>
            ))}
          </select>
          {expires && <span style={{ width: "100%" }}>Expire le {expires}</span>}
        </div>
      )}
    </section>
  );
}
