---
name: asset-optimization
description: Audit and optimize Studywithanuj images, icons and logos — find heavy or duplicate files, convert flat PNGs to compressed SVG and photo-like PNGs to WebP, update every reference including the APK icon copies, and report before/after sizes. Use when the user asks to optimize assets, reduce app or APK size, compress images, convert PNG to SVG/WebP, clean unused icons, or fix slow load caused by heavy images.
---

# Asset Optimization — Studywithanuj

Goal: smaller downloads and a smaller APK with no visual change and no broken image.

## Studywithanuj ground rules (apply to every step)

- 100% local-first: no Lovable Cloud, Supabase, database, auth backend, AI Gateway, payments or analytics service. Data lives in IndexedDB (`src/lib/local-pdf-store.ts`), memory and the user's Telegram account (GramJS, `src/lib/telegram-bridge.ts`).
- Never change the `nodePolyfills` block or the `crypto` override in `vite.config.ts`.
- Read `AGENTS.md`, `LOVABLE_SYSTEM_PROMPT.md`, `PROJECT_RECOVERY.md` and `roadmap.md` first; run `bun run test --maxWorkers=2` before and after; change only what was asked.
- Android app: Capacitor, `capacitor.config.ts` (`com.studywithanuj.app`, `webDir: dist/capacitor`), pages built by `bun run build:apk-web` (`scripts/build-capacitor.mjs`), APK built only by `.github/workflows/android-apk.yml`. The `android/` folder is generated in CI and is not in the repository.

## Where images live

- `src/assets/*.asset.json` — pointers to hosted icons (cube logo, study-* icons, svg-19/svg-30 Telegram PDF icons). The bytes are not in `src/`.
- `capacitor/icons/<original_filename>` — a copy of every pointer's image for the APK. `scripts/build-capacitor.mjs` fails if a pointer has no copy. Any icon added, replaced or removed must change both places together.
- `public/` — `favicon.png`, `favicon.ico`, `icon-192.png`, `icon-512.png` (home-screen and APK launcher icon source), `manifest.webmanifest`.
- There is no remote storage bucket to clean.

## Rules per asset

1. Flat icons and simple symbols → hand-written SVG, compressed with SVGO. Never auto-trace 3D or photo-like art.
2. Photo-like or 3D transparent images → WebP (quality 75–85, keep alpha); keep the original if WebP is not smaller.
3. Keep as PNG: `public/icon-192.png`, `public/icon-512.png`, `public/favicon.png` (manifest and launcher need PNG).
4. Delete only after zero references remain in `src`, `public`, the manifest, `capacitor/icons` and the build script.

## Workflow

1. **Audit**
   ```bash
   find public capacitor/icons -type f \( -iname '*.png' -o -iname '*.jpg' -o -iname '*.webp' -o -iname '*.svg' -o -iname '*.ico' \) -printf '%s\t%p\n' | sort -n
   rg -n "asset.json|favicon|icon-192|icon-512" src public
   ```
   Table: file | bytes | references | action (KEEP / SVG / WebP / DELETE).
2. **Convert** — SVGO for SVG; `nix run nixpkgs#libwebp -- cwebp -q 82 -alpha_q 90 -m 6 in.png -o out.webp` for WebP. Compare sizes.
3. **Replace** — register the new file as a hosted asset pointer, update the import, put the same bytes in `capacitor/icons/` under the pointer's `original_filename`, remove the old pointer and old copy.
4. **Validate** — `bun run test --maxWorkers=2`, `bun run build:apk-web` (must report every icon packaged), then look at My Library, My Space, the header logo and the Telegram PDF icons at 411 px and desktop width.
5. **Report** — table of path, old format + size, new format + size, % saved, files changed, files deleted, files kept as PNG with the reason.

## Hard rules

- No visual regression, no broken import, no image conversion at runtime.
- Never delete the manifest or launcher PNGs.
- Icons come from the user's uploads; do not swap them for a generic icon set.
