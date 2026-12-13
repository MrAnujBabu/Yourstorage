# Current restoration and Cancel repair
- [x] Restore original source, full tests, documentation and assets without changing Vite polyfills or MTProto design.
- [x] Record existing Cloud infrastructure separately; remove unused app authentication attachment only, with no infrastructure/data deletion.
- [x] Inspect supplied skill ZIPs and save safe local references; skills alone do not add native features.
- [x] Fix stalled Cancel opening and late completion cleanup, preserving external PDF opening and transfer limits.
- [x] Verify 310/310 tests in 39 files; lint clean; platform build OK; desktop/mobile library, cube image and folder dialog checked.
- [ ] Real Telegram transfers and Android background/native opening: need user's account and physical device.
- [ ] Old catalog and files: need catalog import, folder reselection and Telegram login/unlock at this origin.

- [x] Fix the annotated broken cube brand icon using the original asset bytes; confirm loaded on desktop/mobile.

- [x] Apply the supplied skill guidance to the scoped Cancel/icon/offline audit without new native services; workspace skills later removed, drafts retained.

- [x] Save PROJECT_HANDOFF.md with current verification status for the user’s project move.

# PDF/image reader update
- [x] Show PDF and image viewer settings; preserve existing PDF choice and explicit chooser behavior.
- [x] Extend existing Android reader plugin/setup for image viewers; retain native file safety.
- [x] Verify 313 tests in 39 files, clean lint/build, and desktop/mobile website settings.
- [x] Rebuild APK 11 on GitHub; studywithanuj-apk-11 artifact exists and run succeeded.
- [ ] Check installed viewers, restart persistence, large PDF/image opening and explicit chooser on a real phone; requires user's physical device.
- [x] Connect GitHub API afresh in the new workspace and verify access to MrAnujBabu/Yourstorage; previous workspace connections no longer apply.
- [x] Clarify browser storage quota versus device storage without raising existing offline/memory limits.

# Verification request
- [x] Measure browser PDF handoff and storage: synthetic local 1/30/75 MiB PDFs handed off in 0.145–0.234 seconds without page errors; document scope in PROJECT_VERIFICATION.md. Unlimited storage, two-second phone opening and zero crashes remain unproven.
- [x] Save current code to MrAnujBabu/Yourstorage without exposing secrets and confirm the commit on GitHub: bf10f52 on lovable-studywithanuj-restore (not main).
- [x] Complete APK build 11 from 9fad59d on the safe branch; GitHub run succeeded and artifact was verified.

- [x] Verify independent saved PDF/image handoffs and chooser bypass with seven additional tests; inspect compatible-app filtering and Android default non-mutation in native source. 320/320 tests pass; physical-device verification remains open above.

# Downloaded PDFs, speed and polish (APK 11 checklist follow-up)
- [ ] Mark items whose bytes are saved in the app with a labelled green "Downloaded" dot in list and grid.
- [ ] Add a "Downloaded" filter (My Library and My Space) that counts as an active filter and resets with the others.
- [ ] Speed up PDF opening without raising memory/offline limits: reuse ready copies, avoid whole-list re-renders on progress, skip redundant device writes.
- [ ] Senior architect + design audit of the open/offline/filter surface; apply low-risk fixes, record the rest.
- [x] Test the Default PDF reader setting text and behaviour ("Saved for this app: Drive PDF Viewer…"), including restart persistence and compatible-app-only listing, in a simulated Android shell; real phone remains unverified.
- [ ] Re-run tests/lint/build, push to the safe GitHub branch and rebuild the APK so the phone checklist (written for APK 10, now APK 11+) can be run on the new build.
- [x] Connect GitHub API afresh after the second workspace move; access to MrAnujBabu/Yourstorage and branch lovable-studywithanuj-restore (head 91000e8) verified. Not linked to the app.
- [ ] Save the work to MrAnujBabu/Yourstorage (branch lovable-studywithanuj-restore) as soon as tests pass, as the user asked mid-run; push again when the remaining polish is done.
- [ ] Urgent commit requested: commit the passing state now and push it to the safe GitHub branch before further polish.

# Instant re-open and tests (APK 12 follow-up)
- [x] Downloaded PDFs open from the app's saved copy before any network step, even before the saved list loads; the phone's existing complete copy is reused instead of rewritten.
- [x] Tests for green dot, Downloaded filter, instant re-open and the Drive PDF Viewer setting text/restart/compatible-only/no system default change: 327/327 pass, lint clean.
- [ ] Rebuild the APK from this commit and check on a real phone.
