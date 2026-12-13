- Channel scanning may retry one read-only page after a recognized transport interruption; hydrate missing numeric peers from bounded authorized dialogs, never auto-join or replay writes, so refresh recovery cannot bypass access or duplicate uploads.
- Keep channel removal in the pure catalog module and require UI confirmation; remove matching ID/username metadata and remote-only entries while retaining local entries without their remote link, so sources cannot reappear from inferred catalog rows and Telegram originals remain untouched.
- Use the same normalized all-keyword metadata matcher for scan and catalog/picker search, so punctuation, filename separators and line breaks do not hide chapter resources; this is not PDF-body OCR or an abbreviation/synonym engine.
- Keep the My Library disclosure preference in local-pdf-store.ts browser-only helpers, read after hydration and write on explicit toggles; count the six filter groups independently of search/sort so hiding controls cannot clear URL filters.
- Keep My Space folder colors and optional creation timestamps as backward-compatible catalog metadata in study-library.ts; virtual moves update catalog links only, never original files.
- Bookmarking adds an item to My Space through study-library.ts; removing the bookmark never removes My Space membership.
- Register the offline worker only in register-sw.ts, never in dev/previews; VitePWA in vite.config.ts is user-approved, never touch the polyfill/crypto override.
- Detect the Android app only through `isNativeApp` in native-file-open.ts and hand PDFs/images to phone apps there; the website keeps browser tabs, because a packaged app has no tab or PDF viewer.
- Copy native reader files sequentially in bounded chunks through Capacitor Filesystem, verify final length and reject concurrent hand-offs; never use a local HTTP writer or whole-file base64 conversion, to limit transient memory.
- Convert canonical catalog message URLs to Telegram schemes only in telegram-app-link.ts; TelegramMessageAnchor prevents Android WebView navigation with no browser fallback, while website/copy links remain HTTPS.
- Normal native PDF opens honor an explicitly saved per-app reader, otherwise Android’s default resolver; Open with bypasses that choice and removal restores system behavior, never modifying OS defaults.

- Keep Today bounds in catalogDateRange using the local calendar day and existing exclusive next-day filtering, so UTC boundaries cannot exclude local-day files.

- Use getAvailableLocalFile for passive thumbnails, never permission-requesting getPdfFile, so visible cards cannot trigger folder-access dialogs.
