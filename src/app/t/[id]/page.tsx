import type { Metadata } from "next";
import { TesterApp } from "@/components/tester/TesterApp";
import { settings } from "@/lib/config";
import { resolveActor } from "@/lib/spaces/actor";
import { listConversations } from "@/lib/spaces/store";
import { canSeeConversation } from "@/lib/spaces/actor";

export const metadata: Metadata = { title: "Test" };
export const dynamic = "force-dynamic";

/** Tester view of one session (the owner can open it too, to see what testers see). */
export default async function TesterPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const resolved = await resolveActor(id);

  if (!resolved) {
    return (
      <main className="access">
        <div className="access-card">
          <div>
            <h1>Accès expiré</h1>
            <p>
              Cette session est fermée, ou votre lien a expiré. Scannez à nouveau le QR code ou demandez-en un nouveau.
            </p>
          </div>
        </div>
      </main>
    );
  }

  const { space, actor } = resolved;
  const conversations = await listConversations(space.id, (c) => canSeeConversation(actor, c) && c.author.sid === actor.sid);

  return (
    <TesterApp
      space={{ id: space.id, name: space.name, assistantName: space.assistantName, welcome: space.welcome }}
      testerName={actor.name}
      initialConversations={conversations}
      maxInputChars={settings.maxInputChars}
    />
  );
}
