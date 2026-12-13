# Study library

## Missing-file message
- [x] Confirmed the reported text is the no-available-bytes guard after cached/offline/local/remote reads. Explained reselect/rescan; actual phone catalog/bytes unavailable here. No fabricated media or metadata changes.

## Saved external PDF reader
- [x] Settings: list installed PDF-compatible Android activities; explicitly save, change or remove this app’s reader choice without repeated prompts.
- [x] Native selected-reader hand-off uses existing bounded cache copies and no in-app reader; Android system default remains untouched.
- [x] 306/306 tests and controlled native-bridge browser checks at 411×721/1280×1800 verify save, restore and removal; actual phone activity discovery/launch remains unverified.
- [ ] Deliver reader Settings changes and verify new Android compilation/artifact.


## Image previews and compact clear control
- [x] Activated the four existing safer project-adapted skills at the user’s explicit request; no deep links or native behavior added.
- [x] Replace Clear text with reference-style blue filter lines and orange active dot; preserve reset behavior.
- [x] Show bounded visible image thumbnails from local/offline/already-loaded bytes only; no automatic Telegram downloads.
- [x] 303/303 tests pass; phone/desktop preview verifies real synthetic image preview, size badge and filter reset. Recovery docs updated; commit before closing.
- [x] GitHub PR #4 merged as 9746f8f6505610dfd886a144563dbd6d17f68dd2; delivered 17 scoped files without changing signing or MTProto.
- [x] APK run 9 (49069065083) completed successfully. Reader Settings was requested afterward and needs a newer APK. Physical Android checks remain user-device dependent.


## Single-page list and release (13 December 2026)
- [x] Removed Library/Space pagination and added local-calendar Today; existing media limits and Telegram logic unchanged.
- [x] Moved transient success notice to the top with safe-area spacing; placement not browser-exercised.
- [x] Tests: 299 before, 300 after; build OK. Browser at 411×745 and 1280×1800 verifies 30 synthetic PDFs in one page, no Previous/Next and Today surviving refresh.
- [x] GitHub PR #4 merged and run 9 triggered in the later approved task. Earlier release checkpoint: resumed with explicit user approval at 04:40 UTC to waive the 2-credit stop rule for this release only. Fresh remote main is c3752e6 and no PR is open; 300/300 tests and fresh APK web packaging (22 icons) pass. Deliver only the existing Collection/Move/Eye/single-page/Today/top-notice changes, preserving signing and Telegram logic.
- [x] Real local/offline/already-loaded image thumbnails added in the later approved task; remote-only images remain icons until explicitly downloaded.


## My Space heading visibility (13 December 2026)
- [x] User requested Git commit and stopping with 2 credits remaining; observed balance 4.80 before final verification. No additional scope started.
- [x] Added upper-right eye control for only the marked heading/counts/actions; folders/PDF access unchanged and choice remembered locally.
- [x] Browser verified hide/show, upward content flow, refresh of both choices and no overflow at 411×721 and 1280×1800. Tests: 296 before, 299 after; build OK. Physical APK not rebuilt/tested for this change.
- [x] Same-chat final summary prepared; image thumbnails and top notice placement remain unimplemented, as their earlier approval was declined.


## Folder controls review (13 December 2026)
- [x] Fixed narrow-screen Move dialog clipping with long PDF names; existing Create/Rename/Move and virtual-only operations unchanged.
- [x] Running app verified create, rename, PDF move and reload at 411×721 and 1280×1800 using synthetic PDF metadata; Move dialog has no horizontal overflow. Real Telegram PDFs and Android reader checks need device/account access.
- [x] Added and browser-verified Collection disclosure for My Library folder cards at 411×721 and 1280×1800, with independent saved preference after reload; PDF list remains visible. All 296/296 tests pass before and after.
- [x] Confirmed existing native PDF Open file/default external reader and Open with menu; Android controls defaults and installed compatible readers, not an in-app reader list.

## Native opening and Telegram redirects (13 December 2026)

- [x] User requested explicit PDF Open with and default reader selection. Normal opens use Android's default-aware ACTION_VIEW; native-only PDF menu Open with forces chooser without overwriting defaults. 296/296 tests pass. Default choice/Always UI is owned by Android, not copied into app storage.
- [x] Saved strict constraint: normal APK PDF taps must use Android's external default reader, never the app's internal reader. Existing normal PDF branch hands bytes to openOnDevice; no internal-reader fallback.
- [x] User clarified “Android”, not “AI”: PDFs should open in installed PDF-compatible Android apps such as Drive, Files by Google or scanner/readers. No AI feature requested or added.
- [x] Restored GitHub connection and verified default-aware reader delta already delivered as c3752e6; run 8 (49064536486) is running. Run 7 completed successfully; no duplicate push needed.

