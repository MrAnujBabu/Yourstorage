import { useEffect, useMemo, useRef, useState, type ReactNode, type ChangeEvent } from "react";
import { useNavigate, useSearch, useLocation } from "@tanstack/react-router";
import {
  ArrowDown,
  Home,
  List,
  BookOpen,
  Check,
  Download,
  Eye,
  Folder,
  FolderInput,
  FolderPlus,
  LayoutGrid,
  LoaderCircle,
  Pause,
  Play,
  Plus,
  Search,
  Star,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useKeyboardFrame } from "@/hooks/use-keyboard-frame";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { StudyNavigation } from "@/components/study-navigation";
import { StudyGlyph } from "@/components/study-glyph";
import { StudyQuickFilters } from "@/components/study-quick-filters";
import { StudyDateFilter } from "@/components/study-date-filter";
import { quickLibraryFilterCount } from "@/lib/study-search";
import { StudyWorkspaceContext } from "@/components/study-workspace-context";
import { MediaMemoryCache } from "@/lib/media-memory-cache";
import { PdfReceiver } from "@/components/pdf-receiver";
import { StudyFileEntry } from "@/components/study-file-entry";
import { StudyViewer } from "@/components/study-viewer";
import {
  createSessionPdfLibrary,
  getPdfFile,
  foldersNeedingAccess,
  regrantFolderAccess,
  loadLibrary,
  loadStudyCatalog,
  pickPdfFolder,
  readCatalogFile,
  saveLibrary,
  saveMediaToDisk,
  canSaveMediaToDisk,
  requestMediaSaveHandle,
  saveStudyCatalog,
  loadTelegramVault,
  saveTelegramVault,
  loadDeviceSession,
  saveDeviceSession,
  loadBackupState,
  saveBackupState,
  requestPersistentStorage,
  getOfflineMedia,
  listOfflineMediaIds,
  clearOfflineMedia,
  browserStorageUsage,
  saveOfflineMedia,
  removeOfflineMedia,
  supportsDirectoryPicker,
} from "@/lib/local-pdf-store";
import { downloadBlob } from "@/lib/deliver-file";
import { reserveMediaTab } from "@/lib/open-media-tab";
import { NATIVE_OPEN_ERROR, isNativeApp } from "@/lib/native-file-open";
import { TELEGRAM_APP_OPEN_ERROR } from "@/lib/telegram-app-link";
import { TelegramMessageAnchor } from "@/components/telegram-message-anchor";
import { formatBytes, type PdfFolder, type PdfRecord } from "@/lib/pdf-utils";
import {
  canUpload,
  emptyCatalog,
  filterStudyItems,
  filterChannels,
  catalogChannels,
  catalogDateRange,
  channelMatchesSource,
  removeCatalogChannel,
  matchesStudyKeywords,
  resolveChannelSource,
  type StudyChannel,
  mediaKind,
  moveStudyItems,
  mergeItems,
  PREVIEW_LIMIT,
  MEMORY_DOWNLOAD_LIMIT,
  largeMediaOptions,
  reorderItem,
  moveStudyFolder,
  parseStudyTags,
  studyFolderPath,
  studyFolderTrail,
  renameStudyFolder,
  localItemsInFolder,
  itemsInMySpace,
  addItemsToMySpace,
  toggleStudyBookmark,
  isInMySpace,
  mySpaceFolderIds,
  retagStudyItem,
  tagStudyItems,
  fileLooseMySpaceItems,
  mergeCatalogs,
  scanChannelPages,
  telegramMessageLink,
  type StudyCatalog,
  type StudyItem,
  type StudyFolderColor,
  syncDateBounds,
} from "@/lib/study-library";
import {
  reportTelegramAuthError,
  requireSecureTelegramBrowser,
  type TelegramAuthStage,
} from "@/lib/telegram-security";
import { LovableIcon } from "@/components/lovable-icon";
import { createDeviceKey, decryptSession, openSession, type DeviceSession, type SessionVault } from "@/lib/session-vault";
import type { TelegramBridge, TelegramDestination } from "@/lib/telegram-bridge";
import {
  autoBackupWait,
  backupReminderDue,
  BACKUP_REMINDER_MS,
  backupCaption,
  backupFileName,
  catalogFingerprint,
  emptyBackupState,
  isCatalogEmpty,
  parseBackup,
  serializeBackup,
  type BackupRef,
  type BackupState,
} from "@/lib/workspace-backup";
import { telegramConnectionState, telegramReconnectDelay, telegramSessionRejected } from "@/lib/telegram-security";

const field =
  "w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
const labels = { pdf: "PDFs", image: "Images", video: "Videos", document: "Documents" };
const folderColorNames: Record<StudyFolderColor, string> = {
  navy: "Navy",
  magenta: "Magenta",
  emerald: "Emerald",
  teal: "Teal",
  green: "Green",
  blue: "Blue",
};
function message(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}
function fromLocal(record: PdfRecord): StudyItem {
  return {
    id: `local:${record.id}`,
    localId: record.id,
    name: record.name,
    kind: mediaKind(record.name) ?? "document",
    size: record.size,
    date: record.lastModified,
    caption: `${record.rootName}/${record.relativePath}`,
    folderId: "",
    tags: "",
    notes: "",
    status: "not-started",
    starred: false,
  };
}

function PageHeading({ icon, title, subtitle, children }: { icon: Parameters<typeof LovableIcon>[0]["name"]; title: string; subtitle: string; children?: ReactNode }) {
  return <div className="workspace-page-heading"><div className="min-w-0"><div className="mb-3 flex items-center gap-2 text-xs text-muted-foreground"><LovableIcon name={icon} />Workspace / {title}</div><h1 className="text-3xl font-semibold">{title}</h1><p className="mt-2 text-sm text-muted-foreground">{subtitle}</p></div><div className="flex flex-wrap gap-2">{children}</div></div>;
}
function FilterControl({ label, icon, children, calendar = false }: { label: string; icon: Parameters<typeof LovableIcon>[0]["name"]; children: ReactNode; calendar?: boolean }) {
  return <Popover><PopoverTrigger asChild><Button variant="outline" size="sm" className="filter-chip"><LovableIcon name={icon} />{label}<StudyGlyph name="down" className="size-3 opacity-50" /></Button></PopoverTrigger><PopoverContent align="start" className={calendar ? "w-80 max-w-[calc(100vw-1rem)] max-h-[var(--radix-popover-content-available-height)] overflow-y-auto space-y-3 p-3" : "w-64 space-y-3"}>{children}</PopoverContent></Popover>;
}

