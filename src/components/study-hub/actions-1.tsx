
import { type ChangeEvent } from "react";

import { createSessionPdfLibrary, regrantFolderAccess, pickPdfFolder, saveLibrary, saveTelegramVault, saveDeviceSession, saveBackupState, supportsDirectoryPicker, removeOfflineMedia } from "@/lib/local-pdf-store";
import { saveKeepOpenedPdfs } from "@/lib/offline-preference";
import { downloadBlob } from "@/lib/deliver-file";

import { type PdfFolder, type PdfRecord } from "@/lib/pdf-utils";
import { preserveChannelOrganization, channelMatchesSource, removeCatalogChannel, type StudyChannel, mergeItems, localItemsInFolder, addItemsToMySpace, toggleStudyBookmark, isInMySpace, tagStudyItems, mergeCatalogs, type StudyCatalog, type StudyItem } from "@/lib/study-library";

import type { TelegramBridge } from "@/lib/telegram-bridge";
import { BACKUP_REMINDER_MS, backupCaption, backupFileName, catalogFingerprint, isCatalogEmpty, parseBackup, serializeBackup, type BackupRef, type BackupState } from "@/lib/workspace-backup";

import type { Context } from "./context";
import * as Shared from "./shared";

const message = Shared.message;
const fromLocal = Shared.fromLocal;

export function setKind(ctx: Context, value: string) { void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, kind: value, page: 1 }) }); }
export function setQuery(ctx: Context, value: string) { void ctx.navigate({ to: ".", replace: true, search: (prev) => ({ ...prev, q: value, page: 1 }) }); }
export function setTag(ctx: Context, value: string) { void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, tag: value, page: 1 }) }); }
export function setSort(ctx: Context, value: string) { void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, sort: value, page: 1 }) }); }
export function setSourceFilter(ctx: Context, value: string) { void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, source: value, page: 1 }) }); }
export function setAfter(ctx: Context, value: string) { void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, range: "custom", after: value, before: ctx.before, page: 1 }) }); }
export function setBefore(ctx: Context, value: string) { void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, range: "custom", before: value, after: ctx.after, page: 1 }) }); }
export function setDateBounds(ctx: Context, start: string, end: string) {
    void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, range: start || end ? "custom" : "all", after: start, before: end, page: 1 }) });
  }
export function resetFilters(ctx: Context) {
    void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, source: "all", kind: "all", folder: "all", minMB: "", maxMB: "", range: "all", after: "", before: "", q: "", tag: "", saved: "all", page: 1 }) });
  }
export function setSaved(ctx: Context, value: string) { void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, saved: value === "downloaded" ? "downloaded" : "all", page: 1 }) }); }
export function changeKeepOpened(ctx: Context, enabled: boolean) {
    try {
      saveKeepOpenedPdfs(enabled);
      ctx.setKeepOpened(enabled);
      ctx.setNotice(enabled
        ? "Telegram PDFs you open will now be kept on this device, up to 100 MB each, with a total budget that adapts to available app storage."
        : "Opened PDFs are no longer kept automatically. Copies already downloaded stay until you remove them.");
    } catch {
      ctx.setError("Could not save this setting. Check that browser storage is allowed.");
    }
  }
/** Drop saved copies of entries that left the catalog, so they stop using the offline budget unseen. */
export function forgetDownloads(ctx: Context, ids: Iterable<string>) {
    const gone = [...ids].filter((id) => ctx.offlineSet.has(id));
    if (!gone.length) return;
    void Promise.allSettled(gone.map((id) => removeOfflineMedia(id))).then((results) => {
      const removed = new Set(gone.filter((_, index) => results[index]?.status === "fulfilled"));
      ctx.setOfflineIds((current) => current.filter((id) => !removed.has(id)));
    });
  }
export function setFolder(ctx: Context, value: string) { void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, folder: value, page: 1 }) }); }
export function setMinMB(ctx: Context, value: string) { void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, minMB: value, page: 1 }) }); }
export function setMaxMB(ctx: Context, value: string) { void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, maxMB: value, page: 1 }) }); }
export function setGrid(ctx: Context, value: boolean) { void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, view: value ? "grid" : "list" }) }); }
export function manageChannels(ctx: Context) { void ctx.navigate({ to: "/channels" }); }
export function exportCatalog(ctx: Context) {
    downloadBlob(new Blob([JSON.stringify(ctx.current.current, null, 2)], { type: "application/json" }), "study-catalog.json");
    const now = Date.now();
    ctx.rememberBackupState({ ...ctx.backupState, lastExportAt: now, lastExportFingerprint: catalogFingerprint(ctx.current.current), remindAt: now + BACKUP_REMINDER_MS });
  }
