import type { ConnectionInput } from "./schema";
import type { AgentPreset, ConnectionView } from "./types";

/**
 * Ready-made setups for agent frameworks. Each one turns three fields
 * (address, key, one option) into a full custom-API connection, and reads
 * them back from a saved connection.
 */

export interface AgentFields {
  url: string;
  key: string;
  extra: string;
}

interface AgentPresetInfo {
  label: string;
  description: string;
  urlLabel: string;
  urlPlaceholder: string;
  urlHint: string;
  keyLabel: string;
  keyRequired: boolean;
  keyHint: string;
  /** Header that carries the key. */
  keyHeader: string;
  extraLabel?: string;
  extraDefault?: string;
  extraHint?: string;
}

export const AGENTS: Record<AgentPreset, AgentPresetInfo> = {
  langgraph: {
    label: "LangGraph",
    description: "Un graphe servi par langgraph dev ou un déploiement LangSmith.",
    urlLabel: "Adresse du serveur",
    urlPlaceholder: "http://host.docker.internal:2024",
    urlHint: "Celle de « langgraph dev » (port 2024) ou l'URL de votre déploiement. Parley appelle /runs/wait.",
    keyLabel: "Clé API LangSmith",
    keyRequired: false,
    keyHint: "Inutile en local, nécessaire pour un déploiement LangSmith.",
    keyHeader: "X-Api-Key",
    extraLabel: "Assistant",
    extraDefault: "agent",
    extraHint: "L'ID de l'assistant ou le nom du graphe dans langgraph.json.",
  },
  crewai: {
    label: "CrewAI",
    description: "Un crew déployé sur CrewAI AMP.",
    urlLabel: "Adresse du crew",
    urlPlaceholder: "https://mon-crew.crewai.com",
    urlHint: "Parley lance le crew (/kickoff) puis suit son état (/status) jusqu'au résultat.",
    keyLabel: "Bearer token",
    keyRequired: true,
    keyHint: "Dans l'onglet Status de la page du crew.",
    keyHeader: "Authorization",
    extraLabel: "Entrée qui reçoit le message",
    extraDefault: "message",
    extraHint: "Le nom de l'input attendu par votre crew, par exemple « topic » ou « question ».",
  },
  n8n: {
    label: "n8n",
    description: "Un workflow qui démarre par un Chat Trigger.",
    urlLabel: "URL du Chat Trigger",
    urlPlaceholder: "https://mon-n8n.com/webhook/…/chat",
    urlHint: "L'URL de production du nœud « When chat message received », workflow activé et accès public.",
    keyLabel: "En-tête Authorization",
    keyRequired: false,
    keyHint: "Seulement si le Chat Trigger est protégé, par exemple « Basic … ».",
    keyHeader: "Authorization",
  },
};

const trimSlash = (url: string) => url.trim().replace(/\/+$/, "");

/** Builds the custom connection for an agent preset. */
export function agentInput(preset: AgentPreset, label: string, fields: AgentFields): ConnectionInput {
  const info = AGENTS[preset];
  const base = trimSlash(fields.url);
  const extra = fields.extra.trim() || info.extraDefault || "";
  const key = fields.key.trim();
  const keyValue = preset === "crewai" && key && !/^bearer\s/i.test(key) ? `Bearer ${key}` : key;
  const headers = [{ name: info.keyHeader, value: keyValue || undefined }];

  if (preset === "langgraph") {
    return {
      type: "custom",
      preset,
      label,
      url: `${base}/runs/wait`,
      method: "POST",
      headers,
      body: { assistant_id: extra, input: { messages: "{{messages}}" } },
      response: { mode: "json", path: "messages.-1.content" },
      models: [],
    };
  }
  if (preset === "crewai") {
    return {
      type: "custom",
      preset,
      label,
      url: `${base}/kickoff`,
      method: "POST",
      headers,
      body: { inputs: { [extra]: "{{lastMessage}}" } },
      response: { mode: "json", fallback: "Le crew travaille sur votre demande…" },
      deferred: { when: "empty", url: `${base}/status/{{kickoff_id}}`, path: "result.output", intervalSeconds: 3, timeoutMinutes: 30 },
      models: [],
    };
  }
  return {
    type: "custom",
    preset,
    label,
    url: fields.url.trim(),
    method: "POST",
    headers,
    body: { action: "sendMessage", sessionId: "{{conversationId}}", chatInput: "{{lastMessage}}" },
    response: { mode: "json", path: "output | text" },
    models: [],
  };
}

/** Reads the three fields back from a saved agent connection (the key stays on the server). */
export function agentFields(view: ConnectionView): AgentFields {
  const url = view.url ?? "";
  const body = (view.body ?? {}) as { assistant_id?: unknown; inputs?: Record<string, unknown> };
  if (view.preset === "langgraph") {
    return { url: url.replace(/\/runs\/wait$/, ""), key: "", extra: typeof body.assistant_id === "string" ? body.assistant_id : "" };
  }
  if (view.preset === "crewai") {
    return { url: url.replace(/\/kickoff$/, ""), key: "", extra: Object.keys(body.inputs ?? {})[0] ?? "" };
  }
  return { url, key: "", extra: "" };
}