- [x] Reviewed uploaded screenshot and 7.5-second recording: PDF progress appears (43% sampled), then Android shows “Studywithanuj keeps stopping”; exact native cause cannot be established without phone crash log.
- [x] Replaced native file-copy local-server dependency with sequential 384 KiB filesystem writes, byte-count verification, incomplete-copy cleanup and simultaneous hand-off guard. Installed-reader chooser and ready PDF retry retain existing offline/cache limits.
- [x] All four validated Telegram message-opening surfaces use Android AppLauncher with tg://resolve/privatepost, no WebView/browser fallback; website/copy HTTPS links unchanged. No MTProto login or transfer changes.
- [x] 295/295 tests pass, including bounded native writes, chooser, incomplete-copy cleanup, concurrency guard, valid/invalid Telegram links and unavailable-app error. Running web preview passed PDF/offline save/reload on 1280×1800 and 411×721. Fresh APK web bundle includes 22 icons.
- [x] Delivered 14 source/config/test/documentation files to GitHub as 4fae45a without force; Android APK run 7 (49064214961) started. No signing or personal credential changes.
- [x] Verified run 8 (49064536486, c3752e6) completed successfully at 04:05:03 UTC, 13 December. Non-expired studywithanuj-apk-8 artifact (4,334,014 bytes) available: https://github.com/MrAnujBabu/Yourstorage/actions/runs/49064536486/artifacts/16654934752. Includes default external reader and explicit Open with; actual Android crash, reader selection and Telegram hand-off remain phone-dependent.
- [ ] Actual crash resolution, external reader and Telegram app hand-off require phone verification; user has no crash log, so exact native crash cause remains unknown.

## Offline-first skills and baseline verification (13 December 2026)

- [x] Fixed screenshot's contradictory Channels/Upload status with shared live labels. A fresh connected event clears only a recorded reconnect warning and retains write-retry precautions; mocked integration test verifies no replay. Original phone reconnect still needs device/account verification.
- [x] Saved the user's standing prohibition: personal API key, Telegram API ID, API Hash and mobile number never go to GitHub source, logs or secrets. Tests use fictitious fixtures only.
- [x] Explained authorized Telegram access, automatic device-saved reconnect versus passphrase unlock, data deletion and possible provider expiry/revocation; reconnect behavior unchanged.
- [x] Added Settings Refresh app: saves catalog before reload and disables during active work/unsaved downloads. Storage failure and active-transfer tests pass; packaged browser check verifies offline copy survives refresh. Telegram refresh/reconnect implementation unchanged.
- [x] Used selected offline/deep-link/audit skills for scoped review. Saved PDFs now take priority over expired session-selected files; regression passes. No new URL schemes, backend, website associations or Vite changes.
- [x] Deduplicated identical offline archives and activated the four safer project-adapted skills. User later removed those workspace skills; do not silently re-add. Project copies remain saved under .agents/skills.
- [x] All 282 tests pass, including 20 repeat offline reads, ID-only startup, unchanged 100 MiB/item and 500 MiB total budgets, 3 items/100 MiB reading memory and native-copy cleanup. At 1280×1800 and 411×721 packaged pages passed save, Refresh app, byte-identical PDF reopen and removal with every external request blocked. These checks do not measure physical Android RAM or render native PDF tools.
- [x] Added explicit Save offline copy / Remove offline copy to PDF menus without opening a viewer during saving. Fresh APK web packaging succeeds with 22 icons.
- [ ] Actual APK heavy-use, native PDF hand-off and device-memory stability require a phone; never promise zero crashes from browser/unit tests.
- [x] Delivered 12 source/test/documentation files to GitHub main as b4de6c5 without force; no personal Telegram credentials included. Replacement Android APK workflow 49062682281 (version 5) started. Installed APKs do not update themselves.
- [x] Checked version 5: failed before packaging in offline-baseline.test.ts because GitHub Response returns a Node Blob not accepted by jsdom FileReader. Test reader now supports both realms with a regression; no app/Telegram changes needed.
- [x] Verified the user's supplied log matches the Blob realm failure; 283/283 local tests pass including Node/browser Blob read-back. Delivered the test-only correction as 36e4c4c without force; Android APK workflow 49062923337 (run 6) started.
- [x] Verified run 6 (49062923337, commit 36e4c4c) completed successfully at 03:45:57 UTC on 13 December. Non-expired `studywithanuj-apk-6` artifact is available (4,351,958 bytes): https://github.com/MrAnujBabu/Yourstorage/actions/runs/49062923337/artifacts/16654453186. Original phone reconnect, offline native reader and heavy-use checks remain device/account-dependent.

