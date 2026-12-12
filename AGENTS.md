<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

## Local PDF architecture

- Read `LOVABLE_SYSTEM_PROMPT.md`, `PROJECT_RECOVERY.md` and `roadmap.md` before updates as well as recovery; keep the prompts, documented behavior and task status consistent with the actual source so future agents do not regress it.
- Keep study workflows client-side without Lovable Cloud or an application database/auth/storage backend; require separate explicit approval before introducing one, because local-first storage and direct Telegram access are intentional, while framework hosting/SSR remains supported.
- Read `PROJECT_RECOVERY.md` before restoring or importing this application; it documents known Telegram regressions, portability limits, and verification requirements so recovery preserves existing behavior.

- Keep all directory-handle, local File and IndexedDB access in `src/lib/local-pdf-store.ts`; this keeps browser-only work outside SSR render and makes byte handling auditable.
- Persist only directory handles and PDF metadata, never File blobs; session-selected File objects stay in memory. A roughly 40 GB folder must not be duplicated into browser storage.
- Any Telegram delivery is a separate explicit upload action, never a side effect of linking or opening a folder, because remote access consumes internet data and has provider size limits.
- Keep Telegram batch calculation in the pure `src/lib/telegram-plan.ts` module; manifests contain ordered metadata only, never File objects or handles, so the future MTProto sender has a stable hand-off without an implicit upload.

## Study hub architecture

- Keep catalog channel/type/date/search/sort/page filters in validated route search state and alias/date helpers in study-library.ts; this preserves refresh/history and prevents filtering from triggering transfers.
- Apply channel sync bounds and media predicates before catalog merging; reset pagination whenever source or filters change so selected ranges cannot reuse stale offsets. Date inputs use local calendar-day bounds with an exclusive next-day end.
- Keep success notices transient, progress updates percentage-bounded, and video fullscreen in the visible reader header; preserve bounded remote previews instead of increasing memory limits to imply faster streaming.

- Keep virtual catalog rules in `src/lib/study-library.ts` and persist validated metadata through `local-pdf-store.ts`; virtual moves must never move or delete originals.
- Dynamically load the Telegram adapter only from browser actions; Telegram sessions stay in memory unless explicitly encrypted by the user, and file bytes go directly to Telegram.
- Upload local files using bounded Blob slices rather than GramJS's native File buffering; completed-message records, not partial upload offsets, survive reloads.
- Limit remote in-memory previews and offer explicit disk downloads for large media; cache only user-selected offline copies within a bounded budget and never promise permanent retention.
- Encrypt opt-in Telegram sessions with a user-held passphrase before IndexedDB storage; never persist the unlock key, plaintext API Hash or session.
- Allow an active Telegram client to save an encrypted login without reauthentication; refresh restores it only after user-held passphrase unlock, never by persisting an unlock key.

- Keep repeated file tiles, compact rows and their action menus in `StudyFileEntry`; the hub owns catalog actions so view switches preserve behavior.
- Generate external Telegram message URLs through `telegramMessageLink` in `study-library.ts`; opening and copying must target the same validated message without downloading file bytes.

- Store added Telegram channel metadata in the validated catalog; resolve private sources only from account-discovered channels, never auto-join invites or bypass access restrictions.
- Render authentication failures through fixed safe messages in `telegram-security.ts`; raw provider exceptions may contain credentials and must not reach the UI or telemetry.
- Log sign-in failures via `reportTelegramAuthError`: fixed tokens only.
- Sanitize operational Telegram errors at the adapter boundary without retaining their cause; every viewer, channel and transfer caller must receive only safe errors.
- Verify bounded MTProto connection success before login or restore and stop cancelled clients before requesting authentication; GramJS may return false without throwing after retries.
- Open the Telegram dialog only on user action, sized by `useKeyboardFrame` with a sticky submit row; auto-open blocks phones.
- Bound GramJS authorization network inactivity to 30 seconds, pausing only while the user enters OTP/2FA; keep a Cancel control available so a stalled request cannot trap the sign-in dialog.
- Route Telegram channel pagination through `scanChannelPages`; persist every completed page before the next request and reject repeated offsets so full scans terminate and Stop preserves progress.
- Open local, offline and remote PDFs/images through `reserveMediaTab`, reserving the tab before asynchronous byte reads to avoid popup blocking; retain `StudyViewer` for other media and never redirect to Telegram by default.
