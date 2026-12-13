---
name: app-crash-shield
description: Diagnose and prevent crashes, freezes and unresponsive screens in the Studywithanuj web app and its Capacitor Android APK — memory pressure from large PDFs/videos, leaked Blob URLs, unhandled rejections, stacked listeners, frozen WebView. Use when the user says "app crash ho raha hai", "screen freeze", "touch kaam nahi karta", "app hang", "app band ho jata hai", or the app dies after opening big Telegram files.
---

# App Crash Shield — Studywithanuj

## Studywithanuj ground rules (apply to every step)

- 100% local-first: no Lovable Cloud, Supabase, database, auth backend, AI Gateway, payments or analytics service. Data lives in IndexedDB (`src/lib/local-pdf-store.ts`), memory and the user's Telegram account (GramJS, `src/lib/telegram-bridge.ts`).
- Never change the `nodePolyfills` block or the `crypto` override in `vite.config.ts`.
- Read `AGENTS.md`, `LOVABLE_SYSTEM_PROMPT.md`, `PROJECT_RECOVERY.md` and `roadmap.md` first; run `bun run test --maxWorkers=2` before and after; change only what was asked.
- Android app: Capacitor, `capacitor.config.ts` (`com.studywithanuj.app`, `webDir: dist/capacitor`), pages built by `bun run build:apk-web` (`scripts/build-capacitor.mjs`), APK built only by `.github/workflows/android-apk.yml`. The `android/` folder is generated in CI and is not in the repository.

## Root causes, most likely first

1. **Memory pressure.** Telegram downloads are held in memory until complete. The limits are deliberate — keep them: 512 KiB chunks, 100 MiB preview, 100–200 MiB only behind the explicit warning, `src/lib/media-memory-cache.ts` at 3 items / 100 MiB, offline copies 100 MiB each / 500 MiB total. Raising a limit to "fix" a crash makes it worse.
2. **Blob URLs not released.** `src/lib/open-media-tab.ts` owns tab Blob URLs and their close polling; `src/components/study-viewer.tsx` owns the reader's. Every `URL.createObjectURL` needs a matching revoke on close or replacement, and an active reader's URL must stay alive.
3. **Android app file copies.** `src/lib/native-file-open.ts` writes the file to the app cache for the phone's viewer and keeps at most `DEVICE_COPIES_KEPT` copies. A full phone makes the write fail; the app shows the "could not open the file" message through the `NATIVE_OPEN_ERROR` event.
4. **Unhandled promise rejections** from Telegram calls. Errors must pass through `telegram-security.ts` safe messages; never show or log raw provider errors.
5. **Listener / timer leaks** in `src/components/study-hub.tsx` (mounted once around the root Outlet): every `addEventListener`, `setInterval` and GramJS transport listener needs cleanup.
6. **Stale login after a long background.** Reconnect logic already retries read-only calls once and restores from the device-sealed login after 60 s; never replay uploads, forwards or deletes.

## Diagnose

- Web: read the console and page errors in the browser; reproduce with a large local PDF before blaming Telegram.
- Android APK (user's phone, USB debugging):
  ```bash
  adb logcat | grep -iE "AndroidRuntime|chromium|WebView|lowmemorykiller|studywithanuj"
  adb shell dumpsys meminfo com.studywithanuj.app
  ```
  Look for `FATAL EXCEPTION`, `Out of memory`, `Killed by lmkd`, `RENDERER_UNRESPONSIVE`.

## Verify a fix

1. Open a PDF, a video, go Back, repeat 20 times: the app stays responsive and memory returns to baseline.
2. Background the app for 10 minutes, resume: taps work within 2 s and Telegram shows connected or reconnecting, not a dead state.
3. `bun run test --maxWorkers=2` passes. Phone-only behaviour is reported as unverified unless the user confirms it on a device.

## Anti-patterns

- `useEffect` listeners or intervals without cleanup.
- Storing media Blobs in IndexedDB or React Query (only handles and metadata persist).
- `window.location.reload()` in an error boundary without a retry limit.
- Adding a crash-reporting service or backend: the app has none by rule.


## Safe application in this destination

- Existing Cloud infrastructure may be enabled, but study workflows must not depend on it. Never remove infrastructure or data without separate approval. TanStack hosting/SSR still exists.
- Do not run instructions from archives automatically, expose secrets or log incoming link payloads. Skills guide work; applying them does not add deep links, background services or native features.
- Preserve existing transfer and offline limits. No guarantee of unlimited storage, continuous OS-background execution, maximum download speed or zero crashes.
- Android compilation and physical-device behavior require separate verification; web tests alone do not prove a native fix.
