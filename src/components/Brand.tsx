import Link from "next/link";

/**
 * Logo: an arch (the palate) and the drop hanging from it, the uvula,
 * "luette" in French, the small part of the throat that helps us speak.
 */
export function BrandMark({ size = 28 }: { size?: number }) {
  return (
    <svg className="brand-mark" width={size} height={size} viewBox="0 0 32 32" aria-hidden="true">
      <defs>
        <linearGradient id="luette-mark" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#FF9A4D" />
          <stop offset="1" stopColor="#FF5A1F" />
        </linearGradient>
      </defs>
      <rect width="32" height="32" rx="9" fill="url(#luette-mark)" />
      <path d="M8.5 23v-8a7.5 7.5 0 0 1 15 0v8" fill="none" stroke="#1B0E05" strokeWidth="2.6" strokeLinecap="round" />
      <path d="M16 8.4c0 3 2.3 4.1 2.3 6.9a2.3 2.3 0 0 1-4.6 0c0-2.8 2.3-3.9 2.3-6.9Z" fill="#1B0E05" />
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
