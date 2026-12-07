import type { ChatMessage } from "@/lib/providers/types";

/**
 * Turns stored messages into what a model receives: drops failed or empty
 * replies, merges consecutive messages of the same role (some APIs require
 * alternation) and keeps the most recent part, starting with a user turn.
 */
export function buildHistory(
  messages: { role: ChatMessage["role"]; content: string; error?: string }[],
  max: number,
): ChatMessage[] {
  const history: ChatMessage[] = [];
  for (const message of messages) {
    const content = message.content.trim();
    if (!content || message.error) continue;
    const previous = history.at(-1);
    if (previous?.role === message.role) previous.content += `\n\n${content}`;
    else history.push({ role: message.role, content });
  }
  const recent = history.slice(-max);
  while (recent.length && recent[0].role !== "user") recent.shift();
  return recent;
}
