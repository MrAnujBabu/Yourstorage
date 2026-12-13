---
name: soft-touch
description: Add subtle press feedback and micro-animation polish to Studywithanuj buttons, file cards, folder cards, nav items, toggles and sheets so taps feel responsive in the browser and the Capacitor Android APK. Use when the user asks to make the app "feel softer", "more native", "premium", "add polish", "less janky", or wants haptics/animation on taps.
---

# Soft Touch — Studywithanuj

## Studywithanuj ground rules (apply to every step)

- 100% local-first: no Lovable Cloud, Supabase, database, auth backend, AI Gateway, payments or analytics service. Data lives in IndexedDB (`src/lib/local-pdf-store.ts`), memory and the user's Telegram account (GramJS, `src/lib/telegram-bridge.ts`).
- Never change the `nodePolyfills` block or the `crypto` override in `vite.config.ts`.
- Read `AGENTS.md`, `LOVABLE_SYSTEM_PROMPT.md`, `PROJECT_RECOVERY.md` and `roadmap.md` first; run `bun run test --maxWorkers=2` before and after; change only what was asked.
- Android app: Capacitor, `capacitor.config.ts` (`com.studywithanuj.app`, `webDir: dist/capacitor`), pages built by `bun run build:apk-web` (`scripts/build-capacitor.mjs`), APK built only by `.github/workflows/android-apk.yml`. The `android/` folder is generated in CI and is not in the repository.

## Layers (apply in this order, only what the table lists)

1. **Press state** — `active:scale-[0.97] active:opacity-90 transition-transform duration-150 ease-out`.
2. **Mount animation** for new content only — the `tw-animate-css` utilities already loaded in `src/styles.css` (`animate-in fade-in`, `zoom-in-95`).
3. **Haptic** — Android app only, and only after the user asks for vibration: `@capacitor/haptics` is not installed. Add it with `bun add @capacitor/haptics`, wrap it in `src/lib/native-haptics.ts` (dynamic import, no-op unless `isNativeApp()` from `src/lib/native-file-open.ts`), and never import the plugin directly in components.

| Element | Press state | Mount anim | Haptic (if installed) |
| --- | --- | --- | --- |
| Primary action (Connect, Upload selected, Add) | yes | — | light |
| File card / folder card / list row (`study-file-entry.tsx`) | yes | — | selection |
| Nav item (`study-navigation.tsx`) | yes | — | selection |
| Filters disclosure, toggles | — | — | light |
| Remove / delete confirmations | yes | — | medium |
| Dialog or bottom sheet open | — | zoom/fade in | light |
| Decorative icon (`study-glyph.tsx`) | none | none | none |

## Hard rules

- Tailwind v4: tokens live in `src/styles.css`; there is no `tailwind.config`. Use `duration-100/150/200`, never arbitrary `duration-[Nms]`.
- Semantic colour tokens only; no raw hex in components.
- No `active:scale-*` on scroll containers or on elements with fixed-position children (layout thrash in Android WebView).
- No animation on the video reader header in `study-viewer.tsx`; fullscreen controls must stay visible.
- Respect reduced motion: wrap motion in `motion-safe:`.
- Presentation only: do not touch Telegram, catalog or transfer logic.

## Done when

- Touched elements give the same predictable press feedback at 411 px and desktop width.
- `bun run test --maxWorkers=2` passes and the build log is clean.