## Website unpublished / APK independence check (13 December 2026)

- [x] Verified Capacitor configuration has local `webDir` and no remote server URL. Fresh `build:apk-web` packaged 22 icons. At 411×721 all five packaged pages, refresh and images passed with every external request blocked and no page errors. This verifies packaged web content, not native Android execution. Do not republish: the user clarified the website was intentionally unpublished. Older TWA website wrappers still require their website.
- [x] Current web preview: all five pages, `/index` redirect, refresh, image loading, no horizontal overflow and Telegram dialog passed at 1280×1800 and 411×721; all 268 tests pass. This is not actual APK/device verification.
- [ ] Confirm installation, offline launch and Telegram sign-in/refresh on the user's phone; no physical device or authorized account is available here.

## Import into project bb074b0c (13 December 2026)

- [x] Restored `Yourstorage-main_1.zip` unchanged (its files were base64-encoded and decoded first): source, tests, docs and `vite.config.ts` match the archive. No Lovable Cloud, database, auth or AI Gateway. Only compatibility fix: the 22 icon asset pointers were re-registered for this project (same bytes fetched from project be8f9af0). `bunx vitest run`: 254/254. All five pages render on desktop and phone sizes without page errors.
- [ ] On this new address: import the catalog export, reselect the local folder, sign in to Telegram again; needs the user's file, device and account.

## Restore into project be8f9af0 (12 December 2026)

- [x] Restored `project-revival-75eb9f2e-main.zip` unchanged: source, tests, docs and `vite.config.ts` (nodePolyfills + `crypto` override) match the archive. No Lovable Cloud, database, auth or AI Gateway. Only compatibility fix: the 20 icon asset pointers were re-registered for this project (same bytes fetched from the old project). `bun run test`: 232/232 before and after. All five pages render at 1280×1800 without page errors.
- [ ] On this new address: import the catalog export, reselect the local folder, sign in to Telegram again; needs the user's file, device and account.

## My Space: folders only (12 December 2026)

- [x] My Space order follows the user's reference screenshot: title and actions, then search/sort/view, then the breadcrumb directly above the folders.
- [x] The top of My Space lists folders only; files appear inside a folder. Any My Space file without a folder is placed in General (created when missing) when My Space is opened. Search and tag results still list matching files. My Library is unchanged.

## Import into the new project (12 December 2026)

- [x] Archive restored without Lovable Cloud or any backend; `vite.config.ts` polyfills and crypto override unchanged; `bun run test` passed 196/196 before changes and 201/201 after the three refinements below.
- [x] GitHub: `MrAnujBabu/Yourstorage` `main` was at `494804f` (checked 12 December); 24 new/changed files were delivered as one commit `c7e0689` on top of it, without a force push. The original local commit hashes (`ba1e205`, `dc81de0`, `12520d1`, `a761cae`) were not in the archive, so they are not separate commits on GitHub. Asset pointer files and the migration ledger on `main` were left unchanged. This was a one-off delivery, not a live sync: later changes here do not reach that repository on their own.
- [ ] Real Telegram account: live channel scan, Saved Messages backup and large transfer; only the user can do this in the app.

## Telegram download cancellation (December 2026)

- [x] Show Cancel beside active PDF/video download progress; pass cancellation through chunk reads, discard incomplete bytes and close reserved tabs or incomplete disk writes. The user-visible canceled state is covered by `telegram-refresh.test.tsx`.
- [x] Run the full suite: `bun run test` passes 196/196 tests; real Telegram transfer and native mobile save checks remain account/device-gated below.

## Additional mobile and study-flow refinements

