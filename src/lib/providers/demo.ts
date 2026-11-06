import type { ChatProvider, ChatRequest } from "./types";

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((resolve, reject) => {
    const timer = setTimeout(resolve, ms);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(signal.reason);
    });
  });

/**
 * Offline provider that streams back a canned answer. Handy to try the UI,
 * the QR flow or a deployment without spending API credits.
 */
export function createDemoProvider(): ChatProvider {
  return {
    id: "demo",
    label: "Démo (hors ligne)",
    type: "demo",
    models: ["echo"],
    defaultModel: "echo",

    async *stream({ messages, signal }: ChatRequest) {
      const last = [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
      const reply =
        `Mode démo : aucun modèle n'est appelé.\n\n` +
        `Vous avez écrit :\n\n> ${last.split("\n").join("\n> ")}\n\n` +
        "Configurez un fournisseur dans `.env` pour discuter avec un vrai modèle.";
      for (const token of reply.split(/(\s+)/)) {
        await sleep(18, signal);
        yield token;
      }
    },
  };
}
