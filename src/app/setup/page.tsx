import { ChatsCircleIcon, LockKeyIcon, PlugsConnectedIcon } from "@phosphor-icons/react/dist/ssr";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Brand } from "@/components/Brand";
import { getAccessMode } from "@/lib/security/access-mode";
import { SetupForm } from "./SetupForm";

export const metadata: Metadata = { title: "Premier lancement" };
export const dynamic = "force-dynamic";

/** First launch: the owner chooses the access code. */
export default function SetupPage() {
  if (getAccessMode() !== "setup") redirect("/");

  return (
    <main className="access">
      <div className="access-card">
        <Brand />
        <div>
          <h1>Bienvenue sur Parley</h1>
          <p>Deux minutes pour démarrer : choisissez votre code d&apos;accès, puis ajoutez une connexion.</p>
        </div>
        <ul className="steps">
          <li>
            <LockKeyIcon size={18} /> Le code protège l&apos;espace : vous seul gérez les connexions et relisez les sessions.
          </li>
          <li>
            <PlugsConnectedIcon size={18} /> Vous ajoutez ensuite une clé API ou l&apos;URL de votre agent, depuis l&apos;interface.
          </li>
          <li>
            <ChatsCircleIcon size={18} /> Vos testeurs, eux, n&apos;ont besoin que du QR code.
          </li>
        </ul>
        <SetupForm />
      </div>
    </main>
  );
}
