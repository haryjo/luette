/**
 * Calm, generated avatars: a soft tint and one simple shape.
 * Assistants get a rounded square with a geometric mark (the logo's quarter
 * circle, a half circle or a dot), people get a circle with a silhouette.
 * The same name always gives the same picture; colors follow the theme.
 */
export type AvatarKind = "assistant" | "person" | "owner";

const TINTS = 6;

function hash(text: string): number {
  let h = 2166136261;
  for (const char of text.trim().toLowerCase()) h = Math.imul(h ^ char.charCodeAt(0), 16777619) >>> 0;
  return h;
}

/** Marks drawn in a 40×40 box. */
const MARKS = [
  // quarter circles, one per corner
  "M12 28V16a4 4 0 0 1 4-4 12 12 0 0 1 12 12 4 4 0 0 1-4 4Z",
  "M28 28H16a4 4 0 0 1-4-4 12 12 0 0 1 12-12 4 4 0 0 1 4 4Z",
  "M12 12h12a4 4 0 0 1 4 4 12 12 0 0 1-12 12 4 4 0 0 1-4-4Z",
  // half circle, circle, two dots
  "M10 24a10 10 0 0 1 20 0Z",
  "M20 11a9 9 0 1 1 0 18 9 9 0 0 1 0-18Z",
  "M15 14.5a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Zm10 4a4.5 4.5 0 1 1 0 9 4.5 4.5 0 0 1 0-9Z",
];

const PERSON = "M20 10.5a5.5 5.5 0 1 1 0 11 5.5 5.5 0 0 1 0-11ZM9.5 33c1-5.6 5.4-9 10.5-9s9.5 3.4 10.5 9Z";

export function Avatar({ name, kind = "person", size = 36 }: { name: string; kind?: AvatarKind; size?: number }) {
  const h = hash(name || "?");
  const tint = kind === "owner" ? "owner" : `t${h % TINTS}`;
  const path = kind === "assistant" ? MARKS[(h >>> 3) % MARKS.length] : PERSON;
  return (
    <span className={`avatar ${kind} ${tint}`} aria-hidden="true" style={{ width: size, height: size }}>
      <svg viewBox="0 0 40 40">
        <path d={path} />
      </svg>
    </span>
  );
}