- [x] Close StudyViewer before navigating away when browser Back is pressed (`use-close-on-back.ts`); verified at 432×727 with a local video: Back closes the reader and stays on the page, and closing with X leaves no extra history step. Not checked on a real Android phone.
- [x] Remember each catalog PDF's last-read page (`lastPage` catalog metadata) in the in-app reader and offer "Back to page 1". Covered by unit tests only: the in-app PDF reader opens through Telegram Preview, which needs a real account. PDFs opened in a browser tab are not tracked.
- [x] One-tap search clear in My Library and My Space keeps keyboard focus; verified in the browser at 432×727.
- [x] Bulk actions: the My Library selection bar (which also lists channel files) adds "Add to My Space" and "Add tag" beside Move; My Space selection adds "Add tag". Verified at 432×752 with two local files.
- [x] Keep My Library quick filters collapsible; this item is already implemented and verified.

## My Space folder navigation refresh (December 2026)

- [x] Match the existing Studywithanuj layout while adding colored folders, nested breadcrumbs, unified folder/file cards, and a destination picker for moving files and folders.
- [x] Verify folder-in-folder creation: making a folder inside `Parent` creates `Child`, opens it, and preserves `My Space > Parent > Child`; breadcrumbs return to the parent at 411×745 and 1280×1800.
- [x] Handle directory selection in embedded previews with a safe browser-folder-input fallback; regression tests cover the cross-origin picker guard and older catalog compatibility.
- [x] Commit the verified changes locally before workspace credits approach the user's low-credit threshold.
- [ ] After local verification, check whether the requested GitHub repository received these changes; report PR/merge and remote reachability only when verified.

## Bookmark into My Space (December 2026)

- [x] Bookmarking a study file adds it to My Space, preserving its folder or placing an unfiled file in General. The user confirmed unbookmarking must leave membership unchanged; the 411px browser flow verified both behaviors.

## Follow-up review items from the user's issue table

- [ ] Verify whether the newest local commits are on GitHub `main`; sync them only when requested and never claim remote delivery without checking.
- [x] Folder access: a banner and a Settings button ("Allow access") appear when a linked folder needs permission again; the prompt runs only from that tap. Unit-tested with stand-in folders; a real linked folder after a browser restart is not checked.
- [x] Review temporary media/object-URL cleanup without breaking active readers or the bounded repeat-open cache. Explicit tab close releases bytes immediately; replacement releases the old URL and keeps only one closure poll. Active readers retain their URL until closed.
- [x] Backup reminder: seven days after the last backup, export or "Later", a banner offers Export when the library has changes not in a backup. It never uploads or turns automatic backup on. Verified in the browser with a simulated eight-day wait.
- [x] Review Telegram connection states so offline, reconnecting and rejected-session messages are distinct and safe. Implemented in telegramConnectionState; the real revoked-session check remains blocked below.

## My Library collapsible quick filters

- [x] Add a remembered Filters disclosure with right/down StudyGlyph arrows and a six-group active count; keep applied filters unchanged when hidden.
- [x] Verify collapse/expand, navigation, refresh and active counts on mobile/desktop; run all tests and commit without changing backend or Vite configuration.

## Channel scan error recovery

- [x] Recover a disconnected scan transport once; resolve restored numeric channels from authorized dialogs and preserve safe actionable errors. Regression coverage includes failed/late connections, Stop, missing channels, permissions and no FloodWait retries.
- [x] Run all tests and desktop/mobile checks: 177/177 passed; unauthenticated scan opens explicit sign-in at 432px and 1280px without page errors.
- [ ] Verify the originally failing scan with the user's Telegram account; no authenticated account is available in the sandbox. Retry that channel in the user's browser.

## Always-connected Telegram, safe project moves and simple My Space (December 2026)

Work was stopped early at the user's request to save credits; the unchecked items are ready to continue.

