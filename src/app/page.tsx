import Link from "next/link";
import { Brand } from "@/components/Brand";
import { ArrowRightIcon } from "@/components/icons";

export default async function HomePage() {
  return (
    <div className="site">
      <header className="site-header">
        <Brand />
        <nav>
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
            </div>
          </div>

        </section>

      </main>

      <footer className="site-footer">Parley</footer>
    </div>
  );
}
