import { z } from "zod";

const label = z.string().trim().min(1, "Donnez un nom à la connexion.").max(60);
const models = z
  .array(z.string().trim().min(1).max(120))
  .max(50)
  .transform((list) => [...new Set(list)]);
const httpUrl = z
  .url("URL invalide.")
  .refine((value) => /^https?:\/\//i.test(value), "L'URL doit commencer par http:// ou https://.");
/** Secrets: empty or missing = keep the saved value. */
const secret = z.string().trim().max(4000).optional();

const llm = {
  label,
  enabled: z.boolean().optional(),
  apiKey: secret,
};

/** Replies validated later by a human: Parley polls an address until the reply appears. */
export const deferredSchema = z.object({
  when: z.enum(["empty", "always"]),
  url: z
    .string()
    .trim()
    .min(1, "Indiquez l'adresse de suivi.")
    .max(500)
    .refine((v) => /^https?:\/\//i.test(v), "L'adresse de suivi doit commencer par http:// ou https://."),
  path: z.string().trim().min(1, "Indiquez le chemin de la réponse à attendre.").max(200),
  intervalSeconds: z.number().int().min(3).max(300).optional(),
  timeoutMinutes: z.number().int().min(1).max(60 * 24 * 7).optional(),
});

/** Body sent by the connection form. */
export const connectionInputSchema = z.discriminatedUnion("type", [
  z.object({
    ...llm,
    type: z.enum(["openai", "openai-compatible"]),
    baseUrl: httpUrl,
    models: models.refine((m) => m.length > 0, "Ajoutez au moins un modèle."),
  }),
  z.object({
    ...llm,
    type: z.literal("anthropic"),
    baseUrl: httpUrl.optional(),
    models: models.refine((m) => m.length > 0, "Ajoutez au moins un modèle."),
  }),
  z.object({
    type: z.literal("custom"),
    label,
    enabled: z.boolean().optional(),
    url: httpUrl,
    method: z.enum(["POST", "PUT"]).optional(),
    headers: z
      .array(
        z.object({
          name: z
            .string()
            .trim()
            .min(1)
            .max(100)
            .regex(/^[A-Za-z0-9-]+$/, "Nom d'en-tête invalide."),
          value: secret,
        }),
      )
      .max(20)
      .optional(),
    body: z.unknown().optional(),
    response: z
      .object({
        mode: z.enum(["json", "text", "sse", "ndjson"]).optional(),
        path: z.string().trim().max(200).optional(),
        template: z.string().max(2000).optional(),
        fallback: z.string().max(1000).optional(),
      })
      .optional(),
    deferred: deferredSchema.optional(),
    /** Ready-made agent setup the form was filled from (LangGraph, CrewAI, n8n). */
    preset: z.enum(["langgraph", "crewai", "n8n"]).optional(),
    models: models.default([]),
  }),
]);

export type ConnectionInput = z.infer<typeof connectionInputSchema>;

/** "Test" and "fetch models" accept a draft, optionally linked to a saved connection for its secrets. */
export const connectionDraftSchema = z.object({
  id: z.string().max(40).optional(),
  connection: connectionInputSchema,
});
