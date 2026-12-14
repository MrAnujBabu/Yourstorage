import { useWorkspaceClock } from "@/hooks/use-workspace-clock";

import { useCallback, useMemo, useRef, useState, type ReactNode } from "react";
import { useNavigate, useSearch, useLocation } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";
import { useKeyboardFrame } from "@/hooks/use-keyboard-frame";

import { StudyGlyph } from "@/components/study-glyph";

import { MediaMemoryCache } from "@/lib/media-memory-cache";
import { PdfReceiver } from "@/components/pdf-receiver";

import { getAvailableLocalFile, loadLibrary, getOfflineMedia } from "@/lib/local-pdf-store";

import { type PdfFolder, type PdfRecord } from "@/lib/pdf-utils";
import { canUpload, emptyCatalog, filterStudyItems, filterChannels, catalogChannels, catalogDateRange, channelMatchesSource, matchesStudyKeywords, type StudyChannel, mergeItems, parseStudyTags, studyFolderPath, studyFolderTrail, itemsInMySpace, isInMySpace, mySpaceFolderIds, type StudyCatalog, type StudyItem, type StudyFolderColor } from "@/lib/study-library";

import { type DeviceSession, type SessionVault } from "@/lib/session-vault";
import type { TelegramBridge, TelegramDestination } from "@/lib/telegram-bridge";
import { backupReminderDue, catalogFingerprint, emptyBackupState, isCatalogEmpty, type BackupRef, type BackupState } from "@/lib/workspace-backup";
import { telegramConnectionState } from "@/lib/telegram-security";
import type { Context } from './study-hub/context';
import { bindActions } from './study-hub/bind-actions';
import * as Shared from './study-hub/shared';

const fromLocal = Shared.fromLocal;

