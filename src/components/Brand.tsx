import Link from "next/link";

/**
 * Logo: a quarter circle (an open mouth, or a speech bubble with its corner
 * as the tail) and the drop hanging inside it: the uvula, "luette" in French.
 */
export function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <path d="M28 28H6.2A2.2 2.2 0 0 1 4 25.8 23.8 23.8 0 0 1 25.8 4 2.2 2.2 0 0 1 28 6.2Z" fill="#FF6A2B" />
      <path d="M19 12.6c0 3.2 3.3 4.4 3.3 7.2a3.3 3.3 0 0 1-6.6 0c0-2.8 3.3-4 3.3-7.2Z" fill="#1B0E05" />
    </svg>
  );
}

export function Brand({ href = "/", tag }: { href?: string; tag?: string }) {
  return (
    <Link href={href} className="brand" aria-label="Luette, accueil">
      <BrandMark />
      <span className="brand-name">luette</span>
      {tag && <span className="badge">{tag}</span>}
    </Link>
  );
}