- [x] Fix the "Page not found" screen at `/index` (and `/index.html`): it now redirects to My Library with the current filters.
- [x] My Space holds only files the user added or tagged (a removed file stays removed until re-tagged) and only folders created there or holding such files; tag chips reach every tagged file in one tap; the Link folder button and tag popover were removed from that page. Rules covered by tests.
- [x] Keep Telegram connected across refresh. Sign-in offers "Stay connected on this device" (on by default) and seals the login with a non-exportable device key (`session-vault.ts`, `loadDeviceSession`/`saveDeviceSession`); on load StudyHub opens the sealed login and reconnects automatically with bounded retry while offline, shows a reconnecting state on the connection button/dialog and a Settings row, forgets the saved login only when Telegram rejects it, and clears it on logout and Emergency disconnect. Covered by `telegram-refresh.test.tsx` (18 tests). Real-account refresh check still belongs to the Telegram verification task.
- [x] Survive a project move with a library backup in Telegram Saved Messages: Back up now, Find backups/restore, opt-in automatic backup, empty-library restore offer and tests are wired. Live restore on a real account is tracked under the Telegram verification task.
- [x] Push the local My Space, SVG icon and Telegram refresh/backup commits to GitHub MrAnujBabu/Yourstorage main (commit 123d750).
- [ ] Simplify the rest of My Space further (single Add menu, compact folder chips, My Space-only folders in the sidebar and Move list) and verify at 432×752 and desktop in the browser.
- [x] Remove default filter values from page addresses so opening a page does not redirect first (`/`, `/space`, `/settings` open clean; `/index` still redirects to My Library).
- [x] Use the user's uploaded arrow icons (svg-*.png) for navigation and for a collapse/hide toggle, and replace the Telegram connection button icon with one of them.
- [x] Keep newly added My Space files inside a folder; preserve an existing folder and automatically create/reuse a simple “General” folder for files without one. Verified in the local browser flow.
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

## Telegram status and memory cleanup (12 December 2026)

- [x] Separate header/Settings messages for offline, reconnecting and a rejected login (`telegramConnectionState` in `telegram-security.ts`).
- [x] Temporary preview memory is cleared on logout/forget/rejected login, and a removed entry's copy is dropped immediately. 218/218 tests pass.
- [ ] Verify the rejected-login message with a real revoked Telegram session; needs the user's account.

## File-tab cleanup follow-up (12 December 2026)

- [x] Required pre-change suite: 218/218 passed. Fix retained object URLs and polling on explicit close and repeated display; add regressions for close, replacement and navigation failure.
- [x] Post-change suite: 221/221 passed. Browser checks at 432×752 and 1280×1800 opened a selected local image in a Blob tab and closed it; Vite configuration and all local-first limits unchanged.
- [x] Prepare this scoped cleanup and documentation for the completion commit. Broader My Space redesign, missing svg-84 and account/device-dependent tasks above remain outside this cleanup.

## Rounded Add to My Space box (12 December 2026)

- [x] Update only the screenshot's Add to My Space dialog: rounded corners and a bottom-opening mobile layout, with a centered desktop box. The user confirmed the bottom-opening choice.
- [x] Search, selection and add behavior unchanged. Browser checks at 432×752 and 1280×1800 verified searching/selecting a real session-selected local image, adding to General and persistence after reload; no page errors. 221/221 tests pass. Native phone keyboard and real Telegram checks still require the user's device/account.

## Upload feature verification (12 December 2026)

- [x] In the Lovable local preview at 432×727, choose two local text files, verify the Upload queue and enabled Upload selected action, default Saved Messages destination and queue retention across My Library/Upload navigation. Without a Telegram session, Upload selected opens the connection dialog; no page errors. Existing full suite passes 221/221. No upload code or architecture changed.
- [ ] Verify an actual Telegram-confirmed upload and read the message back; blocked on an authorized user Telegram session. The browser check above stops at sign-in and is not proof of delivery. The app sends directly to Telegram, not to Lovable Chat or Lovable storage.

## Video bookmark verification (12 December 2026)

- [x] At 432×727 and 1280×1800, bookmark two metadata-imported videos through the real menu: unfiled video appears in General, assigned video remains in Biology. No Bookmarker folder is created. Reload and removing the bookmark preserve My Space membership; no page errors. This checks catalog organization, not actual Telegram video transfer/playback. Existing behavior is correct; no bookmark code changed.

## File menu simplification (12 December 2026)

- [x] Remove only the circled Preview and Download PDF for Lovable menu entries; retain normal Download and all other actions. User confirmed no new Delete action.
- [x] Verify mobile/desktop remote-PDF menus at 432×727 and 1280×1800. Before and after changes, all 221/221 tests pass. Reader regressions now use the retained Watch video and Open file paths; internal readers, large-file choices and transfer limits remain unchanged.

## PDF opening progress (12 December 2026)

- [x] Show bounded loading percentage below the selected PDF entry; keep the library visible until all bytes are ready, then attempt to open the PDF. Blocked popup offers an explicit Open PDF tap. No blank tab during loading; limits and cancellation preserved.
- [x] Regression tests exercise 65%, cap at 99 before final bytes, 100% when ready, blocked-popup retry without another download and cancellation. All 223/223 tests pass. At 432×727 and 1280×1800 a delayed offline real PDF stayed in the library, reached 100 and opened from the ready button without page errors. Authenticated Telegram and native Android Firefox remain account/device-dependent.

