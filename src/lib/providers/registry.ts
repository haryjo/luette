import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { z } from "zod";
import { settings } from "@/lib/config";
import { createAnthropicProvider } from "./anthropic";
import { createCustomProvider } from "./custom";
import { createDemoProvider } from "./demo";
import { createOpenAIProvider } from "./openai";
import type { ChatProvider, PublicProvider } from "./types";
import { readConnections, revealSecrets } from "@/lib/connections/store";
import { deferredSchema } from "@/lib/connections/schema";
import type { ConnectionView, StoredConnection } from "@/lib/connections/types";

/*
 * Providers come from two places, merged in this order:
 *   1. environment variables (quick setup for the common cases);
 *   2. an optional JSON file (PROVIDERS_CONFIG, default config/providers.json)
 *      for several providers or custom chat APIs.
 * In the JSON file, "${VAR}" is replaced by the environment variable VAR,
 * so secrets stay in the environment.
 */

const list = (value: string | undefined, fallback: string[]) => {
  const items = (value ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  return items.length ? items : fallback;
};

const id = z.string().regex(/^[a-z0-9][a-z0-9_-]{0,39}$/, "id : minuscules, chiffres, - ou _");
const stringMap = z.record(z.string(), z.string());
const models = z.array(z.string().min(1)).min(1);

const providerSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.enum(["openai", "openai-compatible"]),
    id,
    label: z.string().min(1),
    baseUrl: z.url().default("https://api.openai.com/v1"),
    apiKey: z.string().optional(),
    models,
    headers: stringMap.optional(),
    params: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    type: z.literal("anthropic"),
    id,
    label: z.string().min(1),
    apiKey: z.string().min(1),
    baseUrl: z.url().optional(),
    models,
    maxTokens: z.number().int().positive().optional(),
    headers: stringMap.optional(),
    params: z.record(z.string(), z.unknown()).optional(),
  }),
  z.object({
    type: z.literal("custom"),
    id,
    label: z.string().min(1),
    url: z.url(),
    method: z.enum(["POST", "PUT"]).optional(),
    headers: stringMap.optional(),
    models: models.optional(),
    body: z.unknown().optional(),
    response: z
      .object({
        mode: z.enum(["json", "text", "sse", "ndjson"]).optional(),
        path: z.string().optional(),
        template: z.string().optional(),
        fallback: z.string().optional(),
        doneMarker: z.string().optional(),
      })
      .optional(),
    deferred: deferredSchema.optional(),
  }),
]);

const fileSchema = z.object({ providers: z.array(providerSchema) });

export type ProviderConfig = z.infer<typeof providerSchema>;

/** Replaces "${VAR}" with process.env.VAR, recursively. */
function interpolateEnv<T>(value: T): T {
  if (typeof value === "string") {
    return value.replace(/\$\{(\w+)\}/g, (_, name: string) => {
      const resolved = process.env[name];
      if (resolved === undefined) console.warn(`[luette] variable d'environnement manquante : ${name}`);
      return resolved ?? "";
    }) as T;
  }
  if (Array.isArray(value)) return value.map(interpolateEnv) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, interpolateEnv(v)])) as T;
  }
  return value;
}

function parseJsonEnv(name: string): unknown {
  const raw = process.env[name];
  if (!raw) return undefined;
  try {
    return JSON.parse(raw);
  } catch {
    console.warn(`[luette] ${name} n'est pas un JSON valide, ignoré.`);
    return undefined;
  }
}

function fromEnv(): ProviderConfig[] {
  const env = process.env;
  const configs: ProviderConfig[] = [];

  if (env.OPENAI_API_KEY) {
    configs.push({
      type: "openai",
      id: "openai",
      label: "OpenAI",
      apiKey: env.OPENAI_API_KEY,
      baseUrl: env.OPENAI_BASE_URL || "https://api.openai.com/v1",
      models: list(env.OPENAI_MODELS, ["gpt-4o-mini"]),
    });
  }

  if (env.ANTHROPIC_API_KEY) {
    configs.push({
      type: "anthropic",
      id: "anthropic",
      label: "Anthropic",
      apiKey: env.ANTHROPIC_API_KEY,
      models: list(env.ANTHROPIC_MODELS, ["claude-sonnet-4-5"]),
    });
  }

  if (env.COMPAT_BASE_URL) {
    configs.push({
      type: "openai-compatible",
      id: "compat",
      label: env.COMPAT_LABEL || "Compatible OpenAI",
      baseUrl: env.COMPAT_BASE_URL,
      apiKey: env.COMPAT_API_KEY || undefined,
      models: list(env.COMPAT_MODELS, ["default"]),
    });
  }

  if (env.CUSTOM_API_URL) {
    configs.push({
      type: "custom",
      id: "custom",
      label: env.CUSTOM_API_LABEL || "API personnalisée",
      url: env.CUSTOM_API_URL,
      headers: parseJsonEnv("CUSTOM_API_HEADERS") as Record<string, string> | undefined,
      body: parseJsonEnv("CUSTOM_API_BODY"),
      response: {
        mode: (env.CUSTOM_API_RESPONSE_MODE as "json" | "text" | "sse" | "ndjson") || "json",
        path: env.CUSTOM_API_RESPONSE_PATH || undefined,
        template: env.CUSTOM_API_RESPONSE_TEMPLATE || undefined,
        fallback: env.CUSTOM_API_RESPONSE_FALLBACK || undefined,
      },
    });
  }

  return configs;
}

