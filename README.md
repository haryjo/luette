# Parley

[![CI](https://github.com/haryjo/parley/actions/workflows/ci.yml/badge.svg)](https://github.com/haryjo/parley/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-6852D6.svg)](LICENSE)

**Parley is a self-hosted playground to test AI chats, a bit like Expo Go but for chatbots.** Connect any LLM or your own agent API, share it with a QR code, and read back every conversation your testers had.

[Version française](README.fr.md)

![Parley on desktop: sessions, phone preview and settings](docs/screenshot-desktop.png)

## Why

You built an agent (a custom API, an n8n workflow, a prompt on top of a model) and you want real people to try it before going live. Chat UIs like LibreChat or Open WebUI are made for daily use by a team, and observability tools like Langfuse need code changes. Parley sits in between:

- **Connect anything**: OpenAI, Anthropic, any OpenAI-compatible API (OpenRouter, Groq, Mistral, Gemini, Ollama, LM Studio…) or **any HTTP endpoint** with a configurable request body and response format.
- **Share in one scan**: a QR code with a signed link that expires. Testers land in the chat on their phone, no account needed.
- **Review every session**: conversations are saved with the tester's name, so you can read what happened, model by model.
- **Configure from the interface**: add connections, test them, fetch model lists. API keys are encrypted on the server and never sent back to the browser.
- **Lightweight**: Next.js, no database (JSON files), one `docker compose up`.

<p align="center"><img src="docs/screenshot-mobile.png" width="300" alt="Parley on a phone"></p>

## Quick start

With Docker:

```bash
git clone https://github.com/haryjo/parley.git
cd parley
cp .env.example .env
docker compose up -d --build
```

Open http://localhost:3000, choose your owner code, then add a connection from the **Connections** screen. That's it: no file to edit.

Without Docker (Node.js 20.9+):

```bash
npm install
npm run dev
```

To let phones on your Wi‑Fi reach your computer, set `PUBLIC_URL=http://<your-local-ip>:3000` in `.env` (otherwise the QR code points to `localhost`).

## How it works

| Who | What they see |
| --- | --- |
| **Owner** (signed in with the code) | All sessions with the tester's name, connections, share button |
| **Tester** (came with a QR code) | Their own sessions only, on a phone-friendly chat |

1. **Connections**: add a model or an API, click **Test** to check the reply, save.
2. **Sessions**: open a new session, pick a model, chat. Switch models mid-session; each reply keeps the model that produced it.
3. **Share**: the QR code carries a signed token valid from 1 hour to 7 days.
4. **Review**: testers' sessions appear in your list (refreshed every 20 s).

On desktop the chat is shown inside a phone or desktop frame; on phones the app becomes a messenger-style list → conversation flow.

## Connecting your own agent

Choose **Custom API** in the connection form:

- **URL and method** (`POST` or `PUT`), optional **headers** (values are encrypted).
- **Request body**: a JSON template. Click a variable to insert it:

  | Variable | Value |
  | --- | --- |
  | `{{lastMessage}}` | Last user message |
  | `{{messages}}` | Full history `[{ "role", "content" }]` |
  | `{{chatMessages}}` | History with the system prompt first (OpenAI format) |
  | `{{conversationId}}` | Stable session id, handy for agent memory |
  | `{{system}}` | System instructions typed in the interface |
  | `{{model}}` | Model picked in the selector |

  A value that is exactly `"{{messages}}"` becomes the array itself.
- **Response format**: `JSON` (text read at a dot path such as `data.reply` or `output`, auto-detected when empty), plain `text`, `SSE` stream or `NDJSON` stream.

Example for an n8n Chat Trigger webhook: body `{"chatInput": "{{lastMessage}}", "sessionId": "{{conversationId}}"}`, response path `output`.

The **Test** button shows the extracted text and the raw response, so you can find the right path in seconds.

## Configuration

Everything can be done from the interface. Environment variables are optional and documented in [`.env.example`](.env.example):

| Variable | Default | Purpose |
| --- | --- | --- |
| `PUBLIC_URL` | request URL | Address used in share links and QR codes |
| `ACCESS_CODE` | empty | Owner code; empty = chosen in the browser on first launch |
| `OPEN_MODE` | `false` | No code at all (local use only) |
| `AUTH_SECRET` | auto | Signs sessions and encrypts keys; generated in `data/secret.key` if empty |
| `DATA_DIR` | `data` | Sessions, connections, owner code, secret |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_SECONDS` | `20` / `60` | Messages per device and window |
| `RATE_LIMIT_GLOBAL_MAX` | `300` | Ceiling for the whole instance |
| `MAX_INPUT_CHARS` / `MAX_HISTORY_MESSAGES` | `4000` / `40` | Message and history limits |
| `TRUST_PROXY` | `false` | Use `X-Forwarded-For` behind your reverse proxy |

Providers can also come from the environment (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `COMPAT_BASE_URL`, `CUSTOM_API_URL`…) or from a JSON file (`config/providers.json`, see [the example](config/providers.example.json)). They show up as read-only in the Connections screen, which is handy for automated deployments.

## Security

- API keys and header values saved from the interface are encrypted with AES-256-GCM; the browser only ever sees a hint like `sk-…a4F2`.
- The owner code is hashed with scrypt; sessions and share links are HMAC-signed and expire.
- Only the owner can manage connections and read every session; testers only see their own.
- Input validation (zod), per-device and global rate limiting, brute-force protection on the code.
- Markdown replies are rendered without `innerHTML`; links are limited to http(s).

**Back up and protect `data/`**: it holds `secret.key`, which decrypts the saved keys. Losing it means typing the keys again.

> **First launch**: the first visitor chooses the owner code. On a public server, open it right after deploying, or set `ACCESS_CODE` in `.env`.

Found a vulnerability? See [SECURITY.md](SECURITY.md).

## Deployment

- **VPS with Docker**: `docker compose up -d --build` behind an HTTPS reverse proxy (Caddy, Traefik, nginx) and set `TRUST_PROXY=true`. With nginx keep `proxy_buffering off;` for streaming.
- **Prebuilt image**: `docker pull ghcr.io/haryjo/parley:latest` (published for each release), mount a volume on `/app/data`.
- **Backups**: with Compose, data lives in the `parley-data` volume: `docker compose cp parley:/app/data ./backup`.
- **PaaS** (Railway, Render, Fly.io, Coolify, Dokploy…): use the Dockerfile and a persistent volume for `/app/data`.

Parley keeps its rate limiter in memory and its data in files: run a single instance.

## Development

```bash
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm run build
```

```
src/
├── app/                  Pages (playground, access, setup) and API routes
├── components/
│   ├── workspace/        Layout, sessions, connections, dialogs
│   └── chat/             Chat screen and Markdown renderer
└── lib/
    ├── providers/        OpenAI, Anthropic, custom HTTP and demo providers + registry
    ├── connections/      Connections saved from the interface (encrypted)
    ├── sessions/         Session store (JSON files) and visibility rules
    ├── chat/             History, streaming, rate limiting
    └── security/         Tokens, owner code, encryption, sessions
```

To support a new kind of API, write a provider (an object with a `stream()` async generator yielding text) in `src/lib/providers/`, and register its type in `registry.ts` and the connection schema. The [French README](README.fr.md#ajouter-un-nouveau-type-de-fournisseur) has a full example.

The interface is in French for now; translations are welcome.

## Contributing

Issues and pull requests are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE)
