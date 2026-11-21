import Link from "next/link";
import { Brand } from "@/components/Brand";

export default function NotFound() {
  return (
    <main className="center-page">
      <div className="card access-card">
        <Brand />
        <div>
          <h1>Page introuvable</h1>
          <p>Ce lien ne mène nulle part.</p>
        </div>
        <Link href="/" className="btn btn-primary">
          Retour à l&apos;accueil
        </Link>
      </div>
    </main>
  );
}
