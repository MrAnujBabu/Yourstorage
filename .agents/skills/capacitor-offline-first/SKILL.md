---
name: capacitor-offline-first
description: How Studywithanuj works without internet in the browser and in the Capacitor Android APK — pages packaged inside the APK, the local catalog in IndexedDB, explicit offline copies of PDFs/images/videos, opening PDFs offline in the phone's own apps (Drive PDF viewer, Docs, Files), and honest network status. Use when the user asks for offline use, "bina internet", "offline PDF", repeat opening without re-downloading, caching, network detection, or reports that something fails without a connection.
---

# Offline-First — Studywithanuj

## Studywithanuj ground rules (apply to every step)

- 100% local-first: no Lovable Cloud, Supabase, database, auth backend, AI Gateway, payments or analytics service. Data lives in IndexedDB (`src/lib/local-pdf-store.ts`), memory and the user's Telegram account (GramJS, `src/lib/telegram-bridge.ts`).
- Never change the `nodePolyfills` block or the `crypto` override in `vite.config.ts`.
- Read `AGENTS.md`, `LOVABLE_SYSTEM_PROMPT.md`, `PROJECT_RECOVERY.md` and `roadmap.md` first; run `bun run test --maxWorkers=2` before and after; change only what was asked.
- Android app: Capacitor, `capacitor.config.ts` (`com.studywithanuj.app`, `webDir: dist/capacitor`), pages built by `bun run build:apk-web` (`scripts/build-capacitor.mjs`), APK built only by `.github/workflows/android-apk.yml`. The `android/` folder is generated in CI and is not in the repository.

Study workflows have no application backend; TanStack hosting/SSR still exists for the website. Do not add a sync manager, request queue, conflict resolution or a second local database. Telegram needs internet by nature. Preserve its existing transfer queue and refresh/reconnect logic.

## What works offline today

| Layer | Web | Android APK |
| --- | --- | --- |
| App pages | offline worker, published site only (`src/lib/register-sw.ts`, VitePWA in `vite.config.ts`) | packaged inside the APK (`dist/capacitor`), no worker |
| Icons | cached by the worker | copies in `capacitor/icons`, packaged at the same paths |
| Library, folders, tags, notes | IndexedDB (`local-pdf-store.ts`) | same, inside the app's own storage |
| Local files | linked folder handles or picked files | picked files (Android has no folder linking in the app view) |
| Telegram files | explicit "offline copy" (100 MiB each, 500 MiB total) or the session cache (3 items / 100 MiB) | same |
| Opening a PDF or image | browser tab (`open-media-tab.ts`) | phone's own apps through `native-file-open.ts` |
| Telegram scan, download, upload | needs internet | needs internet |

The APK's storage is separate from the website's: the catalog must be imported once in Settings and Telegram signed in again.

## Rules

1. **Never persist media silently.** Only handles and metadata persist by default; bytes are saved only when the user chooses an offline copy or a download. In the APK, opening a file writes a copy to the app cache for the viewer app; keep that bounded (`DEVICE_COPIES_KEPT`) and never treat it as the offline library.
2. **Repeat use offline** comes from the explicit offline copy. When the user wants a PDF available later without internet, guide them to save the offline copy, then open it: the bytes come from device storage and go to the phone's viewer with no network.
3. **Packaged pages stay packaged.** No `server.url` in `capacitor.config.ts`; a remote URL would make the app need internet to start.
4. **One worker registrar.** Only `register-sw.ts`; it must stay off in previews, frames and the APK.
5. **Network status is honest.** Use `navigator.onLine` plus the GramJS transport state through `telegramConnectionState` (`telegram-security.ts`): connected, offline, reconnecting and rejected are different messages. Add `@capacitor/network` only if the browser signal proves wrong on a device.
6. **Offline failures say what to do.** A Telegram file without a saved copy cannot open offline: say so and offer the saved-copy action; never show a spinner that cannot finish.
7. **Never replay writes** after reconnecting (uploads, forwards, deletes).

## Possibilities and limits to tell the user plainly

- Possible: open the app with no internet; browse and search the whole library; open local files and saved offline copies in Drive PDF viewer, Docs, Files or any installed reader; keep reading in that app.
- Not possible: opening a Telegram file that was never downloaded; scanning channels; uploading; sharing a file with a viewer app that is not installed.
- Large files: handing a 100 MiB PDF to another app takes time and free storage, because the file must be written to the phone first.
- A phone may clear the native viewer cache when storage is low. Explicit media copies use browser Cache Storage through local-pdf-store.ts, not IndexedDB; they are separate from the three-viewer-copy cleanup, but browser/WebView eviction or clearing app data can still remove them. Do not promise permanent offline storage.

## Checks

- Keep baseline parameters unchanged: 100 MiB per explicit copy, 500 MiB total, 3 items/100 MiB session memory and 3 native viewer copies. Use `src/test/offline-baseline.test.ts` for byte read-back, ID-only startup, size boundaries and repeated reads; synthetic size fixtures must not allocate hundreds of MiB.
- Verify a saved PDF survives refresh with every external request blocked. Distinguish an explicit offline copy from Download to device or a temporary viewer copy; only saved bytes remain accessible through the app after session memory resets.
- `bun run build:apk-web`, then serve `dist/capacitor` with outside requests blocked: My Library must render, icons must load, no worker registered.
- `src/test/native-file-open.test.ts` and `src/test/register-sw.test.ts` pass.
- Anything that needs a phone (viewer hand-off, storage clearing, Back button) is reported as unverified until the user confirms it.

## Build and evidence safeguards

- Select a fresh SPA shell and its assets from `.output/public` (standard Nitro) or `dist/client` (Lovable); package into `dist/capacitor`. Never substitute a website index or reuse stale outputs.
- Normal and round adaptive Android icons must resolve their background resource; the CI correction is `scripts/fix-android-icons.mjs`. Icon generation is not optional.
- Keep byte persistence explicit: catalog/handles in IndexedDB, user-saved media in Cache Storage, native viewer copies in Directory.Cache. Never duplicate a linked folder into either media cache.
- Distinguish successful tests, web packaging, Android compilation and actual device checks. None proves the others.
