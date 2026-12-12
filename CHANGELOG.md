# Changelog

All notable changes to this project are documented here. The format follows [Keep a Changelog](https://keepachangelog.com/) and versions follow [Semantic Versioning](https://semver.org/).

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
