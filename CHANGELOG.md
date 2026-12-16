# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/) and versions follow [Semantic Versioning](https://semver.org/).

## [1.8.3] - 2026-12-16

### Added
- `docker-compose.dokploy.yml` for Dokploy and other reverse proxies: no published host port, so it no longer fails with "port is already allocated".

## [1.8.2] - 2026-12-15

### Fixed
- With no connection yet, "Connexions" and "Ajouter une connexion" seemed to do nothing (the page was already open). They now open the add form.
- The banner no longer talks about the demo model when the demo is turned off.

## [1.8.1] - 2026-12-15

### Changed
- New logo: a quarter circle (an open mouth, or a speech bubble with its corner as the tail) with the uvula hanging inside.
- Flat buttons: no glow under the main buttons, no halo on selected cards, no lift on hover.
- Calmer avatars, drawn by Luette itself (no dependency): a soft tint with one geometric mark for assistants (echoing the logo), a simple silhouette for testers, solid orange for you. Colors follow the light and dark themes.

### Removed
- The DiceBear dependency.

## [1.8.0] - 2026-12-15

### Changed
- **New name: Luette** (French for uvula, the small part of the throat that helps us speak), with a new logo: an arch and the hanging uvula on an orange tile.
- **New colors**: modern orange (`#FF6A2B`, dark ink text on it for contrast) with an electric indigo accent (`#6D6AFF`) for links, steps, variables and information; warmer neutrals in both themes.
- **Generated avatars** instead of initials (DiceBear, CC0 styles, made locally): abstract shapes on a rounded square for assistants, friendly faces on a circle for testers, a distinct one for you.
- Docker: service, image, container and volume are now `luette` / `luette-data`; GitHub image `ghcr.io/<owner>/luette`.

### Upgrading from Parley
- Copy the old `parley-data` volume into `luette-data` once (command in the README, Docker section). Saved keys stay readable.
- Session cookies were renamed: sign in again once, testers scan the QR code again.

## [1.7.0] - 2026-12-14

### Added
- **Agents**: ready-made connections for **LangGraph** (`/runs/wait`, full history), **CrewAI** (`/kickoff` then `/status` until the result, with a waiting bubble) and **n8n** (Chat Trigger). Three fields to fill in; "Customize" opens the full API settings, prefilled.
- **Service logos** in the connection form and on the connection cards (from @lobehub/icons, MIT).
- Replies given as content blocks (`[{ "type": "text", "text": … }]`) are read as text.

### Changed
- The connection form has three families: **Model (LLM)**, **Agent** and **API**. Anthropic is now one provider among the others; Parley still uses its native protocol.
- Connection cards show the model count only when models are set.

## [1.6.0] - 2026-12-14

### Changed
- **Simpler owner layout**: one sidebar (sessions, connections, theme, sign out) and a main area with the session header, its conversations and the live preview. No more separate top bar and icon rail.
- **Connections page**: cards in a grid with an on/off switch, an "add" card and the access code at the bottom.
- **Connection form** redesigned as a side drawer (a sheet on phones): type chosen with cards, services as pills, numbered sections (access, request, response, deferred reply, models), advanced options folded away, buttons pinned at the bottom and the test result scrolled into view.
- Calmer visual style: no colored bar on selected items, softer surfaces, status dots, clearer empty states and a three-step welcome screen.

### Added
- Smooth motion: screens slide in on phones, lists appear item by item, dialogs and drawers ease in, the deferred-reply settings unfold. All of it is turned off when the system asks for reduced motion.
- Dialogs focus their first field on large screens, lock the page scroll and give focus back when they close.

## [1.5.1] - 2026-12-14

### Fixed
- The connection test uses a new conversation id each time, so ticket-based APIs do not answer with a reply from an earlier test.

## [1.5.0] - 2026-12-14

### Added
- **Deferred replies** for custom APIs: when a human validates the answer, testers see a waiting bubble and the real reply appears as soon as it is sent. Parley polls a follow-up address while the conversation is open (interval and timeout configurable).
- Paths can filter lists: `messages[sender!=CUSTOMER].-1.content`.
- The connection test checks the follow-up address too.

## [1.4.0] - 2026-12-14

### Added
- Custom APIs: **fallback message** shown instead of an error when the API answers without text (for instance a request waiting for a human), also used when the API repeats its previous reply.
- Custom APIs: **response template** composing the message from several JSON fields.
- Paths accept negative indexes (`replies.-1.content`) and alternatives (`reply | message`).
- New body variables `{{userName}}` (tester's name) and `{{messageId}}` (unique per call).

## [1.3.0] - 2026-12-12

### Added
- **Test sessions**: each session binds an assistant (connection, model, instructions, welcome message) to its own QR code; run several at once.
- **Optional 6-digit PIN** per session, like a meeting code, with brute-force protection.
- **Conversations grouped by tester** in the owner workspace, with live read-only view; owners can also test a session themselves.
- **Tester app** (`/t/<session>`): testers see only an assistant name and their own conversations, and can open several.
- Close a session, draw a new PIN, or revoke every link and tester at once.
- `MAX_CONCURRENT_REPLIES` caps the replies generated at the same time.

### Changed
- The share button moved into each session; links last up to 30 days (`SHARE_MAX_TTL_HOURS`).
- `MAX_SESSION_MESSAGES` is now `MAX_CONVERSATION_MESSAGES`.
- Data now lives in `data/spaces/`. Conversations from 1.1 and 1.2 (`data/sessions/`) are not imported.

## [1.2.0] - 2026-12-12

### Added
- **Connections screen**: add, edit, enable or disable OpenAI, Anthropic, OpenAI-compatible (with presets) and custom HTTP connections from the interface.
- **Test button** showing the extracted text, the duration and the raw response; **model list fetching** for OpenAI-style and Anthropic APIs.
- **First-launch setup**: the owner chooses the access code in the browser; it can be changed later.
- API keys and header values encrypted at rest (AES-256-GCM); server secret generated automatically when `AUTH_SECRET` is empty.
- `OPEN_MODE` for local use without any code.
- English README, contributing guide, security policy, CI and Docker image publishing.

### Changed
- Without `ACCESS_CODE`, Parley no longer runs in open mode by default: it asks for an owner code on first launch. Set `OPEN_MODE=true` to keep the previous behaviour.
- Docker Compose stores data in the `parley-data` named volume (correct permissions on every OS).
- Session previews no longer show Markdown markers.

## [1.1.0] - 2026-12-12

### Added
- Saved sessions: open, resume, rename, review and delete conversations; testers' names; automatic list refresh.
- Playground layout with a phone or desktop preview, messenger-style chat, Inter font and Phosphor icons.
- Sessions API and Docker volume for data.

## [1.0.0] - 2026-12-05

### Added
- First release: streaming chat with OpenAI, Anthropic, OpenAI-compatible and custom HTTP APIs, QR code sharing with signed expiring links, access code, rate limiting, Docker setup.
