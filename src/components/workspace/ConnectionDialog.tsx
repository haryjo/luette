"use client";

import {
  BrainIcon,
  CaretRightIcon,
  CheckCircleIcon,
  CodeIcon,
  CloudArrowDownIcon,
  EyeIcon,
  EyeSlashIcon,
  PlayIcon,
  PlusIcon,
  SparkleIcon,
  TrashIcon,
  WarningCircleIcon,
  XIcon,
} from "@phosphor-icons/react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { api, type ConnectionTestResult } from "@/lib/client/api";
import type { ConnectionInput } from "@/lib/connections/schema";
import type { ConnectionView, ResponseMode } from "@/lib/connections/types";
import type { PublicProvider } from "@/lib/providers/types";
import { Dialog } from "./Dialog";

type Kind = "openai" | "anthropic" | "custom";

/** Ready-made OpenAI-compatible services. */
export const PRESETS = [
  { id: "openai", label: "OpenAI", baseUrl: "https://api.openai.com/v1", key: true, models: ["gpt-4o-mini"] },
  { id: "openrouter", label: "OpenRouter", baseUrl: "https://openrouter.ai/api/v1", key: true, models: [] },
  { id: "groq", label: "Groq", baseUrl: "https://api.groq.com/openai/v1", key: true, models: [] },
  { id: "mistral", label: "Mistral", baseUrl: "https://api.mistral.ai/v1", key: true, models: [] },
  { id: "deepseek", label: "DeepSeek", baseUrl: "https://api.deepseek.com/v1", key: true, models: [] },
  {
    id: "gemini",
    label: "Google Gemini",
    baseUrl: "https://generativelanguage.googleapis.com/v1beta/openai",
    key: true,
    models: [],
  },
  { id: "ollama", label: "Ollama (local)", baseUrl: "http://host.docker.internal:11434/v1", key: false, models: [] },
  { id: "lmstudio", label: "LM Studio (local)", baseUrl: "http://host.docker.internal:1234/v1", key: false, models: [] },
  { id: "other", label: "Autre API compatible OpenAI", baseUrl: "", key: false, models: [] },
] as const;

const VARIABLES = [
  { name: "lastMessage", help: "dernier message" },
  { name: "messages", help: "historique complet" },
  { name: "chatMessages", help: "historique + système" },
  { name: "conversationId", help: "id de la conversation" },
  { name: "userName", help: "prénom du testeur" },
  { name: "messageId", help: "id unique du message" },
  { name: "system", help: "instructions" },
  { name: "model", help: "modèle choisi" },
];

const KIND_INFO = {
  openai: { title: "OpenAI et compatibles", text: "OpenAI, Mistral, Groq, OpenRouter, Ollama…", Icon: BrainIcon },
  anthropic: { title: "Anthropic", text: "Les modèles Claude, avec votre clé.", Icon: SparkleIcon },
  custom: { title: "API personnalisée", text: "Votre agent ou n'importe quel endpoint HTTP.", Icon: CodeIcon },
} as const;

const MODES: [ResponseMode, string][] = [
  ["json", "JSON"],
  ["text", "Texte"],
  ["sse", "SSE"],
  ["ndjson", "NDJSON"],
];

const DEFAULT_BODY = `{
  "message": "{{lastMessage}}",
  "sessionId": "{{conversationId}}"
}`;

interface FormState {
  kind: Kind;
  preset: string;
  label: string;
  baseUrl: string;
  apiKey: string;
  models: string[];
  url: string;
  method: "POST" | "PUT";
  headers: { name: string; value: string; hint?: string }[];
  body: string;
  mode: ResponseMode;
  path: string;
  template: string;
  fallback: string;
  deferredOn: boolean;
  deferredWhen: "empty" | "always";
  deferredUrl: string;
  deferredPath: string;
  deferredInterval: string;
  deferredTimeout: string;
}

