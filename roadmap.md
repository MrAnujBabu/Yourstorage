# Study library

## Always-connected Telegram, safe project moves and simple My Space (December 2026)

Work was stopped early at the user's request to save credits; the unchecked items are ready to continue.

- [x] Fix the "Page not found" screen at `/index` (and `/index.html`): it now redirects to My Library with the current filters.
- [x] My Space holds only files the user added or tagged (a removed file stays removed until re-tagged) and only folders created there or holding such files; tag chips reach every tagged file in one tap; the Link folder button and tag popover were removed from that page. Rules covered by tests.
- [ ] Keep Telegram connected across refresh. Groundwork exists and is unit-tested but is NOT wired into StudyHub: non-extractable device key and sealed login (`session-vault.ts`), storage (`loadDeviceSession`/`saveDeviceSession`), `TelegramBridge.deviceSession`, `telegramSessionRejected`, `telegramReconnectDelay`. Still to build: "Stay connected on this device" choice in the sign-in form (on by default), automatic bounded reconnect on load with retry while offline, forgetting the saved login only when Telegram rejects it, clearing it on logout and Emergency disconnect, a reconnecting state on the connection button and dialog, Settings row, hub tests, and the AGENTS.md unlock-key rule update. Until then refresh still needs the passphrase unlock.
- [ ] Survive a project move with a library backup in the user's own Telegram Saved Messages. Groundwork exists (`workspace-backup.ts`, `TelegramBridge.saveBackup/listBackups/readBackup/pruneBackups`, `loadBackupState`/`saveBackupState`) but nothing calls it and the bridge methods are unverified against a real account. Still to build: Back up now, Restore, opt-in automatic backup, restore offer on an empty library after sign-in, Settings rows, tests. Export/Import catalog remains the way to move a library today.
- [ ] Simplify the rest of My Space further (single Add menu, compact folder chips, My Space-only folders in the sidebar and Move list) and verify at 432×752 and desktop in the browser.
- [ ] Remove default filter values from page addresses so opening a page does not redirect first.
- [ ] Use the user's uploaded arrow icons (svg-*.png) for navigation and for a collapse/hide toggle, and replace the Telegram connection button icon with one of them.
- [ ] Keep newly added My Space files inside a folder; preserve an existing folder and automatically create/reuse a simple “General” folder for files without one.
- [ ] Replace the circled Telegram connection button's paper-plane icon with the supplied `svg-84` linked-nodes SVG.
- [ ] After the requested changes and checks pass, commit the completed work.

## My Space explicit membership

- [x] Show only explicitly added items in My Space; old catalog entries remain in My Library only, with opt-in membership stored in the existing IndexedDB catalog.
- [x] Add existing Library items with a picker, import new local files directly into My Space, and allow removal without removing the Library entry.
- [x] Add schema/merge regression tests and verify empty, add, remove, reload persistence, and direct import at 411×745; all 132 tests passed, with no mobile overflow or page errors.

## Repeat-open data savings and folder navigation

- [x] Keep completed remote media available for repeat opens throughout the active app session, within the existing bounded memory budget; do not silently create persistent offline copies.
- [x] Add clickable recursive folder breadcrumbs and safe folder re-parenting, while keeping file moves virtual and originals unchanged.
- [x] Add regression tests and verify the repeat-open/folder flows on desktop and mobile. The normal 57 MiB PDF open was reopened in a second tab with one mocked Telegram fetch; session cache remains bounded and clears at reload/unmount. All 130 tests passed; the folder/tag/move/reorder preview flow passed at desktop and mobile widths. Real Telegram transfer remains account-gated.

## My Space personal study page

- [x] Use the attached walkthrough as inspiration, not a template; create an original My Space page for folder-based reading, tags, virtual moves, and manual rearrangement using the existing local catalog, without a backend.
- [x] Polish the page and navigation, then verify its create/tag/move/reorder flows with focused tests and desktop/mobile browser checks. All 130 tests passed; catalog import, nested folder creation, tag filtering, virtual move, manual reorder, and mobile overflow were exercised.
- [x] Commit the finished changes locally; report GitHub sync only if the connected project confirms it.

## Multi-page workspace redesign

- [x] Build dedicated My Library, My Space, Channels, Telegram Upload and Settings pages with shared connection/transfer state and mobile navigation.
- [x] Apply the uploaded cube logo/favicon and matching icons, with a restrained Lovable-style visual system.
- [x] Add folder rename and folder-targeted local import, with URL-backed Notion-like filters and view selection.
- [x] Improve repeat opens using bounded temporary media reuse and avoid reading cached media bytes on library startup.
- [x] Verify local import, folders, filters, navigation and file opening on desktop/mobile; run all tests. Verified desktop 1280×1800/mobile 411×721 with actual synthetic local files, export/import read-back, folder rename/targeted import, URL filter reload, direct page loads, image rendering and PDF Blob navigation. All 124 tests pass. Native PDF plugin rendering is not claimed.


