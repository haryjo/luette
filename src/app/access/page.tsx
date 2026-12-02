import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Brand } from "@/components/Brand";
import { accessRequired } from "@/lib/config";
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
  if (!accessRequired) redirect("/chat");
  const { next, error } = await searchParams;
  // Only allow local redirects.
  const target = next && next.startsWith("/") && !next.startsWith("//") ? next : "/chat";

  return (
    <main className="center-page">
      <div className="card access-card">
        <Brand />
        <div>
          <h1>Accès privé</h1>
          <p>Scannez le QR code qu&apos;on vous a partagé, ou saisissez le code d&apos;accès.</p>
        </div>
        {error && ERRORS[error] && <p className="alert">{ERRORS[error]}</p>}
        <AccessForm next={target} />
      </div>
    </main>
  );
}
