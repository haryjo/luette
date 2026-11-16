/**
 * Request templating and response extraction for custom chat APIs.
 *
 * Template rules:
 *  - a string that is exactly "{{name}}" is replaced by the raw value
 *    (so "{{messages}}" becomes the messages array);
 *  - "{{name}}" inside a longer string is replaced by its text form.
 */

export type TemplateVars = Record<string, unknown>;

const EXACT = /^\{\{\s*([\w.]+)\s*\}\}$/;
const INLINE = /\{\{\s*([\w.]+)\s*\}\}/g;

export function renderTemplate(template: unknown, vars: TemplateVars): unknown {
  if (typeof template === "string") {
    const exact = template.match(EXACT);
    if (exact) return getPath(vars, exact[1]) ?? "";
    return template.replace(INLINE, (_, name: string) => {
      const value = getPath(vars, name);
      if (value === undefined || value === null) return "";
      return typeof value === "string" ? value : JSON.stringify(value);
    });
  }
  if (Array.isArray(template)) return template.map((item) => renderTemplate(item, vars));
  if (template && typeof template === "object") {
    return Object.fromEntries(
      Object.entries(template).map(([key, value]) => [key, renderTemplate(value, vars)]),
    );
  }
  return template;
}

/** Reads "a.b.0.c" from an object. */
export function getPath(source: unknown, path: string): unknown {
  let current: unknown = source;
  for (const part of path.split(".")) {
    if (current === null || current === undefined) return undefined;
    current = (current as Record<string, unknown>)[part];
  }
  return current;
}

/** Common places where chat APIs put the reply, tried in order when no path is configured. */
const COMMON_PATHS = [
  "choices.0.delta.content",
  "choices.0.message.content",
  "choices.0.text",
  "delta.text",
  "reply",
  "response",
  "answer",
  "output",
  "text",
  "content",
  "message.content",
  "message",
  "data.reply",
  "data.response",
  "data.text",
  "data.message",
  "result",
];

/** Extracts the reply text from a parsed payload, with an explicit path or by guessing. */
export function extractText(payload: unknown, path?: string): string | undefined {
  if (typeof payload === "string") return payload;
  if (path) {
    const value = getPath(payload, path);
    return typeof value === "string" ? value : value === undefined || value === null ? undefined : JSON.stringify(value);
  }
  for (const candidate of COMMON_PATHS) {
    const value = getPath(payload, candidate);
    if (typeof value === "string") return value;
  }
  return undefined;
}