- [ ] Verify the redesigned Channels/Upload/Settings flows with the user’s actual Telegram account and native Android downloads; blocked on their session/device. Existing mocked security/download regression tests pass; no backend was added.

## Mobile download and performance reliability (verified in sandbox)

- [x] Add a three-dot Preview action for supported Telegram PDFs/images/videos; open in the in-app reader without device saving and respect existing bounded-memory limits. Covered by the mocked `telegram-refresh` Preview tests (111/111); real-account check still pending.
- [x] For Telegram PDF/image memory downloads over 100 MiB, keep the app visible during transfer and show explicit Save/Open actions only after completion; the regression test confirms no tab opens until the user taps Open.
- [x] Start device save pickers from the original tap, before asynchronous reads; on browsers without a picker, retain the bounded result and require an explicit Save tap. Do not claim saved until the user action runs.
- [x] Auto-open Telegram PDFs/images up to 100 MiB in a tab reserved during the tap; keep larger in-memory downloads in the app until completion, then offer Save/Open. Open downloaded videos in the in-app reader; oversized disk saves stay bounded.
- [x] Remove redundant copies while normalizing Telegram chunks and writing to disk. GramJS caps `requestSize` at 512 KiB; keep that ceiling and existing preview/memory limits.
- [x] Add regression coverage for picker timing, streaming writes, arbitrary chunk offsets, Telegram PDF/video opening, and the 116 MiB no-blank-tab flow. `bunx vitest run --maxWorkers=2`: 109/109 passed. Earlier Playwright checks at 432×752 and 1280×900 saved byte-identical synthetic PDFs and opened new PDF tabs; Telegram-specific flows use a mocked adapter.
- [ ] Verify a real Telegram download and native Android/Firefox save/open behavior; blocked because the user's signed-in Telegram session, physical phone and published origin are not available in this sandbox.

## Telegram sign-in fault on Android Chrome (open)

- [ ] User report: "This browser could not run Telegram sign-in" right after Connect, Chrome 158 on Android in the Lovable preview. Not reproduced in headless Chromium (desktop and Android emulation) with dummy credentials: module load, handshake, SendCode reply and a manual DC 5 switch all succeed. Blocked on the `[telegram-auth] … at=…` console line from the user's next attempt.
- [x] Add identifier-only stack function names (`at=`) to the sign-in diagnostic for browser runtime faults; test proves message, URL and query text never appear.

## Snapshot restore (new Lovable project)

- [x] Restore the repository snapshot from the uploaded ZIP (project-revival-main.zip) without rebuilding: source, tests, configuration and dependency versions match the archive; no Lovable Cloud or app backend enabled. Compatibility fixes only: (1) the five icon asset pointers were re-registered for this project because the old project's pointers do not resolve here (same image bytes); (2) `study-hub.tsx` in the archive held a half-applied Preview edit that stopped it compiling — a duplicated `if (!download && …)` line was removed, keeping the `!inAppPreview` version, and the missing `Eye` icon import was added. `bun run test`: 111/111 pass; `/` renders on desktop and mobile with an empty catalog and loaded icons. This is not an authenticated Telegram check.
- [ ] On this new origin, import the catalog export, reselect the local folder and sign in/unlock Telegram; blocked on the user's catalog file, device and account. The encrypted vault from the old origin does not transfer.

## Recovery documentation

- [x] Add reusable LOVABLE_SYSTEM_PROMPT.md for import/update, prohibit automatic app-backend activation, link all reference documents and document branch/draft-dependent Git sync plus separate browser-data recovery. Application behavior is unchanged; remote GitHub sync must be checked in the connected branch.
- [x] Add PROJECT_RECOVERY.md with source-based recovery instructions, feature boundaries, Telegram regression fixes, security/size limits and an honest end-to-end verification checklist; link it from README.md and AGENTS.md without changing application behavior.

## Biology channel workflow

- [ ] Verify the user's Biology channel and available PDFs; blocked on channel identification and authorized Telegram access. Preserve all original posts/files and never repost duplicate files.
- [ ] Download original PDFs and merge Botany and Zoology separately using pypdf; blocked on verified files and the user's chapter sequence. Treat 10/7 chapters and approximately 622/504 pages as unverified expectations, not fabricated results. Deliver originals under Biology_Original_PDFs and masters at the Files root, grouped in Biology PDFs.
- [ ] Create and pin an HTML chapter index linking only verified original message IDs; blocked on chapter mapping and channel posting/pinning permissions. Missing chapters remain plain text. Use direct MTProto for large files rather than retrying the hosted Bot API above its download limit.

