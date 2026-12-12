import { z } from "zod";
import { settings } from "@/lib/config";

/** Body accepted by POST /api/chat. */
export const chatBodySchema = z.object({
  providerId: z.string().min(1).max(40),
  model: z.string().min(1).max(120),
  conversationId: z.string().max(64).regex(/^[\w-]*$/).optional(),
  system: z.string().max(settings.maxSystemChars).optional(),
  messages: z
    .array(
      z.object({
        role: z.enum(["user", "assistant"]),
        content: z.string().max(settings.maxInputChars * 4),
      }),
    )
    .min(1)
    .max(settings.maxHistoryMessages)
    .refine((messages) => messages.at(-1)?.role === "user", {
      message: "Le dernier message doit venir de l'utilisateur.",
    })
    .refine(
      (messages) => {
        const last = messages.at(-1)?.content.trim() ?? "";
        return last.length > 0 && last.length <= settings.maxInputChars;
      },
      { message: `Message vide ou trop long (max ${settings.maxInputChars} caractères).` },
    ),
});

export type ChatBody = z.infer<typeof chatBodySchema>;

export const accessBodySchema = z.object({
  code: z.string().min(1).max(200),
});

export const changeCodeSchema = z.object({
  current: z.string().min(1).max(200),
  next: z.string().min(8, "Le nouveau code doit faire au moins 8 caractères.").max(200),
});

export const shareBodySchema = z.object({
  hours: z.number().int().min(1).max(settings.shareMaxHours).optional(),
});

const providerFields = {
  providerId: z.string().min(1).max(40),
  model: z.string().min(1).max(120),
};

export const createSessionSchema = z.object({
  ...providerFields,
  system: z.string().max(settings.maxSystemChars).optional(),
  testerName: z.string().trim().max(40).optional(),
});

export const updateSessionSchema = z
  .object({
    title: z.string().trim().min(1).max(80),
    system: z.string().max(settings.maxSystemChars),
    ...providerFields,
  })
  .partial();

export const sendMessageSchema = z.union([
  z.object({
    content: z
      .string()
      .trim()
      .min(1, "Message vide.")
      .max(settings.maxInputChars, `Message trop long (max ${settings.maxInputChars} caractères).`),
  }),
  z.object({ regenerate: z.literal(true) }),
]);