## Telegram disconnect investigation (12 December 2026)

- [x] Review reconnect/refresh/auth/scan paths and run the full suite: 223/223 pass. Mocked checks retain device login after temporary failure, restore after refresh and reject only provider-confirmed revoked sessions. Scan transport recovery is covered. No account error appears in preview snapshot logs.
- [x] Listen to GramJS transport events, show reconnecting instead of a stale connected label, and after 60 seconds restart from the saved device-sealed login; integration tests cover recovery and status.
- [x] Fix the reported interruption path: retry a failed read-only request once after recovery, and never replay uploads, forwards or deletes; the safe message warns the user to check Telegram before retrying writes.
- [ ] Confirm the user's actual once-daily disconnect with their account/device. Code-level reconnect behavior and the 231/231 test suite pass; only an authorized device/account can confirm the original live failure. No connector/backend, credentials or Vite configuration changed.

## Uploaded PDF catalog and local-file recovery

- [x] Show confirmed Telegram PDF uploads from the saved local catalog with a direct, validated Open in Telegram action; keep them accessible after reload. Verified in source: the Upload page's "Confirmed PDF uploads" list is built from `catalog.items` (pdf + localId + remote), so it survives reload, and each row links through `telegramMessageLink`; entries show a green dot and "Uploaded to Telegram".
- [ ] Diagnose the “Reselect the local file, or connect its Telegram source” notice and confirm whether it is an expected permission/source fallback or a broken path.
- [ ] Inspect the new “Data unavailable” screenshot and identify whether the catalog, local folder access, or Telegram source is missing.
- [x] Refine PDF opening progress: top status hidden while the per-file bar shows, Cancel opening below the bar, bar hidden once the PDF auto-opens at 100% (Open PDF tap stays only when the browser blocks the tab), uploaded PDFs show a green dot and "Uploaded to Telegram".
- [x] Historical popup workaround used the in-app reader (233/233 tests); superseded by the user-requested browser PDF opening below.

## Stuck "Telegram is reconnecting" (12 December 2026)

- [x] Read-only retries treated the socket as down until GramJS sent a "connected" event, which it often never sends, so they timed out after 30s. An open socket now counts as recovered, one active reconnect is attempted, and successful connects update the status. Writes are still never replayed. 233/233 tests pass.
- [ ] Confirm with the user's real Telegram account that the message no longer sticks.

## Restore browser PDF opening (12 December 2026)

- [x] Open completed PDFs in the native browser tab rather than StudyViewer; preserve bounded progress, Cancel and cached bytes, and offer Open PDF when Chrome blocks the automatic tab.
- [x] 234/234 tests pass (233/233 before changes). At 411×721 and 1280×1800, a real local PDF reached ready 100% under a deliberately blocked tab, opened in Chromium’s native PDF tab from Open PDF, cleared progress and reopened; no page errors. Recovery instructions updated.
- [ ] Native Android Open with Docs/Drive and real Telegram delivery remain device/account-dependent; these were not verified by the local PDF check.

- [x] My Space search/sort bar collapses with a "Search & filters" toggle (remembered per device); My Library Filters toggle moved directly under the page heading, above folders, for mobile visibility.

## Telegram PDF quick-open icons (12 December 2026)

- [x] Show the supplied outline icon on Telegram-linked PDFs up to and including 100 MiB and filled icon above 100 MiB; tapping opens the validated Telegram message. Local-only PDFs and non-PDFs have no shortcut.
- [x] `bun run test`: 240/240 passed. A metadata-only test catalog verified both icons, correct `t.me` links, and excluded local/non-PDF entries at 432×752 and 1280×900; asset requests returned 200 with no page errors.
- [ ] Confirm the link hands off to the Telegram app on the user's actual Android device; headless browser checks cannot verify installed-app handling.

## Date jump filter from uploaded screen recording

- [x] Extend the Date filter with a Sunday–Saturday calendar, month/year selection, specific-date and From–To range modes; preserve presets and URL filtering. User clarified “start from 2” means two date fields: From–To, not a fixed start on the 2nd.
- [x] 244/244 tests pass. At 411×721 and 1280×1800, synthetic catalog range results included December 2 and 13, excluded adjacent dates, survived reload and filtered to December 13 by calendar tap; no page errors. No Telegram login was needed for this metadata-only filter.

