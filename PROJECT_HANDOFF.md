# Studywithanuj: project-move handoff

## Current verified status
- Existing local-first application restored; do not replace the design or rewrite Telegram MTProto.
- Latest test run: `bun run test --maxWorkers=2` — 320 passed in 40 files (2026-12-13). See PROJECT_VERIFICATION.md for scoped measurements and native handoff tests.
- `bun run lint` — 0 errors and 0 warnings. Latest platform build entry: build OK.
- Desktop 1280x1800 and mobile 411x721: library, loaded cube brand image and Create Folder dialog checked in Chromium.
- Cancel tests assert cancellation before a stalled provider promise settles; late completion cannot replace a newer opening.
- Preserve Vite nodePolyfills and `crypto: "telegram/crypto/crypto.js"` override.

## Architecture and Cloud
The running application uses browser state, IndexedDB metadata, explicitly saved offline copies and direct Telegram MTProto. No active app source imports the unused Cloud client, calls Cloud database/storage, implements backend accounts or calls AI Gateway. `src/start.ts` has no Cloud auth attachment. Existing Cloud infrastructure was NOT disabled or deleted; its live table state could not be queried successfully. Never equate that infrastructure with an app dependency.

## Must preserve
- Local folder handles and metadata; do not duplicate large file bodies or upload automatically.
- Bounded transfer/memory/offline safety limits, including 100 MiB per offline item and 500 MiB offline total. Unlimited device storage, guaranteed speed, OS background execution and zero crashes are not verified promises.
- APK normal PDF tap: external Android reader; saved reader choice, Change/Remove and explicit Open with. Do not automatically open the internal viewer.
- Folders, virtual moves, Collection/Eye toggles, Today filter, single-page list, notices and bounded thumbnails.
- Never put real credentials, API ID/Hash, phone, OTP, session, passphrase or signing keys into source, logs or exported backups.

## Still unverified / user action needed
- Real Telegram login, production transfers/reconnection and physical Android default-reader/background execution require the user's account and device. Automated tests use synthetic fixtures only.
- Old-origin catalog, file permissions and Telegram sessions do NOT transfer automatically. Export/import catalog metadata, reselect local folders and sign in/unlock Telegram at the new origin.
- Workspace skills were removed from the available skill list during this session. Their source drafts remain under `.agents/skills`; presence in source does not prove activation in a new project.

## Next project
Read AGENTS.md, LOVABLE_SYSTEM_PROMPT.md, PROJECT_RECOVERY.md, roadmap.md and this handoff before changes. Run the current tests again after import. No infrastructure changes or new Cloud dependency without separate approval.

## Subsequent reader update
Separate PDF/image saved viewer choices and image Open with support added to the existing Android shell. Website settings explains native-only selection and browser quota. APK 11 built successfully and its GitHub artifact was verified; real phone operation remains unverified. A fresh GitHub API connection is linked in the new workspace. Current source and verification tests are saved to MrAnujBabu/Yourstorage on lovable-studywithanuj-restore. Main and automatic Git sync were not changed.
