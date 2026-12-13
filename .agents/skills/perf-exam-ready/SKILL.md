---
name: perf-exam-ready
description: Studywithanuj speed and smoothness playbook — fast PDF/image/video opening, smooth scrolling of large catalogs, low memory use and a small APK on low-end Android, without a backend. Use when the user reports slow file opening, janky scroll in My Library/My Space, a heavy first load, high memory, a big APK, or asks to "optimize speed", "make it smooth", "exam time fast chahiye", "app tez karo".
---

# perf-exam-ready — Studywithanuj

Goal: My Library opens in under 1 s warm, a 1,700+ item catalog scrolls smoothly, and opening a file never freezes or kills the app on a mid-range Android phone.

## Studywithanuj ground rules (apply to every step)

- 100% local-first: no Lovable Cloud, Supabase, database, auth backend, AI Gateway, payments or analytics service. Data lives in IndexedDB (`src/lib/local-pdf-store.ts`), memory and the user's Telegram account (GramJS, `src/lib/telegram-bridge.ts`).
- Never change the `nodePolyfills` block or the `crypto` override in `vite.config.ts`.
- Read `AGENTS.md`, `LOVABLE_SYSTEM_PROMPT.md`, `PROJECT_RECOVERY.md` and `roadmap.md` first; run `bun run test --maxWorkers=2` before and after; change only what was asked.
- Android app: Capacitor, `capacitor.config.ts` (`com.studywithanuj.app`, `webDir: dist/capacitor`), pages built by `bun run build:apk-web` (`scripts/build-capacitor.mjs`), APK built only by `.github/workflows/android-apk.yml`. The `android/` folder is generated in CI and is not in the repository.

There is no server to tune: no database, edge functions, CDN video or payments. Every gain is on the device.

## Lane 1 — Measure first

1. `bun run build:apk-web` and read the chunk sizes it prints (largest today: Telegram adapter, main bundle, pdf.js worker).
2. Time first render and a filter change on `/`, `/space`, `/channels` at 411 px with a large imported catalog.
3. Write the numbers into `roadmap.md` before changing code; compare after.

## Lane 2 — Payload

- Keep the Telegram adapter and pdf.js lazily loaded: `telegram-bridge.ts` is imported only from a user action after `prepareTelegramBrowser()`; never import it statically from a route.
- Icons are small PNG pointers in `src/assets` with APK copies in `capacitor/icons`; use the `asset-optimization` skill before adding heavy images.
- No new UI library for one component.

## Lane 3 — Runtime

1. Catalog filtering stays pure and memoised (`src/lib/study-library.ts`, `src/lib/study-search.ts`); pagination resets when source or filters change.
2. Long lists: paginate or virtualise; never render the whole catalog.
3. Startup reads offline-cache IDs only, never media Blobs.
4. Progress updates stay percentage-bounded (no state update per chunk).
5. Every effect cleans up listeners, timers and `AbortController`s.

## Lane 4 — Files

- Limits stay: 512 KiB Telegram chunks, 100 MiB preview, 3 items / 100 MiB session cache, 500 MiB explicit offline total, 2 GiB upload target. Do not raise them to look faster.
- Repeat opens reuse the session cache or an explicit offline copy; nothing is pre-downloaded in the background.
- In the APK, PDFs are handed to the phone's viewer apps; large files are written to the app cache in pieces, which takes time — show progress, never block the screen.

## Lane 5 — Ship

Use the `ci-e2e-error-monitor` skill for the APK workflow. Do not change action versions, signing or the build script as part of a speed change.

## Hard rules

1. PDFs open in a browser tab on the web and in the phone's own apps in the APK; do not swap in the in-app reader silently.
2. The offline worker is registered only by `src/lib/register-sw.ts`, never in previews and never inside the APK.
3. Design tokens only; no raw colours.
4. No analytics, crash-reporting or performance service: the app has no backend.

## Report format

A short before/after table (first render, filter change, largest chunks, APK size when known) plus what was changed and what could only be checked on a real phone.
