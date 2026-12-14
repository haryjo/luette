# Security policy

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Use GitHub's private reporting instead: **Security → Report a vulnerability** on the repository page. Include the version, the steps to reproduce and the impact you see. You should get an answer within a few days.

## Supported versions

Only the latest release receives security fixes.

## How Luette protects data

- API keys and header values saved from the interface are encrypted (AES-256-GCM) with a key derived from the server secret, and are never sent back to the browser.
- The owner code is hashed with scrypt. Sessions and share links are HMAC-signed tokens with an expiration date.
- Only the owner can manage connections and test sessions and read every conversation.
- Testers join one session through a signed, expiring link and, when the session requires it, a 6-digit PIN (encrypted at rest, rate limited per device and per session). Their cookie is valid for that session only; every request checks that they are the author of the conversation.
- Closing a session blocks it immediately; revoking invalidates every link and signs every tester out.
- Everything is stored in `DATA_DIR` (`data/` by default). Keep this folder private and backed up: `secret.key` decrypts the saved API keys.

## Deployment checklist

- Choose the owner code right after deploying (or set `ACCESS_CODE`): until then, the first visitor can claim the instance.
- Never use `OPEN_MODE=true` on a server reachable from the internet: anybody could add connections and make the server call any URL.
- Serve Luette over HTTPS behind a reverse proxy and set `TRUST_PROXY=true` so rate limiting sees real client IPs.
- The owner can point custom connections to any URL, including private network addresses (needed for local models). Treat the owner code like a server password.
