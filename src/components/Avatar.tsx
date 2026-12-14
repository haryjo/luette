import { createAvatar } from "@dicebear/core";
import { shapes, thumbs } from "@dicebear/collection";
import { useMemo } from "react";

/**
 * Generated avatars (DiceBear, CC0 styles): abstract shapes for assistants,
 * friendly faces for testers. The same name always gives the same picture.
 */
export type AvatarKind = "assistant" | "person" | "owner";

const ORANGE = "ff6a2b";
const INDIGO = "6d6aff";

function svgFor(seed: string, kind: AvatarKind): string {
  if (kind === "assistant") {
    return createAvatar(shapes, {
      seed,
      backgroundColor: [ORANGE, INDIGO, "1f1b18", "ffb38a"],
      shape1Color: [ORANGE, "ffd9c2", INDIGO, "fff4ec"],
      shape2Color: [INDIGO, "ff9a5c", "ffd9c2", "1f1b18"],
      shape3Color: ["fff4ec", "1f1b18", ORANGE, "c9c8ff"],
    }).toString();
  }
  return createAvatar(thumbs, {
    seed,
    backgroundColor: kind === "owner" ? [ORANGE] : ["ffd9c2", "c9c8ff", "ffe6b3", "f7cfdc", "cdebd9", "d6e4ff"],
    shapeColor: kind === "owner" ? ["1b0e05"] : [ORANGE, INDIGO, "ff9a5c", "e8456b", "2f9e6a", "3d7bf5"],
    eyesColor: kind === "owner" ? ["ff6a2b"] : ["1b0e05"],
    mouthColor: kind === "owner" ? ["ff6a2b"] : ["1b0e05"],
    scale: 90,
  }).toString();
}

export function Avatar({ name, kind = "person", size = 36 }: { name: string; kind?: AvatarKind; size?: number }) {
  const svg = useMemo(() => svgFor(kind === "owner" ? "owner" : name.trim().toLowerCase(), kind), [name, kind]);
  return (
    <span
      className={`avatar ${kind}`}
      aria-hidden="true"
      style={{ width: size, height: size }}
      // SVG generated locally from the name, no user markup.
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
