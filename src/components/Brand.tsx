import Link from "next/link";
import { LogoGlyph } from "./icons";

export function Brand({ href = "/", showName = true }: { href?: string; showName?: boolean }) {
  return (
    <Link href={href} className="brand" aria-label="Parley, accueil">
      <span className="brand-mark">
        <LogoGlyph size={17} />
      </span>
      {showName && <span className="brand-name">Parley</span>}
    </Link>
  );
}
