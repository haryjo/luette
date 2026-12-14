/**
 * Request templating and response extraction for custom chat APIs.
 *
 * Template rules:
 *  - a string that is exactly "{{name}}" is replaced by the raw value
 *    (so "{{messages}}" becomes the messages array);
 *  - "{{name}}" inside a longer string is replaced by its text form.
 */

export type TemplateVars = Record<string, unknown>;

const EXACT = /^\{\{\s*([\w.\-[\]=!]+)\s*\}\}$/;
const INLINE = /\{\{\s*([\w.\-[\]=!]+)\s*\}\}/g;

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

/**
 * Reads "a.b.0.c" from an object. A negative index counts from the end
 * ("replies.-1.content") and "list[field=value]" filters a list.
 */
export function getPath(source: unknown, path: string): unknown {
  let current: unknown = source;
  for (const part of path.trim().split(".")) {
    if (current === null || current === undefined) return undefined;
    // "messages[sender=AGENT]" or "messages[sender!=CUSTOMER]": keeps the matching items.
    const filter = part.match(/^([\w-]+)\[([\w-]+)(!?=)([^\]]*)\]$/);
    if (filter) {
      const [, key, field, op, expected] = filter;
      const list = (current as Record<string, unknown>)[key];
      if (!Array.isArray(list)) return undefined;
      current = list.filter((item) => {
        const value = String((item as Record<string, unknown> | null)?.[field] ?? "");
        return op === "=" ? value === expected : value !== expected;
      });
    } else if (Array.isArray(current) && /^-\d+$/.test(part)) current = current.at(Number(part));
    else current = (current as Record<string, unknown>)[part];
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
/** Content given as blocks, e.g. [{ type: "text", text: "…" }], joined into one text. */
function blocksText(value: unknown): string | undefined {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  const texts = value.map((item) => (item && typeof item === "object" ? (item as { text?: unknown }).text : undefined));
  if (!texts.some((t) => typeof t === "string")) return undefined;
  return texts.filter((t): t is string => typeof t === "string").join("");
}

export function extractText(payload: unknown, path?: string): string | undefined {
  if (typeof payload === "string") return payload;
  if (path) {
    // "a | b": first one that holds text.
    for (const candidate of path.split("|")) {
      const value = getPath(payload, candidate);
      if (typeof value === "string" && value.trim()) return value;
      const joined = blocksText(value);
      if (joined !== undefined) return joined;
      if (value !== undefined && value !== null && typeof value !== "string") return JSON.stringify(value);
    }
    return undefined;
  }
  for (const candidate of COMMON_PATHS) {
    const value = getPath(payload, candidate);
    if (typeof value === "string") return value;
  }
  return undefined;
}

export interface ResponseFormat {
  /** Dot path(s) to the text: "data.reply" or "reply | message". */
  path?: string;
  /** Text built from the response, e.g. "{{reply}}\n\nTicket {{reference}}". Wins over `path`. */
  template?: string;
  /** Shown when the response holds no text (the API answered but has nothing to say yet). */
  fallback?: string;
}

/** Fills "{{a.b}}" with values of the response (missing values become empty). */
export function renderFromResponse(template: string, payload: unknown): string {
  return template.replace(INLINE, (_, name: string) => {
    const value = getPath(payload, name);
    if (value === undefined || value === null) return "";
    return typeof value === "string" ? value : JSON.stringify(value);
  });
}

/** Text to show for one response: template, then path (or guess), then fallback. */
export function textFromResponse(payload: unknown, format: ResponseFormat = {}): string | undefined {
  if (format.template?.trim()) {
    const text = renderFromResponse(format.template, payload).trim();
    if (text) return text;
  } else {
    const text = extractText(payload, format.path);
    if (text?.trim()) return text;
  }
  return fallbackText(payload, format);
}

export function fallbackText(payload: unknown, format: ResponseFormat = {}): string | undefined {
  const text = format.fallback?.trim() ? renderFromResponse(format.fallback, payload ?? {}).trim() : "";
  return text || undefined;
}
