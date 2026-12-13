
import { type ChangeEvent } from "react";

import { type PdfFolder, type PdfRecord } from "@/lib/pdf-utils";
import { type StudyChannel, type StudyCatalog, type StudyItem } from "@/lib/study-library";

import type { TelegramBridge } from "@/lib/telegram-bridge";
import { type BackupRef, type BackupState } from "@/lib/workspace-backup";

import type { Context } from "./context";
import * as Actions1 from './actions-1';
import * as Actions2 from './actions-2';
import * as Actions3 from './actions-3';
import * as Actions4 from './actions-4';
export function bindActions(ctx: Context) {
function setKind(value: string) { return Actions1.setKind(ctx, value); }
function setQuery(value: string) { return Actions1.setQuery(ctx, value); }
function setTag(value: string) { return Actions1.setTag(ctx, value); }
function setSort(value: string) { return Actions1.setSort(ctx, value); }
function setSourceFilter(value: string) { return Actions1.setSourceFilter(ctx, value); }
function setAfter(value: string) { return Actions1.setAfter(ctx, value); }
function setBefore(value: string) { return Actions1.setBefore(ctx, value); }
function setDateBounds(start: string, end: string) { return Actions1.setDateBounds(ctx, start, end); }
function resetFilters() { return Actions1.resetFilters(ctx); }
function setSaved(value: string) { return Actions1.setSaved(ctx, value); }
function changeKeepOpened(enabled: boolean) { return Actions1.changeKeepOpened(ctx, enabled); }
function setFolder(value: string) { return Actions1.setFolder(ctx, value); }
function setMinMB(value: string) { return Actions1.setMinMB(ctx, value); }
function setMaxMB(value: string) { return Actions1.setMaxMB(ctx, value); }
function setGrid(value: boolean) { return Actions1.setGrid(ctx, value); }
function manageChannels() { return Actions1.manageChannels(ctx); }
function exportCatalog() { return Actions1.exportCatalog(ctx); }
function rememberBackupState(nextState: BackupState) { return Actions1.rememberBackupState(ctx, nextState); }
function allowFolderAccess() { return Actions1.allowFolderAccess(ctx); }
function tagSelected(ids: string[]) { return Actions1.tagSelected(ctx, ids); }
function addSelectionToMySpace() { return Actions1.addSelectionToMySpace(ctx); }
function offerAvailableBackups(client: TelegramBridge, forceOpen = false) { return Actions1.offerAvailableBackups(ctx, client, forceOpen); }
function forgetStoredLogins() { return Actions1.forgetStoredLogins(ctx); }
function createLibraryBackup(automatic = false) { return Actions1.createLibraryBackup(ctx, automatic); }
function restoreLibraryBackup(ref: BackupRef) { return Actions1.restoreLibraryBackup(ctx, ref); }
function setAutomaticBackup(enabled: boolean) { return Actions1.setAutomaticBackup(ctx, enabled); }
function searchChannels() { return Actions1.searchChannels(ctx); }
function addChannel(source: StudyChannel) { return Actions1.addChannel(ctx, source); }
function removeChannel(source: StudyChannel) { return Actions1.removeChannel(ctx, source); }
function update(next: StudyCatalog) { return Actions1.update(ctx, next); }
function patchItem(id: string, patch: Partial<StudyItem>) { return Actions1.patchItem(ctx, id, patch); }
function toggleBookmark(id: string) { return Actions1.toggleBookmark(ctx, id); }
function toggleMySpace(id: string) { return Actions1.toggleMySpace(ctx, id); }
function addSelectedToSpace() { return Actions1.addSelectedToSpace(ctx); }
function addLocal(records: PdfRecord[], folders: PdfFolder[]) { return Actions1.addLocal(ctx, records, folders); }
function linkFolder() { return Actions1.linkFolder(ctx); }
function addSelection(event: ChangeEvent<HTMLInputElement>) { return Actions1.addSelection(ctx, event); }
function addDroppedFiles(files: File[]) { return Actions1.addDroppedFiles(ctx, files); }
function login() { return Actions2.login(ctx); }
function saveConnectedLogin() { return Actions2.saveConnectedLogin(ctx); }
function saveConnectedDeviceLogin() { return Actions2.saveConnectedDeviceLogin(ctx); }
function unlock() { return Actions2.unlock(ctx); }
function closeAuth() { return Actions2.closeAuth(ctx); }
function scan(all = false) { return Actions2.scan(ctx, all); }
function downloadToMemory(item: StudyItem, forLovableChat = false, previewInApp = false) { return Actions3.downloadToMemory(ctx, item, forLovableChat, previewInApp); }
function openItem(item: StudyItem, download = false, forLovableChat = false, inAppPreview = false, saveOffline = false, forceChooser = false) { return Actions3.openItem(ctx, item, download, forLovableChat, inAppPreview, saveOffline, forceChooser); }
function showReadyPdf(item: StudyItem, blob: Blob, forceChooser = false) { return Actions3.showReadyPdf(ctx, item, blob, forceChooser); }
function openReadyDownload() { return Actions3.openReadyDownload(ctx); }
function uploadQueue() { return Actions4.uploadQueue(ctx); }
function forward(item: StudyItem) { return Actions4.forward(ctx, item); }
function createFolder(event: React.FormEvent) { return Actions4.createFolder(ctx, event); }
function startMovingFolder(id: string) { return Actions4.startMovingFolder(ctx, id); }
function startMovingItems(ids: string[]) { return Actions4.startMovingItems(ctx, ids); }
function saveFolderMove(event: React.FormEvent) { return Actions4.saveFolderMove(ctx, event); }
function removeFolder(id: string) { return Actions4.removeFolder(ctx, id); }
function folderPath(id: string) { return Actions4.folderPath(ctx, id); }
function folderBreadcrumbs(rootLabel: string, showRoot = false, folderCount?: number) { return Actions4.folderBreadcrumbs(ctx, rootLabel, showRoot, folderCount); }
function importCatalog(event: ChangeEvent<HTMLInputElement>) { return Actions4.importCatalog(ctx, event); }
function renderEntry(item: StudyItem, asGrid = ctx.grid, orderedItems: StudyItem[] = ctx.filtered) { return Actions4.renderEntry(ctx, item, asGrid, orderedItems); }
return { setSaved, changeKeepOpened, setKind, setQuery, setTag, setSort, setSourceFilter, setAfter, setBefore, setDateBounds, resetFilters, setFolder, setMinMB, setMaxMB, setGrid, manageChannels, exportCatalog, rememberBackupState, allowFolderAccess, tagSelected, addSelectionToMySpace, offerAvailableBackups, forgetStoredLogins, createLibraryBackup, restoreLibraryBackup, setAutomaticBackup, searchChannels, addChannel, removeChannel, update, patchItem, toggleBookmark, toggleMySpace, addSelectedToSpace, addLocal, linkFolder, addSelection, addDroppedFiles, login, saveConnectedLogin, saveConnectedDeviceLogin, unlock, closeAuth, scan, downloadToMemory, openItem, showReadyPdf, openReadyDownload, uploadQueue, forward, createFolder, startMovingFolder, startMovingItems, saveFolderMove, removeFolder, folderPath, folderBreadcrumbs, importCatalog, renderEntry };
}