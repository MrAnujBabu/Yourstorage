---
name: red-team-security-audit
description: Adversarial security review of Studywithanuj — a local-first browser app and Capacitor Android APK that talks directly to Telegram. Covers credential and session leakage, the encrypted login vault, catalog import, file-name and link handling, XSS, WebView and file-sharing exposure, deep links, the offline worker, dependencies and the GitHub APK workflow. Use for "security audit", "pentest", "hack test", "is my app safe", before a release, or after changes to Telegram sign-in, storage, file opening, the APK or the workflow.
---

# Red-Team Security Audit — Studywithanuj

Assume every safeguard is broken until a probe shows otherwise.

## Studywithanuj ground rules (apply to every step)

- 100% local-first: no Lovable Cloud, Supabase, database, auth backend, AI Gateway, payments or analytics service. Data lives in IndexedDB (`src/lib/local-pdf-store.ts`), memory and the user's Telegram account (GramJS, `src/lib/telegram-bridge.ts`).
- Never change the `nodePolyfills` block or the `crypto` override in `vite.config.ts`.
- Read `AGENTS.md`, `LOVABLE_SYSTEM_PROMPT.md`, `PROJECT_RECOVERY.md` and `roadmap.md` first; run `bun run test --maxWorkers=2` before and after; change only what was asked.
- Android app: Capacitor, `capacitor.config.ts` (`com.studywithanuj.app`, `webDir: dist/capacitor`), pages built by `bun run build:apk-web` (`scripts/build-capacitor.mjs`), APK built only by `.github/workflows/android-apk.yml`. The `android/` folder is generated in CI and is not in the repository.

Not applicable here, say so in one line and move on: database row security, server roles, payments, webhooks, server-side request forgery, AI prompt injection. The app has none of these.

## Attacker matrix — walk every row

| # | Vector | Attacker goal | Probe |
| --- | --- | --- | --- |
| 1 | Credential leak | Read API Hash, phone, OTP, 2FA, session | `rg -n "console\.|reportTelegramAuthError|setError\(" src` — only fixed safe messages from `telegram-security.ts`; no raw provider error, message or URL in logs or UI |
| 2 | Vault weakness | Decrypt the saved login | `session-vault.ts`: PBKDF2-SHA256 250,000, AES-GCM 256, random salt/IV, ≥12-char passphrase; unlock key, phone, OTP never persisted |
| 3 | Device-sealed login | Copy the login to another device | key is non-exportable (`isDeviceKey`); cleared on logout, rejection and Emergency disconnect |
| 4 | Catalog import | Inject bad data through a JSON file | `readCatalogFile`: 10 MiB cap and `catalogSchema` validation; no handles, Files or credentials accepted from a file |
| 5 | Catalog export | Leak secrets in a backup | export contains metadata only: no session, API Hash, phone or media bytes |
| 6 | XSS | Run script from a file name, caption, tag or note | names and captions rendered as text only; `rg -n "dangerouslySetInnerHTML|innerHTML" src` must be empty |
| 7 | Link injection | Open a hostile URL | Telegram links only through `telegramMessageLink` in `study-library.ts`; reserved tabs set `opener = null` |
| 8 | Path traversal (APK) | Write outside the app cache | `deviceFileName` in `native-file-open.ts` strips folders and control characters; files go only to `Directory.Cache/opened` |
| 9 | File sharing exposure (APK) | Read app files from another app | files leave only through the file-opener provider with a one-time grant; no world-readable paths, no `usesCleartextTraffic` |
| 10 | WebView escape (APK) | Load remote code in the app | `capacitor.config.ts` has no `server.url` and no `allowNavigation`; pages are packaged, external links open outside |
| 11 | Deep-link hijack | Steal state through an app link | no custom scheme is registered today; if one is added use the `capacitor-deep-linking` skill and validate every path |
| 12 | Private channel bypass | Reach channels the account cannot | private sources resolve only from account-discovered dialogs; never auto-join invites |
| 13 | Write replay | Duplicate uploads / deletes | reconnect retries read-only calls once; uploads, forwards and deletes are never replayed |
| 14 | Offline worker | Serve stale or poisoned pages | registered only by `register-sw.ts`, never in previews, frames or the APK; `?sw=off` works |
| 15 | Storage abuse | Fill the device silently | only handles and metadata persist; media is saved only on an explicit action, within 100 MiB / 500 MiB; APK keeps at most 3 opened copies |
| 16 | Secrets in bundle or repo | Recover a key | `rg -n "api_hash|apiHash\s*[:=]\s*[\"']|BEGIN (RSA|PRIVATE)|\.keystore" . -g '!node_modules'`; no keystore or password in the repository |
| 17 | Workflow abuse | Steal signing secrets in CI | `android-apk.yml`: `permissions: contents: read`, secrets only in the build step env, no `pull_request_target`, keystore deleted after use |
| 18 | Supply chain | Malicious dependency | run the dependency scan; pin Capacitor packages to one major; no install scripts added |
| 19 | Clickjacking / framing | Trick taps in a frame | folder picker and worker are disabled when framed; do not weaken those checks |
| 20 | Telemetry | Leak data to a third party | no analytics or crash service exists; `[telegram-auth]` console line carries fixed tokens only |

## Method

1. Run the probes that can run in the sandbox (search, tests, reading the code paths, the built bundle in `dist/capacitor`).
2. For each finding: severity, vector number, evidence (file and line), exploit sketch, fix at the lowest layer that enforces it, and a test that would catch a regression.
3. Fix nothing silently: list findings, fix what was asked, add or update a test in `src/test/`.
4. State what could not be probed without the user's Telegram account or a physical phone.

## Report format

```markdown
# Red-team report — <scope> — <date>
**Verdict:** ship / hold
### [SEVERITY] [#vector] Title
- Evidence: file:line
- Exploit: ...
- Fix: ...
- Regression test: ...
## Probed and clean
- #n — what was tried, why it failed
## Not probed (needs account or device)
```

## Anti-patterns

- "It is local, so it is safe": a hostile file name, catalog file or web page is still an attacker.
- Recommending a backend, sign-in service or server-side check: not allowed in this project.
- Printing a secret to prove it leaked.
