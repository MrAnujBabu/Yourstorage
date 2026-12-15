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

## Linting

The `lint` script runs Oxlint with the rules in `oxlint.config.ts`.
Run it after changing code and fix each finding in the code: do not disable a
rule, add an ignore or add a cast. Fix type errors first.

Common findings:

- Unhandled promise: `await` it, return it or give it a `.catch()`. Use `void`
  only when a failure needs no handling.
- `as` cast: check the value instead.
- `sort()` or `reverse()`: use `toSorted()` or `toReversed()`.
- Impure render: read the clock, random values and refs in an effect or a
  handler.
- Component defined inside a component: move it to module level.
- File over 600 lines: move a component, hook or helper into its own file.

## Local-first architecture
- Keep the study workspace in focused view/action/effect modules with a typed context; this preserves existing behavior without oversized components.
- Race cancellable reads with the transfer signal and consume late results; this releases the UI without disconnecting unrelated Telegram operations.
- Use typed browser/file fixtures and register shared test mocks before loading views; this keeps isolated refresh tests independent of a live router.
- Keep app data local and Telegram direct; existing Cloud infrastructure is not permission to add an application dependency.

- Keep independent PDF/image viewer preferences behind the existing Android plugin; validate chosen exported activities and cache-contained files, while the website explains rather than simulates native app selection.
- Keep the APK web build command delegated to scripts/build-capacitor.mjs; this preserves the existing Vite polyfills and packaged offline shell.

- Import the cube brand image from the same bundled public launcher asset, never a workspace-hosted asset pointer; this keeps the APK and moved workspaces independent of old media URLs.

- Build spreadsheets in client-only export actions as XLSX with labelled hyperlinks; keep metadata export offline and reuse library filtering rather than visible-page subsets.
- Classify Telegram audio from MIME and document attributes; old generic documents require verified media metadata before reclassification.

- Adapt offline capacity to browser/WebView quota with a 10% reserve, serial checks/writes and no automatic eviction; keep preview memory limits separate.
- Selected spreadsheet exports include the exact chosen files regardless of saved export filters; all-file exports bypass filters, while filtered exports retain them.

- Store personal channel labels, tags and order as optional catalog channel metadata; preserve it on re-add and restore, and never change Telegram identifiers.
- Keep channel organization controls in a separate view and pure helper module; use touch-accessible move buttons without interfering with scrolling.

- Keep interaction polish CSS-based and scoped to workspace controls: preserve local-first data, bounded previews, offscreen row containment and reduced-motion preferences.