function initialState(view?: ConnectionView): FormState {
  const base: FormState = {
    kind: "openai",
    preset: "openai",
    label: "",
    baseUrl: PRESETS[0].baseUrl,
    apiKey: "",
    models: [...PRESETS[0].models],
    url: "",
    method: "POST",
    headers: [],
    body: DEFAULT_BODY,
    mode: "json",
    path: "",
    template: "",
    fallback: "",
    deferredOn: false,
    deferredWhen: "empty",
    deferredUrl: "",
    deferredPath: "",
    deferredInterval: "5",
    deferredTimeout: "1440",
  };
  if (!view) return base;
  const kind: Kind = view.type === "custom" ? "custom" : view.type === "anthropic" ? "anthropic" : "openai";
  const preset =
    view.type === "openai" ? "openai" : (PRESETS.find((p) => p.id !== "openai" && p.baseUrl === view.baseUrl)?.id ?? "other");
  return {
    ...base,
    kind,
    preset,
    label: view.label,
    baseUrl: view.baseUrl ?? (kind === "anthropic" ? "" : base.baseUrl),
    models: view.models,
    url: view.url ?? "",
    method: view.method ?? "POST",
    headers: (view.headers ?? []).map((h) => ({ name: h.name, value: "", hint: h.hint })),
    body: view.body === undefined ? DEFAULT_BODY : JSON.stringify(view.body, null, 2),
    mode: view.response?.mode ?? "json",
    path: view.response?.path ?? "",
    template: view.response?.template ?? "",
    fallback: view.response?.fallback ?? "",
    deferredOn: Boolean(view.deferred),
    deferredWhen: view.deferred?.when ?? "empty",
    deferredUrl: view.deferred?.url ?? "",
    deferredPath: view.deferred?.path ?? "",
    deferredInterval: String(view.deferred?.intervalSeconds ?? 5),
    deferredTimeout: String(view.deferred?.timeoutMinutes ?? 1440),
  };
}

/** Builds the API payload; throws a readable message when the form is not valid. */
function toInput(form: FormState): ConnectionInput {
  const label = form.label.trim();
  if (form.kind === "custom") {
    let body: unknown;
    try {
      body = form.body.trim() ? JSON.parse(form.body) : undefined;
    } catch {
      throw new Error("Le corps de requête n'est pas un JSON valide.");
    }
    return {
      type: "custom",
      label,
      url: form.url.trim(),
      method: form.method,
      headers: form.headers
        .filter((h) => h.name.trim())
        .map((h) => ({ name: h.name.trim(), value: h.value.trim() || undefined })),
      body,
      response: {
        mode: form.mode,
        path: form.path.trim() || undefined,
        template: form.template.trim() || undefined,
        fallback: form.fallback.trim() || undefined,
      },
      deferred: form.deferredOn
        ? {
            when: form.deferredWhen,
            url: form.deferredUrl.trim(),
            path: form.deferredPath.trim(),
            intervalSeconds: Math.min(300, Math.max(3, Number.parseInt(form.deferredInterval, 10) || 5)),
            timeoutMinutes: Math.min(10_080, Math.max(1, Number.parseInt(form.deferredTimeout, 10) || 1440)),
          }
        : undefined,
      models: form.models,
    };
  }
  if (form.kind === "anthropic") {
    return {
      type: "anthropic",
      label,
      apiKey: form.apiKey.trim() || undefined,
      baseUrl: form.baseUrl.trim() || undefined,
      models: form.models,
    };
  }
  return {
    type: form.preset === "openai" ? "openai" : "openai-compatible",
    label,
    apiKey: form.apiKey.trim() || undefined,
    baseUrl: form.baseUrl.trim(),
    models: form.models,
  };
}

interface ConnectionDialogProps {
  /** Connection being edited; undefined to create one. */
  connection?: ConnectionView;
  onClose: () => void;
  onSaved: (providers: PublicProvider[]) => void;
}

