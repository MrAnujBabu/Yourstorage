# Studywithanuj verification — 13 December 2026

## Automated checks

- Latest local run: `bun run test --maxWorkers=2` — 320 tests passed in 40 files.
- `bun run lint` — 0 errors, 0 warnings.
- Seven additional mocked native handoff tests verify independent PDF/image viewer selection, actual MIME forwarding, explicit chooser bypass for both kinds, Android-default fallback after removal, native list-kind forwarding and malformed-entry rejection, and a clear unavailable-viewer error without silent replacement.
- Existing settings tests verify separate persistence, remount restoration and removal. These are browser fixtures, not actual Android installation or process-restart tests.

## Android source inspection

- Installed viewer enumeration queries ACTION_VIEW for application/pdf or image/*, excludes non-exported activities and this app, and returns activity identifiers.
- Opening rechecks compatibility for the actual MIME, verifies the file is inside the opened cache directory, and grants read access to the selected activity.
- Saved viewer selection is app-local. The native plugin launches an explicit activity; it does not set Android's system default.
- The exact installed app list, Drive availability, actual opening, device restart persistence and OS chooser behavior still require a physical phone. A saved name is not proof that the app remains installed or compatible.

## Browser measurement

At 411×721 in fresh headless Chromium, three synthetic blank local PDFs were imported and handed to Blob tabs:

| File size | Click-to-Blob-tab handoff |
| --- | --- |
| 1 MiB | 0.234 seconds |
| 30 MiB | 0.145 seconds |
| 75 MiB | 0.155 seconds |

No page errors were observed in this check. These numbers measure browser handoff, not full PDF rendering, real document complexity, offline Android opening, Telegram transfer speed or native file copying. They do not establish a universal two-second opening or zero-crash guarantee.

The browser reported 73,728 bytes of IndexedDB usage and a quota estimate of 10,737,491,968 bytes. This is a browser-origin estimate, not physical device free space. The existing 100 MiB-per-offline-item, 500 MiB-total-offline and bounded preview-memory protections remain unchanged; unlimited storage was not established.

## GitHub and APK

- A fresh GitHub API connection was linked in the new workspace and Yourstorage access was verified.
- Source backup commit: bf10f525ed19da5a63f30c7c9d190f4cb1d8ddcc.
- APK-command fix commit: 9fad59d8de2f572836b765efbb7cddcc1c43c7ff.
- Both are on `lovable-studywithanuj-restore`; main was not changed and automatic Git sync was not configured.
- Environment settings and unused Cloud-specific files were excluded from the source snapshot.
- Android APK run 11 was dispatched from the APK-command fix. Its tests, packaged web build and plugin setup passed; Android compilation was still in progress at the last check. The seven new tests were added afterwards and do not change the packaged application logic.
- Run: https://github.com/MrAnujBabu/Yourstorage/actions/runs/49086137252

## Still needed

Physical-phone checks of small/medium/large PDFs, image viewers, explicit Open with, saved choice after restart, Airplane Mode opening, background transfers and actual Telegram login/reconnection. New-origin recovery requires catalog import, folder reselection and Telegram login/unlock.