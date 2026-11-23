import Link from "next/link";
import { Brand } from "@/components/Brand";
import { ArrowRightIcon, LayersIcon, PlugIcon, QrIcon } from "@/components/icons";
import { SharePanel } from "@/components/SharePanel";
import { ThemeToggle } from "@/components/ThemeToggle";
import { accessRequired, settings } from "@/lib/config";
import { getViewer } from "@/lib/security/session";

export const dynamic = "force-dynamic";

const FEATURES = [
  {
    icon: LayersIcon,
    title: "Plusieurs modèles",
    text: "OpenAI, Anthropic ou toute API compatible OpenAI. Changez de modèle en pleine conversation.",
  },
  {
    icon: PlugIcon,
    title: "Vos propres agents",
    text: "Branchez n'importe quel endpoint HTTP : URL, en-têtes et format de réponse configurables.",
  },
  {
    icon: QrIcon,
    title: "Partage en un scan",
    text: "Un QR code avec un lien signé et temporaire. Vos testeurs discutent depuis leur téléphone.",
  },
];

export default async function HomePage() {
  const viewer = await getViewer();

  return (
    <div className="site">
      <header className="site-header">
        <Brand />
        <nav>
          <ThemeToggle />
          <Link href="/chat" className="btn btn-ghost btn-sm">
            Ouvrir le chat
          </Link>
        </nav>
      </header>

      <main>
        <section className="hero">
          <div>
            <span className="eyebrow">
              <span className="dot" /> Espace de test pour chats IA
            </span>
            <h1>
              Parlez à vos modèles.
              <br />
              <em>Partagez en un scan.</em>
            </h1>
            <p className="hero-lead">
              Parley réunit vos LLM et vos API de chat dans une interface claire. Testez une idée, comparez les réponses,
              puis faites essayer votre agent à d&apos;autres personnes avec un simple QR code.
            </p>
            <div className="hero-actions">
              <Link href="/chat" className="btn btn-primary">
                Commencer à discuter <ArrowRightIcon size={18} />
              </Link>
              {accessRequired && !viewer.allowed && (
                <Link href="/access" className="btn btn-ghost">
                  Code d&apos;accès
                </Link>
              )}
            </div>
          </div>

          <SharePanel
            canShare={viewer.canShare}
            privateMode={accessRequired}
            defaultHours={settings.shareDefaultHours}
            maxHours={settings.shareMaxHours}
          />
        </section>

        <section className="features" aria-label="Fonctionnalités">
          {FEATURES.map(({ icon: FeatureIcon, title, text }) => (
            <article key={title} className="card feature">
              <span className="feature-icon">
                <FeatureIcon size={20} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </section>
      </main>

      <footer className="site-footer">Parley · les clés API restent sur le serveur.</footer>
    </div>
  );
}
