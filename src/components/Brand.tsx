import Link from "next/link";

/** Logo: a speech bubble with two lines, drawn by hand rather than taken from an icon set. */
export function BrandMark({ size = 26 }: { size?: number }) {
  return (
    <span className="brand-mark" style={{ width: size, height: size }}>
      <svg width={size * 0.62} height={size * 0.62} viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path
          d="M3 3.5h10a1.5 1.5 0 0 1 1.5 1.5v5A1.5 1.5 0 0 1 13 11.5H7.2L4 14v-2.5H3A1.5 1.5 0 0 1 1.5 10V5A1.5 1.5 0 0 1 3 3.5Z"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinejoin="round"
        />
        <path d="M5 6.5h6M5 8.8h3.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
      </svg>
    </span>
  );
}

export function Brand({ href = "/", tag }: { href?: string; tag?: string }) {
  return (
    <Link href={href} className="brand" aria-label="Parley, accueil">
      <BrandMark />
      <span>Parley</span>
      {tag && <span className="badge">{tag}</span>}
    </Link>
  );
}
