# Contributing to Parley

Thanks for taking the time to help. Parley is a small project: issues, fixes, new provider types and translations are all welcome.

## Before you start

- For a bug, open an issue with the steps to reproduce, what you expected and what happened. Remove API keys and personal data from logs.
- For a new feature, open an issue first so we can agree on the approach. Parley aims to stay small: one command to run, no database, nothing superfluous.
- Security problems go through [SECURITY.md](SECURITY.md), not public issues.

## Development setup

```bash
git clone https://github.com/haryjo/parley.git
cd parley
npm install
npm run dev
```

Open http://localhost:3000, choose an owner code, then add a connection. Without any API key, the offline demo model lets you work on the interface. Set `OPEN_MODE=true` in `.env` to skip the code while developing.

## Pull requests

1. Create a branch from `main`.
2. Keep the change focused; update the README (English and French) when behaviour or configuration changes.
3. Make sure these pass:

   ```bash
   npm run lint
   npm run typecheck
   npm run build
   ```

4. Use conventional commit messages: `feat:`, `fix:`, `docs:`, `refactor:`, `chore:`, `style:`.
5. Describe what changed and how you tested it in the pull request.

## Code guidelines

- TypeScript strict mode, Next.js App Router, server components by default; `"use client"` only where interaction needs it.
- Secrets never reach client code: anything touching provider keys lives in `src/lib/providers` or `src/lib/connections` and is only imported on the server.
- Validate every request body with zod (`src/lib/validation.ts`, `src/lib/connections/schema.ts`).
- Comments explain *why*, not *what*.
- Styles live in `src/styles/globals.css` with CSS variables; reuse the existing tokens.

## Adding a provider type

See "Ajouter un nouveau type de fournisseur" in [README.fr.md](README.fr.md#ajouter-un-nouveau-type-de-fournisseur): a provider is an object whose `stream()` async generator yields text chunks; streaming, saving, errors and timeouts are handled for you.

## Translations

The interface is currently in French. If you want to work on internationalisation, open an issue first: the plan is to extract strings into simple dictionaries without adding a heavy dependency.
