# Audit: image thumbnails and filter reset

**Rating: 4/5** — bounded local-first previews and a compact accessible reset control; Android verification still pending.

## Findings
### [MEDIUM] [PERF] Remote-only images do not have preview bytes
**Where:** src/components/study-hub.tsx, readThumbnail.
**Why:** Downloading every catalog image would consume data and memory.
**Fix:** Preserve the icon until the user explicitly opens/downloads the image. No automatic Telegram requests.

### [LOW] [VIS] Compact reset changes text discoverability
**Where:** src/components/study-hub.tsx, Clear library filters button.
**Reference:** User-supplied Notion screenshot of blue lines and an orange active dot.
**Fix:** Retain accessible label, descriptive title and a 44px tap target. Preview verified at 411×721 and 1280×1800.

## Review categories
SEC: no credentials or persistent thumbnails. AUTHZ: authorized files only. DATA: catalog unchanged. PERF: visible-only, two decodes, 10 MiB source guard. RELY: failures keep the icon. UX: open actions unchanged. A11Y: named reset and preview alt text. OBS: thumbnail failure is non-blocking, original open errors remain. MAINT: dedicated thumbnail component. CONFIG: no dependencies or Vite edits. VIS: matches supplied icon reference; size badge checked. MOT: reserved square prevents layout shift; no animation added.

## Wins
- URL and observer cleanup; stale async results ignored.
- Offline data, Telegram reconnect and external PDF reader unchanged.
- 303 unit tests and both browser viewport checks pass.

## Fix Plan
1. Keep remote previews explicit.
2. Verify installed APK on the user's Android phone.

## Open Questions
- Physical-device memory/crash behavior cannot be measured here.