## Current refinements

- [x] Add bounded date/type/keyword channel sync and date/source catalog filters. Tests verify inclusive calendar days, type and filename/caption selection, channel filtering, end-date offset and early history termination; filter/source edits reset pagination. Website ingestion is not included.
- [x] Compact four-second success notices; preserve direct PDF/image tabs, deduplicate percentage updates and expose video fullscreen in the header with collapsible notes.
- [x] Verify mobile/desktop video playback, timestamps/notes, full-viewport fallback bounds and opening a synthetic 116 MB local PDF Blob without the compact viewer. All 86 tests pass. Native PDF rendering remains browser-dependent; this is not an authenticated heavy Telegram transfer test.

- [ ] Verify filtered sync and heavy-media downloads with the user’s real Telegram account and the published origin; blocked because no active user preview is available. Remote previews retain the 100 MB limit; larger files require explicit disk downloads. Publishing does not inherently remove features, but the new origin needs catalog import, folder reselection and login/unlock testing.

## Planned refinements

- [x] Add BENEFITS.md documenting system benefits, feature list, comparison matrix, honest limits, quick start and planned refinements; documentation only, application behavior unchanged.
- [x] Add channel-wise categorization: sidebar channel counts, top channel/type/date filters, local-only selection, URL restoration and alias-aware sources. All 92 tests pass. Desktop/mobile browser checks with an imported 32-item synthetic catalog verify channel isolation, combined/custom dates, pagination/refresh, local-only selection, advanced/quick agreement and grid/list menus without Telegram requests or runtime errors. This does not verify a new authenticated Telegram scan/download; those existing account/published-origin checks remain blocked separately.
- [x] Replace the 100 MB remote preview error with a Large file box (name, size, device note) offering Open in Telegram, Save to disk where the browser has a disk picker, and an explicit warned in-memory download for 100–200 MB where it does not. The 100 MB preview guard stays; no blank tab is reserved. Rules in `largeMediaOptions` are unit-tested; the real Telegram transfer needs the user's account.
- [x] Mobile download fallback: without a disk picker, remote files up to 100 MB download through the bounded preview path and 100–200 MB through the explicit warned download; larger files point to Telegram.
- [x] Add a PDF-only **Download PDF for Lovable** action that downloads the actual file locally and tells the user to attach it manually in Lovable Chat. Catalog JSON remains metadata-only; no automatic send, AI Gateway, or backend was added.

## Existing workstation

- [x] Bypass the compact PDF/image viewer with direct browser Blob tabs across the shared local/offline/Telegram opening path. Ten focused tests pass; mobile/desktop local file checks confirm image rendering, PDF Blob navigation and no compact viewer. Headless Chromium did not visibly render its native PDF plugin; actual Firefox/Android PDF display and the authenticated Telegram path still require device/account verification. Downloads remain separate and a completed direct-to-disk save no longer opens a viewer.

- [x] Fix the reported Connect-button freeze: 30-second network-inactivity bounds cover initial sign-in, OTP/2FA verification and saved-session restore without timing out user input; Cancel restores the form. Unit/integration tests and a mobile browser check verify stalled-request cancellation, timeout recovery and private-field cleanup. The user's real account sign-in remains a separate live verification.

- [x] Fix refresh login recovery: offer encrypted saving for an already-connected account and restore after passphrase unlock without repeating API credentials/OTP. Integration tests verify save/restore, wrong-passphrase rejection and preservation of the active connection on storage failure; actual account recovery needs the user's saved login.
- [x] Address the reported repeat connection loss during refresh through the same encrypted recovery flow; desktop/mobile browser checks confirm encrypted storage survives repeated reload and wrong-passphrase attempts. Never silently store a plaintext session or unlock key.

- [x] Reproduce and fix the disconnected-client authentication hang; add a 30-second connection deadline, cancellation gate and safe errors distinguishing module loading, rejected API credentials and encrypted storage. Mobile/desktop blocked-network tests and a real MTProto handshake without phone/OTP pass; the user's account sign-in remains unverified.
- [x] Clarify that the marked unlock passphrase is local encryption only; never repeat or reuse the value shared in chat.
- [x] Assess the requested Lovable Secret form alternative: server secrets cannot supply browser-only MTProto login without changing the direct-client security architecture; do not expose them to the browser or treat storage as a connection fix.