import { useWorkspaceEffect1 } from './study-hub/effect-1';
import { useWorkspaceEffect2 } from './study-hub/effect-2';
import { useWorkspaceEffect3 } from './study-hub/effect-3';
import { useWorkspaceEffect4 } from './study-hub/effect-4';
import { useWorkspaceEffect5 } from './study-hub/effect-5';
import { useWorkspaceEffect6 } from './study-hub/effect-6';
import { useWorkspaceEffect7 } from './study-hub/effect-7';
import { useWorkspaceEffect8 } from './study-hub/effect-8';
import { useWorkspaceEffect9 } from './study-hub/effect-9';
import { useWorkspaceEffect10 } from './study-hub/effect-10';
import { useWorkspaceEffect11 } from './study-hub/effect-11';
import { useWorkspaceEffect12 } from './study-hub/effect-12';
import { useWorkspaceEffect13 } from './study-hub/effect-13';
import { useWorkspaceEffect14 } from './study-hub/effect-14';
import { useWorkspaceEffect15 } from './study-hub/effect-15';
import { renderimportActions } from './study-hub/importActions';
import { renderconnectionControl } from './study-hub/connectionControl';
import { renderfilters } from './study-hub/filters';
import { renderlibrary } from './study-hub/library';
import { renderspace } from './study-hub/space';
import { renderchannels } from './study-hub/channels';
import { renderupload } from './study-hub/upload';
import { rendersettings } from './study-hub/settings';
import { renderLayout } from './study-hub/layout';
export function StudyHub({ children }: { children?: ReactNode }) {
const ctx: Context = {
get editing() { return editing; },
get activeItem() { return activeItem; },
get largeItem() { return largeItem; },
get pdfOpening() { return pdfOpening; },
get pendingDownload() { return pendingDownload; },
get currentPage() { return currentPage; },
get navigate() { return navigate; },
get kind() { return kind; },
get query() { return query; },
get tag() { return tag; },
get sort() { return sort; },
get sourceFilter() { return sourceFilter; },
get period() { return period; },
get after() { return after; },
get before() { return before; }, get setKind() { return setKind; },
get setQuery() { return setQuery; }, get setTag() { return setTag; },
get setSort() { return setSort; }, get setSourceFilter() { return setSourceFilter; },
get setAfter() { return setAfter; }, get setBefore() { return setBefore; },
get setDateBounds() { return setDateBounds; },
get resetFilters() { return resetFilters; },
get catalog() { return catalog; }, get setCatalog() { return setCatalog; },
get current() { return current; },
get librarySearch() { return librarySearch; },
get spaceSearch() { return spaceSearch; },
get localFiles() { return localFiles; }, get setLocalFiles() { return setLocalFiles; },
get localFolders() { return localFolders; }, get setLocalFolders() { return setLocalFolders; },
get needAccess() { return needAccess; }, get setNeedAccess() { return setNeedAccess; },
get bulkTag() { return bulkTag; }, get setBulkTag() { return setBulkTag; },
get ready() { return ready; }, get setReady() { return setReady; },
get setLegacy() { return setLegacy; },
get folder() { return folder; },
get minMB() { return minMB; },
get maxMB() { return maxMB; },
get grid() { return grid; }, get setFolder() { return setFolder; },
get setMinMB() { return setMinMB; }, get setMaxMB() { return setMaxMB; },
get setGrid() { return setGrid; },
get mediaMemory() { return mediaMemory; },
get renameFolder() { return renameFolder; }, get setRenameFolder() { return setRenameFolder; },
get renameName() { return renameName; }, get setRenameName() { return setRenameName; },
get renameError() { return renameError; }, get setRenameError() { return setRenameError; },
get moveFolder() { return moveFolder; }, get setMoveFolder() { return setMoveFolder; },
get moveItemIds() { return moveItemIds; }, get setMoveItemIds() { return setMoveItemIds; },
get moveParent() { return moveParent; }, get setMoveParent() { return setMoveParent; },
get moveFolderError() { return moveFolderError; }, get setMoveFolderError() { return setMoveFolderError; },
get storage() { return storage; }, get setStorage() { return setStorage; },
get manageChannels() { return manageChannels; },
get exportCatalog() { return exportCatalog; },
get rememberBackupState() { return rememberBackupState; },
get allowFolderAccess() { return allowFolderAccess; },
get tagSelected() { return tagSelected; },
get addSelectionToMySpace() { return addSelectionToMySpace; },
get offerAvailableBackups() { return offerAvailableBackups; },
get forgetStoredLogins() { return forgetStoredLogins; },
get createLibraryBackup() { return createLibraryBackup; },
get restoreLibraryBackup() { return restoreLibraryBackup; }, get setAutomaticBackup() { return setAutomaticBackup; },
get syncAfter() { return syncAfter; }, get setSyncAfter() { return setSyncAfter; },
get syncBefore() { return syncBefore; }, get setSyncBefore() { return setSyncBefore; },
get syncKind() { return syncKind; }, get setSyncKind() { return setSyncKind; },
get syncQuery() { return syncQuery; }, get setSyncQuery() { return setSyncQuery; },
get syncPeriod() { return syncPeriod; }, get setSyncPeriod() { return setSyncPeriod; },
get advanced() { return advanced; }, get setAdvanced() { return setAdvanced; },
get selected() { return selected; }, get setSelected() { return setSelected; },
get spacePickerOpen() { return spacePickerOpen; }, get setSpacePickerOpen() { return setSpacePickerOpen; },
get spacePickerQuery() { return spacePickerQuery; }, get setSpacePickerQuery() { return setSpacePickerQuery; },
get spacePickerSelected() { return spacePickerSelected; }, get setSpacePickerSelected() { return setSpacePickerSelected; },
get spacePickerFolder() { return spacePickerFolder; }, get setSpacePickerFolder() { return setSpacePickerFolder; },
get error() { return error; }, get setError() { return setError; },
get interruptedWarning() { return interruptedWarning; },
get reconnectWarning() { return reconnectWarning; },
get notice() { return notice; }, get setNotice() { return setNotice; },
get setPendingDownload() { return setPendingDownload; },
get busy() { return busy; }, get setBusy() { return setBusy; },
get setPdfOpening() { return setPdfOpening; },
get downloadActive() { return downloadActive; }, get setDownloadActive() { return setDownloadActive; },
get downloadControl() { return downloadControl; },
get filesInput() { return filesInput; },
get folderInput() { return folderInput; },
get importInput() { return importInput; },
get newFolder() { return newFolder; }, get setNewFolder() { return setNewFolder; },
get folderName() { return folderName; }, get setFolderName() { return setFolderName; },
get folderColor() { return folderColor; }, get setFolderColor() { return setFolderColor; },
get parent() { return parent; }, get setParent() { return setParent; },
get setEditItem() { return setEditItem; },
get viewer() { return viewer; }, get setViewer() { return setViewer; },
get authOpen() { return authOpen; }, get setAuthOpen() { return setAuthOpen; },
get setLargeItem() { return setLargeItem; },
get authFrame() { return authFrame; },
get vault() { return vault; }, get setVault() { return setVault; },
get deviceSession() { return deviceSession; }, get setDeviceSession() { return setDeviceSession; },
get remember() { return remember; }, get setRemember() { return setRemember; },
get stayConnected() { return stayConnected; }, get setStayConnected() { return setStayConnected; },
get passphraseSaveOpen() { return passphraseSaveOpen; }, get setPassphraseSaveOpen() { return setPassphraseSaveOpen; },
get passphrase() { return passphrase; }, get setPassphrase() { return setPassphrase; },
get reconnectStatus() { return reconnectStatus; }, get setReconnectStatus() { return setReconnectStatus; },
get setOnline() { return setOnline; }, get setLoginRejected() { return setLoginRejected; },
get reconnectNonce() { return reconnectNonce; }, get setReconnectNonce() { return setReconnectNonce; },
get backupState() { return backupState; }, get setBackupState() { return setBackupState; },
get backupReady() { return backupReady; }, get setBackupReady() { return setBackupReady; },
get backupBusy() { return backupBusy; }, get setBackupBusy() { return setBackupBusy; },
get availableBackups() { return availableBackups; }, get setAvailableBackups() { return setAvailableBackups; },
get restoreDialogOpen() { return restoreDialogOpen; }, get setRestoreDialogOpen() { return setRestoreDialogOpen; },
get sidebarHidden() { return sidebarHidden; }, get setSidebarHidden() { return setSidebarHidden; },
get backupChangeAt() { return backupChangeAt; },
get priorBackupFingerprint() { return priorBackupFingerprint; },
get reconnectTimer() { return reconnectTimer; },
get authAttempt() { return authAttempt; },
get offlineIds() { return offlineIds; }, get setOfflineIds() { return setOfflineIds; },
get offlineSet() { return offlineSet; }, get downloadedCount() { return downloadedCount; },
get saved() { return saved; }, get setSaved() { return setSaved; },
get keepOpened() { return keepOpened; }, get setKeepOpened() { return setKeepOpened; }, get changeKeepOpened() { return changeKeepOpened; },
get apiId() { return apiId; }, get setApiId() { return setApiId; },
get apiHash() { return apiHash; }, get setApiHash() { return setApiHash; },
get phone() { return phone; }, get setPhone() { return setPhone; },
get answer() { return answer; }, get setAnswer() { return setAnswer; },
get authStep() { return authStep; }, get setAuthStep() { return setAuthStep; },
get authAnswer() { return authAnswer; },
get bridge() { return bridge; },
get connected() { return connected; }, get setConnected() { return setConnected; },
get destinations() { return destinations; }, get setDestinations() { return setDestinations; },
get destination() { return destination; }, get setDestination() { return setDestination; },
get channel() { return channel; }, get setChannel() { return setChannel; },
get channelQuery() { return channelQuery; }, get setChannelQuery() { return setChannelQuery; },
get channelScope() { return channelScope; }, get setChannelScope() { return setChannelScope; },
get channelResults() { return channelResults; }, get setChannelResults() { return setChannelResults; },
get channelSearching() { return channelSearching; }, get setChannelSearching() { return setChannelSearching; },
get channelMatches() { return channelMatches; },
get searchChannels() { return searchChannels; },
get addChannel() { return addChannel; },
get removeChannel() { return removeChannel; },
get scanOffset() { return scanOffset; }, get setScanOffset() { return setScanOffset; },
get scanDone() { return scanDone; }, get setScanDone() { return setScanDone; },
get scanControl() { return scanControl; },
get uploading() { return uploading; }, get setUploading() { return setUploading; },
get paused() { return paused; }, get setPaused() { return setPaused; },
get pauseRef() { return pauseRef; },
get cancelRef() { return cancelRef; },
get transfer() { return transfer; }, get setTransfer() { return setTransfer; },
get update() { return update; },
get patchItem() { return patchItem; },
get toggleBookmark() { return toggleBookmark; },
get toggleMySpace() { return toggleMySpace; },
get addSelectedToSpace() { return addSelectedToSpace; },
get backupFingerprint() { return backupFingerprint; },
get reminderDue() { return reminderDue; },
get channelOptions() { return channelOptions; },
get selectedChannel() { return selectedChannel; },
get tagOptions() { return tagOptions; },
get spaceCatalogItems() { return spaceCatalogItems; },
get spaceTagOptions() { return spaceTagOptions; },
get spacePickerCandidates() { return spacePickerCandidates; },
get filtered() { return filtered; },
get visible() { return visible; },
get spaceItems() { return spaceItems; },
get spaceFolderIds() { return spaceFolderIds; },
get spaceFolders() { return spaceFolders; },
get spaceRootOnly() { return spaceRootOnly; },
get spaceParentId() { return spaceParentId; },
get moveDestinationFolders() { return moveDestinationFolders; },
get movingFolderEntry() { return movingFolderEntry; },
get movingItemEntries() { return movingItemEntries; },
get moveTargetUnchanged() { return moveTargetUnchanged; },
get currentSpaceFolder() { return currentSpaceFolder; },
get spaceFolderCountForBreadcrumb() { return spaceFolderCountForBreadcrumb; },
get spaceVisible() { return spaceVisible; },
get selectedSpaceItems() { return selectedSpaceItems; },
get title() { return title; },
get addLocal() { return addLocal; },
get linkFolder() { return linkFolder; },
get addSelection() { return addSelection; },
get addDroppedFiles() { return addDroppedFiles; },
get login() { return login; },
get saveConnectedLogin() { return saveConnectedLogin; },
get saveConnectedDeviceLogin() { return saveConnectedDeviceLogin; },
get unlock() { return unlock; },
get closeAuth() { return closeAuth; },
get scan() { return scan; },
get downloadToMemory() { return downloadToMemory; },
get openItem() { return openItem; },
get showReadyPdf() { return showReadyPdf; },
get openReadyDownload() { return openReadyDownload; },
get uploadQueue() { return uploadQueue; },
get forward() { return forward; },
get createFolder() { return createFolder; },
get startMovingFolder() { return startMovingFolder; },
get startMovingItems() { return startMovingItems; },
get saveFolderMove() { return saveFolderMove; },
get removeFolder() { return removeFolder; },
get folderPath() { return folderPath; },
get folderBreadcrumbs() { return folderBreadcrumbs; },
get importCatalog() { return importCatalog; },
get readThumbnail() { return readThumbnail; },
get renderEntry() { return renderEntry; },
get localQueue() { return localQueue; },
get confirmedPdfUploads() { return confirmedPdfUploads; },
get queue() { return queue; },
get queueSize() { return queueSize; },
get invalidQueue() { return invalidQueue; },
get filterCount() { return filterCount; },
get importActions() { return importActions; },
get telegramStatus() { return telegramStatus; },
get connectionLabel() { return connectionLabel; },
get connectionControl() { return connectionControl; },
get filters() { return filters; },
get library() { return library; },
get space() { return space; },
get channels() { return channels; },
get upload() { return upload; }, get settings() { return settings; },
get children() { return children; },
};
const {
setSaved, changeKeepOpened,
setKind, setQuery, setTag, setSort,
setSourceFilter, setAfter, setBefore, setDateBounds,
resetFilters, setFolder, setMinMB, setMaxMB,
setGrid, manageChannels, exportCatalog, rememberBackupState,
allowFolderAccess, tagSelected, addSelectionToMySpace, offerAvailableBackups,
forgetStoredLogins, createLibraryBackup, restoreLibraryBackup, setAutomaticBackup,
searchChannels, addChannel, removeChannel, update,
patchItem, toggleBookmark, toggleMySpace, addSelectedToSpace,
addLocal, linkFolder, addSelection, addDroppedFiles,
login, saveConnectedLogin, saveConnectedDeviceLogin, unlock,
closeAuth, scan, downloadToMemory, openItem,
showReadyPdf, openReadyDownload, uploadQueue, forward,
createFolder, startMovingFolder, startMovingItems, saveFolderMove,
removeFolder, folderPath, folderBreadcrumbs, importCatalog,
renderEntry,
} = bindActions(ctx);
const search = useSearch({ from: "__root__" });
const pathname = useLocation({ select: (location) => location.pathname });
const currentPage = pathname === "/space" || pathname === "/channels" || pathname === "/upload" || pathname === "/settings" ? pathname : "/";
const navigate = useNavigate({ from: currentPage });
const kind = ["all", "pdf", "image", "video", "audio", "document"].includes(search.kind) ? search.kind : "all";
const query = search.q;
const tag = search.tag ?? "";
const sort = ["custom", "name", "newest", "largest"].includes(search.sort) ? search.sort : "custom";
const sourceFilter = search.source;
const period = ["all", "today", "7", "30", "month", "custom"].includes(search.range) ? search.range : "all";
const { after, before } = catalogDateRange(period, search.after, search.before);
const [catalog, setCatalog] = useState<StudyCatalog>(emptyCatalog);
const current = useRef(catalog);
const librarySearch = useRef<HTMLInputElement>(null);
const spaceSearch = useRef<HTMLInputElement>(null);
const [localFiles, setLocalFiles] = useState<PdfRecord[]>([]);
const [localFolders, setLocalFolders] = useState<PdfFolder[]>([]);
const [needAccess, setNeedAccess] = useState<string[]>([]);
const [bulkTag, setBulkTag] = useState("");
const [ready, setReady] = useState(false);
const [legacy, setLegacy] = useState(false);
const folder = search.folder ?? "all";
const minMB = search.minMB ?? "";
const maxMB = search.maxMB ?? "";
const grid = (search.view ?? "grid") !== "list";
const saved = search.saved === "downloaded" ? "downloaded" : "all";
const mediaMemory = useRef(new MediaMemoryCache());
const [renameFolder, setRenameFolder] = useState("");
const [renameName, setRenameName] = useState("");
const [renameError, setRenameError] = useState("");
const [moveFolder, setMoveFolder] = useState("");
const [moveItemIds, setMoveItemIds] = useState<string[]>([]);
const [moveParent, setMoveParent] = useState("");
const [moveFolderError, setMoveFolderError] = useState("");
const [storage, setStorage] = useState({ usage: 0, quota: 0 });
const [syncAfter, setSyncAfter] = useState("");
const [syncBefore, setSyncBefore] = useState("");
const [syncKind, setSyncKind] = useState("all");
const [syncQuery, setSyncQuery] = useState("");
const [syncPeriod, setSyncPeriod] = useState("all");
const [advanced, setAdvanced] = useState(false);
const [selected, setSelected] = useState<string[]>([]);
const [spacePickerOpen, setSpacePickerOpen] = useState(false);
const [spacePickerQuery, setSpacePickerQuery] = useState("");
const [spacePickerSelected, setSpacePickerSelected] = useState<string[]>([]);
const [spacePickerFolder, setSpacePickerFolder] = useState("");
const [error, setError] = useState("");
const interruptedWarning = useRef(false);
const reconnectWarning = "Telegram is reconnecting. Wait for it to recover. Before retrying an upload, forward, or delete, check Telegram to see whether it already completed.";
useWorkspaceEffect1(ctx);
const [notice, setNotice] = useState("");
const [pendingDownload, setPendingDownload] = useState<{
    blob: Blob;
    filename: string;
    forLovableChat: boolean;
    item: StudyItem;
    opened: boolean;
    saved: boolean;
  } | null>(null);
const [busy, setBusy] = useState("");
const [pdfOpening, setPdfOpening] = useState<{
    id: string;
    percent: number;
    ready: Blob | null;
  } | null>(null);
const [downloadActive, setDownloadActive] = useState(false);
const downloadControl = useRef<AbortController | null>(null);
const filesInput = useRef<HTMLInputElement>(null);
const folderInput = useRef<HTMLInputElement>(null);
const importInput = useRef<HTMLInputElement>(null);
const [newFolder, setNewFolder] = useState(false);
const [folderName, setFolderName] = useState("");
const [folderColor, setFolderColor] = useState<StudyFolderColor>("navy");
const [parent, setParent] = useState("");
const [editItem, setEditItem] = useState<string | null>(null);
const [viewer, setViewer] = useState<{ id: string; blob: Blob } | null>(null);
const [authOpen, setAuthOpen] = useState(false);
const [largeItem, setLargeItem] = useState<StudyItem | null>(null);
const authFrame = useKeyboardFrame(authOpen);
const [vault, setVault] = useState<SessionVault | null>(null);
const [deviceSession, setDeviceSession] = useState<DeviceSession | null>(null);
const [remember, setRemember] = useState(false);
const [stayConnected, setStayConnected] = useState(true);
const [passphraseSaveOpen, setPassphraseSaveOpen] = useState(false);
const [passphrase, setPassphrase] = useState("");
const [reconnectStatus, setReconnectStatus] = useState<"idle" | "reconnecting" | "waiting" | "failed">("idle");
const [online, setOnline] = useState(true);
const [loginRejected, setLoginRejected] = useState(false);
useWorkspaceEffect2(ctx);
useWorkspaceEffect3(ctx);
const [reconnectNonce, setReconnectNonce] = useState(0);
const [backupState, setBackupState] = useState<BackupState>(emptyBackupState);
const [backupReady, setBackupReady] = useState(false);
const [backupBusy, setBackupBusy] = useState(false);
const [availableBackups, setAvailableBackups] = useState<BackupRef[]>([]);
const [restoreDialogOpen, setRestoreDialogOpen] = useState(false);
const [sidebarHidden, setSidebarHidden] = useState(false);
const backupChangeAt = useRef(0);
const priorBackupFingerprint = useRef("");
const reconnectTimer = useRef<number | null>(null);
const authAttempt = useRef(0);
const [offlineIds, setOfflineIds] = useState<string[]>([]);
const offlineSet = useMemo(() => new Set(offlineIds), [offlineIds]);
const [keepOpened, setKeepOpened] = useState(false);
const [apiId, setApiId] = useState("");
const [apiHash, setApiHash] = useState("");
const [phone, setPhone] = useState("");
const [answer, setAnswer] = useState("");
const [authStep, setAuthStep] = useState<"idle" | "connecting" | "code" | "password">("idle");
const authAnswer = useRef<{
    resolve: (value: string) => void;
    reject: (error: Error) => void;
  } | null>(null);
const bridge = useRef<TelegramBridge | null>(null);
const [connected, setConnected] = useState(false);
const [destinations, setDestinations] = useState<TelegramDestination[]>([]);
const [destination, setDestination] = useState("me");
const [channel, setChannel] = useState("");
const [channelQuery, setChannelQuery] = useState("");
const [channelScope, setChannelScope] = useState("all");
const [channelResults, setChannelResults] = useState<StudyChannel[]>([]);
const [channelSearching, setChannelSearching] = useState(false);
const channelMatches = filterChannels(channelResults, channelQuery, channelScope);
const [scanOffset, setScanOffset] = useState(0);
const [scanDone, setScanDone] = useState(false);
const scanControl = useRef<AbortController | null>(null);
const [uploading, setUploading] = useState(false);
const [paused, setPaused] = useState(false);
const pauseRef = useRef(false);
const cancelRef = useRef(false);
const [transfer, setTransfer] = useState({ name: "", fraction: 0, speed: 0, eta: 0 });
useWorkspaceEffect4(ctx);
useWorkspaceEffect5(ctx);
useWorkspaceEffect6(ctx);
useWorkspaceEffect7(ctx);
useWorkspaceEffect8(ctx);
const backupFingerprint = useMemo(() => catalogFingerprint(catalog), [catalog]);
useWorkspaceEffect9(ctx);
useWorkspaceEffect10(ctx);
const clockNow = useWorkspaceClock(backupFingerprint, backupState, notice);
const reminderDue = backupReady && backupReminderDue({ state: backupState, empty: isCatalogEmpty(catalog), fingerprint: backupFingerprint, now: clockNow });
useWorkspaceEffect11(ctx);
useWorkspaceEffect12(ctx);
useWorkspaceEffect13(ctx);
useWorkspaceEffect14(ctx);
const channelOptions = useMemo(() => catalogChannels(catalog), [catalog]);
const selectedChannel = channelOptions.find((entry) => channelMatchesSource(entry, sourceFilter));
const tagOptions = useMemo(
    () => [...new Set(catalog.items.flatMap((item) => parseStudyTags(item.tags)))].toSorted((a, b) => a.localeCompare(b)),
    [catalog.items],
  );
const spaceCatalogItems = useMemo(() => itemsInMySpace(catalog.items), [catalog.items]);
const spaceTagOptions = useMemo(
    () => [...new Set(spaceCatalogItems.flatMap((item) => parseStudyTags(item.tags)))].toSorted((a, b) => a.localeCompare(b)),
    [spaceCatalogItems],
  );
const spacePickerCandidates = useMemo(() => {
    return catalog.items.filter((item) => !isInMySpace(item) &&
      matchesStudyKeywords(`${item.name} ${item.caption} ${item.tags} ${item.remote?.channel ?? ""}`, spacePickerQuery));
  }, [catalog.items, spacePickerQuery]);
const filtered = useMemo(
    () =>
      filterStudyItems(catalog.items, { query, tag, kind, folder, sort, minMB, maxMB, after, before, source: sourceFilter, channels: catalog.channels, saved, downloaded: offlineSet }),
    [catalog.items, catalog.channels, query, tag, kind, folder, sort, minMB, maxMB, after, before, sourceFilter, saved, offlineSet],
  );
const visible = filtered;
const spaceItems = useMemo(() => {
    const items = filterStudyItems(spaceCatalogItems, {
      query, tag, kind, folder, sort, minMB, maxMB, after, before, source: "all", channels: catalog.channels, saved, downloaded: offlineSet,
    });
    // A tag or a search reaches every My Space file at once, whatever folder it is in.
    return folder === "all" && !tag && !query.trim() ? items.filter((item) => !item.folderId) : items;
  }, [spaceCatalogItems, catalog.channels, query, tag, kind, folder, sort, minMB, maxMB, after, before, saved, offlineSet]);
const downloadedCount = useMemo(() => catalog.items.reduce((count, item) => count + (offlineSet.has(item.id) ? 1 : 0), 0), [catalog.items, offlineSet]);
const spaceFolderIds = useMemo(() => mySpaceFolderIds(catalog), [catalog]);
const spaceFolders = useMemo(() => {
    if (folder === "starred" || tag) return [];
    const mine = catalog.folders.filter((entry) => spaceFolderIds.has(entry.id));
    if (query.trim()) {
      const needle = query.trim().toLowerCase();
      return mine.filter((entry) => studyFolderPath(catalog, entry.id).toLowerCase().includes(needle));
    }
    const parentId = catalog.folders.some((entry) => entry.id === folder) ? folder : "";
    return mine.filter((entry) => entry.parentId === parentId);
  }, [catalog, folder, query, tag, spaceFolderIds]);
const spaceRootOnly = folder === "all" && !tag && !query.trim();
useWorkspaceEffect15(ctx);
const spaceParentId = catalog.folders.some((entry) => entry.id === folder) ? folder : "";
const spaceCurrentFolderCount = catalog.folders.filter(
    (entry) => entry.parentId === spaceParentId && spaceFolderIds.has(entry.id),
  ).length;
const moveDestinationFolders = catalog.folders
    .filter((entry) => currentPage !== "/space" || spaceFolderIds.has(entry.id))
    .filter((entry) => !moveFolder || !studyFolderTrail(catalog, entry.id).some((ancestor) => ancestor.id === moveFolder));
const movingFolderEntry = catalog.folders.find((entry) => entry.id === moveFolder);
const movingItemEntries = catalog.items.filter((item) => moveItemIds.includes(item.id));
const moveTargetUnchanged = moveFolder
    ? movingFolderEntry?.parentId === moveParent
    : movingItemEntries.every((item) => item.folderId === moveParent);
const currentSpaceFolder = catalog.folders.find((entry) => entry.id === folder);
const spaceFolderCountForBreadcrumb = !tag && !query.trim() && folder !== "starred"
    ? spaceCurrentFolderCount
    : undefined;
const spaceVisible = spaceItems;
const selectedSpaceItems = selected.filter((id) => spaceItems.some((item) => item.id === id));
const title =
    folder === "all"
      ? (selectedChannel?.name ?? (sourceFilter === "local" ? "Local files" : sourceFilter !== "all" ? sourceFilter : "Files"))
      : folder === "starred"
        ? "Starred material"
        : (catalog.folders.find((entry) => entry.id === folder)?.name ?? "Your study library");
const activeItem = viewer ? catalog.items.find((item) => item.id === viewer.id) : undefined;
const editing = catalog.items.find((item) => item.id === editItem);
const readThumbnail = useCallback(async (item: StudyItem): Promise<Blob | null> => {
    const cached = mediaMemory.current.get(item.id);
    if (cached) return cached;
    if (offlineSet.has(item.id)) {
      const saved = await getOfflineMedia(item.id);
      if (saved) return saved;
    }
    const record = localFiles.find((file) => file.id === item.localId);
    // Never request folder permission or download remote bytes for a thumbnail.
    if (!record) return null;
    return getAvailableLocalFile(record);
  }, [localFiles, offlineSet]);
const localQueue = catalog.items.filter((item) => item.localId && !item.remote);
const confirmedPdfUploads = catalog.items.filter(
    (item) => item.kind === "pdf" && item.localId && item.remote,
  );
const queue = selected.length ? localQueue.filter((item) => selected.includes(item.id)) : localQueue;
const queueSize = queue.reduce((sum, item) => sum + item.size, 0);
const invalidQueue = queue.filter((item) => !canUpload(item.size)).length;
const filterCount = [kind !== "all", sourceFilter !== "all", period !== "all", folder !== "all", Boolean(minMB || maxMB), Boolean(query), Boolean(tag), saved !== "all"].filter(Boolean).length;
const importActions = renderimportActions(ctx);
const telegramStatus = telegramConnectionState({ connected, online, reconnecting: reconnectStatus === "reconnecting", rejected: loginRejected });
const connectionLabel = telegramStatus.label
    ? telegramStatus.label
    : deviceSession
        ? "Reconnect Telegram"
        : vault
          ? "Unlock Telegram"
          : "Connect Telegram";
const connectionControl = renderconnectionControl(ctx);
const filters = renderfilters(ctx);
const library = renderlibrary(ctx);
const space = renderspace(ctx);
const channels = renderchannels(ctx);
const upload = renderupload(ctx);
const settings = rendersettings(ctx);
if (legacy)
    return (
      <>
        <div className="border-b border-border bg-background px-5 py-3">
          <Button
            variant="outline"
            onClick={() => {
              setLegacy(false);
              void loadLibrary().then((local) => {
                setLocalFiles(local.files);
                setLocalFolders(local.folders);
                update({
                  ...current.current,
                  items: mergeItems(current.current.items, local.files.map(fromLocal)),
                });
              });
            }}
          >
            <StudyGlyph name="back" />
            Study library
          </Button>
        </div>
        <PdfReceiver />
      </>
    );
return renderLayout(ctx);
}
