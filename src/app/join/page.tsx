import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { Avatar } from "@/components/Avatar";
import { verifyToken } from "@/lib/security/token";
import { testerCookie } from "@/lib/spaces/actor";
import { readSpace } from "@/lib/spaces/store";
import { JoinForm } from "./JoinForm";

export const metadata: Metadata = { title: "Rejoindre" };
export const dynamic = "force-dynamic";

/**
 * Target of the QR code. Checks the signed link, then asks for an optional
 * name and, when the session requires it, the PIN.
 */
export default async function JoinPage({ searchParams }: { searchParams: Promise<{ t?: string }> }) {
  const { t } = await searchParams;
  const invite = await verifyToken(t, "invite");
  const space = invite ? await readSpace(invite.sp) : null;
  const valid = Boolean(invite && space && invite.v === space.access.version);

  // Already joined from this phone: go straight to the chat.
  if (valid && space && space.access.open) {
    const store = await cookies();
    const existing = await verifyToken(store.get(testerCookie(space.id))?.value, "tester");
    if (existing && existing.v === space.access.version) redirect(`/t/${space.id}`);
  }

  return (
    <main className="access">
      <div className="access-card">
        {!valid || !space ? (
          <div>
            <h1>Lien expiré</h1>
            <p>Ce QR code n&apos;est plus valable. Demandez un nouveau lien à la personne qui vous l&apos;a envoyé.</p>
          </div>
        ) : !space.access.open ? (
          <div>
            <h1>{space.name}</h1>
            <p>Cette session est fermée pour le moment. Réessayez plus tard.</p>
          </div>
        ) : (
          <>
            <div className="join-head">
              <Avatar name={space.assistantName} size={52} color="var(--brand)" />
              <div>
                <h1 style={{ margin: 0 }}>{space.assistantName}</h1>
                <p>{space.name}</p>
              </div>
            </div>
            <p>
              Vous êtes invité à tester cet assistant. Vos conversations sont visibles par la personne qui organise le
              test.
            </p>
            <JoinForm token={t!} pinRequired={space.access.pinRequired} />
          </>
        )}
      </div>
    </main>
  );
}
