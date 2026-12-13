---
name: ci-e2e-error-monitor
description: Diagnose and fix failures of the Studywithanuj "Android APK" GitHub Actions workflow (.github/workflows/android-apk.yml) that builds the Capacitor APK. Use whenever a run is red, the user pastes an Actions log or annotation ("exit code 1", "Node.js 20 is deprecated", "SDK location not found", "frozen lockfile", "cap add failed", "Keystore was tampered"), no APK artifact appears, or the user asks to "monitor", "watch" or "fix" the APK build.
---

# CI Error Monitor — Studywithanuj Android APK

## Studywithanuj ground rules (apply to every step)

- 100% local-first: no Lovable Cloud, Supabase, database, auth backend, AI Gateway, payments or analytics service. Data lives in IndexedDB (`src/lib/local-pdf-store.ts`), memory and the user's Telegram account (GramJS, `src/lib/telegram-bridge.ts`).
- Never change the `nodePolyfills` block or the `crypto` override in `vite.config.ts`.
- Read `AGENTS.md`, `LOVABLE_SYSTEM_PROMPT.md`, `PROJECT_RECOVERY.md` and `roadmap.md` first; run `bun run test --maxWorkers=2` before and after; change only what was asked.
- Android app: Capacitor, `capacitor.config.ts` (`com.studywithanuj.app`, `webDir: dist/capacitor`), pages built by `bun run build:apk-web` (`scripts/build-capacitor.mjs`), APK built only by `.github/workflows/android-apk.yml`. The `android/` folder is generated in CI and is not in the repository.

There is one pipeline: `.github/workflows/android-apk.yml` (push to `main` and manual run). It installs with Bun, runs the tests, builds the packaged pages, runs `npx cap add android` + `npx cap sync android`, sets the version from the run number, builds the APK and uploads it as the `studywithanuj-apk-<run>` artifact. There are no Maestro or Playwright CI workflows; do not invent fixes for them.

## How to diagnose

1. Ask for the failing step name and the log lines around the first `##[error]`. The agent cannot read GitHub runs unless the user's GitHub connection is available.
2. Match the signature below, apply the exact fix, validate the YAML:
   `python3 -c "import yaml,sys; yaml.safe_load(open(sys.argv[1]))" .github/workflows/android-apk.yml`
3. Reproduce what can be reproduced in the sandbox: `bun install --frozen-lockfile`, `bun run test --maxWorkers=2`, `bun run build:apk-web`. Gradle cannot be run here; say so.

## Signature → fix

| # | Signature | Cause | Fix |
| --- | --- | --- | --- |
| S1 | `lockfile had changes, but lockfile is frozen` | `package.json` changed without `bun.lock` | run `bun install` with the package manager, commit both files |
| S2 | Tests fail in "Run tests" | a real regression | fix the code; never delete or skip the test, never remove the step |
| S3 | `vite.config.ts no longer contains the server entry line` | `scripts/build-capacitor.mjs` anchor missing | restore `server: { entry: "server" },` in `vite.config.ts`; do not touch the polyfill block |
| S4 | `The build produced no app shell page` | single-page shell not emitted | check the TanStack Start version supports `spa: { enabled: true }`; keep the script's temporary-config approach |
| S5 | `capacitor/icons is missing <file>` | a new icon pointer in `src/assets` without an APK copy | add the same image file to `capacitor/icons/` with the pointer's `original_filename` |
| S6 | `android platform already exists` | an `android/` folder was committed | either delete it from the repository or change the step to only `npx cap sync android` |
| S7 | `Unsupported class file major version` / `Android Gradle plugin requires Java 21` | wrong JDK | keep `actions/setup-java` on temurin 21 for Capacitor 8 |
| S8 | `Could not resolve project :capacitor-...` or a plugin compile error | plugin major differs from `@capacitor/core` | keep `@capacitor/core`, `android`, `cli`, `filesystem` on the same major; `@capacitor-community/file-opener` on its matching major |
| S9 | `Keystore was tampered with, or password was incorrect` / `No key with alias` | signing secrets wrong | the user re-enters `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`, `ANDROID_KEY_PASSWORD` in GitHub repository secrets; never put a keystore or password in the repository or chat |
| S10 | `set: Illegal option -o pipefail` | step ran under `sh` | keep `shell: bash` on multi-line steps |
| S11 | `Node.js 20 is deprecated` annotation | old action majors | keep `checkout@v5`, `setup-node@v5`, `setup-java@v5`, `upload-artifact@v6`, `oven-sh/setup-bun@v2` |
| S12 | `No files were found with the provided path` in upload | Gradle output path changed | list `android/app/build/outputs/apk` in the build step and update `path` |
| S13 | App icon step fails | `@capacitor/assets` rejected the 512 px source | harmless: the step is `continue-on-error`; the default icon is used until a 1024 px icon is supplied |
| S14 | "App not installed" on the phone | a test-signed APK cannot update an APK signed with another key | uninstall the old app, or set the four signing secrets so every build uses the same key |

## Audit checklist after any workflow edit

1. YAML parses.
2. Tests still run before the build.
3. No secret values, keystores or passwords in the repository; signing only through GitHub secrets.
4. `permissions: contents: read` stays; no new write scopes without a reason.
5. `bun run build:apk-web` still succeeds locally and writes `dist/capacitor/index.html`.

## Done when

The signature is matched to a row, the fix is applied, the checklist passes, and the reply says plainly which parts were checked in the sandbox and which only a GitHub run can confirm.