/** Form to add or edit a connection, with a live test. */
export function ConnectionDialog({ connection, onClose, onSaved }: ConnectionDialogProps) {
  const [form, setForm] = useState<FormState>(() => initialState(connection));
  const [modelInput, setModelInput] = useState("");
  const [suggestions, setSuggestions] = useState<string[]>([]);
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState<"save" | "test" | "models" | "delete" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<ConnectionTestResult | null>(null);
  const bodyRef = useRef<HTMLTextAreaElement>(null);
  const resultRef = useRef<HTMLDivElement>(null);

  // Bring the test outcome into view: it sits at the end of a long form.
  useEffect(() => {
    if (busy === "test" || result) resultRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }, [busy, result]);

  const editing = Boolean(connection);
  const preset = PRESETS.find((p) => p.id === form.preset) ?? PRESETS[0];
  const set = (patch: Partial<FormState>) => {
    setForm((f) => ({ ...f, ...patch }));
    setResult(null);
  };

  const run = async <T,>(kind: NonNullable<typeof busy>, task: () => Promise<T>): Promise<T | undefined> => {
    setBusy(kind);
    setError(null);
    try {
      return await task();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur inattendue.");
    } finally {
      setBusy(null);
    }
  };

  const addModel = (raw: string) => {
    const names = raw.split(",").map((m) => m.trim()).filter(Boolean);
    if (!names.length) return;
    set({ models: [...new Set([...form.models, ...names])] });
    setModelInput("");
  };

  const insertVariable = (name: string) => {
    const el = bodyRef.current;
    const token = `"{{${name}}}"`;
    if (!el) return set({ body: form.body + token });
    const start = el.selectionStart;
    const next = form.body.slice(0, start) + token + form.body.slice(el.selectionEnd);
    set({ body: next });
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start + token.length, start + token.length);
    });
  };

  const save = () =>
    run("save", async () => {
      const input = toInput(form);
      const res = connection ? await api.updateConnection(connection.id, input) : await api.createConnection(input);
      onSaved(res.providers);
      onClose();
    });

  const test = () =>
    run("test", async () => {
      setResult(null);
      setResult(await api.testConnection(toInput(form), connection?.id));
    });

  const fetchModels = () =>
    run("models", async () => {
      const { models } = await api.fetchModels(toInput({ ...form, models: form.models.length ? form.models : ["_"] }), connection?.id);
      setSuggestions(models);
      if (!form.models.length && models.length) set({ models: [models[0]] });
    });

  const remove = () =>
    run("delete", async () => {
      if (!connection || !window.confirm(`Supprimer la connexion « ${connection.label} » ?`)) return;
      const res = await api.deleteConnection(connection.id);
      onSaved(res.providers);
      onClose();
    });

  const keyPlaceholder = connection?.apiKeyHint
    ? `Enregistrée (${connection.apiKeyHint}), laisser vide pour la garder`
    : form.kind === "openai" && !preset.key
      ? form.preset === "other"
        ? "Facultatif selon le service"
        : "Pas nécessaire en local"
      : "Collez votre clé API";

  const chooseKind = (kind: Kind) =>
    set({
      kind,
      baseUrl: kind === "openai" ? preset.baseUrl : "",
      models: kind === "anthropic" ? ["claude-sonnet-4-5"] : kind === "openai" ? [...preset.models] : [],
    });

  const choosePreset = (id: string) => {
    const next = PRESETS.find((p) => p.id === id) ?? PRESETS[0];
    set({
      preset: next.id,
      baseUrl: next.baseUrl,
      label: !form.label || PRESETS.some((p) => p.label === form.label) ? next.label : form.label,
      // Replace the models only if they were the previous service's defaults.
      models: form.models.join() === preset.models.join() || !form.models.length ? [...next.models] : form.models,
    });
    setSuggestions([]);
  };

  let step = 0;
  const section = (title: string, hint: string, aside?: ReactNode) => (
    <div className="form-section-head">
      <span className="step-num">{++step}</span>
      <div className="grow">
        <h3>{title}</h3>
        <p>{hint}</p>
      </div>
      {aside}
    </div>
  );

  const footer = (
    <>
      {editing && (
        <button type="button" className="btn btn-ghost btn-danger" onClick={remove} disabled={busy !== null}>
          <TrashIcon size={16} />
          <span className="hide-sm">Supprimer</span>
        </button>
      )}
      <span className="grow" />
      <button type="button" className="btn" onClick={test} disabled={busy !== null}>
        <PlayIcon size={15} weight="fill" /> {busy === "test" ? "Test en cours…" : "Tester"}
      </button>
      <button type="submit" form="connection-form" className="btn btn-brand" disabled={busy !== null}>
        {busy === "save" ? "Enregistrement…" : editing ? "Enregistrer" : "Ajouter la connexion"}
      </button>
    </>
  );

  return (
    <Dialog
      title={editing ? connection!.label : "Nouvelle connexion"}
      description={
        editing
          ? `${KIND_INFO[form.kind].title} · modifiez puis testez avant d'enregistrer.`
          : "Choisissez un type, renseignez l'accès, testez, et c'est prêt."
      }
      onClose={onClose}
      drawer
      footer={footer}
    >
      <form
        id="connection-form"
        className="form"
        onSubmit={(e) => {
          e.preventDefault();
          void save();
        }}
      >
        {!editing && (
          <section className="form-section">
            {section("Type de connexion", "Avec quoi les testeurs vont-ils discuter ?")}
            <div className="choice-grid" role="group" aria-label="Type de connexion">
              {(Object.keys(KIND_INFO) as Kind[]).map((kind) => {
                const info = KIND_INFO[kind];
                return (
                  <button key={kind} type="button" className="choice" aria-pressed={form.kind === kind} onClick={() => chooseKind(kind)}>
                    <info.Icon size={22} />
                    <strong>{info.title}</strong>
                    <span>{info.text}</span>
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {form.kind !== "custom" && (
          <section className="form-section" key={`access-${form.kind}`}>
            {section("Accès", "L'adresse du service et la clé. Elle est chiffrée sur le serveur.")}

            {form.kind === "openai" && (
              <div className="field-group">
                <span className="label">Service</span>
                <div className="pill-grid" role="group" aria-label="Service">
                  {PRESETS.map((p) => (
                    <button key={p.id} type="button" className="pill" aria-pressed={form.preset === p.id} onClick={() => choosePreset(p.id)}>
                      {p.id === "other" ? "Autre" : p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="field-group">
              <label className="label" htmlFor="c-label">
                Nom affiché
              </label>
              <input
                id="c-label"
                className="field"
                placeholder={preset.label}
                value={form.label}
                maxLength={60}
                onChange={(e) => set({ label: e.target.value })}
                required
              />
            </div>

            <div className="field-group">
              <label className="label" htmlFor="c-base">
                URL de l&apos;API {form.kind === "anthropic" && <span className="faint">(facultatif)</span>}
              </label>
              <input
                id="c-base"
                className="field mono"
                placeholder={form.kind === "anthropic" ? "https://api.anthropic.com" : "https://…/v1"}
                value={form.baseUrl}
                onChange={(e) => set({ baseUrl: e.target.value })}
                required={form.kind === "openai"}
              />
              {(form.preset === "ollama" || form.preset === "lmstudio") && form.kind === "openai" && (
                <p className="hint">Sans Docker, remplacez host.docker.internal par localhost.</p>
              )}
            </div>

            <div className="field-group">
              <label className="label" htmlFor="c-key">
                Clé API
              </label>
              <div className="input-with-button">
                <input
                  id="c-key"
                  className="field mono"
                  type={showKey ? "text" : "password"}
                  autoComplete="off"
                  placeholder={keyPlaceholder}
                  value={form.apiKey}
                  onChange={(e) => set({ apiKey: e.target.value })}
                  required={!connection?.apiKeyHint && (form.kind === "anthropic" || preset.key)}
                />
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setShowKey((v) => !v)}
                  aria-label={showKey ? "Masquer la clé" : "Afficher la clé"}
                >
                  {showKey ? <EyeSlashIcon size={18} /> : <EyeIcon size={18} />}
                </button>
              </div>
            </div>
          </section>
        )}

        {form.kind === "custom" && (
          <>
            <section className="form-section" key="request">
              {section("Requête", "Ce que Parley envoie à votre API à chaque message.")}
              <div className="field-group">
                <label className="label" htmlFor="c-label">
                  Nom affiché
                </label>
                <input
                  id="c-label"
                  className="field"
                  placeholder="Ex. : Agent support"
                  value={form.label}
                  maxLength={60}
                  onChange={(e) => set({ label: e.target.value })}
                  required
                />
              </div>

              <div className="field-group">
                <label className="label" htmlFor="c-url">
                  Endpoint
                </label>
                <div className="input-with-button">
                  <select
                    aria-label="Méthode HTTP"
                    className="select"
                    style={{ width: 92, flex: "none" }}
                    value={form.method}
                    onChange={(e) => set({ method: e.target.value as "POST" | "PUT" })}
                  >
                    <option>POST</option>
                    <option>PUT</option>
                  </select>
                  <input
                    id="c-url"
                    className="field mono"
                    placeholder="https://mon-agent.com/api/chat"
                    value={form.url}
                    onChange={(e) => set({ url: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="field-group">
                <span className="label">En-têtes</span>
                <div className="header-rows">
                  {form.headers.map((h, i) => (
                    <div key={i} className="input-with-button header-row">
                      <input
                        aria-label="Nom de l'en-tête"
                        className="field mono"
                        style={{ flex: "0 0 38%" }}
                        placeholder="X-Api-Key"
                        value={h.name}
                        onChange={(e) =>
                          set({ headers: form.headers.map((x, j) => (j === i ? { ...x, name: e.target.value } : x)) })
                        }
                      />
                      <input
                        aria-label="Valeur de l'en-tête"
                        className="field mono"
                        type="password"
                        autoComplete="off"
                        placeholder={h.hint ? `Enregistrée (${h.hint})` : "Valeur"}
                        value={h.value}
                        onChange={(e) =>
                          set({ headers: form.headers.map((x, j) => (j === i ? { ...x, value: e.target.value } : x)) })
                        }
                      />
                      <button
                        type="button"
                        className="icon-btn"
                        aria-label="Retirer l'en-tête"
                        onClick={() => set({ headers: form.headers.filter((_, j) => j !== i) })}
                      >
                        <XIcon size={16} />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => set({ headers: [...form.headers, { name: "", value: "" }] })}
                >
                  <PlusIcon size={14} /> Ajouter un en-tête
                </button>
                <p className="hint">Les valeurs sont chiffrées, comme les clés API.</p>
              </div>

              <div className="field-group">
                <label className="label" htmlFor="c-body">
                  Corps (JSON)
                </label>
                <textarea
                  id="c-body"
                  ref={bodyRef}
                  className="textarea mono code-area"
                  rows={6}
                  spellCheck={false}
                  value={form.body}
                  onChange={(e) => set({ body: e.target.value })}
                />
                <div className="var-chips" style={{ marginTop: 8, marginBottom: 0 }}>
                  {VARIABLES.map((v) => (
                    <button key={v.name} type="button" className="var-chip" onClick={() => insertVariable(v.name)} title={v.help}>
                      {`{{${v.name}}}`}
                    </button>
                  ))}
                </div>
                <p className="hint">Cliquez sur une variable pour l&apos;insérer au curseur. Survolez-la pour voir ce qu&apos;elle contient.</p>
              </div>
            </section>

            <section className="form-section" key="response">
              {section("Réponse", "Où Parley trouve le texte à afficher.")}
              <div className="field-group">
                <span className="label">Format</span>
                <div className="segmented" role="group" aria-label="Format de la réponse" style={{ width: "100%" }}>
                  {MODES.map(([mode, text]) => (
                    <button key={mode} type="button" aria-pressed={form.mode === mode} onClick={() => set({ mode })}>
                      {text}
                    </button>
                  ))}
                </div>
              </div>

              <div className="field-group">
                <label className="label" htmlFor="c-path">
                  Chemin du texte <span className="faint">(auto si vide)</span>
                </label>
                <input
                  id="c-path"
                  className="field mono"
                  placeholder="data.reply"
                  value={form.path}
                  disabled={form.mode === "json" && Boolean(form.template.trim())}
                  onChange={(e) => set({ path: e.target.value })}
                />
                <p className="hint">
                  Points pour descendre (<code>data.reply</code>), <code>-1</code> pour le dernier élément d&apos;une liste,{" "}
                  <code>|</code> pour proposer plusieurs chemins.
                </p>
              </div>

              <details className="advanced" open={Boolean(form.template || form.fallback) || undefined}>
                <summary>
                  <CaretRightIcon size={14} weight="bold" /> Options avancées
                </summary>
                <div className="collapse-inner" style={{ paddingTop: 14 }}>
                  {form.mode === "json" && (
                    <div className="field-group">
                      <label className="label" htmlFor="c-template">
                        Modèle de réponse <span className="faint">(remplace le chemin)</span>
                      </label>
                      <textarea
                        id="c-template"
                        className="textarea mono"
                        rows={3}
                        style={{ minHeight: 72 }}
                        spellCheck={false}
                        placeholder={"{{reply}}\n\nRéférence {{reference}}"}
                        value={form.template}
                        onChange={(e) => set({ template: e.target.value })}
                      />
                      <p className="hint">Compose le message avec plusieurs champs de la réponse JSON.</p>
                    </div>
                  )}
                  <div className="field-group">
                    <label className="label" htmlFor="c-fallback">
                      Message si aucune réponse
                    </label>
                    <textarea
                      id="c-fallback"
                      className="textarea"
                      rows={2}
                      style={{ minHeight: 60 }}
                      placeholder="Ex. : Merci, votre message est bien reçu. Un conseiller vous répond rapidement."
                      value={form.fallback}
                      onChange={(e) => set({ fallback: e.target.value })}
                    />
                    <p className="hint">
                      {form.deferredOn
                        ? "Affiché pendant l'attente de la réponse différée."
                        : "Affiché au lieu d'une erreur quand l'API répond sans texte."}{" "}
                      Peut utiliser des champs : <code>{"{{reference}}"}</code>.
                    </p>
                  </div>
                </div>
              </details>
            </section>

            <section className="form-section" key="deferred">
              {section(
                "Réponse différée",
                "Quand un humain valide la réponse : Parley patiente et l'affiche dès qu'elle arrive.",
                <label className="switch">
                  <input type="checkbox" checked={form.deferredOn} onChange={(e) => set({ deferredOn: e.target.checked })} />
                  <span aria-hidden="true" />
                  <span className="sr-only">Activer la réponse différée</span>
                </label>,
              )}
              <div className={`collapse${form.deferredOn ? " open" : ""}`} aria-hidden={!form.deferredOn}>
                <div>
                  <div className="collapse-inner">
                    <div className="field-group">
                      <span className="label">Quand attendre</span>
                      <div className="segmented" role="group" aria-label="Quand attendre" style={{ width: "100%" }}>
                        <button
                          type="button"
                          aria-pressed={form.deferredWhen === "empty"}
                          onClick={() => set({ deferredWhen: "empty" })}
                          tabIndex={form.deferredOn ? 0 : -1}
                        >
                          Si pas de réponse immédiate
                        </button>
                        <button
                          type="button"
                          aria-pressed={form.deferredWhen === "always"}
                          onClick={() => set({ deferredWhen: "always" })}
                          tabIndex={form.deferredOn ? 0 : -1}
                        >
                          Toujours
                        </button>
                      </div>
                    </div>
                    <div className="field-group">
                      <label className="label" htmlFor="c-def-url">
                        Adresse de suivi (GET)
                      </label>
                      <input
                        id="c-def-url"
                        className="field mono"
                        placeholder="https://mon-api.com/tickets/{{reference}}"
                        value={form.deferredUrl}
                        onChange={(e) => set({ deferredUrl: e.target.value })}
                        required={form.deferredOn}
                        tabIndex={form.deferredOn ? 0 : -1}
                      />
                      <p className="hint">
                        Les <code>{"{{champ}}"}</code> viennent de la première réponse. Les mêmes en-têtes sont envoyés.
                      </p>
                    </div>
                    <div className="field-group">
                      <label className="label" htmlFor="c-def-path">
                        Chemin de la réponse attendue
                      </label>
                      <input
                        id="c-def-path"
                        className="field mono"
                        placeholder="messages[sender!=CUSTOMER].-1.content"
                        value={form.deferredPath}
                        onChange={(e) => set({ deferredPath: e.target.value })}
                        required={form.deferredOn}
                        tabIndex={form.deferredOn ? 0 : -1}
                      />
                      <p className="hint">
                        <code>liste[champ=valeur]</code> filtre une liste. Dès que le texte trouvé change, il est affiché.
                      </p>
                    </div>
                    <div className="form-row">
                      <div className="field-group">
                        <label className="label" htmlFor="c-def-int">
                          Vérifier toutes les
                        </label>
                        <div className="unit-field">
                          <input
                            id="c-def-int"
                            className="field"
                            type="number"
                            min={3}
                            max={300}
                            value={form.deferredInterval}
                            onChange={(e) => set({ deferredInterval: e.target.value })}
                            tabIndex={form.deferredOn ? 0 : -1}
                          />
                          <span>s</span>
                        </div>
                      </div>
                      <div className="field-group">
                        <label className="label" htmlFor="c-def-timeout">
                          Abandonner après
                        </label>
                        <div className="unit-field">
                          <input
                            id="c-def-timeout"
                            className="field"
                            type="number"
                            min={1}
                            max={10080}
                            value={form.deferredTimeout}
                            onChange={(e) => set({ deferredTimeout: e.target.value })}
                            tabIndex={form.deferredOn ? 0 : -1}
                          />
                          <span>min</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </section>
          </>
        )}

        <section className="form-section">
          {section(
            "Modèles",
            form.kind === "custom"
              ? "Facultatif : seulement si votre API accepte un nom de modèle."
              : "Le premier est proposé par défaut dans les sessions.",
          )}
          {form.models.length > 0 && (
            <div className="model-chips">
              {form.models.map((m, i) => (
                <span key={m} className={`model-chip${i === 0 ? " first" : ""}`}>
                  {m}
                  <button type="button" aria-label={`Retirer ${m}`} onClick={() => set({ models: form.models.filter((x) => x !== m) })}>
                    <XIcon size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}
          <div className="input-with-button">
            <input
              id="c-model"
              aria-label="Ajouter un modèle"
              className="field mono"
              list="c-model-list"
              placeholder={form.kind === "custom" ? "default" : "Nom du modèle puis Entrée"}
              value={modelInput}
              onChange={(e) => setModelInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === ",") {
                  e.preventDefault();
                  addModel(modelInput);
                }
              }}
              onBlur={() => addModel(modelInput)}
            />
            <datalist id="c-model-list">
              {suggestions
                .filter((s) => !form.models.includes(s))
                .map((s) => (
                  <option key={s} value={s} />
                ))}
            </datalist>
            {form.kind !== "custom" && (
              <button type="button" className="btn" onClick={fetchModels} disabled={busy !== null}>
                <CloudArrowDownIcon size={16} /> {busy === "models" ? "Recherche…" : "Récupérer"}
              </button>
            )}
          </div>
          {suggestions.length > 0 && (
            <p className="hint" style={{ marginTop: -6 }}>
              {suggestions.length} modèles trouvés : commencez à taper pour les voir.
            </p>
          )}
        </section>

        {busy === "test" && (
          <div className="test-result pending" role="status">
            <div className="test-head">
              <span className="typing-dots" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
              Envoi d&apos;un message de test…
            </div>
          </div>
        )}

        {result && (
          <div className={`test-result ${result.ok ? "ok" : "fail"}`} role="status">
            <div className="test-head">
              {result.ok ? <CheckCircleIcon size={18} weight="fill" /> : <WarningCircleIcon size={18} weight="fill" />}
              {result.ok ? `Ça marche · ${result.ms} ms` : "Échec du test"}
            </div>
            {result.text && <p className="test-text">{result.text}</p>}
            {result.error && <p className="test-text">{result.error}</p>}
            {result.raw && (
              <details>
                <summary>Réponse brute</summary>
                <pre>{result.raw}</pre>
              </details>
            )}
          </div>
        )}

        {error && (
          <p className="alert" role="alert">
            {error}
          </p>
        )}
        <div ref={resultRef} aria-hidden="true" style={{ marginTop: -16 }} />
      </form>
    </Dialog>
  );
}
