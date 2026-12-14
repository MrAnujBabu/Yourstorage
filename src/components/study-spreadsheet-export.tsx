import { channelDisplayName } from "@/lib/study-library";
import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "./ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "./ui/dialog";
import { createLibrarySpreadsheet, defaultSpreadsheetPreferences, selectSpreadsheetItems, spreadsheetFileName, spreadsheetPreferenceKey, spreadsheetPreferencesSchema, type SpreadsheetPreferences } from "@/lib/library-spreadsheet";
import { deliverLibrarySpreadsheet } from "@/lib/library-spreadsheet-deliver";
import type { Context } from "./study-hub/context";

export function StudySpreadsheetExport({ ctx, settings = false }: { ctx: Context; settings?: boolean }) {
  const [open, setOpen] = useState(false);
  const [preferences, setPreferences] = useState(defaultSpreadsheetPreferences);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  useEffect(() => {
    try { const raw = localStorage.getItem(spreadsheetPreferenceKey); const parsed = spreadsheetPreferencesSchema.safeParse(raw ? JSON.parse(raw) : {}); if (parsed.success) setPreferences(parsed.data); } catch { /* Storage can be unavailable; defaults still allow export. */ }
  }, [open]);
  function change(patch: Partial<SpreadsheetPreferences>) { setPreferences((previous) => ({ ...previous, ...patch })); setError(""); setNotice(""); }
  function save() {
    const parsed = spreadsheetPreferencesSchema.safeParse(preferences);
    if (!parsed.success) { setError("Enter a sheet name (1–80 characters)."); return false; }
    try { localStorage.setItem(spreadsheetPreferenceKey, JSON.stringify(parsed.data)); setNotice("Export settings saved."); return true; } catch { setError("Could not save settings. Allow storage and try again."); return false; }
  }
  const items = selectSpreadsheetItems(ctx.catalog, ctx.filtered, ctx.selected, ctx.offlineSet, preferences);
  async function exportItems(scope = preferences.scope, all = false) {
    setError(""); setNotice("");
    const parsed = spreadsheetPreferencesSchema.safeParse({ ...preferences, scope, ...(all ? { channel: "all", kind: "all", query: "" } : {}) });
    if (!parsed.success) { setError("Enter a sheet name (1–80 characters)."); return; }
    const chosen = selectSpreadsheetItems(ctx.catalog, ctx.filtered, ctx.selected, ctx.offlineSet, parsed.data);
    if (!chosen.length) { setError("No matching files. Clear the content search or reset export filters. Export all ignores these filters."); return; }
    setBusy(true);
    try {
      const now = new Date();
      const blob = await createLibrarySpreadsheet(ctx.catalog, chosen, ctx.offlineSet, parsed.data, now);
      const result = await deliverLibrarySpreadsheet(blob, spreadsheetFileName(preferences.name, now), preferences.openAfter);
      setNotice(`${chosen.length} files exported to ${result.location}.${result.openFailed ? " File saved; open it from Files using Google Sheets." : " Open the XLSX file in Google Sheets."}`);
    } catch { setError("Could not save the spreadsheet. Check file access and available space, then try again."); } finally { setBusy(false); }
  }
  const controls = <div className="grid gap-4">
    <label className="text-sm">Sheet name<input aria-label="Sheet name" className="mt-1 h-11 w-full rounded border border-input bg-background px-3" value={preferences.name} maxLength={80} onChange={(event) => change({ name: event.target.value })} /></label>
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <label className="text-sm">Files to export<select aria-label="Files to export" className="mt-1 h-11 w-full rounded border border-input bg-background px-2" value={preferences.scope} onChange={(event) => { const scope = spreadsheetPreferencesSchema.shape.scope.safeParse(event.target.value); if (scope.success) change({ scope: scope.data }); }}><option value="filtered">Current library results (all pages)</option><option value="all">All library files</option><option value="selected">Selected files</option><option value="downloaded">Downloaded files</option></select></label>
      <label className="text-sm">Channel<select aria-label="Export channel" className="mt-1 h-11 w-full rounded border border-input bg-background px-2" value={preferences.channel} onChange={(event) => change({ channel: event.target.value })}><option value="all">All channels / sources</option><option value="local">Local files</option>{ctx.channelOptions.map((channel) => <option key={channel.id} value={channel.id}>{channelDisplayName(channel)}</option>)}</select></label>
      <label className="text-sm">Content type<select aria-label="Export content type" className="mt-1 h-11 w-full rounded border border-input bg-background px-2" value={preferences.kind} onChange={(event) => { const kind = spreadsheetPreferencesSchema.shape.kind.safeParse(event.target.value); if (kind.success) change({ kind: kind.data }); }}><option value="all">All content</option><option value="pdf">PDFs</option><option value="image">Images</option><option value="video">Videos</option><option value="audio">Audio / Voice messages</option><option value="document">Documents</option></select></label>
      <label className="text-sm">Content search (optional)<input aria-label="Export content search" className="mt-1 h-11 w-full rounded border border-input bg-background px-3" placeholder="Search filenames or note text; leave empty for all" value={preferences.query} maxLength={200} onChange={(event) => change({ query: event.target.value })} /></label>
    </div>
    <p className="text-sm text-muted-foreground">File names, index numbers, all file details and Telegram “View Notes” links are always included. Content search filters files; it does not choose columns.</p>
    {preferences.query && <Button variant="outline" size="sm" disabled={busy} onClick={() => change({ query: "" })}>Clear content search</Button>}
    <Button variant="ghost" size="sm" disabled={busy} onClick={() => change({ channel: "all", kind: "all", query: "", scope: "all" })}>Reset export filters</Button>
    <label className="flex items-center gap-2 text-sm"><input aria-label="Open sheet after export" type="checkbox" checked={preferences.openAfter} onChange={(event) => change({ openAfter: event.target.checked })} />Open with Google Sheets / spreadsheet app after export (APK)</label>
    <p className="text-sm text-muted-foreground">{items.length} matching files · {ctx.selected.length} selected. XLSX includes Summary and My Library, channel names, file details, notes and clickable “View Notes” Telegram links plus a copyable Telegram URL column. No files or logins are uploaded.</p>
    {!ctx.selected.length && <p className="text-sm text-muted-foreground">To export selected PDFs, close this window and use Select in each PDF’s file menu. Export all needs no selection.</p>}
    <div className="flex flex-wrap gap-2"><Button disabled={busy || !ctx.ready} onClick={() => void exportItems()}><Download />{busy ? "Exporting…" : "Export filtered"}</Button><Button variant="outline" disabled={busy || !ctx.selected.length} onClick={() => void exportItems("selected")}>Export selected</Button><Button variant="outline" disabled={busy || !ctx.catalog.items.length} onClick={() => void exportItems("all", true)}>Export all</Button><Button variant="ghost" disabled={busy} onClick={save}>Save export settings</Button></div>
    {error && <p role="alert" className="text-sm text-destructive">{error}</p>}{notice && <p role="status" className="break-words text-sm">{notice}</p>}
  </div>;
  if (settings) return <section className="settings-section"><h2 className="mb-4 text-lg font-semibold">Sheet export settings</h2>{controls}</section>;
  return <><Button variant="outline" size="sm" disabled={!ctx.ready} onClick={() => { setOpen(true); setError(""); setNotice(""); }}><Download />Export Sheet</Button><Dialog open={open} onOpenChange={(value) => { if (!busy) setOpen(value); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogTitle>Export My Library to Sheet</DialogTitle><DialogDescription>Save a formatted XLSX on your phone and open it in Google Sheets.</DialogDescription>{controls}</DialogContent></Dialog></>;
}
