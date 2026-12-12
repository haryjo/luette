import { ChatsCircleIcon, ClockCountdownIcon, QrCodeIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Brand } from "@/components/Brand";
import { getAccessMode, isPrivate } from "@/lib/security/access-mode";
import { AccessForm } from "./AccessForm";

export const metadata: Metadata = { title: "Accès" };
export const dynamic = "force-dynamic";

const ERRORS: Record<string, string> = {
  link: "Ce lien de partage est invalide ou a expiré. Demandez un nouveau QR code.",
};

export default async function AccessPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const mode = getAccessMode();
  if (mode === "setup") redirect("/setup");
  if (!isPrivate(mode)) redirect("/");
  const { next, error } = await searchParams;
  // Only allow local redirects.
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/";

  return (
    <main className="access">
      <div className="access-card">
        <Brand />
        <div>
          <h1>Un espace pour tester vos chats IA</h1>
          <p>Discutez avec vos modèles et vos agents, partagez-les par QR code, puis relisez chaque session.</p>
        </div>
        <ul className="steps">
          <li>
            <ChatsCircleIcon size={18} /> Ouvrez une session avec le modèle de votre choix.
          </li>
          <li>
            <QrCodeIcon size={18} /> Faites scanner le QR code : vos testeurs discutent depuis leur téléphone.
          </li>
          <li>
            <ClockCountdownIcon size={18} /> Les liens expirent tout seuls, les sessions restent consultables.
          </li>
        </ul>
        {error && ERRORS[error] && <p className="alert">{ERRORS[error]}</p>}
        <AccessForm next={target} />
      </div>
    </main>
  );
}
