"use client";

import { ArrowsClockwiseIcon, CheckIcon, CopyIcon, SignOutIcon } from "@phosphor-icons/react";
import { useCallback, useEffect, useState } from "react";
import { api, type Invite } from "@/lib/client/api";
import type { SpaceDetail, SpaceSummary } from "@/lib/spaces/types";
import { Dialog } from "./Dialog";

const DURATIONS = [
  { hours: 1, label: "1 heure" },
  { hours: 24, label: "24 heures" },
  { hours: 72, label: "3 jours" },
  { hours: 168, label: "7 jours" },
  { hours: 720, label: "30 jours" },
];

interface ShareDialogProps {
  space: SpaceDetail;
  defaultHours: number;
  maxHours: number;
  onClose: () => void;
  onChanged: (space: SpaceDetail, summary: SpaceSummary) => void;
}

/** QR code, link and PIN of one test session, with the access controls. */
export function ShareDialog({ space, defaultHours, maxHours, onClose, onChanged }: ShareDialogProps) {
  const durations = DURATIONS.filter((d) => d.hours <= maxHours);
  const [hours, setHours] = useState(
    durations.find((d) => d.hours === defaultHours)?.hours ?? durations.at(-1)?.hours ?? 1,
  );
  const [invite, setInvite] = useState<Invite | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<"link" | "pin" | null>(null);
  const [busy, setBusy] = useState(false);

  const generate = useCallback(async () => {
    setInvite(null);
    setError(null);
    try {
      setInvite(await api.invite(space.id, hours));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Impossible de créer le lien.");
    }
    // The link depends on the access version and the PIN setting.
  }, [space.id, hours, space.access.version, space.access.pinRequired]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // Loading the QR code when the dialog opens or a setting changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void generate();
  }, [generate]);

  const copy = async (what: "link" | "pin", text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(null), 1500);
    } catch {
      // clipboard unavailable (plain http on a phone)
    }
  };

  const update = async (task: () => Promise<{ space: SpaceDetail; summary: SpaceSummary }>) => {
    setBusy(true);
    try {
      const res = await task();
      onChanged(res.space, res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Modification impossible.");
    } finally {
      setBusy(false);
    }
  };

  const revoke = () => {
    if (
      !window.confirm(
        "Tous les QR codes et liens déjà envoyés cesseront de fonctionner et les testeurs seront déconnectés. Un nouveau PIN sera tiré. Continuer ?",
      )
    )
      return;
    void update(() => api.revoke(space.id));
  };

  const expires = invite
    ? new Date(invite.expiresAt).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })
    : null;
  const pin = space.access.pinRequired ? space.access.pin : null;

  return (
    <Dialog title={`Partager « ${space.name} »`} onClose={onClose} sheet wide>
      {!space.access.open && (
        <div className="alert row">
          <span>Session fermée : personne ne peut entrer.</span>
          <button type="button" className="btn btn-sm" onClick={() => update(() => api.updateSpace(space.id, { open: true }))} disabled={busy}>
            Rouvrir
          </button>
        </div>
      )}

      <div className="share-grid">
        {invite ? (
          <div className="qr" role="img" aria-label="QR code de la session" dangerouslySetInnerHTML={{ __html: invite.svg }} />
        ) : (
          <div className="qr">{error ? <p className="alert">{error}</p> : <div className="qr-loading" />}</div>
        )}

        <div className="share-side">
          <p className="muted" style={{ margin: 0 }}>
            Les testeurs scannent le code avec l&apos;appareil photo de leur téléphone
            {pin ? ", puis saisissent le code PIN." : " et arrivent directement dans le chat."}
          </p>

          {pin && (
            <div>
              <span className="label">Code PIN</span>
              <div className="pin-row">
                <span className="pin">
                  {pin.slice(0, 3)} {pin.slice(3)}
                </span>
                <button type="button" className="icon-btn" onClick={() => copy("pin", pin)} aria-label="Copier le PIN">
                  {copied === "pin" ? <CheckIcon size={17} /> : <CopyIcon size={17} />}
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => update(() => api.updateSpace(space.id, { regeneratePin: true }))}
                  disabled={busy}
                  aria-label="Nouveau PIN"
                  title="Nouveau PIN"
                >
                  <ArrowsClockwiseIcon size={17} />
                </button>
              </div>
            </div>
          )}

          <div className="toggle-row compact">
            <span>Code PIN requis</span>
            <label className="switch">
              <input
                type="checkbox"
                checked={space.access.pinRequired}
                disabled={busy}
                onChange={(e) => update(() => api.updateSpace(space.id, { pinRequired: e.target.checked }))}
              />
              <span aria-hidden="true" />
              <span className="sr-only">Code PIN requis</span>
            </label>
          </div>

          <div className="row">
            <label htmlFor="share-hours" className="muted">
              Lien valable
            </label>
            <select
              id="share-hours"
              className="select"
              style={{ width: 140 }}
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
          {expires && <p className="small muted" style={{ margin: 0 }}>Expire le {expires}.</p>}
        </div>
      </div>

      {invite && (
        <div className="link-row">
          <span title={invite.url}>{invite.url}</span>
          <button type="button" className="btn" onClick={() => copy("link", invite.url)}>
            {copied === "link" ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
            {copied === "link" ? "Copié" : "Copier le lien"}
          </button>
        </div>
      )}

      <button type="button" className="btn btn-danger" onClick={revoke} disabled={busy}>
        <SignOutIcon size={16} /> Révoquer tous les liens et déconnecter les testeurs
      </button>
    </Dialog>
  );
}