export function rememberBackupState(ctx: Context, nextState: BackupState) {
    ctx.setBackupState(nextState);
    void saveBackupState(nextState).catch(() => undefined);
  }
export async function allowFolderAccess(ctx: Context) {
    const waiting = ctx.localFolders.filter((entry) => ctx.needAccess.includes(entry.id));
    const still = await regrantFolderAccess(waiting);
    ctx.setNeedAccess(still);
    if (still.length) ctx.setError(`${still.length} linked folder${still.length === 1 ? "" : "s"} still need access. Tap Allow access again, or link the folder again if the browser keeps refusing.`);
    else ctx.setNotice("Folder access restored. Your files stay on this device.");
  }
export function tagSelected(ctx: Context, ids: string[]) {
    if (!ids.length || !ctx.bulkTag.trim()) return;
    ctx.update(tagStudyItems(ctx.current.current, ids, ctx.bulkTag));
    ctx.setNotice(`Tag added to ${ids.length} file${ids.length === 1 ? "" : "s"}.`);
    ctx.setBulkTag("");
    ctx.setSelected([]);
  }
export function addSelectionToMySpace(ctx: Context) {
    const ids = new Set(ctx.selected);
    const adding = ctx.current.current.items.filter((item) => ids.has(item.id) && !isInMySpace(item)).map((item) => item.id);
    if (!adding.length) {
      ctx.setNotice("Those files are already in My Space.");
      ctx.setSelected([]);
      return;
    }
    ctx.setSpacePickerSelected(adding);
    ctx.setSpacePickerQuery("");
    ctx.setSpacePickerFolder(ctx.catalog.folders.some((entry) => entry.id === ctx.folder) ? ctx.folder : "");
    ctx.setSpacePickerOpen(true);
  }
export async function offerAvailableBackups(ctx: Context, client: TelegramBridge, forceOpen = false) {
    try {
      const backups = await client.listBackups();
      ctx.setAvailableBackups(backups.slice(0, 3));
      if (backups.length && (forceOpen || isCatalogEmpty(ctx.current.current))) ctx.setRestoreDialogOpen(true);
      else if (forceOpen) ctx.setNotice("No Studywithanuj catalog backup was found in Telegram Saved Messages.");
    } catch {
      // A backup lookup is optional; the connected Telegram session remains usable.
    }
  }
export async function forgetStoredLogins(ctx: Context) {
    // Logging out or forgetting a login drops every temporary file copy at once.
    ctx.mediaMemory.current.clear();
    ctx.setPdfOpening(null);
    ctx.setVault(null);
    ctx.setDeviceSession(null);
    const results = await Promise.allSettled([saveTelegramVault(null), saveDeviceSession(null)]);
    if (results.some((result) => result.status === "rejected"))
      ctx.setError("Could not remove every saved login. Clear this website’s browser storage if needed.");
  }
export async function createLibraryBackup(ctx: Context, automatic = false) {
    const client = ctx.bridge.current;
    const catalogNow = ctx.current.current;
    if (!client || !ctx.connected || isCatalogEmpty(catalogNow)) return;
    ctx.setBackupBusy(true);
    if (!automatic) ctx.setBusy("Backing up your library to Telegram Saved Messages…");
    try {
      const now = Date.now();
      const payload = serializeBackup(catalogNow, now);
      const file = new File([payload], backupFileName(new Date(now)), {
        type: "application/json",
      });
      await client.saveBackup(file, backupCaption(catalogNow, new Date(now)));
      const nextState: BackupState = {
        ...ctx.backupState,
        lastAt: now,
        lastFingerprint: catalogFingerprint(catalogNow),
        lastItems: catalogNow.items.length,
        remindAt: now + BACKUP_REMINDER_MS,
      };
      ctx.setBackupState(nextState);
      await saveBackupState(nextState);
      let cleanupFailed = false;
      try {
        await client.pruneBackups();
      } catch {
        cleanupFailed = true;
      }
      ctx.setNotice(
        automatic
          ? "Automatic library backup saved to Telegram Saved Messages."
          : "Library backup saved to Telegram Saved Messages.",
      );
      if (cleanupFailed) ctx.setError("Backup saved, but older app backups could not be cleaned up.");
      void client.listBackups().then((backups) => ctx.setAvailableBackups(backups.slice(0, 3))).catch(() => undefined);
    } catch (err) {
      ctx.setError(message(err));
    } finally {
      ctx.setBackupBusy(false);
      if (!automatic) ctx.setBusy("");
    }
  }