function fromFile(): ProviderConfig[] {
  // The file is read at runtime (mounted in Docker), so it is excluded from tracing.
  const file = path.resolve(/* turbopackIgnore: true */ process.cwd(), settings.providersConfigPath);
  if (!existsSync(file)) return [];
  try {
    // Interpolate first so "${VAR}" can also be used in URLs.
    const raw = interpolateEnv(JSON.parse(readFileSync(file, "utf8")) as unknown);
    return fileSchema.parse(raw).providers;
  } catch (error) {
    const reason = error instanceof z.ZodError ? z.prettifyError(error) : String(error);
    console.error(`[luette] ${settings.providersConfigPath} invalide :\n${reason}`);
    return [];
  }
}

function build(config: ProviderConfig): ChatProvider {
  switch (config.type) {
    case "openai":
    case "openai-compatible":
      return createOpenAIProvider(config);
    case "anthropic":
      return createAnthropicProvider(config);
    case "custom":
      return createCustomProvider(config);
  }
}

interface StaticEntry {
  config: ProviderConfig;
  provider: ChatProvider;
  source: "env" | "file";
}

let staticCache: StaticEntry[] | null = null;

/** Providers from environment variables and the JSON file, built once per process. */
function staticEntries(): StaticEntry[] {
  if (staticCache) return staticCache;
  const entries: StaticEntry[] = [];
  const seen = new Set<string>();
  const all = [
    ...fromEnv().map((config) => ({ config, source: "env" as const })),
    ...fromFile().map((config) => ({ config, source: "file" as const })),
  ];
  for (const { config, source } of all) {
    if (seen.has(config.id)) {
      console.warn(`[luette] fournisseur "${config.id}" défini deux fois, seul le premier est gardé.`);
      continue;
    }
    seen.add(config.id);
    entries.push({ config, source, provider: build(config) });
  }
  staticCache = entries;
  return entries;
}

/** Turns a connection saved from the interface into a provider config. */
export function configFromConnection(
  connection: Pick<StoredConnection, "id" | "type" | "label" | "models" | "baseUrl" | "url" | "method" | "body" | "response" | "deferred">,
  secrets: { apiKey?: string | null; headers: { name: string; value: string | null }[] },
): ProviderConfig {
  if (connection.type === "custom") {
    return {
      type: "custom",
      id: connection.id,
      label: connection.label,
      url: connection.url!,
      method: connection.method,
      headers: Object.fromEntries(secrets.headers.filter((h) => h.value !== null).map((h) => [h.name, h.value!])),
      models: connection.models.length ? connection.models : undefined,
      body: connection.body,
      response: connection.response,
      deferred: connection.deferred,
    };
  }
  if (connection.type === "anthropic") {
    return {
      type: "anthropic",
      id: connection.id,
      label: connection.label,
      apiKey: secrets.apiKey ?? "",
      baseUrl: connection.baseUrl,
      models: connection.models,
    };
  }
  return {
    type: connection.type,
    id: connection.id,
    label: connection.label,
    apiKey: secrets.apiKey ?? undefined,
    baseUrl: connection.baseUrl ?? "https://api.openai.com/v1",
    models: connection.models,
  };
}

export { build as buildProvider };

let uiCache: { items: StoredConnection[]; providers: ChatProvider[] } | null = null;

/** Enabled connections created from the interface (rebuilt when the file changes). */
function uiProviders(): ChatProvider[] {
  const items = readConnections();
  if (uiCache?.items === items) return uiCache.providers;
  const providers: ChatProvider[] = [];
  for (const connection of items) {
    if (!connection.enabled) continue;
    const secrets = revealSecrets(connection);
    if (secrets.apiKey === null || secrets.headers.some((h) => h.value === null)) {
      console.warn(`[luette] clé illisible pour "${connection.label}" : ressaisissez-la dans Connexions.`);
      continue;
    }
    providers.push(build(configFromConnection(connection, secrets)));
  }
  uiCache = { items, providers };
  return providers;
}

const demo = createDemoProvider();

/** Every usable provider: configuration first, then connections from the interface. */
export function getProviders(): ChatProvider[] {
  const providers = staticEntries().map((e) => e.provider);
  const ids = new Set(providers.map((p) => p.id));
  for (const provider of uiProviders()) if (!ids.has(provider.id)) providers.push(provider);
  if (settings.enableDemoProvider || providers.length === 0) providers.push(demo);
  return providers;
}

/** True when at least one real (non demo) provider is configured. */
export const hasRealProviders = () => getProviders().some((p) => p.type !== "demo");

/** Read-only view of providers coming from env / JSON file, for the Connections screen. */
export function staticConnectionViews(): ConnectionView[] {
  return staticEntries().map(({ config, source }) => ({
    id: config.id,
    type: config.type,
    label: config.label,
    enabled: true,
    models: config.type === "custom" ? (config.models ?? ["default"]) : config.models,
    baseUrl: config.type === "custom" ? undefined : config.baseUrl,
    url: config.type === "custom" ? config.url : undefined,
    source,
  }));
}

export function findProvider(providerId: string): ChatProvider | undefined {
  return getProviders().find((p) => p.id === providerId);
}

export function publicProviders(): PublicProvider[] {
  return getProviders().map(({ id, label, type, models, defaultModel }) => ({
    id,
    label,
    type,
    models,
    defaultModel,
  }));
}
