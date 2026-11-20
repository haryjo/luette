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
    .refine((messages) => messages[messages.length - 1].role === "user", {
      message: "Le dernier message doit venir de l'utilisateur.",
    })
    .refine(
      (messages) => {
        const last = messages[messages.length - 1].content.trim();
        return last.length > 0 && last.length <= settings.maxInputChars;
      },
      { message: `Message vide ou trop long (max ${settings.maxInputChars} caractères).` },
    ),
});

export type ChatBody = z.infer<typeof chatBodySchema>;

export const accessBodySchema = z.object({
  code: z.string().min(1).max(200),
});

export const shareBodySchema = z.object({
  hours: z.number().int().min(1).max(settings.shareMaxHours).optional(),
});
