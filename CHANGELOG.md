# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/) and versions follow [Semantic Versioning](https://semver.org/).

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
