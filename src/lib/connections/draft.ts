import type { ConnectionInput } from "./schema";
import { findConnection, revealSecrets, toStored } from "./store";

/**
 * Resolves a draft from the form into a usable connection: secrets typed in
 * the form win, otherwise the saved ones (when editing) are used.
 */
export function resolveDraft(input: ConnectionInput, id?: string) {
  const previous = id ? findConnection(id) : undefined;
  const stored = toStored(input, previous?.type === input.type ? previous : undefined);
  return { stored, secrets: revealSecrets(stored) };
}
