<img src="docs/logo.svg" width="64" alt="Luette logo" />

# Luette

[![CI](https://github.com/haryjo/luette/actions/workflows/ci.yml/badge.svg)](https://github.com/haryjo/luette/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-FF6A2B.svg)](LICENSE)

**Luette is a self-hosted playground to test AI chats, a bit like Expo Go but for chatbots.** Create a test session for any LLM or your own agent API, share it with a QR code (and an optional PIN), let people test on their phone, and read back every conversation, tester by tester.

The name is French for *uvula*, the small part of the throat that helps us speak.

[Version française](README.fr.md)

![Luette owner workspace: test sessions, conversations grouped by tester, live preview](docs/screenshot-desktop.png)

## Why

You built an agent (a custom API, an n8n workflow, a prompt on top of a model) and you want real people to try it before going live. Chat UIs like LibreChat or Open WebUI are made for daily use by a team, and observability tools like Langfuse need code changes. Luette sits in between:

- **Connect anything**: OpenAI, Anthropic, any OpenAI-compatible API (OpenRouter, Groq, Mistral, Gemini, Ollama, LM Studio…) or **any HTTP endpoint** with a configurable request body and response format.
- **Several sessions at once**: "Support agent" on your API, "Llama test" on Ollama… each with its own assistant, QR code and optional 6-digit PIN, like a Zoom meeting.
- **Share in one scan**: a signed link that expires, scoped to one session. Testers land in the chat on their phone, no account needed.
- **Review every tester**: conversations are grouped by tester and update live; testers only see an assistant name, never the model, connection or instructions.
- **Configure from the interface**: add connections, test them, fetch model lists. API keys are encrypted on the server and never sent back to the browser.
- **Lightweight**: Next.js, no database (JSON files), one `docker compose up`.

<p align="center">
  <img src="docs/screenshot-join.png" width="260" alt="Joining a session with a PIN">
  <img src="docs/screenshot-mobile.png" width="260" alt="A tester chatting on a phone">
</p>

## Quick start

With Docker:

```bash
git clone https://github.com/haryjo/luette.git
cd luette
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

| Concept | What it is |
| --- | --- |
| **Connection** | An API: OpenAI or Anthropic key, Ollama, your HTTP agent… |
| **Test session** | An assistant (connection + model + instructions + welcome message) shared by QR code |
| **Conversation** | One thread between a tester and the assistant; testers can open several |

**Owner** (signed in with the code): sessions on the left, their conversations grouped by tester in the middle, the selected conversation in a phone or desktop preview. **Share** shows the QR code, link and PIN; **Settings** edits, closes or deletes the session; **Revoke** invalidates every link already sent and signs every tester out. **Test** lets you chat with the assistant yourself.

![Sharing a session: QR code, PIN and link](docs/screenshot-share.png)

**Tester** (came with the QR code): enters the PIN if the session requires one and an optional first name (otherwise "Testeur 3"), then sees only their own conversations in that session.

## Connecting your own agent

The connection form has three families:

- **Model (LLM)**: pick the provider by its logo: OpenAI, Anthropic, Gemini, Mistral, Groq, DeepSeek, OpenRouter, Ollama, LM Studio, or any other OpenAI-compatible API.
- **Agent**: ready-made setups, only an address, a key and one option to fill in:
  - **LangGraph**: `langgraph dev` server or LangSmith deployment, calls `/runs/wait` with the whole history (`X-Api-Key`, optional locally); option: assistant or graph name.
  - **CrewAI**: deployed crew (AMP); Luette calls `/kickoff`, shows a waiting bubble and follows `/status/{kickoff_id}` until `result.output` arrives; option: the crew input that receives the message.
  - **n8n**: production URL of a Chat Trigger node; sends `chatInput` and `sessionId` (the conversation, for agent memory).

  "Customize the request and the response" opens the full API settings, prefilled.
- **API**: any HTTP endpoint, described below.

For **API**:

- **URL and method** (`POST` or `PUT`), optional **headers** (values are encrypted).
- **Request body**: a JSON template. Click a variable to insert it:

  | Variable | Value |
  | --- | --- |
  | `{{lastMessage}}` | Last user message |
  | `{{messages}}` | Full history `[{ "role", "content" }]` |
  | `{{chatMessages}}` | History with the system prompt first (OpenAI format) |
  | `{{conversationId}}` | Stable conversation id, handy for agent memory |
  | `{{userName}}` | Tester's first name (or "Testeur 3"), e.g. as a customer name |
  | `{{messageId}}` | Unique id per call, as a de-duplication key |
  | `{{system}}` | System instructions typed in the interface |
  | `{{model}}` | Model picked in the selector |

  A value that is exactly `"{{messages}}"` becomes the array itself.
- **Response format**: `JSON` (text read at a dot path such as `data.reply` or `output`, auto-detected when empty), plain `text`, `SSE` stream or `NDJSON` stream. Paths accept negative indexes (`replies.-1.content` = last reply) and alternatives (`reply | message`).
- **Response template** (JSON): compose the message from several fields, e.g. `{{replies.-1.content}}` plus `Ticket {{reference}}`.
- **Fallback message**: shown instead of a red error when the API answers without text (request handed over to a human, proposal waiting for validation…). It also replaces a reply identical to the previous one, for APIs that return the whole thread.
- **Deferred replies**: for APIs where a human validates the answer, Luette shows a waiting bubble and polls a follow-up address (e.g. `https://…/tickets/{{reference}}`, same headers) until a new text appears at a path such as `messages[sender!=CUSTOMER].-1.content`, then shows it, even minutes later. Polling happens only while someone looks at the conversation, at most once per interval, so there is no background job and nothing is lost on restart.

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
| `DATA_DIR` | `data` | Sessions, conversations, connections, owner code, secret |
| `MAX_CONCURRENT_REPLIES` | `20` | Replies generated at the same time, all testers together |
| `RATE_LIMIT_MAX` / `RATE_LIMIT_WINDOW_SECONDS` | `20` / `60` | Messages per device and window |
| `RATE_LIMIT_GLOBAL_MAX` | `300` | Ceiling for the whole instance |
| `MAX_INPUT_CHARS` / `MAX_HISTORY_MESSAGES` | `4000` / `40` | Message and history limits |
| `TRUST_PROXY` | `false` | Use `X-Forwarded-For` behind your reverse proxy |

Providers can also come from the environment (`OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `COMPAT_BASE_URL`, `CUSTOM_API_URL`…) or from a JSON file (`config/providers.json`, see [the example](config/providers.example.json)). They show up as read-only in the Connections screen, which is handy for automated deployments.

## Security

- API keys and header values saved from the interface are encrypted with AES-256-GCM; the browser only ever sees a hint like `sk-…a4F2`.
- The owner code is hashed with scrypt; sessions and share links are HMAC-signed and expire.
- Only the owner can manage connections and sessions and read every conversation.
- A tester's access is scoped to one session: a signed link with an expiry, an optional PIN (encrypted at rest, 5 attempts per device and 50 per session every 10 minutes), then an `HttpOnly` cookie for that session only. The server checks authorship on every request and always takes the model, connection and instructions from the session, never from the browser.
- Closing a session blocks it immediately; revoking invalidates every link and tester at once.
- A cap on simultaneous replies (`MAX_CONCURRENT_REPLIES`) and per-tester rate limits protect your APIs and your bill.
- Input validation (zod), per-device and global rate limiting, brute-force protection on the code.
- Markdown replies are rendered without `innerHTML`; links are limited to http(s).

**Back up and protect `data/`**: it holds `secret.key`, which decrypts the saved keys. Losing it means typing the keys again.

> **First launch**: the first visitor chooses the owner code. On a public server, open it right after deploying, or set `ACCESS_CODE` in `.env`.

Found a vulnerability? See [SECURITY.md](SECURITY.md).

### Dokploy and other reverse proxies

Use `docker-compose.dokploy.yml`: it publishes no host port (port 3000 is often taken, by Dokploy itself), the proxy reaches the container through the Docker network. In Dokploy set it as the *Compose Path*, add the domain in *Domains* (service `luette`, port 3000), and set `PUBLIC_URL`, `TRUST_PROXY=true` and `ACCESS_CODE` in *Environment*.

### Upgrading from Parley

Luette was called Parley before 1.8.0. To keep your data with Docker Compose, copy the old volume once (replace `chat` with your project folder name):

```bash
docker compose down --remove-orphans
docker volume create chat_luette-data
docker run --rm -v chat_parley-data:/from -v chat_luette-data:/to alpine sh -c "cp -a /from/. /to/"
docker compose up -d --build
```

## Deployment

- **VPS with Docker**: `docker compose up -d --build` behind an HTTPS reverse proxy (Caddy, Traefik, nginx) and set `TRUST_PROXY=true`. With nginx keep `proxy_buffering off;` for streaming.
- **Prebuilt image**: `docker pull ghcr.io/haryjo/luette:latest` (published for each release), mount a volume on `/app/data`.
- **Backups**: with Compose, data lives in the `luette-data` volume: `docker compose cp luette:/app/data ./backup`.
- **PaaS** (Railway, Render, Fly.io, Coolify, Dokploy…): use the Dockerfile and a persistent volume for `/app/data`.

Luette keeps its rate limiter in memory and its data in files: run a single instance.

## Development

```bash
npm run dev        # http://localhost:3000
npm run lint
npm run typecheck
npm run build
```

```
src/
├── app/                  Pages (workspace, access, setup, join, tester) and API routes
├── components/
│   ├── workspace/        Owner workspace: sessions, conversations, connections
│   ├── tester/           Tester app
│   └── chat/             Chat screen and Markdown renderer
└── lib/
    ├── providers/        OpenAI, Anthropic, custom HTTP and demo providers + registry
    ├── connections/      Connections saved from the interface (encrypted)
    ├── spaces/           Test sessions and conversations (JSON files), access rules
    ├── chat/             History, streaming, rate limiting
    └── security/         Tokens, owner code, encryption, sessions
```

To support a new kind of API, write a provider (an object with a `stream()` async generator yielding text) in `src/lib/providers/`, and register its type in `registry.ts` and the connection schema. The [French README](README.fr.md#ajouter-un-nouveau-type-de-fournisseur) has a full example.

The interface is in French for now; translations are welcome.

## Contributing

Issues and pull requests are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). Service logos come from [@lobehub/icons](https://github.com/lobehub/lobe-icons) (MIT); names and logos belong to their owners and only identify each service.
