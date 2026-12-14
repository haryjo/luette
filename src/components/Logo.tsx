import { LOGOS, type LogoName } from "./logos.generated";

export type { LogoName };

/** A service logo in a rounded tile; monochrome logos follow the text color. */
export function Logo({ name, size = 22, tile = true }: { name: LogoName; size?: number; tile?: boolean }) {
  return (
    <span
      className={tile ? "logo-tile" : "logo"}
      style={{ ["--logo" as string]: `${size}px` }}
      // Static SVG markup from the bundled icon set, never user input.
      dangerouslySetInnerHTML={{ __html: LOGOS[name] }}
    />
  );
}