- [x] Superseded on user request: the Telegram dialog no longer opens automatically on load. It opens only from Connect Telegram / Unlock Telegram or an action that needs a connection; privacy details and masked fields are unchanged. The dialog follows the visual viewport and keeps Connect/Unlock/Continue/Cancel in a sticky bar so they stay reachable above the phone keyboard. Integration test covers closed-on-load; real Android/iOS keyboard behaviour needs a device check.

- [x] Recheck the client-side workstation requirements and harden operational Telegram errors and verification-code masking; verify local-only import and encrypted-session rules.

- [x] Implement browser Telegram connection, accessible-channel scanning and media filters.
- [x] Add collections/subfolders, saved ordering, tags, notes and catalog export/import.
- [x] Add PDF/image/video readers and explicit bounded offline copies or disk downloads.
- [x] Implement direct sliced upload queue with 2 GB checks, pause/resume and confirmed-message records.
- [x] Preserve the local PDF receiver and default metadata-only folder storage.
- [x] Add optional passphrase-encrypted Telegram sessions in browser storage.
- [x] Match the supplied Lovable Files reference and use logically matched uploaded icons.
- [x] Explain no external backend is required; cross-device catalog sync is not included.
- [x] Verify local media workflows, catalog export, persistence and mobile layout.
- [ ] Verify Telegram login, channel access, upload/download and forwarding with the user's actual account. Live checks passed for connection, public channel search, first-page metadata scan, remote viewer response and one dummy PDF confirmed in Saved Messages; download and forwarding remain.
- [x] Fix the reported mobile PDF/image viewer: fitted pages, zoom/rotation and in-app fullscreen fallback pass mobile/desktop checks. The user's real remote SRFP PDF rendered at 611 × 865 with nonblank pixels and no visible errors.
- [x] Add resumable Scan all remaining, saving each page and preserving completed pages on Stop. The user's live full scan completed with 1,714 media items indexed across 17 pages and no visible errors; only metadata was fetched.
- [ ] Verify a real 40 GB library transfer; blocked on access to the user's folder and Telegram destination.

- [x] Match the new reference screenshots with grid/list switching, compact file rows, collection previews, file menus and a bottom mobile search bar.
- [x] Verify the updated file views on desktop and mobile without changing Telegram behavior.

- [x] Add searchable public Telegram channels and accessible private channels as saved sources; public/private/own filtering and source validation pass tests. Real results remain blocked on the user’s Telegram login.

- [x] Verify encryption round-trip and wrong-passphrase rejection; fix unlock-state recovery and explain session expiry. Real session restoration remains blocked on the user’s login.

- [x] Verify the in-app API ID/API Hash form opens from channel search or Connect Telegram on desktop/mobile; credentials stay out of chat.

- [x] Harden setup cancellation, remove redundant plaintext credentials, and clear sensitive form inputs on failure/close. Desktop/mobile checks pass.

- [x] Mask phone input, exclude phone from encrypted credentials, and use fixed safe sign-in errors. Privacy tests pass; dependency scan found no known vulnerabilities in 55 production dependencies.

- [x] Verify masked inputs, safe errors and setup cleanup through desktop/mobile browser checks; encryption tests pass. Real account verification remains blocked on user login.

- [x] Add tested secure-browser/offline sign-in guards and an emergency disconnect control; browser-wide activity detection is not available.
- [ ] Verify emergency logout with a real Telegram session; blocked on the user’s login.

- [x] Give code-less sign-in failures (dropped connection, empty or unsent code, browser fault) their own safe messages and log a credential-free `[telegram-auth]` trace. Polyfills, WSS connection and Telegram's reply were verified in the sandbox browser.
- [x] Unlock asks Telegram directly instead of GramJS `checkAuthorization()`, so only a real revocation says the saved session is no longer accepted.
- [x] Fix "This browser could not run Telegram sign-in" outside the editor preview: the built bundle shipped an empty `crypto` module; node-polyfills now overrides `crypto` to GramJS's browser crypto. Verified on a production build up to Telegram's reply.
- [ ] Confirm why the user's saved session fails to unlock; blocked on the user retrying Unlock and reading the new message.

## Deliberate limits

- Remote in-app previews download one item up to 100 MB; larger videos use direct-to-disk download, not guaranteed in-app streaming.
- Explicit offline media storage is bounded to 500 MB, with a 100 MB per-item limit; fresh offline website startup is not yet supported.
- Telegram is not a permanent backup guarantee. Interrupted current-file uploads restart; completed files remain in the catalog.
