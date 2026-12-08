import { colorFor, initials } from "@/lib/client/format";

export function Avatar({ name, size = 36, color }: { name: string; size?: number; color?: string }) {
  return (
    <span
      className="avatar"
      aria-hidden="true"
      style={{ width: size, height: size, fontSize: Math.round(size * 0.38), background: color ?? colorFor(name) }}
    >
      {initials(name)}
    </span>
  );
}