export function StudyHub({ children }: { children?: ReactNode }) {
  const search = useSearch({ from: "__root__" });
  const pathname = useLocation({ select: (location) => location.pathname });
  const currentPage = pathname === "/space" || pathname === "/channels" || pathname === "/upload" || pathname === "/settings" ? pathname : "/";
  const navigate = useNavigate({ from: currentPage });
  const kind = ["all", "pdf", "image", "video", "document"].includes(search.kind) ? search.kind : "all";
  const query = search.q;
  const tag = search.tag ?? "";
  const sort = ["custom", "name", "newest", "largest"].includes(search.sort) ? search.sort : "custom";
  const sourceFilter = search.source;
  const period = ["all", "7", "30", "month", "custom"].includes(search.range) ? search.range : "all";
  const { after, before } = catalogDateRange(period, search.after, search.before);
  const page = Math.max(1, search.page);
  function setKind(value: string) { void navigate({ to: ".", search: (prev) => ({ ...prev, kind: value, page: 1 }) }); }
  function setQuery(value: string) { void navigate({ to: ".", replace: true, search: (prev) => ({ ...prev, q: value, page: 1 }) }); }
  function setTag(value: string) { void navigate({ to: ".", search: (prev) => ({ ...prev, tag: value, page: 1 }) }); }
  function setSort(value: string) { void navigate({ to: ".", search: (prev) => ({ ...prev, sort: value, page: 1 }) }); }
  function setSourceFilter(value: string) { void navigate({ to: ".", search: (prev) => ({ ...prev, source: value, page: 1 }) }); }
  function setAfter(value: string) { void navigate({ to: ".", search: (prev) => ({ ...prev, range: "custom", after: value, before, page: 1 }) }); }
  function setBefore(value: string) { void navigate({ to: ".", search: (prev) => ({ ...prev, range: "custom", before: value, after, page: 1 }) }); }
  function setDateBounds(start: string, end: string) {
    void navigate({ to: ".", search: (prev) => ({ ...prev, range: start || end ? "custom" : "all", after: start, before: end, page: 1 }) });
  }
  function setPage(value: number) { void navigate({ to: ".", search: (prev) => ({ ...prev, page: value }) }); }
  function resetFilters() {
    void navigate({ to: ".", search: (prev) => ({ ...prev, source: "all", kind: "all", folder: "all", minMB: "", maxMB: "", range: "all", after: "", before: "", q: "", tag: "", page: 1 }) });
  }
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
  function setFolder(value: string) { void navigate({ to: ".", search: (prev) => ({ ...prev, folder: value, page: 1 }) }); }
  function setMinMB(value: string) { void navigate({ to: ".", search: (prev) => ({ ...prev, minMB: value, page: 1 }) }); }
  function setMaxMB(value: string) { void navigate({ to: ".", search: (prev) => ({ ...prev, maxMB: value, page: 1 }) }); }
  function setGrid(value: boolean) { void navigate({ to: ".", search: (prev) => ({ ...prev, view: value ? "grid" : "list" }) }); }
  const mediaMemory = useRef(new MediaMemoryCache());
  const [renameFolder, setRenameFolder] = useState("");
  const [renameName, setRenameName] = useState("");
  const [renameError, setRenameError] = useState("");
  const [moveFolder, setMoveFolder] = useState("");
  const [moveItemIds, setMoveItemIds] = useState<string[]>([]);
  const [moveParent, setMoveParent] = useState("");
  const [moveFolderError, setMoveFolderError] = useState("");
  const [storage, setStorage] = useState({ usage: 0, quota: 0 });
  function manageChannels() { void navigate({ to: "/channels" }); }
  function exportCatalog() {
    downloadBlob(new Blob([JSON.stringify(current.current, null, 2)], { type: "application/json" }), "study-catalog.json");
    const now = Date.now();
    rememberBackupState({ ...backupState, lastExportAt: now, lastExportFingerprint: catalogFingerprint(current.current), remindAt: now + BACKUP_REMINDER_MS });
  }
  function rememberBackupState(nextState: BackupState) {
    setBackupState(nextState);
    void saveBackupState(nextState).catch(() => undefined);
  }
  async function allowFolderAccess() {
    const waiting = localFolders.filter((entry) => needAccess.includes(entry.id));
    const still = await regrantFolderAccess(waiting);
    setNeedAccess(still);
    if (still.length) setError(`${still.length} linked folder${still.length === 1 ? "" : "s"} still need access. Tap Allow access again, or link the folder again if the browser keeps refusing.`);
    else setNotice("Folder access restored. Your files stay on this device.");
  }
  function tagSelected(ids: string[]) {
    if (!ids.length || !bulkTag.trim()) return;
    update(tagStudyItems(current.current, ids, bulkTag));
    setNotice(`Tag added to ${ids.length} file${ids.length === 1 ? "" : "s"}.`);
    setBulkTag("");
    setSelected([]);
  }
  function addSelectionToMySpace() {
    const ids = new Set(selected);
    const count = current.current.items.filter((item) => ids.has(item.id) && !isInMySpace(item)).length;
    if (count) update(addItemsToMySpace(current.current, [...ids], crypto.randomUUID()));
    setNotice(count ? `Added ${count} file${count === 1 ? "" : "s"} to My Space.` : "Those files are already in My Space.");
    setSelected([]);
  }
  async function offerAvailableBackups(client: TelegramBridge, forceOpen = false) {
    try {
      const backups = await client.listBackups();
      setAvailableBackups(backups.slice(0, 3));
      if (backups.length && (forceOpen || isCatalogEmpty(current.current))) setRestoreDialogOpen(true);
      else if (forceOpen) setNotice("No Studywithanuj catalog backup was found in Telegram Saved Messages.");
    } catch {
      // A backup lookup is optional; the connected Telegram session remains usable.
    }
  }
  async function forgetStoredLogins() {
    // Logging out or forgetting a login drops every temporary file copy at once.
    mediaMemory.current.clear();
    setPdfOpening(null);
    setVault(null);
    setDeviceSession(null);
    const results = await Promise.allSettled([saveTelegramVault(null), saveDeviceSession(null)]);
    if (results.some((result) => result.status === "rejected"))
      setError("Could not remove every saved login. Clear this website’s browser storage if needed.");
  }
  async function createLibraryBackup(automatic = false) {
    const client = bridge.current;
    const catalogNow = current.current;
    if (!client || !connected || isCatalogEmpty(catalogNow)) return;
    setBackupBusy(true);
    if (!automatic) setBusy("Backing up your library to Telegram Saved Messages…");
    try {
      const now = Date.now();
      const payload = serializeBackup(catalogNow, now);
      const file = new File([payload], backupFileName(new Date(now)), {
        type: "application/json",
      });
      await client.saveBackup(file, backupCaption(catalogNow, new Date(now)));
      const nextState: BackupState = {
        ...backupState,
        lastAt: now,
        lastFingerprint: catalogFingerprint(catalogNow),
        lastItems: catalogNow.items.length,
        remindAt: now + BACKUP_REMINDER_MS,
      };
      setBackupState(nextState);
      await saveBackupState(nextState);
      let cleanupFailed = false;
      try {
        await client.pruneBackups();
      } catch {
        cleanupFailed = true;
      }
      setNotice(
        automatic
          ? "Automatic library backup saved to Telegram Saved Messages."
          : "Library backup saved to Telegram Saved Messages.",
      );
      if (cleanupFailed) setError("Backup saved, but older app backups could not be cleaned up.");
      void client.listBackups().then((backups) => setAvailableBackups(backups.slice(0, 3))).catch(() => undefined);
    } catch (err) {
      setError(message(err));
    } finally {
      setBackupBusy(false);
      if (!automatic) setBusy("");
    }
  }
  async function restoreLibraryBackup(ref: BackupRef) {
    const client = bridge.current;
    if (!client || !connected) {
      setError("Reconnect Telegram to restore this library backup.");
      return;
    }
    setBackupBusy(true);
    setError("");
    try {
      const backup = parseBackup(await client.readBackup(ref.messageId));
      const restored = mergeCatalogs(current.current, backup.catalog);
      update(restored);
      setRestoreDialogOpen(false);
      setNotice(
        `Restored ${backup.catalog.items.length} catalog entries. Original files and Telegram posts were not changed.`,
      );
    } catch (err) {
      setError(message(err));
    } finally {
      setBackupBusy(false);
    }
  }
  function setAutomaticBackup(enabled: boolean) {
    const nextState = { ...backupState, auto: enabled };
    setBackupState(nextState);
    void saveBackupState(nextState).catch(() =>
      setError("Could not save your automatic backup setting in this browser."),
    );
  }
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
  const [error, setError] = useState("");
  const interruptedWarning = useRef(false);
  const reconnectWarning = "Telegram is reconnecting. Wait for it to recover. Before retrying an upload, forward, or delete, check Telegram to see whether it already completed.";
  useEffect(() => { interruptedWarning.current = error === reconnectWarning; }, [error]);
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
  useEffect(() => {
    // Android app only: the phone had no app able to open the file, or the copy failed.
    const onDeviceOpenError = (event: Event) => {
      const detail = (event as CustomEvent<{ blob: Blob; kind: string; filename: string }>).detail;
      if (detail?.kind === "pdf" && detail.blob instanceof Blob) {
        setPdfOpening((previous) => previous ? { ...previous, percent: 100, ready: detail.blob } : previous);
      }
      setError(
        "This phone could not open the file. Install a PDF reader such as Google Drive, free some storage, then try again.",
      );
    };
    const onTelegramOpenError = () => setError("Could not open Telegram app. Install or enable Telegram on this phone, then try again.");
    window.addEventListener(NATIVE_OPEN_ERROR, onDeviceOpenError);
    window.addEventListener(TELEGRAM_APP_OPEN_ERROR, onTelegramOpenError);
    return () => {
      window.removeEventListener(NATIVE_OPEN_ERROR, onDeviceOpenError);
      window.removeEventListener(TELEGRAM_APP_OPEN_ERROR, onTelegramOpenError);
    };
  }, []);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  const [reconnectNonce, setReconnectNonce] = useState(0);
  const [backupState, setBackupState] = useState<BackupState>(emptyBackupState);
  const [backupReady, setBackupReady] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [availableBackups, setAvailableBackups] = useState<BackupRef[]>([]);
  const [restoreDialogOpen, setRestoreDialogOpen] = useState(false);
  const [sidebarHidden, setSidebarHidden] = useState(false);
  const backupChangeAt = useRef(Date.now());
  const priorBackupFingerprint = useRef("");
  const reconnectTimer = useRef<number | null>(null);
  const authAttempt = useRef(0);
  const [offlineIds, setOfflineIds] = useState<string[]>([]);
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
  async function searchChannels() {
    if (!connected || !bridge.current) {
      setAuthOpen(true);
      return;
    }
    setChannelSearching(true);
    setError("");
    try {
      setChannelResults(await bridge.current.searchChannels(channelQuery));
    } catch (err) {
      setError(message(err));
    } finally {
      setChannelSearching(false);
    }
  }
  function addChannel(source: StudyChannel) {
    update({
      ...current.current,
      channels: [
        ...new Map(
          [...current.current.channels, source].map((entry) => [entry.id, entry]),
        ).values(),
      ],
    });
    setChannel(source.id);
    setScanOffset(0);
    setScanDone(false);
    setNotice(`${source.name} added. Scan channel to index its media.`);
  }
  function removeChannel(source: StudyChannel) {
    if (busy || uploading || backupBusy) return;
    if (!window.confirm(`Remove ${source.name} from this app? Its indexed Telegram-only files will also be removed from My Library and My Space. Local files, folders and original Telegram messages stay unchanged.`)) return;
    const affected = new Set(current.current.items.filter((item) => item.remote && channelMatchesSource(source, item.remote.channel)).map((item) => item.id));
    const next = removeCatalogChannel(current.current, source);
    affected.forEach((id) => mediaMemory.current.delete(id));
    if (pdfOpening && affected.has(pdfOpening.id)) setPdfOpening(null);
    if (viewer && affected.has(viewer.id)) setViewer(null);
    if (pendingDownload && affected.has(pendingDownload.item.id)) setPendingDownload(null);
    setSelected((ids) => ids.filter((id) => !affected.has(id)));
    update(next);
    if (channelMatchesSource(source, channel)) {
      setChannel("");
      setScanOffset(0);
      setScanDone(false);
    }
    if (channelMatchesSource(source, sourceFilter)) {
      void navigate({ to: ".", search: (prev) => ({ ...prev, source: "all", page: 1 }) });
    }
    setNotice(`${source.name} removed from this app. Telegram originals are unchanged.`);
  }
  const [scanOffset, setScanOffset] = useState(0);
  const [scanDone, setScanDone] = useState(false);
  const scanControl = useRef<AbortController | null>(null);
  const [uploading, setUploading] = useState(false);
  const [paused, setPaused] = useState(false);
  const pauseRef = useRef(false);
  const cancelRef = useRef(false);
  const [transfer, setTransfer] = useState({ name: "", fraction: 0, speed: 0, eta: 0 });

  function update(next: StudyCatalog) {
    current.current = next;
    setCatalog(next);
  }
  function patchItem(id: string, patch: Partial<StudyItem>) {
    update({
      ...current.current,
      items: current.current.items.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    });
  }
  function toggleBookmark(id: string) {
    const item = current.current.items.find((entry) => entry.id === id);
    if (!item) return;
    const bookmarking = !item.starred;
    const next = toggleStudyBookmark(current.current, id, crypto.randomUUID());
    update(next);
    if (bookmarking) {
      const saved = next.items.find((entry) => entry.id === id);
      const folderName = next.folders.find((entry) => entry.id === saved?.folderId)?.name;
      setNotice(`Bookmarked and added to My Space${folderName ? ` in ${folderName}` : ""}.`);
    } else {
      setNotice("Bookmark removed. The file remains in My Space.");
    }
  }
  function toggleMySpace(id: string) {
    const item = current.current.items.find((entry) => entry.id === id);
    if (!item) return;
    const adding = !isInMySpace(item);
    if (adding) update(addItemsToMySpace(current.current, [id], crypto.randomUUID()));
    else patchItem(id, { inMySpace: false });
    setSelected((ids) => ids.filter((entryId) => entryId !== id));
    setNotice(adding ? "Added to My Space." : "Removed from My Space. It remains in My Library.");
  }
  function addSelectedToSpace() {
    const ids = new Set(spacePickerSelected);
    const count = current.current.items.filter((item) => ids.has(item.id) && !isInMySpace(item)).length;
    if (!count) return;
    update(addItemsToMySpace(current.current, [...ids], crypto.randomUUID()));
    setSpacePickerSelected([]);
    setSpacePickerQuery("");
    setSpacePickerOpen(false);
    setNotice(`${count} ${count === 1 ? "item" : "items"} added to My Space.`);
  }
  useEffect(() => {
    folderInput.current?.setAttribute("webkitdirectory", "");
    let active = true;
    Promise.all([
      loadStudyCatalog(),
      loadLibrary(),
      loadTelegramVault(),
      loadDeviceSession(),
      loadBackupState(),
    ])
      .then(([saved, local, storedVault, storedDeviceSession, storedBackupState]) => {
        if (!active) return;
        setLocalFiles(local.files);
        setLocalFolders(local.folders);
        setVault(storedVault);
        setDeviceSession(storedDeviceSession);
        setBackupState(storedBackupState);
        update({ ...saved, items: mergeItems(saved.items, local.files.map(fromLocal)) });
        void listOfflineMediaIds().then((ids) => { if (active) setOfflineIds(ids); }).catch(() => undefined);
        void browserStorageUsage().then((value) => { if (active) setStorage(value); }).catch(() => undefined);
      })
      .catch(() => {
        if (active)
          setError("Browser storage is unavailable. Export your catalog before closing this tab.");
      })
      .finally(() => {
        if (active) {
          // The Telegram dialog opens only from a deliberate user action, never on load.
          setReady(true);
          setBackupReady(true);
        }
      });
    return () => {
      active = false;
      mediaMemory.current.clear();
      cancelRef.current = true;
      scanControl.current?.abort();
      authAttempt.current++;
      authAnswer.current?.reject(new Error("AUTH_USER_CANCEL"));
      void bridge.current?.disconnect().catch(() => undefined);
    };
  }, []);
  useEffect(() => {
    if (!ready || !deviceSession || connected) {
      setReconnectStatus("idle");
      return;
    }
    let active = true;
    let failures = 0;
    const clearTimer = () => {
      if (reconnectTimer.current !== null) {
        window.clearTimeout(reconnectTimer.current);
        reconnectTimer.current = null;
      }
    };
    const reconnect = async () => {
      clearTimer();
      if (!active || connected || !deviceSession) return;
      if (!navigator.onLine) {
        setReconnectStatus("waiting");
        return;
      }
      setReconnectStatus("reconnecting");
      let client: TelegramBridge | null = null;
      try {
        requireSecureTelegramBrowser(window.isSecureContext, navigator.onLine);
        const credentials = await openSession(deviceSession.vault, deviceSession.key);
        const { prepareTelegramBrowser } = await import("@/lib/browser-runtime");
        prepareTelegramBrowser();
        const { TelegramBridge } = await import("@/lib/telegram-bridge");
        client = new TelegramBridge(credentials.apiId, credentials.apiHash, credentials.session);
        bridge.current = client;
        await client.restore();
        if (!active) {
          await client.disconnect().catch(() => undefined);
          return;
        }
        setConnected(true);
      setLoginRejected(false);
        setLoginRejected(false);
        setReconnectStatus("idle");
        void requestPersistentStorage();
        setNotice("Telegram reconnected on this device.");
        void client.destinations().then(setDestinations).catch(() => undefined);
        if (isCatalogEmpty(current.current)) void offerAvailableBackups(client);
      } catch (err) {
        await client?.disconnect().catch(() => undefined);
        if (bridge.current === client) bridge.current = null;
        if (!active) return;
        if (telegramSessionRejected(err)) {
          await saveDeviceSession(null).catch(() => undefined);
          setDeviceSession(null);
          mediaMemory.current.clear();
          setPdfOpening(null);
          setLoginRejected(true);
          setReconnectStatus("failed");
          setError("Telegram no longer accepts the saved login. Sign in again to stay connected.");
          return;
        }
        const detail = err instanceof Error ? err.message : "";
        if (detail.includes("limiting") || detail === "DEVICE_LOGIN_UNREADABLE") {
          setReconnectStatus("failed");
          setError(
            detail.includes("limiting")
              ? detail
              : "This browser could not open the saved login. Keep it saved and try again, or sign in again.",
          );
          return;
        }
        failures += 1;
        setReconnectStatus("waiting");
        reconnectTimer.current = window.setTimeout(
          () => void reconnect(),
          telegramReconnectDelay(failures - 1),
        );
      }
    };
    const onOnline = () => void reconnect();
    const onOffline = () => {
      clearTimer();
      if (active) setReconnectStatus("waiting");
    };
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    void reconnect();
    return () => {
      active = false;
      clearTimer();
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, [ready, deviceSession, connected, reconnectNonce]);
  useEffect(() => {
    if (!ready || !connected) return;
    const client = bridge.current;
    if (!client) return;
    let active = true;
    let fallbackTimer: number | null = null;
    const clearFallback = () => {
      if (fallbackTimer !== null) {
        window.clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    };
    const startFreshRestore = () => {
      if (!active || bridge.current !== client) return;
      active = false;
      clearFallback();
      bridge.current = null;
      void client.disconnect().catch(() => undefined);
      setConnected(false);
    };
    const unsubscribe = client.onConnectionState((transportState) => {
      if (!active || bridge.current !== client) return;
      if (transportState === "connected") {
        clearFallback();
        setReconnectStatus("idle");
        setConnected(true);
        if (interruptedWarning.current) {
          interruptedWarning.current = false;
          setError((previous) => previous === reconnectWarning ? "" : previous);
          setNotice("Telegram reconnected. Before repeating an upload, forward, or delete, check Telegram to avoid duplicates.");
        }
        return;
      }
      if (transportState === "broken") {
        startFreshRestore();
        return;
      }
      setReconnectStatus("reconnecting");
      if (fallbackTimer === null) {
        fallbackTimer = window.setTimeout(startFreshRestore, 60_000);
      }
    });
    return () => {
      active = false;
      clearFallback();
      unsubscribe();
    };
  }, [ready, connected]);
  useEffect(() => {
    if (ready) void saveStudyCatalog(catalog).catch((err) => setError(message(err)));
  }, [catalog, ready]);
  useEffect(() => {
    const fingerprint = catalogFingerprint(catalog);
    if (fingerprint !== priorBackupFingerprint.current) {
      priorBackupFingerprint.current = fingerprint;
      backupChangeAt.current = Date.now();
    }
  }, [catalog]);
  const backupFingerprint = useMemo(() => catalogFingerprint(catalog), [catalog]);
  useEffect(() => {
    let active = true;
    void foldersNeedingAccess(localFolders).then((ids) => { if (active) setNeedAccess(ids); }).catch(() => undefined);
    return () => { active = false; };
  }, [localFolders]);
  useEffect(() => {
    // The reminder clock starts the first time this browser holds a library.
    if (!backupReady || backupState.remindAt !== undefined || isCatalogEmpty(catalog)) return;
    rememberBackupState({ ...backupState, remindAt: Date.now() + BACKUP_REMINDER_MS });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [backupReady, backupState, catalog]);
  const reminderDue = backupReady && backupReminderDue({ state: backupState, empty: isCatalogEmpty(catalog), fingerprint: backupFingerprint, now: Date.now() });
  useEffect(() => {
    if (!backupReady) return;
    const wait = autoBackupWait({
      auto: backupState.auto,
      connected,
      busy: Boolean(busy) || uploading || backupBusy,
      empty: isCatalogEmpty(catalog),
      fingerprint: backupFingerprint,
      lastFingerprint: backupState.lastFingerprint,
      lastAt: backupState.lastAt,
      changedAt: backupChangeAt.current,
      now: Date.now(),
    });
    if (wait === null) return;
    const timer = window.setTimeout(() => void createLibraryBackup(true), wait);
    return () => window.clearTimeout(timer);
  }, [backupReady, backupState, connected, busy, uploading, backupBusy, backupFingerprint, catalog]);
  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(""), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);
  useEffect(() => {
    setScanOffset(0);
    setScanDone(false);
  }, [channel, syncAfter, syncBefore, syncKind, syncQuery]);
  useEffect(() => {
    setSelected([]);
  }, [query, tag, kind, folder, minMB, maxMB, after, before, sourceFilter]);
  const channelOptions = useMemo(() => catalogChannels(catalog), [catalog]);
  const selectedChannel = channelOptions.find((entry) => channelMatchesSource(entry, sourceFilter));
  const tagOptions = useMemo(
    () => [...new Set(catalog.items.flatMap((item) => parseStudyTags(item.tags)))].sort((a, b) => a.localeCompare(b)),
    [catalog.items],
  );
  const spaceCatalogItems = useMemo(() => itemsInMySpace(catalog.items), [catalog.items]);
  const spaceTagOptions = useMemo(
    () => [...new Set(spaceCatalogItems.flatMap((item) => parseStudyTags(item.tags)))].sort((a, b) => a.localeCompare(b)),
    [spaceCatalogItems],
  );
  const spacePickerCandidates = useMemo(() => {
    return catalog.items.filter((item) => !isInMySpace(item) &&
      matchesStudyKeywords(`${item.name} ${item.caption} ${item.tags} ${item.remote?.channel ?? ""}`, spacePickerQuery));
  }, [catalog.items, spacePickerQuery]);
  const filtered = useMemo(
    () =>
      filterStudyItems(catalog.items, { query, tag, kind, folder, sort, minMB, maxMB, after, before, source: sourceFilter, channels: catalog.channels }),
    [catalog.items, catalog.channels, query, tag, kind, folder, sort, minMB, maxMB, after, before, sourceFilter],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 25));
  const activePage = Math.min(page, pages);
  const visible = filtered.slice((activePage - 1) * 25, activePage * 25);
  const spaceItems = useMemo(() => {
    const items = filterStudyItems(spaceCatalogItems, {
      query, tag, kind, folder, sort, minMB, maxMB, after, before, source: "all", channels: catalog.channels,
    });
    // A tag or a search reaches every My Space file at once, whatever folder it is in.
    return folder === "all" && !tag && !query.trim() ? items.filter((item) => !item.folderId) : items;
  }, [spaceCatalogItems, catalog.channels, query, tag, kind, folder, sort, minMB, maxMB, after, before]);
  // My Space lists only folders created there or holding one of its files.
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
  // The top of My Space lists folders only; files always live inside one.
  const spaceRootOnly = folder === "all" && !tag && !query.trim();
  useEffect(() => {
    if (!ready || currentPage !== "/space") return;
    const filed = fileLooseMySpaceItems(current.current, crypto.randomUUID());
    if (filed !== current.current) update(filed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, currentPage, catalog]);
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
    : movingItemEntries.length === 0 || movingItemEntries.every((item) => item.folderId === moveParent);
  const currentSpaceFolder = catalog.folders.find((entry) => entry.id === folder);
  const spaceFolderCountForBreadcrumb = !tag && !query.trim() && folder !== "starred"
    ? spaceCurrentFolderCount
    : undefined;
  const spacePages = Math.max(1, Math.ceil(spaceItems.length / 25));
  const spaceActivePage = Math.min(page, spacePages);
  const spaceVisible = spaceItems.slice((spaceActivePage - 1) * 25, spaceActivePage * 25);
  const selectedSpaceItems = selected.filter((id) => spaceItems.some((item) => item.id === id));
  const title =
    folder === "all"
      ? (selectedChannel?.name ?? (sourceFilter === "local" ? "Local files" : sourceFilter !== "all" ? sourceFilter : "Files"))
      : folder === "starred"
        ? "Starred material"
        : (catalog.folders.find((entry) => entry.id === folder)?.name ?? "Your study library");
  const activeItem = viewer ? catalog.items.find((item) => item.id === viewer.id) : undefined;
  const editing = catalog.items.find((item) => item.id === editItem);

  async function addLocal(records: PdfRecord[], folders: PdfFolder[]) {
    const nextFiles = [...localFiles, ...records];
    const nextFolders = [...localFolders, ...folders];
    setLocalFiles(nextFiles);
    setLocalFolders(nextFolders);
    const nextCatalog = {
      ...current.current,
      items: mergeItems(current.current.items, localItemsInFolder(records.map(fromLocal), current.current, folder)
        .map((item) => currentPage === "/space" ? { ...item, inMySpace: true } : item)),
    };
    update(currentPage === "/space"
      ? addItemsToMySpace(nextCatalog, records.map((record) => `local:${record.id}`), crypto.randomUUID())
      : nextCatalog);
    await saveLibrary(nextFolders, nextFiles);
    setNotice(`${records.length} local items added. No file bytes were uploaded.`);
  }
  async function linkFolder() {
    if (!supportsDirectoryPicker()) {
      setNotice(window.self !== window.top
        ? "This embedded preview uses the browser folder picker. Selected files are available for this visit; choose the folder again after a reload."
        : "Choose a folder in your browser. Selected files are available for this visit; choose the folder again after a reload.");
      folderInput.current?.click();
      return;
    }
    setBusy("Reading folder…");
    setError("");
    try {
      const result = await pickPdfFolder(undefined, true);
      await addLocal(result.files, result.folders);
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) setError(message(err));
    } finally {
      setBusy("");
    }
  }
  async function addSelection(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (!files.length) return;
    try {
      const result = createSessionPdfLibrary(files, true);
      await addLocal(result.files, result.folders);
      setNotice(
        `${result.files.length} items added ${currentPage === "/space" ? "to My Space" : "for this visit"}. Reselect session files after a reload.`,
      );
    } catch (err) {
      setError(message(err));
    }
  }
  async function addDroppedFiles(files: File[]) {
    if (!files.length) return;
    try {
      const result = createSessionPdfLibrary(files, true);
      await addLocal(result.files, result.folders);
      setNotice(`${result.files.length} items added ${currentPage === "/space" ? "to My Space" : "for this visit"}. No files were uploaded.`);
    } catch (err) { setError(message(err)); }
  }
  async function login() {
    const attempt = ++authAttempt.current;
    let stage: TelegramAuthStage = "authentication";
    let deviceLoginSaved = false;
    setError("");
    setAuthStep("connecting");
    try {
      requireSecureTelegramBrowser(window.isSecureContext, navigator.onLine);
      if (
        !Number.isSafeInteger(Number(apiId)) ||
        Number(apiId) <= 0 ||
        !/^[a-f0-9]{32}$/i.test(apiHash.trim())
      )
        throw new Error("Enter a valid numeric API ID and 32-character API Hash.");
      if (remember && passphrase.length < 12)
        throw new Error("Use an unlock passphrase with at least 12 characters.");
      stage = "module";
      const { prepareTelegramBrowser } = await import("@/lib/browser-runtime");
      prepareTelegramBrowser();
      const { TelegramBridge } = await import("@/lib/telegram-bridge");
      const client = new TelegramBridge(Number(apiId), apiHash.trim());
      bridge.current = client;
      stage = "authentication";
      await client.login(phone, (step) => {
        if (attempt !== authAttempt.current) throw new Error("AUTH_USER_CANCEL");
        setPhone("");
        setAuthStep(step);
        setAnswer("");
        return new Promise((resolve, reject) => {
          authAnswer.current = { resolve, reject };
        });
      });
      if (attempt !== authAttempt.current) {
        await client.disconnect();
        return;
      }
      if (remember) {
        stage = "storage";
        const encrypted = await client.encryptedSession(passphrase);
        if (attempt !== authAttempt.current) {
          await client.disconnect();
          return;
        }
        await saveTelegramVault(encrypted);
        await saveDeviceSession(null);
        if (attempt !== authAttempt.current) {
          await client.disconnect();
          return;
        }
        setVault(encrypted);
        setDeviceSession(null);
      } else if (stayConnected) {
        stage = "storage";
        try {
          const key = await createDeviceKey();
          const sealed: DeviceSession = { key, vault: await client.deviceSession(key) };
          if (attempt !== authAttempt.current) {
            await client.disconnect();
            return;
          }
          await saveDeviceSession(sealed);
          deviceLoginSaved = true;
          setDeviceSession(sealed);
          if (attempt !== authAttempt.current) {
            await saveDeviceSession(null).catch(() => undefined);
            setDeviceSession(null);
            await client.disconnect();
            return;
          }
          await saveTelegramVault(null);
          setVault(null);
          void requestPersistentStorage();
        } catch (storageError) {
          setError(reportTelegramAuthError(storageError, "storage"));
        }
      } else {
        await saveDeviceSession(null);
        await saveTelegramVault(null);
        setDeviceSession(null);
        setVault(null);
      }
      setPassphrase("");
      setConnected(true);
      setLoginRejected(false);
      setAuthOpen(false);
      setAuthStep("idle");
      setApiHash("");
      setPhone("");
      setAnswer("");
      setNotice(
        remember
          ? "Telegram connected. Enter your passphrase after a reload."
          : stayConnected && deviceLoginSaved
            ? "Telegram connected. This device will reconnect automatically after refresh."
            : "Telegram connected. This login will not be kept after refresh.",
      );
      try {
        setDestinations(await client.destinations());
      } catch {
        setNotice(
          "Connected. Saved Messages is available; refresh destinations to list your channels.",
        );
      }
      if (isCatalogEmpty(current.current)) void offerAvailableBackups(client);
    } catch (err) {
      if (attempt !== authAttempt.current) return;
      setError(reportTelegramAuthError(err, stage));
      setAuthStep("idle");
      await bridge.current?.disconnect().catch(() => undefined);
      bridge.current = null;
    } finally {
      if (attempt === authAttempt.current) {
        setApiHash("");
        setPhone("");
        setAnswer("");
        setPassphrase("");
      }
    }
  }
  async function saveConnectedLogin() {
    const client = bridge.current;
    if (!connected || !client) return;
    const attempt = ++authAttempt.current;
    setAuthStep("connecting");
    setError("");
    try {
      requireSecureTelegramBrowser(window.isSecureContext, navigator.onLine);
      const encrypted = await client.encryptedSession(passphrase);
      if (attempt !== authAttempt.current) return;
      await saveDeviceSession(null);
      setDeviceSession(null);
      await saveTelegramVault(encrypted);
      // Storage has completed even if the dialog was closed during the write.
      if (bridge.current === client) setVault(encrypted);
      if (attempt !== authAttempt.current) return;
      setNotice(
        "Login saved encrypted. After refresh, enter only your local unlock passphrase; no API details or OTP unless Telegram revokes the session.",
      );
      setPassphraseSaveOpen(false);
      setAuthOpen(false);
    } catch (err) {
      if (attempt === authAttempt.current) setError(reportTelegramAuthError(err, "storage"));
    } finally {
      if (attempt === authAttempt.current) {
        setPassphrase("");
        setAuthStep("idle");
      }
    }
  }
  async function saveConnectedDeviceLogin() {
    const client = bridge.current;
    if (!connected || !client) return;
    const attempt = ++authAttempt.current;
    setAuthStep("connecting");
    setError("");
    try {
      const key = await createDeviceKey();
      const sealed: DeviceSession = { key, vault: await client.deviceSession(key) };
      if (attempt !== authAttempt.current) return;
      await saveDeviceSession(sealed);
      if (attempt !== authAttempt.current) {
        await saveDeviceSession(null).catch(() => undefined);
        return;
      }
      setDeviceSession(sealed);
      await saveTelegramVault(null);
      setVault(null);
      void requestPersistentStorage();
      setPassphraseSaveOpen(false);
      setNotice("This device will reconnect to Telegram automatically after refresh.");
      setAuthOpen(false);
    } catch (err) {
      if (attempt === authAttempt.current) setError(reportTelegramAuthError(err, "storage"));
    } finally {
      if (attempt === authAttempt.current) setAuthStep("idle");
    }
  }
  async function unlock() {
    if (!vault) return;
    const attempt = ++authAttempt.current;
    let stage: TelegramAuthStage = "authentication";
    setAuthStep("connecting");
    setError("");
    try {
      requireSecureTelegramBrowser(window.isSecureContext, navigator.onLine);
      const saved = await decryptSession(vault, passphrase);
      if (attempt !== authAttempt.current) return;
      stage = "module";
      const { prepareTelegramBrowser } = await import("@/lib/browser-runtime");
      prepareTelegramBrowser();
      const { TelegramBridge } = await import("@/lib/telegram-bridge");
      const client = new TelegramBridge(saved.apiId, saved.apiHash, saved.session);
      bridge.current = client;
      stage = "authentication";
      await client.restore();
      if (attempt !== authAttempt.current) {
        await client.disconnect();
        return;
      }
      setConnected(true);
      setLoginRejected(false);
      setAuthOpen(false);
      setPassphrase("");
      setNotice("Saved Telegram session unlocked in this tab.");
      try {
        setDestinations(await client.destinations());
      } catch {
        setNotice(
          "Session unlocked. Saved Messages is available; refresh destinations to list channels.",
        );
      }
      if (isCatalogEmpty(current.current)) void offerAvailableBackups(client);
    } catch (err) {
      if (attempt !== authAttempt.current) return;
      setError(reportTelegramAuthError(err, stage));
      if (telegramSessionRejected(err)) {
        await saveTelegramVault(null).catch(() => undefined);
        setVault(null);
      }
      await bridge.current?.disconnect().catch(() => undefined);
      bridge.current = null;
      setConnected(false);
    } finally {
      if (attempt === authAttempt.current) {
        setAuthStep("idle");
        setPassphrase("");
      }
    }
  }
  function closeAuth() {
    authAttempt.current++;
    authAnswer.current?.reject(new Error("AUTH_USER_CANCEL"));
    authAnswer.current = null;
    setAuthOpen(false);
    setApiHash("");
    setPhone("");
    setAuthStep("idle");
    setAnswer("");
    setPassphrase("");
    if (!connected) void bridge.current?.disconnect().catch(() => undefined);
  }
  async function scan(all = false) {
    const client = bridge.current;
    if (!client || !connected) {
      setAuthOpen(true);
      return;
    }
    setError("");
    setBusy("Scanning channel…");
    const controller = new AbortController();
    scanControl.current = controller;
    let scannedMessages = 0;
    try {
      const filters = { after: syncAfter, before: syncBefore, kind: syncKind, query: syncQuery };
      syncDateBounds(filters);
      const name = resolveChannelSource(channel, current.current.channels);
      const result = await scanChannelPages<StudyItem>({
        startOffset: scanOffset,
        all,
        signal: controller.signal,
        fetchPage: async (offset) => {
          let pageMessages = 0;
          const page = await client.scan(name, offset, controller.signal, (count) => {
            pageMessages = count;
            if (count % 10 === 0 || count === 1) setBusy(`Scanning: ${scannedMessages + count} messages…`);
          }, filters);
          scannedMessages += pageMessages;
          return page;
        },
        onPage: (page) => {
          // Save every completed page before requesting the next one so Stop never
          // discards an entire full-channel run.
          update({ ...current.current, items: mergeItems(current.current.items, page.items) });
          setScanOffset(page.nextOffset);
          setScanDone(page.exhausted);
        },
      });
      setNotice(
        `${result.items.length} matching items indexed.${result.exhausted ? " Selected scan complete." : " More results available."}`,
      );
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy("");
      scanControl.current = null;
    }
  }
  async function downloadToMemory(
    item: StudyItem,
    forLovableChat = false,
    previewInApp = false,
  ) {
    setLargeItem(null);
    setNotice("");
    setPendingDownload(null);
    if (!connected || !bridge.current) {
      setError("Connect Telegram to download this file.");
      return;
    }
    setError("");
    const controller = new AbortController();
    downloadControl.current = controller;
    setDownloadActive(true);
    let lastPercent = -1;
    setBusy(`Downloading ${item.name}`);
    try {
      const parts: Uint8Array<ArrayBuffer>[] = [];
      let received = 0;
      for await (const chunk of bridge.current.downloadChunks(item, (fraction) => {
        const percent = Math.round(fraction * 100);
        if (percent === lastPercent) return;
        lastPercent = percent;
        setBusy(`Downloading ${item.name}: ${percent}%`);
      }, controller.signal)) {
        received += chunk.byteLength;
        // Telegram's real size can exceed the catalog's; never buffer past the limit.
        if (received > MEMORY_DOWNLOAD_LIMIT)
          throw new Error("This file is too large for this browser. Open it in Telegram instead.");
        parts.push(chunk);
      }
      const blob = new Blob(parts);
      mediaMemory.current.put(item.id, blob);
      let opened = false;
      if (previewInApp || (item.remote && item.kind === "video")) {
        setViewer({ id: item.id, blob });
        opened = true;
      }
      if (!previewInApp)
        setPendingDownload({ blob, filename: item.name, forLovableChat, item, opened, saved: false });
    } catch (err) {
      if (controller.signal.aborted) setNotice("Download canceled. Incomplete data was discarded.");
      else setError(message(err));
    } finally {
      if (downloadControl.current === controller) downloadControl.current = null;
      setDownloadActive(false);
      setBusy("");
    }
  }
  async function openItem(
    item: StudyItem,
    download = false,
    forLovableChat = false,
    inAppPreview = false,
    saveOffline = false,
    forceChooser = false,
  ) {
    setError("");
    setNotice("");
    if (saveOffline && item.size > PREVIEW_LIMIT) {
      setError("Offline copies are limited to 100 MB per item. Download larger files to your device.");
      return;
    }
    const diskPicker = canSaveMediaToDisk();
    const useDiskPicker = diskPicker && download && (!item.remote || item.size > PREVIEW_LIMIT);
    const tooLarge = Boolean(item.remote) && item.size > PREVIEW_LIMIT;
    // Decide before reserving a tab, so a large remote file never opens a blank one.
    if (tooLarge && !item.localId && (!download || !diskPicker)) {
      setLargeItem(item);
      return;
    }
    let saveHandlePromise: Promise<FileSystemFileHandle> | null = null;
    if (useDiskPicker) {
      try {
        // Start the native picker in the original tap, before any async storage/network reads.
        saveHandlePromise = requestMediaSaveHandle(item.name);
      } catch (err) {
        setError(message(err));
        return;
      }
    }
    if (download) setPendingDownload(null);
    const deferredPdf = item.kind === "pdf" && !inAppPreview && !useDiskPicker;
    if (deferredPdf) setPdfOpening({ id: item.id, percent: 0, ready: null });
    const controller = download || deferredPdf ? new AbortController() : null;
    if (controller) {
      downloadControl.current = controller;
      setDownloadActive(true);
    }
    let lastPercent = -1;
    const openingProgress = (fraction: number) => {
      if (!Number.isFinite(fraction)) return;
      // A provider's 100% callback can precede the final Blob; only ready bytes reach 100.
      const percent = Math.max(0, Math.min(deferredPdf ? 99 : 100, Math.round(fraction * 100)));
      if (percent === lastPercent) return;
      lastPercent = percent;
      if (deferredPdf) setPdfOpening({ id: item.id, percent, ready: null });
      setBusy(`${download ? "Downloading" : "Opening"} ${item.name}: ${percent}%`);
    };
    let mediaTab: ReturnType<typeof reserveMediaTab> | null = null;
    if (
      download &&
      item.remote &&
      !useDiskPicker &&
      !deferredPdf &&
      (item.kind === "pdf" || item.kind === "image")
    ) {
      try {
        mediaTab = reserveMediaTab(forceChooser);
      } catch {
        // The download can still finish; a fresh Open file tap will be offered afterward.
      }
    }
    setBusy(`${download ? "Downloading" : "Opening"} ${item.name}`);
    try {
      const saveHandle = saveHandlePromise ? await saveHandlePromise : null;
      if (!saveOffline && !download && !inAppPreview && !deferredPdf && (item.kind === "pdf" || item.kind === "image")) {
        mediaTab = reserveMediaTab(forceChooser);
      }
      let blob: Blob | null = mediaMemory.current.get(item.id);
      const record = localFiles.find((file) => file.id === item.localId);
      // A session-picked File can be gone after reload; saved offline bytes take priority.
      if (!blob && offlineIds.includes(item.id)) blob = await getOfflineMedia(item.id);
      if (!blob && record) {
        try {
          blob = await getPdfFile(
            record,
            localFolders.find((entry) => entry.id === record.rootId),
          );
        } catch {
          if (!item.remote)
            throw new Error(
              "The local file is unavailable. Reselect its folder; no Telegram copy is recorded.",
            );
        }
      }
      if (!blob && item.remote) {
        if (!connected || !bridge.current)
          throw new Error("Connect Telegram to open this remote file.");
        if (tooLarge && (!download || !diskPicker)) {
          mediaTab?.close();
          setLargeItem(item);
          return;
        }
        if (download && saveHandle) {
          const savedFile = await saveMediaToDisk(
            item.name,
            bridge.current.downloadChunks(item, openingProgress, controller?.signal),
            saveHandle,
          );
          let opened = false;
          if (mediaTab && (item.kind === "pdf" || item.kind === "image")) {
            try {
              mediaTab.show(savedFile, item.kind, item.name);
              opened = true;
            } catch {
              mediaTab.close();
              mediaTab = null;
            }
          } else if (item.kind === "video") {
            setViewer({ id: item.id, blob: savedFile });
            opened = true;
          }
          if (item.remote) {
            setPendingDownload({
              blob: savedFile,
              filename: item.name,
              forLovableChat,
              item,
              opened,
              saved: true,
            });
          }
          if (!item.remote) {
            setNotice(forLovableChat
              ? "PDF saved. Attach it in Lovable Chat using Attach files."
              : "Saved to your chosen folder. Keep this file for offline access and reselect it after reload.");
          }
          return;
        } else {
          if (download) {
            const parts: Uint8Array<ArrayBuffer>[] = [];
            let received = 0;
            for await (const chunk of bridge.current.downloadChunks(item, openingProgress, controller?.signal)) {
              received += chunk.byteLength;
              if (received > MEMORY_DOWNLOAD_LIMIT)
                throw new Error("This file is too large for this browser. Open it in Telegram instead.");
              parts.push(chunk);
            }
            blob = new Blob(parts);
          } else {
            blob = await bridge.current.preview(item, openingProgress, controller?.signal);
          }
        }
      }
      if (!blob) throw new Error("This catalog entry has no available local file or Telegram message. Reselect the file or scan its Telegram channel.");
      if (controller?.signal.aborted) throw new DOMException("Opening canceled.", "AbortError");
      if (saveOffline) {
        await saveOfflineMedia(item.id, blob);
        setOfflineIds((ids) => ids.includes(item.id) ? ids : [...ids, item.id]);
        setPdfOpening(null);
        setNotice("Offline PDF copy saved. You can open it again without internet; clearing app storage may remove it.");
        return;
      }
      if (!record) mediaMemory.current.put(item.id, blob);
      if (download) {
        if (saveHandle) {
          const savedFile = await saveMediaToDisk(item.name, blob.stream(), saveHandle);
          let opened = false;
          if (item.remote && mediaTab && (item.kind === "pdf" || item.kind === "image")) {
            try {
              mediaTab.show(savedFile, item.kind, item.name);
              opened = true;
            } catch {
              mediaTab.close();
              mediaTab = null;
            }
          } else if (item.remote && item.kind === "video") {
            setViewer({ id: item.id, blob: savedFile });
            opened = true;
          }
          if (item.remote) {
            setPendingDownload({
              blob: savedFile,
              filename: item.name,
              forLovableChat,
              item,
              opened,
              saved: true,
            });
          }
          if (!item.remote) {
            setNotice(forLovableChat
              ? "PDF saved. Attach it in Lovable Chat using Attach files."
              : "Saved to your chosen folder. Keep this file for offline access.");
          }
        } else {
          let opened = false;
          if (deferredPdf) opened = showReadyPdf(item, blob, forceChooser);
          if (mediaTab && item.remote && (item.kind === "pdf" || item.kind === "image")) {
            try {
              mediaTab.show(blob, item.kind, item.name);
              opened = true;
            } catch {
              mediaTab.close();
              mediaTab = null;
            }
          } else if (item.remote && item.kind === "video") {
            setViewer({ id: item.id, blob });
            opened = true;
          }
          setPendingDownload({ blob, filename: item.name, forLovableChat, item, opened, saved: false });
        }
      } else if (deferredPdf) {
        showReadyPdf(item, blob, forceChooser);
      } else if (mediaTab && (item.kind === "pdf" || item.kind === "image")) {
        mediaTab.show(blob, item.kind, item.name);
        setNotice("Opened in a new tab.");
      } else setViewer({ id: item.id, blob });
    } catch (err) {
      mediaTab?.close();
      if (deferredPdf) setPdfOpening(null);
      if (controller?.signal.aborted) setNotice(`${download ? "Download" : "Opening"} canceled. Incomplete data was discarded.`);
      else if (!(err instanceof DOMException && err.name === "AbortError")) setError(message(err));
    } finally {
      if (controller && downloadControl.current === controller) downloadControl.current = null;
      if (controller) setDownloadActive(false);
      setBusy("");
    }
  }
  function showReadyPdf(item: StudyItem, blob: Blob, forceChooser = false): boolean {
    // Native browser PDF tools are intentional; never substitute the in-app reader.
    // If the async open is blocked, retain ready bytes for a fresh user gesture.
    let tab: ReturnType<typeof reserveMediaTab> | null = null;
    try {
      tab = reserveMediaTab(forceChooser);
      tab.show(blob, "pdf", item.name);
      setPdfOpening(isNativeApp() ? { id: item.id, percent: 100, ready: blob } : null);
      setNotice(isNativeApp() ? "Choose a PDF reader on your phone. If it does not open, tap Open PDF to retry." : "Opened in a new tab.");
      return true;
    } catch {
      tab?.close();
      setPdfOpening({ id: item.id, percent: 100, ready: blob });
      return false;
    }
  }
  function openReadyDownload() {
    const pending = pendingDownload;
    if (!pending) return;
    try {
      if (pending.item.kind === "pdf" || pending.item.kind === "image") {
        const tab = reserveMediaTab();
        tab.show(pending.blob, pending.item.kind, pending.filename);
      } else if (pending.item.kind === "video") {
        setViewer({ id: pending.item.id, blob: pending.blob });
      }
      setPendingDownload({ ...pending, opened: true });
    } catch (err) {
      setError(message(err));
    }
  }
  async function uploadQueue() {
    const client = bridge.current;
    if (!client || !connected) {
      setAuthOpen(true);
      return;
    }
    const items = current.current.items.filter(
      (item) =>
        (selected.length ? selected.includes(item.id) : Boolean(item.localId)) &&
        item.localId &&
        !item.remote,
    );
    if (!items.length) {
      setError("Select local files without a Telegram copy first.");
      return;
    }
    if (
      !window.confirm(
        `Upload ${items.length} files directly to Telegram? This uses internet data. Keep this tab and laptop awake.`,
      )
    )
      return;
    setUploading(true);
    cancelRef.current = false;
    pauseRef.current = false;
    setPaused(false);
    setError("");
    let wake: WakeLockSentinel | undefined;
    let completed = 0;
    let skipped = 0;
    try {
      try {
        wake = await navigator.wakeLock?.request("screen");
      } catch {
        /* browser may refuse; warning is always visible */
      }
      for (const item of items) {
        if (cancelRef.current) break;
        if (!canUpload(item.size)) {
          skipped++;
          continue;
        }
        const record = localFiles.find((entry) => entry.id === item.localId);
        if (!record) {
          skipped++;
          continue;
        }
        const file = await getPdfFile(
          record,
          localFolders.find((entry) => entry.id === record.rootId),
        );
        const start = performance.now();
        setTransfer({ name: item.name, fraction: 0, speed: 0, eta: 0 });
        const remote = await client.upload(file, destination, item.caption, {
          wait: async () => {
            while (pauseRef.current && !cancelRef.current)
              await new Promise((resolve) => setTimeout(resolve, 250));
            if (cancelRef.current)
              throw new Error(
                "Upload stopped. Completed files are retained; the current file will restart on retry.",
              );
          },
          progress: (fraction) => {
            const seconds = Math.max(1, (performance.now() - start) / 1000);
            const speed = (item.size * fraction) / seconds;
            setTransfer({
              name: item.name,
              fraction,
              speed,
              eta: speed ? (item.size * (1 - fraction)) / speed : 0,
            });
          },
        });
        if (remote) patchItem(item.id, { remote });
        await saveStudyCatalog(current.current);
        completed++;
      }
      setNotice(
        `${completed} files confirmed on Telegram; ${skipped} skipped. Verify your Telegram copies and keep a second backup before deleting originals.`,
      );
    } catch (err) {
      setError(message(err));
    } finally {
      await wake?.release().catch(() => undefined);
      setUploading(false);
      setPaused(false);
      pauseRef.current = false;
    }
  }
  async function forward(item: StudyItem) {
    if (!bridge.current || !connected) {
      setAuthOpen(true);
      return;
    }
    setBusy(`Saving ${item.name} to Telegram…`);
    setError("");
    try {
      const remote = await bridge.current.forward(item, destination);
      if (remote) {
        update({
          ...current.current,
          items: mergeItems(current.current.items, [
            { ...item, id: `tg:${remote.channel}:${remote.messageId}`, remote },
          ]),
        });
        setNotice("Telegram confirmed a separate copy in your selected destination.");
      }
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy("");
    }
  }
  function createFolder(event: React.FormEvent) {
    event.preventDefault();
    const name = folderName.trim();
    if (!name) return;
    if (
      catalog.folders.some(
        (entry) => entry.parentId === parent && entry.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      setError("A folder with that name already exists here.");
      return;
    }
    const id = crypto.randomUUID();
    update({
      ...current.current,
      folders: [...current.current.folders, {
        id,
        name,
        parentId: parent,
        createdAt: Date.now(),
        ...(currentPage === "/space" ? { inMySpace: true, color: folderColor } : {}),
      }],
    });
    setFolder(id);
    setNewFolder(false);
    setFolderName("");
    setFolderColor("navy");
  }
  function startMovingFolder(id: string) {
    const entry = catalog.folders.find((folderEntry) => folderEntry.id === id);
    if (!entry) return;
    setMoveItemIds([]);
    setMoveFolder(id);
    setMoveParent(entry.parentId);
    setMoveFolderError("");
  }
  function startMovingItems(ids: string[]) {
    const moving = current.current.items.filter((item) => ids.includes(item.id));
    if (!moving.length) return;
    setMoveFolder("");
    setMoveItemIds(moving.map((item) => item.id));
    setMoveParent(moving[0]?.folderId ?? "");
    setMoveFolderError("");
  }
  function saveFolderMove(event: React.FormEvent) {
    event.preventDefault();
    try {
      if (moveFolder) {
        update(moveStudyFolder(current.current, moveFolder, moveParent));
        setNotice("Folder moved. Its files and originals were not changed.");
      } else {
        update(moveStudyItems(current.current, moveItemIds, moveParent));
        setSelected((ids) => ids.filter((id) => !moveItemIds.includes(id)));
        setNotice(`${moveItemIds.length} ${moveItemIds.length === 1 ? "file" : "files"} moved. Original files were not changed.`);
      }
      setMoveFolder("");
      setMoveItemIds([]);
    } catch (err) {
      setMoveFolderError(message(err));
    }
  }
  function removeFolder(id: string) {
    if (
      !window.confirm(
        "Remove this virtual folder? Its items and subfolders will move to the parent. Original files stay unchanged.",
      )
    )
      return;
    const parentId = catalog.folders.find((entry) => entry.id === id)?.parentId ?? "";
    update({
      ...current.current,
      folders: current.current.folders
        .filter((entry) => entry.id !== id)
        .map((entry) => (entry.parentId === id ? { ...entry, parentId } : entry)),
      items: current.current.items.map((item) =>
        item.folderId === id ? { ...item, folderId: parentId } : item,
      ),
    });
    setFolder("all");
  }
  function folderPath(id: string): string {
    return studyFolderPath(catalog, id);
  }
  function folderBreadcrumbs(rootLabel: string, showRoot = false, folderCount?: number) {
    const trail = studyFolderTrail(catalog, folder);
    if (!trail.length && !showRoot) return null;
    return <nav aria-label="Folder breadcrumbs" className="mb-4 flex min-w-0 flex-wrap items-center gap-1 text-sm">
      {trail.length ? <Button variant="ghost" size="sm" onClick={() => setFolder("all")}>{rootLabel}</Button> : <span aria-current="page" className="px-2 py-1 font-medium">{rootLabel}</span>}
      {trail.map((entry, index) => <span key={entry.id} className="inline-flex min-w-0 items-center gap-1">
        <StudyGlyph name="right" className="size-3 shrink-0 text-muted-foreground" />
        {index === trail.length - 1
          ? <span aria-current="page" className="max-w-40 truncate px-2 py-1 font-medium">{entry.name}</span>
          : <Button variant="ghost" size="sm" className="max-w-40 truncate" onClick={() => setFolder(entry.id)}>{entry.name}</Button>}
      </span>)}
      {folderCount !== undefined && <span className="ml-1 rounded-full bg-secondary px-2 py-1 text-xs text-muted-foreground">{folderCount} {folderCount === 1 ? "folder" : "folders"}</span>}
    </nav>;
  }
  async function importCatalog(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const saved = await readCatalogFile(file);
      update(mergeCatalogs(current.current, saved));
      setNotice(
        "Catalog imported. Local file permissions and Telegram login must be restored separately.",
      );
    } catch {
      setError("That file is not a valid study catalog.");
    }
  }

  function renderEntry(item: StudyItem, asGrid = grid, orderedItems: StudyItem[] = filtered) {
    return (
                <StudyFileEntry
                  key={item.id}
                  item={item}
                  grid={asGrid}
                  selected={selected.includes(item.id)}
                  offline={offlineIds.includes(item.id)}
                  disabled={Boolean(busy) || uploading}
                  {...(pdfOpening?.id === item.id ? {
                    openingPercent: pdfOpening.percent,
                    ...(downloadActive && !pdfOpening.ready ? { onCancelOpening: () => downloadControl.current?.abort() } : {}),
                    ...(pdfOpening.ready ? { onOpenReady: () => {
                      if (pdfOpening.ready) showReadyPdf(item, pdfOpening.ready);
                    } } : {}),
                  } : {})}
                  inMySpace={isInMySpace(item)}
                  draggable={sort === "custom" && !uploading}
                  canUp={sort === "custom" && orderedItems[0]?.id !== item.id}
                  canDown={sort === "custom" && orderedItems.at(-1)?.id !== item.id}
                  onSelect={() =>
                    setSelected(
                      selected.includes(item.id)
                        ? selected.filter((id) => id !== item.id)
                        : [...selected, item.id],
                    )
                  }
                  onOpen={() => void openItem(item)}
                  {...(ready && isNativeApp() && item.kind === "pdf" ? { onOpenWith: () => void openItem(item, false, false, false, false, true) } : {})}
                  onPreview={() => void openItem(item, false, false, true)}
                  onDownload={() => void openItem(item, true)}
                  onOffline={() => {
                    if (!offlineIds.includes(item.id)) {
                      void openItem(item, false, false, false, true);
                      return;
                    }
                    void removeOfflineMedia(item.id).then(() => {
                      setOfflineIds((ids) => ids.filter((id) => id !== item.id));
                      setNotice("Offline copy removed. Your catalog and original file are unchanged.");
                    }).catch(() => setError("Could not remove this offline copy."));
                  }}
                  onPrepareForLovable={() => void openItem(item, true, true)}
                  onOrganize={() => setEditItem(item.id)}
                  {...(currentPage === "/space" ? { onMoveTo: () => startMovingItems([item.id]) } : {})}
                  onToggleMySpace={() => toggleMySpace(item.id)}
                  onStar={() => toggleBookmark(item.id)}
                  onMove={(direction) =>
                    update({
                      ...current.current,
                      items: reorderItem(
                        current.current.items,
                        item.id,
                        direction,
                        orderedItems.map((entry) => entry.id),
                      ),
                    })
                  }
                  onRemove={() => {
                    if (
                      window.confirm(
                        "Remove this entry from the app? Original files and Telegram messages stay unchanged.",
                      )
                    ) {
                      mediaMemory.current.delete(item.id);
                      if (pdfOpening?.id === item.id) setPdfOpening(null);
                      update({
                        ...current.current,
                        items: current.current.items.filter((entry) => entry.id !== item.id),
                      });
                    }
                  }}
                  onCopy={() => {
                    const link = telegramMessageLink(item.remote);
                    if (!link) return;
                    void navigator.clipboard
                      .writeText(link)
                      .then(() => setNotice("Telegram link copied."))
                      .catch(() =>
                        setError("Could not copy the link. Allow clipboard access and try again."),
                      );
                  }}
                  onDrop={(id) => {
                    const a = current.current.items.findIndex((entry) => entry.id === id);
                    const b = current.current.items.findIndex((entry) => entry.id === item.id);
                    if (sort !== "custom" || uploading || a < 0 || b < 0 || !orderedItems.some((entry) => entry.id === id) || !orderedItems.some((entry) => entry.id === item.id)) return;
                    const next = [...current.current.items];
                    const moved = next.splice(a, 1)[0];
                    if (moved) {
                      next.splice(b, 0, moved);
                      update({ ...current.current, items: next });
                    }
                  }}
                />
    );
  }
  const localQueue = catalog.items.filter((item) => item.localId && !item.remote);
  const confirmedPdfUploads = catalog.items.filter(
    (item) => item.kind === "pdf" && item.localId && item.remote,
  );
  const queue = selected.length ? localQueue.filter((item) => selected.includes(item.id)) : localQueue;
  const queueSize = queue.reduce((sum, item) => sum + item.size, 0);
  const invalidQueue = queue.filter((item) => !canUpload(item.size)).length;
  const filterCount = [kind !== "all", sourceFilter !== "all", period !== "all", folder !== "all", Boolean(minMB || maxMB), Boolean(query), Boolean(tag)].filter(Boolean).length;
  const importActions = <><Button variant="outline" size="sm" onClick={() => void linkFolder()}><FolderInput />Link folder</Button><Button size="sm" onClick={() => filesInput.current?.click()}><Plus />Add files</Button></>;
  const telegramStatus = telegramConnectionState({ connected, online, reconnecting: reconnectStatus === "reconnecting", rejected: loginRejected });
  const connectionLabel = telegramStatus.label
    ? telegramStatus.label
    : deviceSession
        ? "Reconnect Telegram"
        : vault
          ? "Unlock Telegram"
          : "Connect Telegram";
  const connectionControl = <Button variant={connected ? "secondary" : "outline"} size="sm" aria-label={connectionLabel} title={connectionLabel} className="connection-button" disabled={reconnectStatus === "reconnecting"} onClick={() => { setAuthOpen(true); if (deviceSession && !connected) setReconnectNonce((nonce) => nonce + 1); }}><StudyGlyph name="share" /><span className="hidden sm:inline">{connectionLabel}</span></Button>;
  const filters = <div className="workspace-filters" aria-label="Quick library filters">
    <FilterControl icon="people" label={selectedChannel?.name ?? (sourceFilter === "local" ? "Local files" : "Source")}>
      <label className="text-xs font-medium">Channel<select aria-label="Quick channel filter" className={`${field} mt-2`} value={selectedChannel?.id ?? sourceFilter} onChange={(event) => { void navigate({ to: ".", search: (prev) => ({ ...prev, folder: "all", source: event.target.value, page: 1 }) }); }}><option value="all">All sources · {catalog.items.length}</option>{channelOptions.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} · {entry.count}</option>)}<option value="local">Local files</option>{sourceFilter !== "all" && sourceFilter !== "local" && !selectedChannel && <option value={sourceFilter}>{sourceFilter}</option>}</select></label>
    </FilterControl>
    <FilterControl icon="file" label={kind === "all" ? "Type" : labels[kind as keyof typeof labels]}><label className="text-xs font-medium">Media type<select aria-label="Quick media filter" className={`${field} mt-2`} value={kind} onChange={(event) => setKind(event.target.value)}><option value="all">All media</option>{Object.entries(labels).map(([value,label]) => <option key={value} value={value}>{label}</option>)}</select></label></FilterControl>
    <FilterControl calendar icon="history" label={period === "all" ? "Date" : period === "custom" ? after && after === before ? `On ${after}` : "Custom dates" : period === "month" ? "This month" : `Last ${period} days`}>
      <StudyDateFilter period={period} after={after} before={before} onBounds={setDateBounds} onPeriod={(value) => { void navigate({ to: ".", search: (prev) => ({ ...prev, range: value, after, before, page: 1 }) }); }} />
    </FilterControl>
    <FilterControl icon="tray" label={folder === "all" ? "Folder" : title}><label className="text-xs font-medium">Folder<select aria-label="Library folder filter" className={`${field} mt-2`} value={folder} onChange={(event) => setFolder(event.target.value)}><option value="all">All folders</option><option value="starred">Starred</option><option value="">Unfiled</option>{catalog.folders.map((entry) => <option key={entry.id} value={entry.id}>{folderPath(entry.id)}</option>)}</select></label></FilterControl>
    <FilterControl icon="filter" label={tag || "Tag"}><label className="text-xs font-medium">Tag<select aria-label="Library tag filter" className={`${field} mt-2`} value={tag} onChange={(event) => setTag(event.target.value)}><option value="">All tags</option>{tagOptions.map((entry) => <option key={entry} value={entry}>{entry}</option>)}</select></label></FilterControl>
    <FilterControl icon="storage" label={minMB || maxMB ? "Size filtered" : "Size"}><label className="block text-xs">Min size (MB)<input aria-label="Quick min size" type="number" min="0" className={`${field} mt-1`} value={minMB} onChange={(event) => setMinMB(event.target.value)} /></label><label className="block text-xs">Max size (MB)<input aria-label="Quick max size" type="number" min="0" className={`${field} mt-1`} value={maxMB} onChange={(event) => setMaxMB(event.target.value)} /></label></FilterControl>
    {filterCount > 0 && <Button variant="ghost" size="sm" onClick={resetFilters} aria-label="Clear library filters"><StudyGlyph name="close" />Clear {filterCount}</Button>}
  </div>;
  const library = <>
    {folderBreadcrumbs("My Library")}
    <PageHeading icon="books" title={folder === "all" && sourceFilter === "all" ? "My Library" : title} subtitle={`${filtered.length} items · ${catalog.folders.length} folders · ${formatBytes(filtered.reduce((sum,item) => sum + item.size, 0))} indexed`}>
      {catalog.folders.some((entry) => entry.id === folder) && <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Folder options" title="Folder options"><StudyGlyph name="dots" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => { setRenameFolder(folder); setRenameName(catalog.folders.find((entry) => entry.id === folder)?.name ?? ""); setRenameError(""); }}>Rename folder</DropdownMenuItem><DropdownMenuItem onSelect={() => startMovingFolder(folder)}>Move folder…</DropdownMenuItem><DropdownMenuItem onSelect={() => removeFolder(folder)}><Trash2 />Remove folder</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}
      <Button variant="outline" size="sm" onClick={() => { setParent(catalog.folders.some((entry) => entry.id === folder) ? folder : ""); setNewFolder(true); }}><FolderPlus />New folder</Button>{importActions}
    </PageHeading>
    <StudyQuickFilters activeCount={quickLibraryFilterCount({ source: sourceFilter, kind, range: period, folder, tag, minMB, maxMB })}>{filters}</StudyQuickFilters>
          {catalog.folders.length > 0 && (
            <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {catalog.folders
                .filter(
                  (entry) =>
                    entry.parentId === (folder === "all" || folder === "starred" ? "" : folder),
                )
                .map((entry) => (
                  <Button
                    key={entry.id}
                    variant="outline"
                    className="h-auto min-w-0 flex-col items-start gap-2 rounded-lg p-3"
                    onClick={() => setFolder(entry.id)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      const id = event.dataTransfer.getData("text/plain");
                      patchItem(id, { folderId: entry.id });
                    }}
                  >
                    <span
                      className="grid w-full grid-cols-3 gap-1 rounded-md bg-muted p-2"
                      aria-hidden="true"
                    >
                      {[0, 1, 2].map((index) => {
                        const preview = catalog.items.filter((item) => item.folderId === entry.id)[
                          index
                        ];
                        return (
                          <span
                            key={index}
                            className="flex aspect-square items-center justify-center rounded-sm bg-background text-muted-foreground"
                          >
                            {preview ? (
                              <LovableIcon name="file" />
                            ) : (
                              <Folder className="size-4 opacity-30" />
                            )}
                          </span>
                        );
                      })}
                    </span>
                    <span className="max-w-full truncate">{entry.name}</span>
                    <span className="text-xs font-normal text-muted-foreground">
                      {catalog.items.filter((item) => item.folderId === entry.id).length} files
                    </span>
                  </Button>
                ))}
            </div>
          )}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  {kind === "all" ? "All files" : labels[kind as keyof typeof labels]}{" "}
                  <span className="text-muted-foreground">{filtered.length}</span>
                  <StudyGlyph name="down" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {["all", "pdf", "image", "video", "document"].map((type) => (
                  <DropdownMenuItem key={type} onSelect={() => setKind(type)}>
                    {kind === type && <Check className="size-4" />}
                    {type === "all" ? "All files" : labels[type as keyof typeof labels]}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="flex items-center gap-1">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" aria-label="Sort library">
                    <ArrowDown />
                    {{ custom: "My order", name: "Name", newest: "Updated", largest: "Size" }[sort]}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {[
                    { value: "custom", label: "My order" },
                    { value: "newest", label: "Updated" },
                    { value: "name", label: "Name" },
                    { value: "largest", label: "Size" },
                  ].map((option) => (
                    <DropdownMenuItem key={option.value} onSelect={() => setSort(option.value)}>
                      {sort === option.value && <Check className="size-4" />}
                      {option.label}
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Filters"
                title="Filters"
                aria-pressed={advanced}
                onClick={() => setAdvanced(!advanced)}
              >
                <LovableIcon name="filter" />
              </Button>
              <div className="flex border-l border-border pl-1" role="group" aria-label="File view">
                <Button
                  variant={grid ? "secondary" : "ghost"}
                  size="icon"
                  aria-label="Grid view"
                  title="Grid view"
                  aria-pressed={grid}
                  onClick={() => setGrid(true)}
                >
                  <LayoutGrid />
                </Button>
                <Button
                  variant={!grid ? "secondary" : "ghost"}
                  size="icon"
                  aria-label="List view"
                  title="List view"
                  aria-pressed={!grid}
                  onClick={() => setGrid(false)}
                >
                  <List />
                </Button>
              </div>
            </div>
          </div>
          <div className="mb-5">
            <div className="relative mx-auto max-w-2xl sm:mx-0">
              <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
              <input
                className={`${field} pl-9 pr-10`}
                ref={librarySearch}
                aria-label="Search library"
                placeholder="Search files"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
              {query && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute top-0.5 right-0.5 size-8"
                  aria-label="Clear search"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => { setQuery(""); librarySearch.current?.focus(); }}
                >
                  <StudyGlyph name="close" />
                </Button>
              )}
            </div>
          </div>
          {advanced && (
            <div className="mb-4 grid grid-cols-2 gap-3 border-b border-border pb-4 sm:grid-cols-4">
              <label className="text-xs font-semibold">Source channel
                <select aria-label="Filter source channel" className={`${field} mt-1`} value={selectedChannel?.id ?? sourceFilter} onChange={(event) => setSourceFilter(event.target.value)}>
                  <option value="all">All sources</option>
                  <option value="local">Local files</option>
                  {channelOptions.map((entry) => <option key={entry.id} value={entry.id}>{entry.name}</option>)}
                  {sourceFilter !== "all" && sourceFilter !== "local" && !selectedChannel && <option value={sourceFilter}>{sourceFilter}</option>}
                </select>
              </label>
              {[
                { label: "Min size (MB)", value: minMB, set: setMinMB, type: "number" },
                { label: "Max size (MB)", value: maxMB, set: setMaxMB, type: "number" },
                { label: "From date", value: after, set: setAfter, type: "date" },
                { label: "To date", value: before, set: setBefore, type: "date" },
              ].map((entry) => (
                <label key={entry.label} className="text-xs font-semibold">
                  {entry.label}
                  <input
                    aria-label={entry.label}
                    className={`${field} mt-1`}
                    type={entry.type}
                    min={entry.type === "number" ? "0" : undefined}
                    value={entry.value}
                    onChange={(event) => entry.set(event.target.value)}
                  />
                </label>
              ))}
              <Button
                variant="ghost"
                size="sm"
                onClick={resetFilters}
              >
                Reset filters
              </Button>
            </div>
          )}
          {selected.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-3 bg-secondary p-3">
              <span className="text-xs font-semibold">{selected.length} selected</span>
              <select
                aria-label="Move selected to folder"
                className={`${field} max-w-52`}
                value=""
                onChange={(event) => {
                  if (!event.target.value) return;
                  const folderId = event.target.value === "unfiled" ? "" : event.target.value;
                  update({
                    ...current.current,
                    items: current.current.items.map((item) =>
                      selected.includes(item.id) ? { ...item, folderId } : item,
                    ),
                  });
                  setSelected([]);
                }}
              >
                <option value="">Move to…</option>
                <option value="unfiled">Unfiled</option>
                {catalog.folders.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {folderPath(entry.id)}
                  </option>
                ))}
              </select>
              <Button variant="outline" size="sm" onClick={addSelectionToMySpace}><FolderPlus />Add to My Space</Button>
              <span className="flex items-center gap-2"><input aria-label="Tag for selected files" className={`${field} max-w-40`} placeholder="Tag" value={bulkTag} maxLength={40} onChange={(event) => setBulkTag(event.target.value)} /><Button variant="outline" size="sm" disabled={!bulkTag.trim()} onClick={() => tagSelected(selected)}>Add tag</Button></span>
              <Button variant="ghost" size="sm" onClick={() => setSelected([])}>
                Clear selection
              </Button>
            </div>
          )}
          <div className="mb-2 flex items-center justify-between border-b border-border pb-3 text-xs text-muted-foreground">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                aria-label="Select visible items"
                checked={visible.length > 0 && visible.every((item) => selected.includes(item.id))}
                onChange={(event) =>
                  setSelected(
                    event.target.checked
                      ? [...new Set([...selected, ...visible.map((item) => item.id)])]
                      : selected.filter((id) => !visible.some((item) => item.id === id)),
                  )
                }
              />
              {filtered.length} results
            </label>
            <span>
              Page {activePage} of {pages}
            </span>
          </div>
          {!ready ? (
            <div className="py-16 text-center text-muted-foreground">Loading library…</div>
          ) : !visible.length ? (
            <div className="flex min-h-[40dvh] flex-col items-center justify-center gap-4 py-12 text-center">
              <LovableIcon name="file" className="size-10 opacity-60" />
              <h2 className="text-xl font-medium">
                {catalog.items.length ? "No matching files" : "No files yet"}
              </h2>
              <p className="max-w-sm text-sm text-muted-foreground">
                {catalog.items.length
                  ? "Try another search or filter."
                  : "Add study files or group them into collections."}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                <Button
                  variant="ghost"
                  onClick={() => {
                    setParent("");
                    setNewFolder(true);
                  }}
                >
                  Create collection
                </Button>
                <Button
                  variant="outline"
                  className="rounded-full"
                  onClick={() => filesInput.current?.click()}
                >
                  <LovableIcon name="upload" />
                  Add files
                </Button>
              </div>
            </div>
          ) : (
            <div
              className={
                grid ? "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 xl:grid-cols-4" : "min-w-0"
              }
            >
              {visible.map((item) => renderEntry(item))}
            </div>
          )}
          {pages > 1 && (
            <div className="mt-4 flex items-center justify-end gap-3">
              <Button
                variant="outline"
                size="sm"
                disabled={activePage === 1}
                onClick={() => setPage(activePage - 1)}
              >
                Previous
              </Button>
              <span className="text-xs">
                {activePage} / {pages}
              </span>
              <Button
                variant="outline"
                size="sm"
                disabled={activePage === pages}
                onClick={() => setPage(activePage + 1)}
              >
                Next
              </Button>
            </div>
          )}
  </>;
  const space = <>
    <PageHeading icon="storage" title="My Space" subtitle={`${spaceCatalogItems.length} files · ${spaceFolderIds.size} folders`}>
      {catalog.folders.some((entry) => entry.id === folder) && <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="My Space folder options" title="Folder options"><StudyGlyph name="dots" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => { setRenameFolder(folder); setRenameName(catalog.folders.find((entry) => entry.id === folder)?.name ?? ""); setRenameError(""); }}>Rename folder</DropdownMenuItem><DropdownMenuItem onSelect={() => startMovingFolder(folder)}>Move folder…</DropdownMenuItem><DropdownMenuItem onSelect={() => removeFolder(folder)}><Trash2 />Remove folder</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}
      <Button variant="outline" size="sm" onClick={() => { setParent(spaceParentId); setNewFolder(true); }}><FolderPlus />New folder</Button><Button size="sm" onClick={() => filesInput.current?.click()}><Plus />Add files</Button><Button variant="outline" size="sm" onClick={() => { setSpacePickerSelected([]); setSpacePickerQuery(""); setSpacePickerOpen(true); }}><Plus />Add from My Library</Button>
    </PageHeading>
    <StudyQuickFilters activeCount={(query ? 1 : 0) + (sort !== "custom" ? 1 : 0)} panelId="my-space-filter-panel" label="Search & filters" sectionLabel="My Space search controls" regionLabel="My Space search and sort" storageKey="study-space-filters-expanded">
    <div className="mb-1 flex flex-wrap items-end gap-3 border-b border-border pb-4">
      <div className="relative min-w-48 max-w-2xl flex-1">
        <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
        <input ref={spaceSearch} aria-label="Search My Space" className={`${field} pl-9 pr-10`} placeholder="Search folders and study items" value={query} onChange={(event) => setQuery(event.target.value)} />
        {query && (
          <Button variant="ghost" size="icon" className="absolute top-0.5 right-0.5 size-8" aria-label="Clear My Space search" onMouseDown={(event) => event.preventDefault()} onClick={() => { setQuery(""); spaceSearch.current?.focus(); }}>
            <StudyGlyph name="close" />
          </Button>
        )}
      </div>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" size="sm" aria-label="Sort My Space"><ArrowDown />{{ custom: "My order", name: "Name", newest: "Updated", largest: "Size" }[sort]}</Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">{[
          { value: "custom", label: "My order" },
          { value: "newest", label: "Updated" },
          { value: "name", label: "Name" },
          { value: "largest", label: "Size" },
        ].map((option) => <DropdownMenuItem key={option.value} onSelect={() => setSort(option.value)}>{sort === option.value && <Check className="size-4" />}{option.label}</DropdownMenuItem>)}</DropdownMenuContent>
      </DropdownMenu>
      <div className="flex border-l border-border pl-1" role="group" aria-label="My Space view">
        <Button variant={grid ? "secondary" : "ghost"} size="icon" aria-label="My Space grid view" aria-pressed={grid} onClick={() => setGrid(true)}><LayoutGrid /></Button>
        <Button variant={!grid ? "secondary" : "ghost"} size="icon" aria-label="My Space list view" aria-pressed={!grid} onClick={() => setGrid(false)}><List /></Button>
      </div>
    </div>
    </StudyQuickFilters>
    {folderBreadcrumbs("My Space", true, spaceFolderCountForBreadcrumb)}
    {spaceTagOptions.length > 0 && <div className="mb-5 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="My Space tags">
      <Button size="sm" variant={tag ? "outline" : "secondary"} className="shrink-0 rounded-full" aria-pressed={!tag} onClick={() => setTag("")}>All</Button>
      {spaceTagOptions.map((entry) => <Button key={entry} size="sm" variant={tag === entry ? "secondary" : "outline"} className="shrink-0 rounded-full" aria-pressed={tag === entry} onClick={() => setTag(tag === entry ? "" : entry)}>{entry}</Button>)}
    </div>}
    {spaceFolders.length > 0 && <section className="mb-7" aria-label="My Space folders">
      <div className="section-heading"><h2>Folders ({spaceFolders.length})</h2><span>in this location</span></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {spaceFolders.map((entry) => {
          const childFolders = catalog.folders.filter((child) => child.parentId === entry.id && spaceFolderIds.has(child.id)).length;
          const itemCount = spaceCatalogItems.filter((item) => item.folderId === entry.id).length;
          return <article key={entry.id} className="my-space-folder-card flex min-w-0 items-center gap-1 rounded-lg border border-border bg-card p-2">
            <Button variant="ghost" aria-label={`Open folder ${entry.name}`} className="h-auto min-w-0 flex-1 justify-start gap-3 whitespace-normal p-2 text-left hover:bg-transparent" onClick={() => setFolder(entry.id)}>
              <span className="my-space-folder-icon grid size-11 shrink-0 place-items-center rounded-lg" data-folder-color={entry.color ?? "navy"}><Folder className="size-5" /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{entry.name}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{entry.createdAt !== undefined && `${new Date(entry.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · `}{childFolders} {childFolders === 1 ? "folder" : "folders"}</span></span>
              <span aria-label={`${itemCount} files`} className="shrink-0 rounded-full border border-border px-2.5 py-1 text-xs tabular-nums text-muted-foreground">{itemCount}</span>
            </Button>
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-9 shrink-0" aria-label={`Folder actions for ${entry.name}`} title="Folder actions"><StudyGlyph name="dots" className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => { setRenameFolder(entry.id); setRenameName(entry.name); setRenameError(""); }}>Rename folder</DropdownMenuItem><DropdownMenuItem onSelect={() => startMovingFolder(entry.id)}><FolderInput />Move to…</DropdownMenuItem><DropdownMenuItem onSelect={() => { setParent(entry.id); setNewFolder(true); }}><FolderPlus />New subfolder</DropdownMenuItem><DropdownMenuItem onSelect={() => removeFolder(entry.id)}><Trash2 />Remove folder</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
          </article>;
        })}
      </div>
    </section>}
    {spaceRootOnly ? (!ready ? <div className="py-16 text-center text-muted-foreground">Loading your space…</div> : !spaceFolders.length ? <div className="flex min-h-[30dvh] flex-col items-center justify-center gap-3 py-12 text-center"><LovableIcon name="books" className="size-10 opacity-60" /><h2 className="text-xl font-medium">Your My Space is empty</h2><p className="max-w-sm text-sm text-muted-foreground">Files you add or tag appear here inside folders. A file without a folder goes into General. Your full library stays in My Library.</p><div className="flex flex-wrap justify-center gap-2"><Button variant="outline" size="sm" onClick={() => { setSpacePickerSelected([]); setSpacePickerQuery(""); setSpacePickerOpen(true); }}><Plus />Add from My Library</Button><Button size="sm" onClick={() => filesInput.current?.click()}><Plus />Import new files</Button><Button variant="ghost" size="sm" onClick={() => { setParent(""); setNewFolder(true); }}><FolderPlus />New folder</Button></div></div> : null) : <>
    <div className="section-heading"><h2>{tag ? `Tagged ${tag}` : query.trim() ? "Search results" : folder === "all" ? "Files" : folder === "starred" ? "Starred files" : "Files in this folder"} ({spaceItems.length})</h2><span>in this location</span></div>
    {selectedSpaceItems.length > 0 && <div className="mb-4 flex flex-wrap items-center gap-3 bg-secondary p-3">
      <span className="text-xs font-semibold">{selectedSpaceItems.length} selected</span>
      <Button variant="outline" size="sm" onClick={() => startMovingItems(selectedSpaceItems)}><FolderInput />Move to…</Button>
      <span className="flex items-center gap-2"><input aria-label="Tag for selected files" className={`${field} max-w-40`} placeholder="Tag" value={bulkTag} maxLength={40} onChange={(event) => setBulkTag(event.target.value)} /><Button variant="outline" size="sm" disabled={!bulkTag.trim()} onClick={() => tagSelected(selectedSpaceItems)}>Add tag</Button></span>
      <Button variant="ghost" size="sm" onClick={() => setSelected([])}>Clear selection</Button>
    </div>}
    <div className="mb-3 flex items-center justify-between border-b border-border pb-3 text-xs text-muted-foreground">
      <label className="flex items-center gap-2"><input type="checkbox" aria-label="Select visible My Space items" checked={spaceVisible.length > 0 && spaceVisible.every((item) => selected.includes(item.id))} onChange={(event) => setSelected(event.target.checked ? [...new Set([...selected, ...spaceVisible.map((item) => item.id)])] : selected.filter((id) => !spaceVisible.some((item) => item.id === id)))} />{spaceItems.length} items</label>
      <span>Page {spaceActivePage} of {spacePages}</span>
    </div>
    {!ready ? <div className="py-16 text-center text-muted-foreground">Loading your space…</div> : !spaceVisible.length ? <div className="flex min-h-[30dvh] flex-col items-center justify-center gap-3 py-12 text-center"><LovableIcon name="books" className="size-10 opacity-60" /><h2 className="text-xl font-medium">{spaceCatalogItems.length ? spaceItems.length ? "No matching study items" : "No files in this folder" : "Your My Space is empty"}</h2><p className="max-w-sm text-sm text-muted-foreground">{spaceCatalogItems.length ? "Try a different search or open another folder." : "Files you add or tag appear here. Your full library stays in My Library."}</p><div className="flex flex-wrap justify-center gap-2"><Button variant="outline" size="sm" onClick={() => { setSpacePickerSelected([]); setSpacePickerQuery(""); setSpacePickerOpen(true); }}><Plus />Add from My Library</Button><Button size="sm" onClick={() => filesInput.current?.click()}><Plus />Import new files</Button><Button variant="ghost" size="sm" onClick={() => { setParent(catalog.folders.some((entry) => entry.id === folder) ? folder : ""); setNewFolder(true); }}><FolderPlus />New folder</Button></div></div> : <div className={grid ? "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 xl:grid-cols-4" : "min-w-0"}>
      {spaceVisible.map((item) => <div key={item.id} className="min-w-0">{renderEntry(item, grid, spaceItems)}{parseStudyTags(item.tags).length > 0 && <div aria-label={`Tags for ${item.name}`} className="mt-1 flex flex-wrap gap-1">{parseStudyTags(item.tags).map((itemTag) => <Button key={itemTag} variant="secondary" size="sm" className="h-6 px-2 text-[11px]" onClick={() => setTag(itemTag)}>{itemTag}</Button>)}</div>}</div>)}
    </div>}
    {spacePages > 1 && <div className="mt-4 flex items-center justify-end gap-3"><Button variant="outline" size="sm" disabled={spaceActivePage === 1} onClick={() => setPage(spaceActivePage - 1)}>Previous</Button><span className="text-xs">{spaceActivePage} / {spacePages}</span><Button variant="outline" size="sm" disabled={spaceActivePage === spacePages} onClick={() => setPage(spaceActivePage + 1)}>Next</Button></div>}
    </>}
  </>;
  const channels = <>
    <PageHeading icon="people" title="Channels" subtitle="Your Telegram sources, all in one place."><Button variant="outline" size="sm" onClick={() => setAuthOpen(true)}><StudyGlyph name="telegram" />{connected ? "Manage connection" : "Connect Telegram"}</Button></PageHeading>
    <div className="workspace-stats"><div><span>Added channels</span><strong>{catalog.channels.length}</strong></div><div><span>Indexed media</span><strong>{catalog.items.filter((item) => item.remote).length}</strong></div><div><span>Connection</span><strong className="text-base">{telegramStatus.label || (vault ? "Saved · locked" : "Not connected")}</strong></div></div>
    {channelOptions.length > 0 && <section className="mb-8"><div className="section-heading"><h2>My sources</h2><span>{channelOptions.length} sources</span></div><div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{channelOptions.map((entry) => <article className="channel-tile" key={entry.id}><div className="channel-avatar"><LovableIcon name="people" className="size-6" /></div><div className="min-w-0"><h3 className="truncate text-sm font-semibold" title={entry.name}>{entry.name}</h3><p className="mt-1 text-xs text-muted-foreground">{entry.private ? "Private" : "Public"} · {entry.count} indexed files</p></div><div className="mt-3 flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => { setChannel(entry.id); setScanOffset(0); setScanDone(false); }}><Search />Select</Button><Button variant="ghost" size="sm" onClick={() => { void navigate({ to: "/", search: (prev) => ({ ...prev, source: entry.id, folder: "all", page: 1 }) }); }}>View files</Button><Button variant="ghost" size="icon" className="text-destructive" title={`Remove channel ${entry.name}`} aria-label={`Remove channel ${entry.name}`} disabled={Boolean(busy) || uploading || backupBusy} onClick={() => removeChannel(entry)}><Trash2 /></Button></div></article>)}</div></section>}
            <section className="channel-workbench border-t border-border pt-6">
              <h2 className="mb-3 text-base font-semibold">Telegram channels</h2>
              <form
                className="mb-3 flex gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  void searchChannels();
                }}
              >
                <input
                  className={field}
                  aria-label="Search Telegram channels"
                  placeholder="Channel name or @username"
                  value={channelQuery}
                  onChange={(event) => setChannelQuery(event.target.value)}
                />
                <Button
                  type="submit"
                  variant="outline"
                  disabled={channelSearching}
                  aria-label="Find Telegram channels"
                >
                  {channelSearching ? <LoaderCircle className="animate-spin" /> : <Search />}
                  <span className="hidden sm:inline">Search</span>
                </Button>
              </form>
              <div className="mb-3 flex flex-wrap gap-1" role="group" aria-label="Channel types">
                {[
                  { value: "all", label: "All" },
                  { value: "public", label: "Public" },
                  { value: "private", label: "Private" },
                  { value: "own", label: "My channels" },
                ].map((option) => (
                  <Button
                    key={option.value}
                    variant={channelScope === option.value ? "secondary" : "ghost"}
                    size="sm"
                    aria-pressed={channelScope === option.value}
                    onClick={() => setChannelScope(option.value)}
                  >
                    {option.label}
                  </Button>
                ))}
              </div>
              {!connected && (
                <p className="mb-3 text-xs text-muted-foreground">
                  Sign in to Telegram to search public channels and channels your account can
                  access.
                </p>
              )}
              {connected && (
                <p className="mb-3 text-xs text-muted-foreground">
                  Private channels appear only when your account already has access. My channels
                  includes channels you own or administer.
                </p>
              )}
              {channelResults.length > 0 && (
                <div className="mb-4 max-h-64 overflow-auto divide-y divide-border">
                  {channelMatches.length === 0 && (
                    <p className="py-3 text-sm text-muted-foreground">No matching channels</p>
                  )}
                  {channelMatches.map((source) => (
                    <div key={source.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium">{source.name}</p>
                        <p className="truncate text-xs text-muted-foreground">
                          {source.private ? "Private" : `@${source.username}`}
                          {source.owned ? " · Your channel" : ""}
                        </p>
                      </div>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => addChannel(source)}
                        aria-label={`Add ${source.name}`}
                      >
                        {catalog.channels.some((entry) => entry.id === source.id) ? (
                          <Check />
                        ) : (
                          <Plus />
                        )}
                        {catalog.channels.some((entry) => entry.id === source.id)
                          ? "Select"
                          : "Add"}
                      </Button>
                    </div>
                  ))}
                </div>
              )}
              {catalog.channels.length > 0 && (
                <div className="mb-4">
                  <label className="text-xs font-medium">
                    Added channels
                    <select
                      aria-label="Added Telegram channels"
                      className={`${field} mt-1`}
                      value={catalog.channels.some((entry) => entry.id === channel) ? channel : ""}
                      onChange={(event) => {
                        setChannel(event.target.value);
                        setScanOffset(0);
                        setScanDone(false);
                      }}
                    >
                      <option value="">Choose a channel</option>
                      {catalog.channels.map((source) => (
                        <option key={source.id} value={source.id}>
                          {source.name}
                          {source.private ? " · Private" : " · Public"}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              )}
              <fieldset disabled={Boolean(busy)} className="mb-4 grid min-w-0 grid-cols-2 gap-3 border-b border-border pb-4 sm:grid-cols-4">
                <legend className="mb-2 text-sm font-medium">Sync filters</legend>
                <label className="text-xs font-medium">Period
                  <select aria-label="Sync period" className={`${field} mt-1`} value={syncPeriod} onChange={(event) => {
                    setSyncPeriod(event.target.value);
                    const days = Number(event.target.value);
                    const today = new Date();
                    const dateString = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
                    if (event.target.value === "custom") return;
                    setSyncBefore(days ? dateString(today) : "");
                    today.setDate(today.getDate() - days + 1);
                    setSyncAfter(days ? dateString(today) : "");
                  }}>
                    <option value="all">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="90">Last 90 days</option><option value="custom">Custom dates</option>
                  </select>
                </label>
                <label className="text-xs font-medium">Media type
                  <select aria-label="Sync media type" className={`${field} mt-1`} value={syncKind} onChange={(event) => setSyncKind(event.target.value)}>
                    <option value="all">All media</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                  </select>
                </label>
                <label className="text-xs font-medium">From date<input aria-label="Sync from date" type="date" className={`${field} mt-1`} value={syncAfter} onChange={(event) => { setSyncAfter(event.target.value); setSyncPeriod("custom"); }} /></label>
                <label className="text-xs font-medium">To date<input aria-label="Sync to date" type="date" className={`${field} mt-1`} value={syncBefore} onChange={(event) => { setSyncBefore(event.target.value); setSyncPeriod("custom"); }} /></label>
                <label className="col-span-2 text-xs font-medium">Filename or caption<input aria-label="Sync keyword" className={`${field} mt-1`} placeholder="Botany, Zoology, short notes…" value={syncQuery} onChange={(event) => setSyncQuery(event.target.value)} /></label>
              </fieldset>
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <StudyGlyph name="telegram" className="absolute top-3 left-3 size-4 text-muted-foreground" />
                  <input
                    aria-label="Telegram channel link"
                    className={`${field} pl-9`}
                    placeholder="Public channel link or selected channel"
                    value={channel}
                    onChange={(event) => {
                      setChannel(event.target.value);
                      setScanOffset(0);
                      setScanDone(false);
                    }}
                    disabled={Boolean(busy)}
                  />
                </div>
                <Button
                  variant="secondary"
                  disabled={Boolean(busy) || !channel.trim() || scanDone}
                  onClick={() => void scan(false)}
                >
                  <Search />
                  {scanOffset ? "Scan next 200" : "Scan channel"}
                </Button>
                <Button
                  variant="outline"
                  disabled={Boolean(busy) || !channel.trim() || scanDone}
                  onClick={() => void scan(true)}
                >
                  <Search />
                  Scan all remaining
                </Button>
                {scanControl.current && (
                  <Button variant="outline" onClick={() => scanControl.current?.abort()}>
                    Stop scan
                  </Button>
                )}
              </div>
            </section>
  </>;
  const upload = <>
    <PageHeading icon="upload" title="Telegram Upload" subtitle="From your device to your Telegram."><Button variant="outline" size="sm" onClick={manageChannels}><LovableIcon name="people" />Manage channels</Button></PageHeading>
    <section className="import-dropzone" aria-label="Local import" onDragOver={(event) => event.preventDefault()} onDrop={(event) => { event.preventDefault(); if (uploading || busy) return; void addDroppedFiles(Array.from(event.dataTransfer.files)); }}>
      <div className="import-icon"><LovableIcon name="upload" className="size-8" /></div><h2 className="mt-4 text-xl font-semibold">Add your study material</h2><p className="mt-2 text-sm text-muted-foreground">Drop files here, or choose them from your device.</p><div className="mt-5 flex flex-wrap justify-center gap-2">{importActions}</div>
      <label className="mx-auto mt-5 block max-w-xs text-left text-xs text-muted-foreground">Import into<select aria-label="Import destination folder" className={`${field} mt-1`} value={catalog.folders.some((entry) => entry.id === folder) ? folder : "all"} onChange={(event) => setFolder(event.target.value)}><option value="all">My Library · Unfiled</option>{catalog.folders.map((entry) => <option key={entry.id} value={entry.id}>{folderPath(entry.id)}</option>)}</select></label>
    </section>
    <div className="workspace-stats"><div><span>Ready to send</span><strong>{queue.length}</strong></div><div><span>Total size</span><strong>{formatBytes(queueSize)}</strong></div><div><span>Confirmed on Telegram</span><strong>{catalog.items.filter((item) => item.localId && item.remote).length}</strong></div></div>
    <section className="mb-7 border-y border-border py-5" aria-label="Confirmed PDF uploads">
      <div className="section-heading"><h2>Confirmed PDF uploads</h2><span>{confirmedPdfUploads.length}</span></div>
      {confirmedPdfUploads.length ? (
        <ul className="divide-y divide-border">
          {confirmedPdfUploads.map((item) => {
            const telegramLink = telegramMessageLink(item.remote);
            return (
              <li key={item.id} className="flex min-w-0 items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{item.name}</p>
                  <p className="text-xs text-muted-foreground">{formatBytes(item.size)}</p>
                </div>
                {telegramLink ? (
                  <Button asChild size="sm" variant="outline" className="shrink-0">
                    <TelegramMessageAnchor href={telegramLink} aria-label={`Open ${item.name} in Telegram`}>
                      <StudyGlyph name="telegram" />Open in Telegram
                    </TelegramMessageAnchor>
                  </Button>
                ) : (
                  <span className="shrink-0 text-xs text-muted-foreground">Telegram link unavailable</span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">Confirmed PDF uploads will appear here.</p>
      )}
    </section>
    <section className="mb-7 border-y border-border py-5"><div className="section-heading"><h2>Send to Telegram</h2><span>{telegramStatus.label || "Connection required"}</span></div>
                <div className="mt-3 flex flex-wrap items-center gap-3">
                  <label className="text-xs font-semibold">Telegram destination</label>
                  <select
                    aria-label="Telegram destination"
                    className={`${field} max-w-xs`}
                    value={destination}
                    onChange={(event) => setDestination(event.target.value)}
                    disabled={uploading}
                  >
                    {(destinations.length
                      ? destinations
                      : [{ id: "me", name: "Saved Messages" }]
                    ).map((entry) => (
                      <option key={entry.id} value={entry.id}>
                        {entry.name}
                      </option>
                    ))}
                  </select>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => {
                      void bridge.current
                        ?.destinations()
                        .then(setDestinations)
                        .catch((err) => setError(message(err)));
                    }}
                  >
                    Refresh
                  </Button>
                </div>

      {!connected && <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-muted-foreground">Connect your Telegram account to choose a destination.</p><Button variant="outline" size="sm" onClick={() => setAuthOpen(true)}><StudyGlyph name="telegram" />Connect Telegram</Button></div>}
    </section>
    <section aria-label="Upload queue"><div className="section-heading"><h2>Upload queue</h2><div className="flex gap-2"><Button size="sm" variant="ghost" onClick={() => setSelected(localQueue.map((item) => item.id))}>Select all</Button><Button size="sm" variant="ghost" onClick={() => setSelected([])}>Clear selection</Button></div></div>
      {invalidQueue > 0 && <p className="mb-3 text-sm text-destructive">{invalidQueue} empty or over-2-GB files will be skipped.</p>}
      {localQueue.length ? localQueue.map((item) => renderEntry(item, false)) : <div className="queue-empty"><LovableIcon name="tray" className="size-9 opacity-40" /><p>No local files waiting to send</p></div>}
    </section>
          <section className="mt-8 border-t border-border pt-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="text-base font-semibold">Direct Telegram upload</h2>
                <p className="mt-1 max-w-xl text-xs leading-5 text-muted-foreground">
                  2 GB per-file target · Keep this tab and laptop awake. Completed files are
                  remembered; an interrupted file restarts on retry.
                </p>
              </div>
      <Button
                disabled={Boolean(busy) || uploading || !localFiles.length}
                onClick={() => void uploadQueue()}
              >
                <Upload />
                {selected.length ? "Upload selected" : "Upload local files"}
              </Button>
            </div>
            {uploading && (
              <div className="mt-4">
                <p className="mb-2 break-words text-sm">{transfer.name}</p>
                <progress
                  aria-label="Upload progress"
                  value={transfer.fraction}
                  max={1}
                  className="h-2 w-full accent-primary"
                />
                <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
                  <span className="text-xs text-muted-foreground">
                    {Math.round(transfer.fraction * 100)}% · {formatBytes(transfer.speed)}/s · ~
                    {Math.ceil(transfer.eta / 60)} min
                  </span>
                  <div className="flex gap-2">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        pauseRef.current = !pauseRef.current;
                        setPaused(pauseRef.current);
                      }}
                    >
                      {paused ? <Play /> : <Pause />}
                      {paused ? "Resume" : "Pause"}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        cancelRef.current = true;
                        pauseRef.current = false;
                      }}
                    >
                      Stop
                    </Button>
                  </div>
                </div>
              </div>
            )}
          </section>
  </>;
  const settings = <>
    <PageHeading icon="settings" title="Settings" subtitle="Your connections, storage and library backup." />
    <section className="settings-section"><div className="settings-row">
      <div><h3>Refresh app</h3><p>Reload the app without clearing saved offline copies or saved logins. Active transfers and unsaved downloads must finish first.</p></div>
      <Button variant="outline" size="sm" disabled={!ready || Boolean(busy) || uploading || backupBusy || downloadActive || Boolean(pendingDownload && !pendingDownload.saved)} onClick={() => {
        setBusy("Refreshing app");
        void saveStudyCatalog(current.current).then(() => window.location.reload()).catch(() => {
          setBusy("");
          setError("Could not save the catalog before refreshing. Please try again.");
        });
      }}><LovableIcon name="history" />Refresh app</Button>
    </div></section>
    <section className="settings-section">
      <div className="settings-section-title"><LovableIcon name="key" className="size-5" /><h2>Telegram connection</h2></div>
      <div className="settings-row">
        <div><h3>Your Telegram account</h3><p>{telegramStatus.detail ? telegramStatus.detail : deviceSession ? "Saved on this device · reconnecting when the internet returns" : vault ? "Passphrase-protected login saved · unlock to reconnect" : "Not connected"}</p></div>
        <Button variant="outline" size="sm" disabled={reconnectStatus === "reconnecting"} onClick={() => setAuthOpen(true)}><StudyGlyph name="telegram" />{connected ? "Manage connection" : deviceSession ? "Reconnect" : vault ? "Unlock login" : "Connect account"}</Button>
      </div>
      <div className="settings-row">
        <div><h3>Login after refresh</h3><p>{deviceSession ? "This device reconnects automatically. The saved login works only in this browser profile and website." : vault ? "Saved in this browser; your passphrase is required after refresh." : "Stay connected on this device is the default when you sign in. A passphrase lock remains available."}</p></div>
        {deviceSession ? <Button variant="ghost" size="sm" onClick={() => { void saveDeviceSession(null).then(() => { setDeviceSession(null); setNotice("This device’s saved Telegram login was removed."); }).catch(() => setError("Could not remove the saved login from this device.")); }}>Forget device login</Button> : <Button variant="ghost" size="sm" onClick={() => setAuthOpen(true)}><LovableIcon name="lock" />{vault ? "Manage passphrase" : "Save with passphrase"}</Button>}
      </div>
    </section>
    <section className="settings-section">
      <div className="settings-section-title"><LovableIcon name="database" className="size-5" /><h2>Library & backup</h2></div>
      <div className="settings-row"><div><h3>Catalog backup</h3><p>{catalog.items.length} items · {catalog.folders.length} folders. Export and Telegram backups contain catalog details only—not file bytes, login details, or local folder permissions.</p></div><div className="flex flex-wrap gap-2"><Button variant="outline" size="sm" onClick={() => importInput.current?.click()}><Upload />Import</Button><Button variant="outline" size="sm" onClick={exportCatalog}><Download />Export</Button></div></div>
      <div className="settings-row">
        <div><h3>Telegram Saved Messages</h3><p>{backupState.lastAt ? `Last backup ${new Date(backupState.lastAt).toLocaleString()} · ${backupState.lastItems} items` : "No Telegram backup saved yet."} Backups contain folders, tags, notes, channels and My Space choices only.</p></div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" size="sm" disabled={!connected || backupBusy || isCatalogEmpty(catalog)} onClick={() => void createLibraryBackup()}><StudyGlyph name="share" />{backupBusy ? "Backing up…" : "Back up now"}</Button>
          <Button variant="ghost" size="sm" disabled={!connected || backupBusy} onClick={() => { if (bridge.current) void offerAvailableBackups(bridge.current, true); }}><StudyGlyph name="back" />{availableBackups.length ? "Choose backup" : "Find backups"}</Button>
        </div>
      </div>
      <div className="settings-row">
        <div><h3>Automatic catalog backup</h3><p>When enabled, changed catalog details are sent to Telegram Saved Messages after a quiet minute, at most every ten minutes. Uses internet data; file contents are never uploaded.</p></div>
        <label className="flex shrink-0 items-center gap-2 text-sm"><input aria-label="Automatic catalog backup" type="checkbox" checked={backupState.auto === true} onChange={(event) => setAutomaticBackup(event.target.checked)} />On</label>
      </div>
      <div className="settings-row"><div><h3>Local folder access</h3><p>{localFolders.length} linked or selected folders. Permissions are specific to this browser.</p></div><div className="flex flex-wrap gap-2">{needAccess.length > 0 && <Button variant="outline" size="sm" onClick={() => void allowFolderAccess()}><FolderInput />Allow access again</Button>}<Button variant="ghost" size="sm" onClick={() => setLegacy(true)}><FolderInput />Local PDFs</Button></div></div>
    </section>
    <section className="settings-section"><div className="settings-section-title"><LovableIcon name="storage" className="size-5" /><h2>Storage & reading</h2></div><div className="settings-row"><div><h3>Website storage</h3><p>{formatBytes(storage.usage)} used{storage.quota ? ` · ${formatBytes(storage.quota)} available budget` : " · browser estimate unavailable"}</p></div><Button variant="ghost" size="icon" aria-label="Refresh storage usage" title="Refresh storage usage" onClick={() => { void browserStorageUsage().then(setStorage).catch(() => setError("Could not read browser storage usage.")); }}><LovableIcon name="history" /></Button></div><div className="settings-row"><div><h3>Offline copies</h3><p>{offlineIds.length} saved copies · 100 MB per item · 500 MB total budget.</p></div><Button variant="outline" size="sm" disabled={!offlineIds.length || Boolean(busy)} onClick={() => { if (!window.confirm("Remove all saved offline copies? Original files and your catalog stay unchanged.")) return; void clearOfflineMedia().then(() => { setOfflineIds([]); mediaMemory.current.clear(); setNotice("Offline copies removed. Original files are unchanged."); }).catch(() => setError("Could not clear offline copies.")); }}><Trash2 />Clear copies</Button></div><div className="settings-row"><div><h3>Temporary reading memory</h3><p>Recent bounded previews are reused in this tab. Nothing is downloaded automatically.</p></div><Button variant="ghost" size="sm" onClick={() => { mediaMemory.current.clear(); setNotice("Temporary preview memory cleared."); }}><Trash2 />Clear</Button></div></section>
    <div className="settings-safety"><LovableIcon name="shield" className="size-6" /><p>Your original files stay on your device. Telegram transfers use internet data. Keep an independent backup; browser data can be cleared.</p></div>
  </>;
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
  return (
    <StudyWorkspaceContext.Provider value={{ library, space, channels, upload, settings }}>
      <div className={`files-workspace min-h-screen bg-background text-foreground ${sidebarHidden ? "workspace-sidebar-hidden" : ""}`}>
      <header className="workspace-header">
        <Button className="sidebar-toggle" variant="ghost" size="icon" aria-label={sidebarHidden ? "Show navigation sidebar" : "Hide navigation sidebar"} title={sidebarHidden ? "Show navigation sidebar" : "Hide navigation sidebar"} aria-expanded={!sidebarHidden} aria-controls="workspace-sidebar" onClick={() => setSidebarHidden((hidden) => !hidden)}>
          <StudyGlyph name={sidebarHidden ? "right" : "left"} className="size-5" />
        </Button>
        <div className="workspace-brand"><span className="workspace-brand-icon"><LovableIcon name="cube" className="size-6 !brightness-100" /></span><div><p className="font-semibold">Studywithanuj</p><span className="text-[11px] text-muted-foreground">Personal workspace</span></div></div><div className="flex items-center gap-2">{connectionControl}<DropdownMenu><DropdownMenuTrigger asChild><Button size="sm" className="px-4">New <StudyGlyph name="down" className="size-3" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-56"><DropdownMenuItem onSelect={() => filesInput.current?.click()}><LovableIcon name="upload" />Add new files</DropdownMenuItem><DropdownMenuItem onSelect={() => { setParent(""); setNewFolder(true); }}><FolderPlus />Create new collection</DropdownMenuItem><DropdownMenuItem onSelect={() => void linkFolder()}><FolderInput />Link local folder</DropdownMenuItem><DropdownMenuItem onSelect={manageChannels}><LovableIcon name="people" />Import Telegram media</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div></header>
      <div className="workspace-body">
        <aside className="workspace-sidebar" id="workspace-sidebar"><StudyNavigation /><div className="mb-3 mt-8 flex items-center justify-between"><span className="text-[11px] font-medium uppercase text-muted-foreground">My folders</span><Button size="icon" variant="ghost" className="size-7" aria-label="Create folder" title="Create folder" onClick={() => { setParent(""); setNewFolder(true); }}><Plus className="size-4" /></Button></div>
          <nav className="flex flex-wrap gap-1 lg:flex-col">
            <Button
              variant={folder === "all" && sourceFilter === "all" ? "secondary" : "ghost"}
              className="justify-start"
              onClick={() => { void navigate({ to: "/", search: (prev) => ({ ...prev, folder: "all", source: "all", page: 1 }) }); }}
            >
              <LovableIcon name="grid" />
              All material <span className="ml-auto text-xs">{catalog.items.length}</span>
            </Button>
            <Button
              variant={folder === "starred" ? "secondary" : "ghost"}
              className="justify-start"
              onClick={() => { void navigate({ to: "/", search: (prev) => ({ ...prev, folder: "starred", page: 1 }) }); }}
            >
              <Star />
              Starred
            </Button>
            {catalog.folders.map((entry) => {
              const depth = studyFolderTrail(catalog, entry.id).length - 1;
              const indent = depth > 2 ? "pl-9" : depth === 2 ? "pl-6" : depth === 1 ? "pl-3" : "";
              return <div key={entry.id} className={`flex min-w-0 items-center ${indent}`}>
                <Button
                  variant={folder === entry.id ? "secondary" : "ghost"}
                  className="min-w-0 flex-1 justify-start"
                onClick={() => { void navigate({ to: currentPage === "/space" ? "/space" : "/", search: (prev) => ({ ...prev, folder: entry.id, page: 1 }) }); }}
                  title={folderPath(entry.id)}
                >
                  <Folder />
                  <span className="truncate">
                    {entry.name}
                  </span>
                </Button>
                <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-7" aria-label={`Folder actions for ${entry.name}`} title="Folder actions"><StudyGlyph name="dots" className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="start"><DropdownMenuItem onSelect={() => { setRenameFolder(entry.id); setRenameName(entry.name); setRenameError(""); }}>Rename folder</DropdownMenuItem><DropdownMenuItem onSelect={() => startMovingFolder(entry.id)}>Move folder…</DropdownMenuItem><DropdownMenuItem onSelect={() => { setParent(entry.id); setNewFolder(true); }}><FolderPlus />New subfolder</DropdownMenuItem><DropdownMenuItem onSelect={() => removeFolder(entry.id)}><Trash2 />Remove {entry.name}</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
              </div>;
            })}
          </nav>
<div className="mt-7 flex items-center justify-between"><h2 className="text-[11px] font-medium uppercase text-muted-foreground">Sources</h2><Button variant="ghost" size="icon" className="size-7" title="Manage channels" aria-label="Manage channels" onClick={manageChannels}><Plus className="size-4" /></Button></div>          <nav aria-label="Library channels" className="mt-2 flex max-h-80 flex-col gap-1 overflow-y-auto">
            <Button variant={sourceFilter === "all" ? "secondary" : "ghost"} className="justify-start" aria-pressed={sourceFilter === "all"} onClick={() => { void navigate({ to: "/", search: (prev) => ({ ...prev, folder: "all", source: "all", page: 1 }) }); }}><StudyGlyph name="telegram" />All sources<span className="ml-auto text-xs tabular-nums">{catalog.items.length}</span></Button>
            {channelOptions.map((entry) => (
              <Button key={entry.id} variant={channelMatchesSource(entry, sourceFilter) ? "secondary" : "ghost"} className="min-w-0 justify-start" title={entry.name} aria-label={`Show channel ${entry.name}`} aria-pressed={channelMatchesSource(entry, sourceFilter)} onClick={() => { void navigate({ to: "/", search: (prev) => ({ ...prev, folder: "all", source: entry.id, page: 1 }) }); }}>
                <StudyGlyph name="telegram" /><span className="min-w-0 flex-1 truncate text-left">{entry.name}</span><span className="text-xs tabular-nums">{entry.count}</span>
              </Button>
            ))}
            <Button variant={sourceFilter === "local" ? "secondary" : "ghost"} className="justify-start" aria-pressed={sourceFilter === "local"} onClick={() => { void navigate({ to: "/", search: (prev) => ({ ...prev, folder: "all", source: "local", page: 1 }) }); }}><Folder />Local files<span className="ml-auto text-xs tabular-nums">{catalog.items.filter((item) => !item.remote).length}</span></Button>
          </nav>
<div className="workspace-sidebar-foot"><LovableIcon name="shield" /><span>Local-first · Your files stay yours</span></div></aside>
        <main className="workspace-content">          {error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
            >
              <span className="flex-1 break-words">{error}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Dismiss error"
                onClick={() => setError("")}
              >
                <StudyGlyph name="close" />
              </Button>
            </div>
          )}
          {needAccess.length > 0 && (
            <div role="region" aria-label="Folder access" className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-border bg-secondary p-3 text-sm">
              <span className="min-w-0 flex-1">{needAccess.length} linked folder{needAccess.length === 1 ? "" : "s"} need access again in this browser. Files stay on your device.</span>
              <Button size="sm" onClick={() => void allowFolderAccess()}><FolderInput />Allow access</Button>
            </div>
          )}
          {reminderDue && (
            <div role="region" aria-label="Backup reminder" className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-border bg-secondary p-3 text-sm">
              <span className="min-w-0 flex-1">Your library has changes that are not in a backup yet. Export saves folders, tags and notes only, never files or logins.</span>
              <Button variant="outline" size="sm" onClick={exportCatalog}><Download />Export catalog</Button>
              <Button variant="ghost" size="sm" onClick={() => rememberBackupState({ ...backupState, remindAt: Date.now() + BACKUP_REMINDER_MS })}>Later</Button>
            </div>
          )}
          {busy && !(pdfOpening && busy.startsWith("Opening")) && (
            <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
              <p role="status" className="flex min-w-0 flex-1 items-center gap-2">
                <LoaderCircle className="size-4 animate-spin" />
                <span>{busy}</span>
              </p>
              {downloadActive && <Button variant="outline" size="sm" onClick={() => downloadControl.current?.abort()}>{busy.startsWith("Opening") ? "Cancel opening" : "Cancel download"}</Button>}
            </div>
          )}
{uploading && <div className="workspace-transfer-banner" role="region" aria-label="Active transfer"><Upload className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{transfer.name}</span><span className="text-xs tabular-nums">{Math.round(transfer.fraction * 100)}%</span><Button variant="ghost" size="sm" onClick={() => { void navigate({ to: "/upload" }); }}>View upload</Button></div>}{children ?? library}</main>
      </div>
      <StudyNavigation mobile />
          {notice && (
            <div
              role="status"
              className="fixed right-4 bottom-24 left-4 z-40 flex items-center gap-2 rounded-md border border-border bg-background p-2 text-sm shadow-sm sm:bottom-6 sm:left-auto sm:max-w-sm"
            >
              <Check className="mt-0.5 size-4 shrink-0 text-primary" />
              <span className="flex-1">{notice}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Dismiss notice"
                onClick={() => setNotice("")}
              >
                <StudyGlyph name="close" />
              </Button>
            </div>
          )}
          {pendingDownload && (
            <div
              role="region"
              aria-label="Download ready"
              className="fixed right-4 bottom-24 left-4 z-40 flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-background p-3 text-sm shadow-sm sm:bottom-6 sm:left-auto sm:max-w-lg"
            >
              <span className="min-w-0 flex-1">
                {pendingDownload.saved
                  ? pendingDownload.forLovableChat
                    ? pendingDownload.opened
                      ? "PDF saved and opened. Attach it in Lovable Chat."
                      : "PDF saved. Attach it in Lovable Chat. Tap Open file to view it."
                    : pendingDownload.opened
                      ? "File opened and saved to your device."
                      : "File saved. Tap Open file to view it."
                  : pendingDownload.forLovableChat
                    ? pendingDownload.opened
                      ? "PDF opened. Tap Save, then attach it in Lovable Chat."
                      : "PDF ready. Tap Save, then attach it in Lovable Chat."
                    : pendingDownload.item.remote && pendingDownload.opened
                      ? "File opened. Tap Save to keep a copy on your device."
                      : "File ready. Tap Save to download it."}
              </span>
              {!pendingDownload.saved && (
                <Button
                  size="sm"
                  onClick={() => {
                    try {
                      downloadBlob(pendingDownload.blob, pendingDownload.filename);
                      setPendingDownload(null);
                      setNotice(pendingDownload.forLovableChat
                        ? "Download started. Check browser downloads, then attach it in Lovable Chat using Attach files."
                        : "Download started. Check your browser downloads.");
                    } catch (err) {
                      setError(message(err));
                    }
                  }}
                >
                  <Download />
                  {pendingDownload.forLovableChat ? "Save PDF" : "Save file"}
                </Button>
              )}
              {!pendingDownload.opened &&
                pendingDownload.item.remote &&
                (pendingDownload.item.kind === "pdf" || pendingDownload.item.kind === "image") && (
                  <Button size="sm" onClick={openReadyDownload}>
                    <BookOpen />
                    Open file
                  </Button>
                )}
              <Button
                variant="ghost"
                size="icon"
                aria-label="Dismiss download"
                onClick={() => setPendingDownload(null)}
              >
                <StudyGlyph name="close" />
              </Button>
            </div>
          )}
      <input
        ref={filesInput}
        type="file"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.mp4,.webm,.mkv,.mov,.doc,.docx,.ppt,.pptx,.txt,.epub"
        hidden
        onChange={(event) => void addSelection(event)}
      />
      <input
        ref={folderInput}
        type="file"
        multiple
        hidden
        onChange={(event) => void addSelection(event)}
      />
      <input
        ref={importInput}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => void importCatalog(event)}
      />
      <Dialog open={spacePickerOpen} onOpenChange={(open) => { setSpacePickerOpen(open); if (!open) { setSpacePickerSelected([]); setSpacePickerQuery(""); } }}>
        <DialogContent
          className="top-auto bottom-0 flex max-h-[90dvh] w-full translate-y-0 flex-col gap-5 overflow-hidden rounded-t-3xl border-b-0 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] data-[state=open]:slide-in-from-bottom-8 motion-reduce:animate-none sm:top-1/2 sm:bottom-auto sm:w-[calc(100%-3rem)] sm:-translate-y-1/2 sm:rounded-2xl sm:border-b sm:p-6"
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <div aria-hidden="true" className="mx-auto h-1 w-10 shrink-0 rounded-full bg-muted-foreground/30 sm:hidden" />
          <div className="space-y-2 pr-7">
            <DialogTitle>Add to My Space</DialogTitle>
            <DialogDescription>Select files from My Library. Your originals stay unchanged.</DialogDescription>
          </div>
          <label className="block shrink-0 text-sm">Search My Library<input aria-label="Search items to add to My Space" className={`${field} mt-2 rounded-xl`} value={spacePickerQuery} onChange={(event) => setSpacePickerQuery(event.target.value)} placeholder="Search files, notes, or channels" /></label>
          <div className="max-h-[45dvh] min-h-24 overflow-y-auto rounded-xl border border-border" aria-label="Library items available to add">
            {spacePickerCandidates.length ? spacePickerCandidates.map((item) => <label key={item.id} className="flex cursor-pointer items-center gap-3 border-b border-border p-3 last:border-b-0">
              <input type="checkbox" className="size-4 accent-primary" checked={spacePickerSelected.includes(item.id)} onChange={(event) => setSpacePickerSelected((ids) => event.target.checked ? [...new Set([...ids, item.id])] : ids.filter((id) => id !== item.id))} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{item.name}</span><span className="block text-xs text-muted-foreground">{item.kind.toUpperCase()} · {formatBytes(item.size)}{item.remote ? ` · ${item.remote.channel}` : " · Local file"}</span></span>
            </label>) : <p className="p-4 text-sm text-muted-foreground">No library items match your search, or everything is already in My Space.</p>}
          </div>
          <div className="flex shrink-0 justify-end border-t border-border pt-4"><Button className="w-full rounded-full sm:w-auto" disabled={!spacePickerSelected.length} onClick={addSelectedToSpace}><Plus />Add {spacePickerSelected.length} to My Space</Button></div>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(renameFolder)} onOpenChange={(open) => { if (!open) setRenameFolder(""); }}><DialogContent><DialogTitle>Rename folder</DialogTitle><DialogDescription>Only the name in your library changes.</DialogDescription><form className="space-y-4" onSubmit={(event) => { event.preventDefault(); try { update(renameStudyFolder(current.current, renameFolder, renameName)); setRenameFolder(""); } catch (err) { setRenameError(message(err)); } }}><input aria-label="New folder name" className={field} value={renameName} onChange={(event) => setRenameName(event.target.value)} maxLength={80} required />{renameError && <p role="alert" className="text-sm text-destructive">{renameError}</p>}<Button type="submit">Save name</Button></form></DialogContent></Dialog>
      <Dialog open={Boolean(moveFolder || moveItemIds.length)} onOpenChange={(open) => { if (!open) { setMoveFolder(""); setMoveItemIds([]); setMoveFolderError(""); } }}>
        <DialogContent className="max-h-[85dvh] w-[calc(100%-2rem)] overflow-hidden">
          <DialogTitle>{moveFolder ? `Move “${movingFolderEntry?.name ?? "folder"}” to…` : movingItemEntries.length === 1 ? `Move “${movingItemEntries[0]?.name ?? "file"}” to…` : `Move ${movingItemEntries.length} files to…`}</DialogTitle>
          <DialogDescription>Choose where it should appear. Original files and Telegram posts stay unchanged.</DialogDescription>
          <form className="flex min-h-0 flex-col gap-3" onSubmit={saveFolderMove}>
            <div className="max-h-[45dvh] space-y-1 overflow-y-auto rounded-md border border-border p-1" role="group" aria-label="Move destination folders">
              <Button type="button" variant={moveParent === "" ? "secondary" : "ghost"} aria-pressed={moveParent === ""} className="w-full justify-start gap-3" onClick={() => setMoveParent("")}>
                <Home className="size-4 text-primary" />Top level ({currentPage === "/space" ? "My Space" : "My Library"})
              </Button>
              {moveDestinationFolders.map((entry) => <Button key={entry.id} type="button" variant={moveParent === entry.id ? "secondary" : "ghost"} aria-pressed={moveParent === entry.id} className="w-full justify-start gap-3 text-left" onClick={() => setMoveParent(entry.id)}>
                <Folder className="size-4 shrink-0 text-primary" /><span className="min-w-0 flex-1 truncate">{folderPath(entry.id)}</span>{moveParent === entry.id && <Check className="size-4 shrink-0" />}
              </Button>)}
              {!moveDestinationFolders.length && <p className="p-3 text-sm text-muted-foreground">No other folders are available. Choose the top level.</p>}
            </div>
            {moveFolderError && <p role="alert" className="text-sm text-destructive">{moveFolderError}</p>}
            <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" type="button" onClick={() => { setMoveFolder(""); setMoveItemIds([]); }}>Cancel</Button><Button type="submit" disabled={moveTargetUnchanged}>Move here</Button></div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={newFolder} onOpenChange={(open) => { setNewFolder(open); if (!open) { setFolderName(""); setFolderColor("navy"); } }}>
        <DialogContent className="w-[calc(100%-2rem)]">
          <DialogTitle>Create Folder</DialogTitle>
          <DialogDescription>{currentPage === "/space" ? "Organize My Space without moving original files." : "Organize your library without moving original files."}</DialogDescription>
          <form onSubmit={createFolder} className="space-y-4">
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <label className="block text-sm">
              <span className="font-semibold uppercase tracking-wide text-muted-foreground">Folder name</span>
              <input
                className={`${field} mt-1`}
                aria-label="Folder name"
                value={folderName}
                onChange={(event) => setFolderName(event.target.value)}
                maxLength={80}
                required
              />
            </label>
            {currentPage === "/space" ? <fieldset className="space-y-2">
              <legend className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Select color</legend>
              <div className="flex flex-wrap gap-3" role="group" aria-label="Select folder color">
                {(Object.keys(folderColorNames) as StudyFolderColor[]).map((color) => <button key={color} type="button" className="my-space-color-swatch" data-folder-color={color} aria-label={`Choose ${folderColorNames[color]} folder color`} aria-pressed={folderColor === color} onClick={() => setFolderColor(color)}>{folderColor === color && <Check className="size-4" />}</button>)}
              </div>
            </fieldset> : <label className="block text-sm">
              Parent folder
              <select className={`${field} mt-1`} aria-label="Parent folder" value={parent} onChange={(event) => setParent(event.target.value)}>
                <option value="">Library root</option>
                {catalog.folders.map((entry) => <option key={entry.id} value={entry.id}>{folderPath(entry.id)}</option>)}
              </select>
            </label>}
            {currentPage === "/space" && <p className="text-sm text-muted-foreground">New folders are created inside {currentSpaceFolder?.name ?? "My Space"}.</p>}
            <div className="flex flex-wrap gap-2"><Button type="submit"><FolderPlus />Create</Button><Button type="button" variant="outline" onClick={() => setNewFolder(false)}>Cancel</Button></div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditItem(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-auto">
          <DialogTitle className="pr-5 text-base leading-6 break-words">
            {editing?.name}
          </DialogTitle>
          <DialogDescription>
            Virtual organization only; original files stay unchanged.
          </DialogDescription>
          {editing && (
            <div className="space-y-4">
              <label className="block text-sm">
                Folder
                <select
                  aria-label="Item folder"
                  className={`${field} mt-1`}
                  value={editing.folderId}
                  onChange={(event) => patchItem(editing.id, { folderId: event.target.value })}
                >
                  <option value="">Unfiled</option>
                  {catalog.folders.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {folderPath(entry.id)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-sm">
                Tags / chapter
                <input
                  aria-label="Tags / chapter"
                  className={`${field} mt-1`}
                  value={editing.tags}
                  onChange={(event) => {
                    const retagged = retagStudyItem(editing, event.target.value);
                    const next = {
                      ...current.current,
                      items: current.current.items.map((item) => item.id === editing.id ? retagged : item),
                    };
                    update(isInMySpace(retagged) && !retagged.folderId
                      ? addItemsToMySpace(next, [editing.id], crypto.randomUUID())
                      : next);
                  }}
                />
              </label>
              <label className="block text-sm">
                Study status
                <select
                  aria-label="Study status"
                  className={`${field} mt-1`}
                  value={editing.status}
                  onChange={(event) =>
                    patchItem(editing.id, { status: event.target.value as StudyItem["status"] })
                  }
                >
                  <option value="not-started">Not started</option>
                  <option value="in-progress">In progress</option>
                  <option value="completed">Completed</option>
                </select>
              </label>
              <label className="block text-sm">
                Notes
                <textarea
                  aria-label="Item notes"
                  className={`${field} mt-1 h-28`}
                  value={editing.notes}
                  onChange={(event) => patchItem(editing.id, { notes: event.target.value })}
                />
              </label>
              {editing.remote && (
                <Button
                  variant="outline"
                  disabled={Boolean(busy) || editing.remote.protected}
                  onClick={() => void forward(editing)}
                >
                  <StudyGlyph name="share" />
                  Save copy to my Telegram
                </Button>
              )}
              <Button
                variant="ghost"
                className="text-destructive"
                onClick={() => {
                  if (
                    window.confirm(
                      "Remove this entry from the app? Original files and Telegram messages stay unchanged.",
                    )
                  ) {
                    update({
                      ...current.current,
                      items: current.current.items.filter((item) => item.id !== editing.id),
                    });
                    setEditItem(null);
                  }
                }}
              >
                <Trash2 />
                Remove library entry
              </Button>
            </div>
          )}
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(largeItem)}
        onOpenChange={(open) => {
          if (!open) setLargeItem(null);
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-auto">
          <DialogTitle className="pr-5 text-base leading-6">Large file</DialogTitle>
          {largeItem &&
            (() => {
              const options = largeMediaOptions(largeItem, canSaveMediaToDisk());
              return (
                <>
                  <DialogDescription className="break-words">
                    <span className="font-medium text-foreground">{largeItem.name}</span> ·{" "}
                    {formatBytes(largeItem.size)}
                  </DialogDescription>
                  <p className="text-sm">
                    {options.saveToDisk
                      ? `Files over ${formatBytes(PREVIEW_LIMIT)} cannot be previewed in the app here. Save directly to disk, or open in Telegram.`
                      : options.memoryDownload
                        ? `This file is over the usual preview limit. Preview or download uses temporary browser memory.`
                        : `This file exceeds the safe in-memory limit. Open it in Telegram instead.`}
                  </p>
                  <div className="grid gap-2">
                    {options.telegramLink && (
                      <Button asChild>
                        <TelegramMessageAnchor
                          href={options.telegramLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setLargeItem(null)}
                        >
                          <StudyGlyph name="telegram" />
                          Open in Telegram
                        </TelegramMessageAnchor>
                      </Button>
                    )}
                    {options.saveToDisk && (
                      <Button
                        variant={options.telegramLink ? "outline" : "default"}
                        onClick={() => {
                          setLargeItem(null);
                          void openItem(largeItem, true, largeItem.kind === "pdf");
                        }}
                      >
                        <Download />
                        {largeItem.kind === "pdf" ? "Download PDF for Lovable" : "Save to disk"}
                      </Button>
                    )}
                    {options.memoryDownload && (
                      <>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setLargeItem(null);
                            void downloadToMemory(largeItem, false, true);
                          }}
                        >
                          <Eye />
                          Preview in app
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => void downloadToMemory(largeItem, largeItem.kind === "pdf")}
                        >
                          <Download />
                          {largeItem.kind === "pdf" ? "Download PDF for Lovable" : "Download anyway"}
                        </Button>
                      </>
                    )}
                  </div>
                  {options.memoryDownload && (
                    <p className="text-xs leading-5 text-muted-foreground">
                      Preview and Download load the whole file into memory; Preview does not save a
                      device copy. Close other tabs first; on a low-memory phone the page may reload.
                    </p>
                  )}
                  {!options.telegramLink && !options.saveToDisk && !options.memoryDownload && (
                    <p className="text-xs leading-5 text-muted-foreground">
                      No Telegram link is available for this file. Use Chrome or Edge on a computer
                      to save it to disk.
                    </p>
                  )}
                </>
              );
            })()}
        </DialogContent>
      </Dialog>
      <Dialog
        open={authOpen}
        onOpenChange={(open) => {
          if (!open) closeAuth();
        }}
      >
        <DialogContent
          className="max-h-[90dvh] w-[calc(100%-2rem)] scroll-pb-20 overflow-auto"
          {...(authFrame ? { style: authFrame } : {})}
        >
          <DialogTitle>Telegram connection</DialogTitle>
          <DialogDescription>
            Telegram connects directly; remembered sessions are encrypted in this browser.
          </DialogDescription>
          <details className="text-xs leading-5 text-muted-foreground">
            <summary className="cursor-pointer font-medium text-foreground">
              Account safety & privacy
            </summary>
            <div className="mt-2 space-y-2">
              <p>
                Use a trusted device, enable Telegram two-step verification, and review active
                sessions in Telegram Settings → Devices. Never share your API Hash, OTP, password or
                session. A saved login cannot guarantee lifetime access or zero account risk.
              </p>
              <p>
                Your phone number is sent to Telegram for sign-in, not saved in the app catalog or
                encrypted session. Set phone-number visibility to Nobody in Telegram’s privacy
                settings.
              </p>
              <p>
                This app cannot inspect browser extensions, malware or all Telegram account
                activity. If a session looks unfamiliar, terminate it in Telegram Settings → Devices
                and change your two-step verification password.
              </p>
            </div>
          </details>
          {(connected || vault || deviceSession) && (
            <Button
              variant="destructive"
              onClick={() => {
                cancelRef.current = true;
                pauseRef.current = false;
                scanControl.current?.abort();
                closeAuth();
                const client = bridge.current;
                bridge.current = null;
                setConnected(false);
                setDestinations([]);
                void forgetStoredLogins();
                if (client)
                  void client.logout().catch(() => {
                    void client.disconnect().catch(() => undefined);
                    setError(
                      "Disconnected locally. Telegram logout was not confirmed; terminate this session in Telegram Settings → Devices.",
                    );
                  });
                setNotice(
                  "Emergency disconnect requested. Review active sessions in Telegram Settings → Devices.",
                );
              }}
            >
              <StudyGlyph name="shield" />
              Emergency disconnect
            </Button>
          )}
          {connected ? (
            <div className="space-y-4">
              <p className="text-sm">
                Connected. Your account must have access to each source and permission to write to
                the destination.
              </p>
              {deviceSession && (
                <p className="text-sm">
                  This device will reconnect automatically after refresh. Prefer a passphrase? Save
                  the login with one below instead.
                </p>
              )}
              {vault && !deviceSession && (
                <p className="text-sm">
                  Login saved encrypted. After refresh, unlock with your local passphrase instead of
                  signing in again.
                </p>
              )}
              {(!deviceSession && !vault) || passphraseSaveOpen ? (
                <form
                  className="space-y-3"
                  onSubmit={(event) => {
                    event.preventDefault();
                    void saveConnectedLogin();
                  }}
                >
                  <label className="block text-sm">
                    Local unlock passphrase (at least 12 characters)
                    <input
                      aria-label="Save login passphrase"
                      type="password"
                      autoComplete="new-password"
                      minLength={12}
                      required
                      className={`${field} mt-1`}
                      value={passphrase}
                      onChange={(event) => setPassphrase(event.target.value)}
                      disabled={authStep === "connecting"}
                    />
                  </label>
                  <Button type="submit" disabled={authStep === "connecting"}>
                    <StudyGlyph name="shield" />
                    {authStep === "connecting"
                      ? "Saving encrypted login…"
                      : "Save login for refresh"}
                  </Button>
                  {error && (
                    <p role="alert" className="text-sm text-destructive">
                      {error}
                    </p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Only encrypted login is stored on this browser and website. The passphrase is
                    never saved; refresh requires unlocking, not a new OTP. Keep it private.
                  </p>
                </form>
              ) : (
                <div className="flex flex-wrap gap-2">
                  {deviceSession && (
                    <Button variant="outline" size="sm" onClick={() => setPassphraseSaveOpen(true)}>
                      Use passphrase instead
                    </Button>
                  )}
                  {vault && !deviceSession && (
                    <Button variant="outline" size="sm" disabled={authStep === "connecting"} onClick={() => void saveConnectedDeviceLogin()}>
                      Stay connected on this device
                    </Button>
                  )}
                </div>
              )}
              <Button
                variant="outline"
                disabled={uploading || authStep === "connecting"}
                onClick={() => {
                  setBusy("Disconnecting Telegram…");
                  void bridge.current
                    ?.logout()
                    .catch((err) => setError(message(err)))
                    .finally(() => {
                      bridge.current = null;
                      setConnected(false);
                      setAuthOpen(false);
                      setBusy("");
                      setDestinations([]);
                      void forgetStoredLogins();
                    });
                }}
              >
                Log out of this Telegram session
              </Button>
            </div>
          ) : (
            <form
              className="space-y-4"
              onSubmit={(event) => {
                event.preventDefault();
                if (authStep === "code" || authStep === "password") {
                  authAnswer.current?.resolve(answer);
                  authAnswer.current = null;
                  setAnswer("");
                  setAuthStep("connecting");
                } else if (vault) void unlock();
                else if (deviceSession) {
                  setAuthOpen(false);
                  setReconnectNonce((nonce) => nonce + 1);
                } else void login();
              }}
            >
              {authStep === "idle" && !vault && !deviceSession && (
                <>
                  <label className="block text-sm">
                    API ID
                    <input
                      aria-label="Telegram API ID"
                      className={`${field} mt-1`}
                      inputMode="numeric"
                      value={apiId}
                      onChange={(event) => setApiId(event.target.value)}
                      required
                    />
                  </label>
                  <label className="block text-sm">
                    API Hash
                    <input
                      aria-label="Telegram API Hash"
                      className={`${field} mt-1`}
                      type="password"
                      autoComplete="off"
                      value={apiHash}
                      onChange={(event) => setApiHash(event.target.value)}
                      required
                    />
                  </label>
                  <label className="block text-sm">
                    Phone number
                    <input
                      aria-label="Telegram phone number"
                      className={`${field} mt-1`}
                      type="password"
                      inputMode="tel"
                      autoComplete="off"
                      placeholder="+91…"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      required
                    />
                  </label>
                  <a
                    href="https://my.telegram.org"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary underline"
                  >
                    Get your API ID and Hash from Telegram
                  </a>
                  <fieldset className="space-y-2">
                    <legend className="mb-1 text-sm font-medium">After refresh</legend>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="radio" name="telegram-save-choice" aria-label="Stay connected on this device" checked={stayConnected} onChange={() => { setStayConnected(true); setRemember(false); }} />
                      <span>Stay connected on this device (recommended)</span>
                    </label>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="radio" name="telegram-save-choice" aria-label="Use a passphrase after refresh" checked={remember} onChange={() => { setRemember(true); setStayConnected(false); }} />
                      <span>Use a passphrase instead; ask me to unlock after refresh</span>
                    </label>
                    <label className="flex items-start gap-2 text-sm">
                      <input type="radio" name="telegram-save-choice" aria-label="Do not keep this login" checked={!remember && !stayConnected} onChange={() => { setRemember(false); setStayConnected(false); }} />
                      <span>Don’t keep this login</span>
                    </label>
                  </fieldset>
                  {remember && (
                    <label className="block text-sm">
                      Local unlock passphrase (not your Telegram password)
                      <input
                        aria-label="Unlock passphrase"
                        type="password"
                        autoComplete="new-password"
                        minLength={12}
                        className={`${field} mt-1`}
                        value={passphrase}
                        onChange={(event) => setPassphrase(event.target.value)}
                        required
                      />
                    </label>
                  )}
                </>
              )}
              {authStep === "idle" && vault && (
                <>
                  <p className="text-sm">An encrypted Telegram session is saved in this browser.</p>
                  <p className="text-xs leading-5 text-muted-foreground">
                    Unlock to reuse it without entering your API ID, API Hash or OTP while Telegram
                    still accepts the session. If it expires, forget the saved session and sign in
                    again.
                  </p>
                  <label className="block text-sm">
                    Unlock passphrase
                    <input
                      aria-label="Unlock passphrase"
                      type="password"
                      className={`${field} mt-1`}
                      value={passphrase}
                      onChange={(event) => setPassphrase(event.target.value)}
                      required
                    />
                  </label>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      void forgetStoredLogins();
                    }}
                  >
                    Forget saved session
                  </Button>
                </>
              )}
              {authStep === "idle" && deviceSession && (
                <div className="space-y-3">
                  <p className="text-sm">Your login is saved on this browser profile. The app will reconnect automatically when Telegram and the internet are available.</p>
                  <Button type="button" variant="outline" onClick={() => { setAuthOpen(false); setReconnectNonce((nonce) => nonce + 1); }}>Retry reconnect now</Button>
                  <Button type="button" variant="ghost" onClick={() => void forgetStoredLogins()}>Forget saved login and sign in again</Button>
                </div>
              )}
              {(authStep === "code" || authStep === "password") && (
                <label className="block text-sm">
                  {authStep === "code"
                    ? "Code sent by Telegram"
                    : "Telegram two-step verification password"}
                  <input
                    autoFocus
                    aria-label="Telegram verification"
                    type="password"
                    inputMode={authStep === "code" ? "numeric" : "text"}
                    autoComplete="off"
                    className={`${field} mt-1`}
                    value={answer}
                    onChange={(event) => setAnswer(event.target.value)}
                    required
                  />
                </label>
              )}
              {authStep === "connecting" && (
                <p className="flex items-center gap-2 text-sm">
                  <LoaderCircle className="size-4 animate-spin" />
                  Connecting to Telegram…
                </p>
              )}
              {error && (
                <p role="alert" className="text-sm text-destructive">
                  {error}
                </p>
              )}
              <p className="text-xs leading-5 text-muted-foreground">
                Use only material you are authorized to access. Protected content and channel
                restrictions are not bypassed. Device-saved sessions reconnect automatically on this
                browser; passphrase-saved sessions ask for their local passphrase after reload.
                Browser data deletion removes saved sessions. Telegram can expire or revoke
                a session; lifetime connection is not guaranteed.
              </p>
              <div className="sticky -bottom-6 -mx-6 -mb-6 flex flex-wrap gap-2 border-t border-border bg-background px-6 py-3">
                <Button type="submit" disabled={authStep === "connecting"}>
                  <StudyGlyph name="telegram" />
                  {authStep === "idle"
                    ? vault
                      ? "Unlock"
                      : deviceSession
                        ? "Reconnect"
                        : "Connect"
                    : authStep === "connecting"
                      ? "Connecting…"
                      : "Continue"}
                </Button>
                {authStep === "connecting" && (
                  <Button type="button" variant="outline" onClick={closeAuth}>
                    Cancel
                  </Button>
                )}
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>
      <Dialog open={restoreDialogOpen} onOpenChange={setRestoreDialogOpen}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-auto">
          <DialogTitle>Restore a library backup</DialogTitle>
          <DialogDescription>
            This restores catalog details from Telegram Saved Messages. It does not contain file
            bytes, restore local folder permissions, or change original Telegram posts.
          </DialogDescription>
          {availableBackups.length ? (
            <div className="space-y-2">
              {availableBackups.map((ref) => (
                <Button
                  key={ref.messageId}
                  type="button"
                  variant="outline"
                  className="h-auto w-full justify-between whitespace-normal py-3 text-left"
                  disabled={backupBusy}
                  onClick={() => void restoreLibraryBackup(ref)}
                >
                  <span className="min-w-0"><span className="block font-medium">{new Date(ref.date).toLocaleString()}</span><span className="block text-xs text-muted-foreground">{ref.name}</span></span>
                  <StudyGlyph name="back" />
                </Button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">No Studywithanuj catalog backups were found.</p>
          )}
          <p className="text-xs leading-5 text-muted-foreground">Local files stay on their original device. Choose the folder again if this is a new browser or project address.</p>
        </DialogContent>
      </Dialog>
      {activeItem && viewer && (
        <StudyViewer
          offline={offlineIds.includes(activeItem.id)}
          onOffline={() => {
            const task = offlineIds.includes(activeItem.id)
              ? removeOfflineMedia(activeItem.id).then(() =>
                  setOfflineIds((ids) => ids.filter((id) => id !== activeItem.id)),
                )
              : saveOfflineMedia(activeItem.id, viewer.blob).then(() => {
                  setOfflineIds((ids) => [...ids, activeItem.id]);
                  setNotice(
                    "Offline media copy saved in this browser. It uses disk space and may be cleared by the browser.",
                  );
                });
            void task.catch((err) => setError(message(err)));
          }}
          item={activeItem}
          blob={viewer.blob}
          onClose={() => setViewer(null)}
          onNotes={(notes) => patchItem(activeItem.id, { notes })}
          onPage={(lastPage) => patchItem(activeItem.id, { lastPage })}
        />
      )}
    </div>
    </StudyWorkspaceContext.Provider>
  );
}
