---
name: capacitor-video-player-master
description: Architecture rules for the Studywithanuj in-app video reader (src/components/study-viewer.tsx) in the browser and the Capacitor Android APK — tap-to-toggle controls, auto-hide, fullscreen with fallback, gestures, Android Back handling and immersive system bars. Apply when building, auditing or fixing video playback controls, fullscreen, swipe/double-tap gestures or Back-button behaviour in the reader.
---

# Video Reader — Studywithanuj

## Studywithanuj ground rules (apply to every step)

- 100% local-first: no Lovable Cloud, Supabase, database, auth backend, AI Gateway, payments or analytics service. Data lives in IndexedDB (`src/lib/local-pdf-store.ts`), memory and the user's Telegram account (GramJS, `src/lib/telegram-bridge.ts`).
- Never change the `nodePolyfills` block or the `crypto` override in `vite.config.ts`.
- Read `AGENTS.md`, `LOVABLE_SYSTEM_PROMPT.md`, `PROJECT_RECOVERY.md` and `roadmap.md` first; run `bun run test --maxWorkers=2` before and after; change only what was asked.
- Android app: Capacitor, `capacitor.config.ts` (`com.studywithanuj.app`, `webDir: dist/capacitor`), pages built by `bun run build:apk-web` (`scripts/build-capacitor.mjs`), APK built only by `.github/workflows/android-apk.yml`. The `android/` folder is generated in CI and is not in the repository.

## What exists today

- `src/components/study-viewer.tsx` — the reader for videos (and explicit in-app previews). Videos open here only after the bounded download finishes; there is no streaming and no CDN.
- Fullscreen button lives in the visible reader header, with an in-app full-viewport fallback when the browser refuses the Fullscreen API. Timestamp notes are collapsible.
- `src/hooks/use-close-on-back.ts` — the single Back handler: phone Back closes the reader first and stays on the page.
- PDFs and images never use this reader by default: they open in a browser tab on the web and in the phone's own apps in the APK (`src/lib/open-media-tab.ts`, `src/lib/native-file-open.ts`).

There is no native immersive bridge, orientation plugin or gesture overlay yet. Add them only when the user asks; the rules below say how.

## Rules when extending the reader

1. **One source of truth for control visibility.** A single auto-hide state (show on tap, hide after ~3 s while playing, stay visible while paused, seeking, buffering, at the end, or when a menu is open). An explicit user hide must survive short buffering blips.
2. **Tap-toggle on touch end**, never on touch start, so swipes, double-taps and long-presses do not flash the controls. Taps that start on a button never reach gesture logic.
3. **Gesture grammar** if gestures are added: single tap toggles controls; double-tap left/right seeks ∓10 s; double-tap centre plays/pauses; long-press 2× speed until release; vertical swipe right half volume. Brightness needs a native plugin — do not fake it.
4. **Fullscreen and system bars (APK).** In fullscreen, Android system bars follow the controls: visible with controls, hidden with them. Use one helper module (for example `src/lib/native-immersive.ts`, no-op unless `isNativeApp()`); never scatter plugin calls through the component.
5. **Back button.** Keep `use-close-on-back.ts` as the only Back handler. In fullscreen the first Back exits fullscreen, the second closes the reader. Never register a second Capacitor `backButton` listener.
6. **WebView hardening** on the gesture surface: `touch-action: manipulation`, no context menu, no drag.
7. **Memory.** The reader holds one Blob URL; revoke it on close or replacement. Do not raise the 100 MiB preview limit to make video "stream".

## Audit checklist

- [ ] Header fullscreen control still visible and working, with fallback
- [ ] Back closes the reader and leaves no extra history step
- [ ] One control-visibility state; no parallel setters
- [ ] Blob URL revoked on close; active reader URL kept alive
- [ ] `src/test/study-viewer.test.tsx` passes; phone-only behaviour reported as unverified without a device
