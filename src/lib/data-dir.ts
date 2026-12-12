import path from "node:path";
import { settings } from "@/lib/config";

/** Absolute path inside DATA_DIR (read at runtime, so excluded from output tracing). */
export function dataPath(...parts: string[]): string {
  return path.resolve(/* turbopackIgnore: true */ process.cwd(), settings.dataDir, ...parts);
}
