/** Small display helpers (French locale). */

const time = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" });
const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const longDate = new Intl.DateTimeFormat("fr-FR", { weekday: "long", day: "numeric", month: "long" });

const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysAgo = (iso: string) => Math.round((startOfDay(new Date()) - startOfDay(new Date(iso))) / 86_400_000);

export const formatTime = (iso: string) => time.format(new Date(iso));

/** "14:05" today, "Hier", "lun." this week, "3 déc." before. */
export function formatListDate(iso: string): string {
  const days = daysAgo(iso);
  if (days === 0) return formatTime(iso);
  if (days === 1) return "Hier";
  if (days < 7) return new Intl.DateTimeFormat("fr-FR", { weekday: "short" }).format(new Date(iso));
  return shortDate.format(new Date(iso));
}

/** Label of the day separators inside a conversation. */
export function formatDay(iso: string): string {
  const days = daysAgo(iso);
  if (days === 0) return "Aujourd'hui";
  if (days === 1) return "Hier";
  const label = longDate.format(new Date(iso));
  return label.charAt(0).toUpperCase() + label.slice(1);
}

/** Group name in the sessions list. */
export function formatGroup(iso: string): string {
  const days = daysAgo(iso);
  if (days === 0) return "Aujourd'hui";
  if (days === 1) return "Hier";
  if (days < 7) return "Cette semaine";
  return "Plus ancien";
}

export const sameDay = (a: string, b: string) => startOfDay(new Date(a)) === startOfDay(new Date(b));

export function initials(name: string): string {
  const parts = name.replace(/[^\p{L}\p{N} ]/gu, " ").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  return (parts[0][0] + (parts[1]?.[0] ?? "")).toUpperCase();
}

const PALETTE = ["#6852d6", "#d4683f", "#2f9e72", "#c2457a", "#3c7fd8", "#b08a1e", "#7a5cc7", "#2b8fa3"];

/** Stable color for a name, so the same tester always gets the same avatar. */
export function colorFor(name: string): string {
  let hash = 0;
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return PALETTE[hash % PALETTE.length];
}