- [x] Add only a single-day “Jump to date” picker to My Library’s existing Date filter, keeping other filter controls and date ranges intact. Selecting a day sets equal URL-backed custom bounds and resets pagination; clearing it returns to All time.
- [x] `bun run test`: 241/241 passed. At 432×752, selecting 2026-12-13 produced `range=custom&after=2026-12-13&before=2026-12-13` with no page errors; a regression test confirms the selected local day includes its full day and excludes adjacent days. Preview catalog was empty, so item-level results were verified by the filtering unit test.

## README correction (12 December 2026)

- [x] Replace the generic template README with Studywithanuj features, actual Bun commands, recovery steps, local-first constraints and accurate GitHub/publishing boundaries. All five local documentation links exist; 244/244 tests passed before and after. No application behavior or Vite changes. AGENTS.md already defines the relevant rules; an additional documentation rule was omitted because its protected size budget is full.

## Channel removal (12 December 2026)

- [x] Add a confirmed local-only Remove channel action for added and inferred sources; remove their indexed Telegram-only entries, retain original Telegram content and local files, reset selected source/scan state. At 411×721 and 1280×1800, Cancel preserved the source; confirmed removal survived reload and Library read-back retained the other channel and local file. No page errors, Telegram deletion or backend changes. Three concrete removal tests added.

## Molecular Basis channel filter deep test

- [x] Fix exact-phrase matching that missed filename underscores, punctuation and caption line breaks; share all-keyword matching between scan, catalog and My Space picker. Five concrete chapter/resource tests cover aliases, media, dates, folders, tags and inclusive size bounds. 252/252 tests passed (244/244 baseline). At 411×721 and 1280×1800, the app returned two synthetic practice-sheet matches and three synthetic chapter PDFs, excluded another channel and preserved combined filters after reload; no page errors. These numbers are fixture counts, not actual channel totals.
- [ ] Count all actual Molecular Basis of Inheritance documents in https://t.me/tarun_sir_vedantu through the app: blocked by no authorized Telegram session. The actual channel scan opened the sign-in dialog; public web preview covers only a partial history and cannot prove completeness. User declined a catalog export; do not request it again for this check.

## Existing Telegram download data usage

- [x] Verify the 90 MB PDF question from the open/upload/forward/scan paths: Telegram app cache is not browser-accessible; first browser open fetches full bytes unless local, active-session memory or explicit offline bytes exist. Scanning reads metadata, not PDF-body text. Telegram forwarding does not upload media bytes from the browser. No new download/text-extraction feature requested or added.
- [x] Make the app installable on phones (manifest + icons, no offline worker)
- [x] Offline app shell (vite-plugin-pwa, user approved vite.config.ts addition)

## Android APK download and browser toolbar (12 December 2026)

- [x] Build and deliver Studywithanuj_v2.apk, version 1.0.1/code 2, with fullscreen/immersive display and the existing package ID, website and signing certificate. Generated unsigned through PWABuilder and signed locally without sending the keystore or passwords; APK signature verification and Google Android trust pass. Actual APK metadata contains DISPLAY_MODE=immersive and differs from the old download. 254/254 app tests pass; live mobile page opens without runtime errors or horizontal overflow. This is a rebuilt fullscreen package, not a device-verified browser-toolbar fix.
- [x] Provide the existing signed APK download again on request; the Files copy matches the original generated APK byte-for-byte. This is not a rebuilt or toolbar-fixed version.
- [x] Inspect the APK manifest and packaged website association: launcher targets https://yourstorange.lovable.app/ using Android Browser Helper; the APK certificate matches the published assetlinks.json and Google's Digital Asset Links check returned linked=true. No application heading or browser security UI was altered.
- [ ] Resolve the browser toolbar still reported when launching the downloaded APK. Blocked on reproduction on the user's Android device/browser; successful public association checks alone do not prove the device enters trusted display mode.

## Skills and Capacitor APK through GitHub (13 December 2026)