export async function restoreLibraryBackup(ctx: Context, ref: BackupRef) {
    const client = ctx.bridge.current;
    if (!client || !ctx.connected) {
      ctx.setError("Reconnect Telegram to restore this library backup.");
      return;
    }
    ctx.setBackupBusy(true);
    ctx.setError("");
    try {
      const backup = parseBackup(await client.readBackup(ref.messageId));
      const restored = mergeCatalogs(ctx.current.current, backup.catalog);
      ctx.update(restored);
      ctx.setRestoreDialogOpen(false);
      ctx.setNotice(
        `Restored ${backup.catalog.items.length} catalog entries. Original files and Telegram posts were not changed.`,
      );
    } catch (err) {
      ctx.setError(message(err));
    } finally {
      ctx.setBackupBusy(false);
    }
  }
export function setAutomaticBackup(ctx: Context, enabled: boolean) {
    const nextState = { ...ctx.backupState, auto: enabled };
    ctx.setBackupState(nextState);
    void saveBackupState(nextState).catch(() =>
      ctx.setError("Could not save your automatic backup setting in this browser."),
    );
  }
export async function searchChannels(ctx: Context) {
    if (!ctx.connected || !ctx.bridge.current) {
      ctx.setAuthOpen(true);
      return;
    }
    ctx.setChannelSearching(true);
    ctx.setError("");
    try {
      ctx.setChannelResults(await ctx.bridge.current.searchChannels(ctx.channelQuery));
    } catch (err) {
      ctx.setError(message(err));
    } finally {
      ctx.setChannelSearching(false);
    }
  }
export function addChannel(ctx: Context, source: StudyChannel) {
    ctx.update({
      ...ctx.current.current,
      channels: [
        ...new Map(
          [...ctx.current.current.channels, preserveChannelOrganization(ctx.current.current.channels.find((entry) => entry.id === source.id), source)].map((entry) => [entry.id, entry]),
        ).values(),
      ],
    });
    ctx.setChannel(source.id);
    ctx.setScanOffset(0);
    ctx.setScanDone(false);
    ctx.setNotice(`${source.name} added. Scan channel to index its media.`);
  }
export function removeChannel(ctx: Context, source: StudyChannel) {
const { pdfOpening, pendingDownload } = ctx;

    if (ctx.busy || ctx.uploading || ctx.backupBusy) return;
    if (!window.confirm(`Remove ${source.name} from this app? Its indexed Telegram-only files will also be removed from My Library and My Space. Local files, folders and original Telegram messages stay unchanged.`)) return;
    const affected = new Set(ctx.current.current.items.filter((item) => item.remote && channelMatchesSource(source, item.remote.channel)).map((item) => item.id));
    const next = removeCatalogChannel(ctx.current.current, source);
    affected.forEach((id) => ctx.mediaMemory.current.delete(id));
    forgetDownloads(ctx, affected);
    if (pdfOpening && affected.has(pdfOpening.id)) ctx.setPdfOpening(null);
    if (ctx.viewer && affected.has(ctx.viewer.id)) ctx.setViewer(null);
    if (pendingDownload && affected.has(pendingDownload.item.id)) ctx.setPendingDownload(null);
    ctx.setSelected((ids) => ids.filter((id) => !affected.has(id)));
    ctx.update(next);
    if (channelMatchesSource(source, ctx.channel)) {
      ctx.setChannel("");
      ctx.setScanOffset(0);
      ctx.setScanDone(false);
    }
    if (channelMatchesSource(source, ctx.sourceFilter)) {
      void ctx.navigate({ to: ".", search: (prev) => ({ ...prev, source: "all", page: 1 }) });
    }
    ctx.setNotice(`${source.name} removed from this app. Telegram originals are unchanged.`);
  }
export function update(ctx: Context, next: StudyCatalog) {
    ctx.current.current = next;
    ctx.setCatalog(next);
  }
