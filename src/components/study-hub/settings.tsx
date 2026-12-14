import { StudyOfflineStorageStatus } from "@/components/study-offline-storage-status";
import { StudySpreadsheetExport } from "@/components/study-spreadsheet-export";


import { Download, FolderInput, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

import { StudyGlyph } from "@/components/study-glyph";

import { StudyPdfReaderSettings } from "@/components/study-pdf-reader-settings";

import { saveStudyCatalog, saveDeviceSession, clearOfflineMedia, browserStorageUsage } from "@/lib/local-pdf-store";

import { isNativeApp } from "@/lib/native-file-open";

import { formatBytes } from "@/lib/pdf-utils";

import { LovableIcon } from "@/components/lovable-icon";

import { isCatalogEmpty } from "@/lib/workspace-backup";

import type { Context } from "./context";
import * as Shared from "./shared";

const PageHeading = Shared.PageHeading;

export function rendersettings(ctx: Context) {
const { pendingDownload } = ctx;
 return (<>
    <PageHeading icon="settings" title="Settings" subtitle="Your connections, storage and library backup." />
    <section className="settings-section"><div className="settings-row">
      <div><h3>Refresh app</h3><p>Reload the app without clearing saved offline copies or saved logins. Active transfers and unsaved downloads must finish first.</p></div>
      <Button variant="outline" size="sm" disabled={!ctx.ready || Boolean(ctx.busy) || ctx.uploading || ctx.backupBusy || ctx.downloadActive || Boolean(pendingDownload && !pendingDownload.saved)} onClick={() => {
        ctx.setBusy("Refreshing app");
        void saveStudyCatalog(ctx.current.current).then(() => window.location.reload()).catch(() => {
          ctx.setBusy("");
          ctx.setError("Could not save the catalog before refreshing. Please try again.");
        });
      }}><LovableIcon name="history" />Refresh app</Button>
    </div></section>
    <section className="settings-section">
      <div className="settings-section-title"><LovableIcon name="key" className="size-5" /><h2>Telegram connection</h2></div>
      <div className="settings-row">
        <div><h3>Your Telegram account</h3><p>{ctx.telegramStatus.detail ? ctx.telegramStatus.detail : ctx.deviceSession ? "Saved on this device · reconnecting when the internet returns" : ctx.vault ? "Passphrase-protected login saved · unlock to reconnect" : "Not connected"}</p></div>
        <Button variant="outline" size="sm" disabled={ctx.reconnectStatus === "reconnecting"} onClick={() => ctx.setAuthOpen(true)}><StudyGlyph name="telegram" />{ctx.connected ? "Manage connection" : ctx.deviceSession ? "Reconnect" : ctx.vault ? "Unlock login" : "Connect account"}</Button>
      </div>
      <div className="settings-row">
        <div><h3>Login after refresh</h3><p>{ctx.deviceSession ? "This device reconnects automatically. The saved login works only in this browser profile and website." : ctx.vault ? "Saved in this browser; your passphrase is required after refresh." : "Stay connected on this device is the default when you sign in. A passphrase lock remains available."}</p></div>
        {ctx.deviceSession ? <Button variant="ghost" size="sm" onClick={() => { void saveDeviceSession(null).then(() => { ctx.setDeviceSession(null); ctx.setNotice("This device’s saved Telegram login was removed."); }).catch(() => ctx.setError("Could not remove the saved login from this device.")); }}>Forget device login</Button> : <Button variant="ghost" size="sm" onClick={() => ctx.setAuthOpen(true)}><LovableIcon name="lock" />{ctx.vault ? "Manage passphrase" : "Save with passphrase"}</Button>}
      </div>
    </section>
    <section className="settings-section">
      <div className="settings-section-title"><LovableIcon name="database" className="size-5" /><h2>Library & backup</h2></div>
      <div className="settings-row"><div><h3>Catalog backup</h3><p>{ctx.catalog.items.length} items · {ctx.catalog.folders.length} folders. Export and Telegram backups contain catalog details only—not file bytes, login details, or local folder permissions.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => ctx.importInput.current?.click()}><Upload />Import</Button><Button variant="outline" size="sm" onClick={ctx.exportCatalog}><Download />Export</Button></div></div>
      <div className="settings-row">
        <div><h3>Telegram Saved Messages</h3><p>{ctx.backupState.lastAt ? `Last backup ${new Date(ctx.backupState.lastAt).toLocaleString()} · ${ctx.backupState.lastItems} items` : "No Telegram backup saved yet."} Backups contain folders, tags, notes, channels and My Space choices only.</p></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={!ctx.connected || ctx.backupBusy || isCatalogEmpty(ctx.catalog)} onClick={() => void ctx.createLibraryBackup()}><StudyGlyph name="share" />{ctx.backupBusy ? "Backing up…" : "Back up now"}</Button>
          <Button variant="ghost" size="sm" disabled={!ctx.connected || ctx.backupBusy} onClick={() => { if (ctx.bridge.current) void ctx.offerAvailableBackups(ctx.bridge.current, true); }}><StudyGlyph name="back" />{ctx.availableBackups.length ? "Choose backup" : "Find backups"}</Button>
        </div>
      </div>
      <div className="settings-row">
        <div><h3>Automatic catalog backup</h3><p>When enabled, changed catalog details are sent to Telegram Saved Messages after a quiet minute, at most every ten minutes. Uses internet data; file contents are never uploaded.</p></div>
        <label className="flex shrink-0 items-center gap-2 text-sm"><input aria-label="Automatic catalog backup" type="checkbox" checked={ctx.backupState.auto === true} onChange={(event) => ctx.setAutomaticBackup(event.target.checked)} />On</label>
      </div>
      <div className="settings-row"><div><h3>Local folder access</h3><p>{ctx.localFolders.length} linked or selected folders. Permissions are specific to this browser.</p></div><div className="flex flex-wrap gap-2">{ctx.needAccess.length > 0 && <Button variant="outline" size="sm" onClick={() => void ctx.allowFolderAccess()}><FolderInput />Allow access again</Button>}<Button variant="ghost" size="sm" onClick={() => ctx.setLegacy(true)}><FolderInput />Local PDFs</Button></div></div>
    </section>
    {ctx.ready && <StudySpreadsheetExport ctx={ctx} settings />}
    <section className="settings-section"><div className="settings-section-title"><LovableIcon name="storage" className="size-5" /><h2>Storage & reading</h2></div>{ctx.ready && <><StudyPdfReaderSettings native={isNativeApp()} /><StudyPdfReaderSettings kind="image" native={isNativeApp()} /></>}<div className="settings-row"><div><h3>Website storage</h3><p>{formatBytes(ctx.storage.usage)} used{ctx.storage.quota ? ` · ${formatBytes(ctx.storage.quota)} browser quota estimate` : " · browser estimate unavailable"}</p><p>This is not total free device space. Browser quota and eviction rules apply; linked local files are not duplicated here.</p></div><Button variant="ghost" size="icon" aria-label="Refresh storage usage" title="Refresh storage usage" onClick={() => { void browserStorageUsage().then(ctx.setStorage).catch(() => ctx.setError("Could not read browser storage usage.")); }}><LovableIcon name="history" /></Button></div><div className="settings-row"><div><h3>Keep opened PDFs on this device</h3><p>Off by default. When on, a Telegram PDF you open is also saved in this app—up to 100 MB each with an automatic total budget based on available app storage—so it reopens without internet and shows a green Downloaded dot. Nothing is saved without this switch or Save offline copy.</p></div><label className="flex shrink-0 items-center gap-2 text-sm"><input aria-label="Keep opened PDFs on this device" type="checkbox" checked={ctx.keepOpened} onChange={(event) => ctx.changeKeepOpened(event.target.checked)} />On</label></div><StudyOfflineStorageStatus offlineIds={ctx.offlineIds} /><div className="settings-row"><div><h3>Downloaded files (offline copies)</h3><p><span className="downloaded-badge"><span aria-hidden="true" className="downloaded-dot" />{ctx.offlineIds.length} saved copies</span> · 100 MB per item · Automatic total budget.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" disabled={!ctx.offlineIds.length} onClick={() => { void ctx.navigate({ to: "/", search: (prev) => ({ ...prev, saved: "downloaded", folder: "all", source: "all", page: 1 }) }); }}>Show downloaded</Button><Button variant="outline" size="sm" disabled={!ctx.offlineIds.length || Boolean(ctx.busy)} onClick={() => { if (!window.confirm("Remove all saved offline copies? Original files and your catalog stay unchanged.")) return; void clearOfflineMedia().then(() => { ctx.setOfflineIds([]); ctx.mediaMemory.current.clear(); ctx.setNotice("Offline copies removed. Original files are unchanged."); }).catch(() => ctx.setError("Could not clear offline copies.")); }}><Trash2 />Clear copies</Button></div></div><div className="settings-row"><div><h3>Temporary reading memory</h3><p>Recent bounded previews are reused in this tab. Device storage is not RAM; previews remain bounded to reduce crashes. Nothing is downloaded automatically.</p></div><Button variant="ghost" size="sm" onClick={() => { ctx.mediaMemory.current.clear(); ctx.setNotice("Temporary preview memory cleared."); }}><Trash2 />Clear</Button></div></section>
    <div className="settings-safety"><LovableIcon name="shield" className="size-6" /><p>Your original files stay on your device. Telegram transfers use internet data. Keep an independent backup; browser data can be cleared.</p></div>
  </>); }