- [x] Add the user's 11 uploaded skills and rewrite them for Studywithanuj (they were written for another app, "Naveen Bharat"): app-crash-shield, asset-optimization, capacitor-deep-linking, capacitor-offline-first, capacitor-video-player-master, ci-e2e-error-monitor, history-observer, perf-exam-ready, red-team-security-audit, senior-architect-audit, soft-touch. Saved as workspace skills, with copies under `.agents/skills` so they travel with the code.
- [x] Capacitor Android app setup without a backend: `capacitor.config.ts` (`com.studywithanuj.app`), `bun run build:apk-web` builds the pages packaged in the APK into `dist/capacitor` without editing `vite.config.ts`, icon copies in `capacitor/icons`, and `.github/workflows/android-apk.yml` builds and uploads the APK on GitHub. `bun run test`: 254/254 before, 261/261 after. The packaged pages were opened at 412×915 with every outside request blocked: My Library and My Space render, icons load, `/space` survives a reload, no offline worker registers.
- [x] Inside the APK, PDFs and images are handed to the phone's own apps (Drive PDF viewer, Docs, Files) through `src/lib/native-file-open.ts`; the website keeps opening them in a browser tab. Rules covered by `src/test/native-file-open.test.ts`.
- [x] GitHub APK compilation and upload verified successful on 13 December: workflow 49059705047, commit `4936110`, completed at 03:07:59 UTC. The repository is public; the earlier billing, encoded-source, packaging and icon failures no longer block this run.
- [ ] Install the APK on a phone and verify the hand-off to Drive/Docs, Telegram sign-in and refresh, Back button and "Open in Telegram" links; needs the user's device/account.
- [x] Delivered to GitHub `MrAnujBabu/Yourstorage` `main` through the user's GitHub connection: 49 files as one commit `f845ddd` on top of `cfcfd8b`, no force push. One-off delivery, not a live sync: later changes here do not reach that repository on their own, and Lovable's own Git sync cannot attach to an existing repository.
- [x] All four signing secrets configured through GitHub API on 13 December (encrypted values, HTTP 201); stable release identity also backed up privately to Google Drive. New release APKs reuse this key; older differently signed packages cannot update directly.
- [ ] User asked to "improve the card on screen"; which card is not yet known (question closed without an answer).

## Current GitHub APK recovery and signing (13 December 2026)

- [x] Replaced encoded GitHub source/configuration and four images with the verified decoded snapshot in commit f561e86 (166 files), main updated without force. Telegram and Vite logic unchanged.
- [x] Generated one stable release signing identity and saved all four values encrypted in GitHub Actions secrets (HTTP 201 each); no private material in source or logs. Existing secrets were checked and none existed.
- [x] Fixed run 49058587556's packaging failure: standard Nitro outputs to .output/public, while the sandbox uses dist/client. Fresh outputs are selected by their SPA shell; missing shells fail explicitly. 264/264 tests pass, both real web-build layouts package 22 icons, and the standard-build package passed Library → Space → refresh at 1280×1800 and 411×750 with outside requests blocked and zero service workers. Telegram/Vite/signing logic unchanged.
- [x] Delivered the packaging correction and tests to GitHub main as a10c20b, without force; Android APK run 49059083225 started (queued at the last check).
- [x] Corrected run 49059083225's missing background resource for both normal and round adaptive launcher icons via scripts/fix-android-icons.mjs after mandatory icon generation. Cube foreground and signing unchanged; 268/268 tests pass including four new icon regressions.
- [x] Delivered the icon-resource fix, tests and polished skill copies to GitHub main as 4936110 without force. Android APK workflow 49059705047 completed successfully; every job step, including APK compilation and upload, passed.
- [x] Monitored through successful completion and verified the non-expired `studywithanuj-apk-4` artifact (4,351,641 bytes), downloadable at https://github.com/MrAnujBabu/Yourstorage/actions/runs/49059705047/artifacts/16653650953. Phone installation remains unverified.
- [x] Existing Telegram MTProto dependencies and browser preparation verified by 261 passing tests and successful build:apk-web (22 icons); GramJS and refresh/reconnect logic unchanged. Real APK login/refresh remains phone/account-dependent.
- [ ] Preserve Telegram MTProto refresh/reconnect behavior on the phone; code unchanged, awaiting device verification.
- [x] Saved the signing identity backup to Google Drive as Studywithanuj-private-APK-signing-backup.zip (file ID 18_z-J6bBRFHOct5dlt_RdFynYWaWkrAi). The archive includes the same signing key protected with its backup password and restoration instructions; no private values in code/logs.

## Uploaded skills polish (13 December 2026)

- [x] Inspected all four uploaded archives; their skill files match existing project copies.
- [x] Polished and activated all four workspace skills. Removed conflicting router/OAuth/analytics examples, corrected explicit media Cache Storage versus catalog IndexedDB and native viewer-cache rules, added current packaging/icon safeguards and evidence requirements. No app redesign, deep-link feature, Telegram changes or backend added; full suite passes 268/268.