export function patchItem(ctx: Context, id: string, patch: Partial<StudyItem>) {
    ctx.update({
      ...ctx.current.current,
      items: ctx.current.current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  }
export function toggleBookmark(ctx: Context, id: string) {
    const item = ctx.current.current.items.find((entry) => entry.id === id);
    if (!item) return;
    const bookmarking = !item.starred;
    const next = toggleStudyBookmark(ctx.current.current, id, crypto.randomUUID());
    ctx.update(next);
    if (bookmarking) {
      const saved = next.items.find((entry) => entry.id === id);
      const folderName = next.folders.find((entry) => entry.id === saved?.folderId)?.name;
      ctx.setNotice(`Bookmarked and added to My Space${folderName ? ` in ${folderName}` : ""}.`);
    } else {
      ctx.setNotice("Bookmark removed. The file remains in My Space.");
    }
  }
export function toggleMySpace(ctx: Context, id: string) {
    const item = ctx.current.current.items.find((entry) => entry.id === id);
    if (!item) return;
    const adding = !isInMySpace(item);
    if (adding) ctx.update(addItemsToMySpace(ctx.current.current, [id], crypto.randomUUID()));
    else ctx.patchItem(id, { inMySpace: false });
    ctx.setSelected((ids) => ids.filter((entryId) => entryId !== id));
    ctx.setNotice(adding ? "Added to My Space." : "Removed from My Space. It remains in My Library.");
  }
export function addSelectedToSpace(ctx: Context) {
    const ids = new Set(ctx.spacePickerSelected);
    const count = ctx.current.current.items.filter((item) => ids.has(item.id) && !isInMySpace(item)).length;
    if (!count) return;
    try {
      const destination = ctx.spacePickerFolder;
      ctx.update(addItemsToMySpace(ctx.current.current, [...ids], crypto.randomUUID(), destination));
      ctx.setSpacePickerSelected([]);
      ctx.setSpacePickerQuery("");
      ctx.setSpacePickerOpen(false);
      ctx.setSelected([]);
      ctx.setNotice(`${count} ${count === 1 ? "item" : "items"} added to My Space${destination ? ` in ${ctx.folderPath(destination)}` : ""}.`);
    } catch (err) {
      ctx.setError(message(err));
    }
  }
export async function addLocal(ctx: Context, records: PdfRecord[], folders: PdfFolder[]) {
    const nextFiles = [...ctx.localFiles, ...records];
    const nextFolders = [...ctx.localFolders, ...folders];
    ctx.setLocalFiles(nextFiles);
    ctx.setLocalFolders(nextFolders);
    const nextCatalog = {
      ...ctx.current.current,
      items: mergeItems(ctx.current.current.items, localItemsInFolder(records.map(fromLocal), ctx.current.current, ctx.folder)
        .map((item) => ctx.currentPage === "/space" ? { ...item, inMySpace: true } : item)),
    };
    ctx.update(ctx.currentPage === "/space"
      ? addItemsToMySpace(nextCatalog, records.map((record) => `local:${record.id}`), crypto.randomUUID())
      : nextCatalog);
    await saveLibrary(nextFolders, nextFiles);
    ctx.setNotice(`${records.length} local items added. No file bytes were uploaded.`);
  }
export async function linkFolder(ctx: Context) {
    if (!supportsDirectoryPicker()) {
      ctx.setNotice(window.self !== window.top
        ? "This embedded preview uses the browser folder picker. Selected files are available for this visit; choose the folder again after a reload."
        : "Choose a folder in your browser. Selected files are available for this visit; choose the folder again after a reload.");
      ctx.folderInput.current?.click();
      return;
    }
    ctx.setBusy("Reading folder…");
    ctx.setError("");
    try {
      const result = await pickPdfFolder(undefined, true);
      await ctx.addLocal(result.files, result.folders);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) ctx.setError(message(err));
    } finally {
      ctx.setBusy("");
    }
  }
export async function addSelection(ctx: Context, event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    try {
      const result = createSessionPdfLibrary(files, true);
      await ctx.addLocal(result.files, result.folders);
      ctx.setNotice(
        `${result.files.length} items added ${ctx.currentPage === "/space" ? "to My Space" : "for this visit"}. Reselect session files after a reload.`,
      );
    } catch (err) {
      ctx.setError(message(err));
    }
  }
export async function addDroppedFiles(ctx: Context, files: File[]) {
    if (!files.length) return;
    try {
      const result = createSessionPdfLibrary(files, true);
      await ctx.addLocal(result.files, result.folders);
      ctx.setNotice(`${result.files.length} items added ${ctx.currentPage === "/space" ? "to My Space" : "for this visit"}. No files were uploaded.`);
    } catch (err) { ctx.setError(message(err)); }
  }