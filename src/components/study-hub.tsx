import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import {
  ArrowDown,
  List,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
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
  Send,
  ShieldCheck,
  Star,
  Trash2,
  Upload,
  X,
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
import { PdfReceiver } from "@/components/pdf-receiver";
import { StudyFileEntry } from "@/components/study-file-entry";
import { StudyViewer } from "@/components/study-viewer";
import {
  createSessionPdfLibrary,
  getPdfFile,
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
  getOfflineMedia,
  saveOfflineMedia,
  removeOfflineMedia,
  supportsDirectoryPicker,
} from "@/lib/local-pdf-store";
import { downloadBlob } from "@/lib/deliver-file";
import { reserveMediaTab } from "@/lib/open-media-tab";
import { formatBytes, type PdfFolder, type PdfRecord } from "@/lib/pdf-utils";
import {
  canUpload,
  emptyCatalog,
  filterStudyItems,
  filterChannels,
  catalogChannels,
  catalogDateRange,
  channelMatchesSource,
  resolveChannelSource,
  type StudyChannel,
  mediaKind,
  mergeItems,
  PREVIEW_LIMIT,
  MEMORY_DOWNLOAD_LIMIT,
  largeMediaOptions,
  reorderItem,
  scanChannelPages,
  telegramMessageLink,
  type StudyCatalog,
  type StudyItem,
  syncDateBounds,
} from "@/lib/study-library";
import {
  reportTelegramAuthError,
  requireSecureTelegramBrowser,
  type TelegramAuthStage,
} from "@/lib/telegram-security";
import { LovableIcon } from "@/components/lovable-icon";
import { decryptSession, type SessionVault } from "@/lib/session-vault";
import type { TelegramBridge, TelegramDestination } from "@/lib/telegram-bridge";

const field =
  "w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
const labels = { pdf: "PDFs", image: "Images", video: "Videos", document: "Documents" };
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

export function StudyHub() {
  const search = useSearch({ from: "/" });
  const navigate = useNavigate({ from: "/" });
  const kind = ["all", "pdf", "image", "video", "document"].includes(search.kind) ? search.kind : "all";
  const query = search.q;
  const sort = ["custom", "name", "newest", "largest"].includes(search.sort) ? search.sort : "custom";
  const sourceFilter = search.source;
  const period = ["all", "7", "30", "month", "custom"].includes(search.range) ? search.range : "all";
  const { after, before } = catalogDateRange(period, search.after, search.before);
  const page = Math.max(1, search.page);
  function setKind(value: string) { void navigate({ search: (prev) => ({ ...prev, kind: value, page: 1 }) }); }
  function setQuery(value: string) { void navigate({ replace: true, search: (prev) => ({ ...prev, q: value, page: 1 }) }); }
  function setSort(value: string) { void navigate({ search: (prev) => ({ ...prev, sort: value, page: 1 }) }); }
  function setSourceFilter(value: string) { void navigate({ search: (prev) => ({ ...prev, source: value, page: 1 }) }); }
  function setAfter(value: string) { void navigate({ search: (prev) => ({ ...prev, range: "custom", after: value, before, page: 1 }) }); }
  function setBefore(value: string) { void navigate({ search: (prev) => ({ ...prev, range: "custom", before: value, after, page: 1 }) }); }
  function setPage(value: number) { void navigate({ search: (prev) => ({ ...prev, page: value }) }); }
  function resetFilters() {
    setMinMB(""); setMaxMB("");
    void navigate({ search: (prev) => ({ ...prev, source: "all", kind: "all", range: "all", after: "", before: "", q: "", page: 1 }) });
  }
  const [catalog, setCatalog] = useState<StudyCatalog>(emptyCatalog);
  const current = useRef(catalog);
  const [localFiles, setLocalFiles] = useState<PdfRecord[]>([]);
  const [localFolders, setLocalFolders] = useState<PdfFolder[]>([]);
  const [ready, setReady] = useState(false);
  const [legacy, setLegacy] = useState(false);
  const [folder, setFolder] = useState("all");
  const [grid, setGrid] = useState(true);
  const [minMB, setMinMB] = useState("");
  const [maxMB, setMaxMB] = useState("");
  const previousLocalFilters = useRef({ folder, minMB, maxMB });
  const [syncAfter, setSyncAfter] = useState("");
  const [syncBefore, setSyncBefore] = useState("");
  const [syncKind, setSyncKind] = useState("all");
  const [syncQuery, setSyncQuery] = useState("");
  const [syncPeriod, setSyncPeriod] = useState("all");
  const [advanced, setAdvanced] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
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
  const filesInput = useRef<HTMLInputElement>(null);
  const folderInput = useRef<HTMLInputElement>(null);
  const importInput = useRef<HTMLInputElement>(null);
  const [newFolder, setNewFolder] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [parent, setParent] = useState("");
  const [editItem, setEditItem] = useState<string | null>(null);
  const [viewer, setViewer] = useState<{ id: string; blob: Blob } | null>(null);
  const [authOpen, setAuthOpen] = useState(false);
  const [largeItem, setLargeItem] = useState<StudyItem | null>(null);
  const authFrame = useKeyboardFrame(authOpen);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [vault, setVault] = useState<SessionVault | null>(null);
  const [remember, setRemember] = useState(false);
  const [passphrase, setPassphrase] = useState("");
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
  useEffect(() => {
    folderInput.current?.setAttribute("webkitdirectory", "");
    let active = true;
    Promise.all([loadStudyCatalog(), loadLibrary(), loadTelegramVault()])
      .then(([saved, local, storedVault]) => {
        if (!active) return;
        setLocalFiles(local.files);
        setLocalFolders(local.folders);
        setVault(storedVault);
        update({ ...saved, items: mergeItems(saved.items, local.files.map(fromLocal)) });
        void Promise.all(
          saved.items.map(async (item) => ((await getOfflineMedia(item.id)) ? item.id : null)),
        )
          .then((ids) => {
            if (active) setOfflineIds(ids.filter((id): id is string => id !== null));
          })
          .catch(() => undefined);
      })
      .catch(() => {
        if (active)
          setError("Browser storage is unavailable. Export your catalog before closing this tab.");
      })
      .finally(() => {
        if (active) {
          // The Telegram dialog opens only from a deliberate user action, never on load.
          setReady(true);
        }
      });
    return () => {
      active = false;
      cancelRef.current = true;
      scanControl.current?.abort();
      authAttempt.current++;
      authAnswer.current?.reject(new Error("AUTH_USER_CANCEL"));
      void bridge.current?.disconnect().catch(() => undefined);
    };
  }, []);
  useEffect(() => {
    if (ready) void saveStudyCatalog(catalog).catch((err) => setError(message(err)));
  }, [catalog, ready]);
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
  }, [query, kind, folder, minMB, maxMB, after, before, sourceFilter]);
  useEffect(() => {
    const previous = previousLocalFilters.current;
    if (previous.folder === folder && previous.minMB === minMB && previous.maxMB === maxMB) return;
    previousLocalFilters.current = { folder, minMB, maxMB };
    void navigate({ replace: true, search: (prev) => ({ ...prev, page: 1 }) });
  }, [folder, minMB, maxMB, navigate]);
  const channelOptions = useMemo(() => catalogChannels(catalog), [catalog]);
  const selectedChannel = channelOptions.find((entry) => channelMatchesSource(entry, sourceFilter));
  const filtered = useMemo(
    () =>
      filterStudyItems(catalog.items, { query, kind, folder, sort, minMB, maxMB, after, before, source: sourceFilter, channels: catalog.channels }),
    [catalog.items, catalog.channels, query, kind, folder, sort, minMB, maxMB, after, before, sourceFilter],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 25));
  const activePage = Math.min(page, pages);
  const visible = filtered.slice((activePage - 1) * 25, activePage * 25);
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
    update({
      ...current.current,
      items: mergeItems(current.current.items, records.map(fromLocal)),
    });
    await saveLibrary(nextFolders, nextFiles);
    setNotice(`${records.length} local items added. No file bytes were uploaded.`);
  }
  async function linkFolder() {
    if (!supportsDirectoryPicker()) {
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
        `${result.files.length} items added for this visit. Reselect session files after a reload.`,
      );
    } catch (err) {
      setError(message(err));
    }
  }
  async function login() {
    const attempt = ++authAttempt.current;
    let stage: TelegramAuthStage = "authentication";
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
        if (attempt !== authAttempt.current) {
          await client.disconnect();
          return;
        }
        setVault(encrypted);
      }
      setPassphrase("");
      setConnected(true);
      setAuthOpen(false);
      setAuthStep("idle");
      setApiHash("");
      setPhone("");
      setAnswer("");
      setNotice(
        remember
          ? "Telegram connected. Unlock your encrypted session after a reload."
          : "Telegram connected. Open Telegram connected → Save login for refresh to avoid another OTP after reload.",
      );
      try {
        setDestinations(await client.destinations());
      } catch {
        setNotice(
          "Connected. Saved Messages is available; refresh destinations to list your channels.",
        );
      }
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
      await saveTelegramVault(encrypted);
      // Storage has completed even if the dialog was closed during the write.
      if (bridge.current === client) setVault(encrypted);
      if (attempt !== authAttempt.current) return;
      setNotice(
        "Login saved encrypted. After refresh, enter only your local unlock passphrase; no API details or OTP unless Telegram revokes the session.",
      );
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
    } catch (err) {
      if (attempt !== authAttempt.current) return;
      setError(reportTelegramAuthError(err, stage));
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
      })) {
        received += chunk.byteLength;
        // Telegram's real size can exceed the catalog's; never buffer past the limit.
        if (received > MEMORY_DOWNLOAD_LIMIT)
          throw new Error("This file is too large for this browser. Open it in Telegram instead.");
        parts.push(chunk);
      }
      const blob = new Blob(parts);
      let opened = false;
      if (previewInApp || (item.remote && item.kind === "video")) {
        setViewer({ id: item.id, blob });
        opened = true;
      }
      if (!previewInApp)
        setPendingDownload({ blob, filename: item.name, forLovableChat, item, opened, saved: false });
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy("");
    }
  }
  async function openItem(
    item: StudyItem,
    download = false,
    forLovableChat = false,
    inAppPreview = false,
  ) {
    setError("");
    setNotice("");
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
    let lastPercent = -1;
    const openingProgress = (fraction: number) => {
      const percent = Math.round(fraction * 100);
      if (percent === lastPercent) return;
      lastPercent = percent;
      setBusy(`${download ? "Downloading" : "Opening"} ${item.name}: ${percent}%`);
    };
    let mediaTab: ReturnType<typeof reserveMediaTab> | null = null;
    if (
      download &&
      item.remote &&
      !useDiskPicker &&
      (item.kind === "pdf" || item.kind === "image")
    ) {
      try {
        mediaTab = reserveMediaTab();
      } catch {
        // The download can still finish; a fresh Open file tap will be offered afterward.
      }
    }
    setBusy(`${download ? "Downloading" : "Opening"} ${item.name}`);
    try {
      const saveHandle = saveHandlePromise ? await saveHandlePromise : null;
      if (!download && !inAppPreview && (item.kind === "pdf" || item.kind === "image")) {
        mediaTab = reserveMediaTab();
      }
      let blob: Blob | null = await getOfflineMedia(item.id);
      const record = localFiles.find((file) => file.id === item.localId);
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
            bridge.current.downloadChunks(item, openingProgress),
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
          blob = await bridge.current.preview(item, openingProgress);
        }
      }
      if (!blob) throw new Error("Reselect the local file, or connect its Telegram source.");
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
      } else if (mediaTab && (item.kind === "pdf" || item.kind === "image")) {
        mediaTab.show(blob, item.kind, item.name);
        setNotice("Opened in a new tab.");
      } else setViewer({ id: item.id, blob });
    } catch (err) {
      mediaTab?.close();
      if (!(err instanceof DOMException && err.name === "AbortError")) setError(message(err));
    } finally {
      setBusy("");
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
      folders: [...current.current.folders, { id, name, parentId: parent }],
    });
    setFolder(id);
    setNewFolder(false);
    setFolderName("");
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
    const entry = catalog.folders.find((item) => item.id === id);
    if (!entry) return "Unfiled";
    const parentEntry = catalog.folders.find((item) => item.id === entry.parentId);
    return parentEntry ? `${parentEntry.name} / ${entry.name}` : entry.name;
  }
  async function importCatalog(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const saved = await readCatalogFile(file);
      update({
        version: 1,
        channels: [
          ...new Map(
            [...current.current.channels, ...saved.channels].map((entry) => [entry.id, entry]),
          ).values(),
        ],
        items: mergeItems(current.current.items, saved.items),
        folders: [
          ...new Map(
            [...current.current.folders, ...saved.folders].map((entry) => [entry.id, entry]),
          ).values(),
        ],
      });
      setNotice(
        "Catalog imported. Local file permissions and Telegram login must be restored separately.",
      );
    } catch {
      setError("That file is not a valid study catalog.");
    }
  }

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
            <ChevronLeft />
            Study library
          </Button>
        </div>
        <PdfReceiver />
      </>
    );
  return (
    <div className="files-workspace min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-[1600px] flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-8">
          <div className="flex items-center gap-3">
            <LovableIcon name="library" className="size-6" />
            <p className="text-lg font-semibold">Files</p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              className="hidden sm:inline-flex"
              onClick={() => setLegacy(true)}
            >
              <FolderInput />
              Local PDFs
            </Button>
            <Button variant="ghost" size="sm" onClick={() => setSourcesOpen(!sourcesOpen)}>
              <Search />
              <span className="hidden sm:inline">Channels</span>
            </Button>
            <Button
              variant={connected ? "secondary" : "outline"}
              size="sm"
              onClick={() => setAuthOpen(true)}
            >
              <Send />
              {connected ? "Telegram connected" : vault ? "Unlock Telegram" : "Connect Telegram"}
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button className="rounded-full px-5">
                  New <ChevronDown />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-60 p-2">
                <DropdownMenuItem
                  className="gap-3 p-3"
                  onSelect={() => filesInput.current?.click()}
                >
                  <LovableIcon name="upload" />
                  Add new files
                </DropdownMenuItem>
                <DropdownMenuItem
                  className="gap-3 p-3"
                  onSelect={() => {
                    setParent("");
                    setNewFolder(true);
                  }}
                >
                  <FolderPlus />
                  Create new collection
                </DropdownMenuItem>
                <DropdownMenuItem className="gap-3 p-3" onSelect={() => void linkFolder()}>
                  <FolderInput />
                  Link local folder
                </DropdownMenuItem>
                <DropdownMenuItem className="gap-3 p-3" onSelect={() => setSourcesOpen(true)}>
                  <Send />
                  Import Telegram media
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>
      <div className="mx-auto grid max-w-[1600px] lg:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="hidden lg:block border-b border-border bg-card/60 px-4 py-5 lg:min-h-[calc(100dvh-80px)] lg:border-r lg:border-b-0">
          <div className="mb-4 flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-muted-foreground">
              Collections
            </span>
            <Button
              size="icon"
              variant="ghost"
              aria-label="Create folder"
              title="Create folder"
              onClick={() => {
                setNewFolder(true);
                setParent(folder === "all" || folder === "starred" ? "" : folder);
              }}
            >
              <FolderPlus />
            </Button>
          </div>
          <nav className="flex flex-wrap gap-1 lg:flex-col">
            <Button
              variant={folder === "all" && sourceFilter === "all" ? "secondary" : "ghost"}
              className="justify-start"
              onClick={() => { setFolder("all"); setSourceFilter("all"); }}
            >
              <LovableIcon name="grid" />
              All material <span className="ml-auto text-xs">{catalog.items.length}</span>
            </Button>
            <Button
              variant={folder === "starred" ? "secondary" : "ghost"}
              className="justify-start"
              onClick={() => setFolder("starred")}
            >
              <Star />
              Starred
            </Button>
            {catalog.folders.map((entry) => (
              <div key={entry.id} className="flex min-w-0 items-center">
                <Button
                  variant={folder === entry.id ? "secondary" : "ghost"}
                  className="min-w-0 flex-1 justify-start"
                  onClick={() => setFolder(entry.id)}
                  title={folderPath(entry.id)}
                >
                  <Folder />
                  <span className="truncate">
                    {entry.parentId ? "↳ " : ""}
                    {entry.name}
                  </span>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  title={`Remove ${entry.name}`}
                  aria-label={`Remove ${entry.name}`}
                  onClick={() => removeFolder(entry.id)}
                >
                  <Trash2 className="text-muted-foreground" />
                </Button>
              </div>
            ))}
          </nav>
          <div className="mt-6 flex items-center justify-between border-t border-border pt-4">
            <h2 className="text-xs font-semibold uppercase text-muted-foreground">Channels</h2>
            <Button size="icon" variant="ghost" aria-label="Manage channels" title="Manage channels" onClick={() => setSourcesOpen(!sourcesOpen)}><Plus /></Button>
          </div>
          <nav aria-label="Library channels" className="mt-2 flex max-h-80 flex-col gap-1 overflow-y-auto">
            <Button variant={sourceFilter === "all" ? "secondary" : "ghost"} className="justify-start" aria-pressed={sourceFilter === "all"} onClick={() => { setFolder("all"); setSourceFilter("all"); }}><Send />All sources<span className="ml-auto text-xs tabular-nums">{catalog.items.length}</span></Button>
            {channelOptions.map((entry) => (
              <Button key={entry.id} variant={channelMatchesSource(entry, sourceFilter) ? "secondary" : "ghost"} className="min-w-0 justify-start" title={entry.name} aria-label={`Show channel ${entry.name}`} aria-pressed={channelMatchesSource(entry, sourceFilter)} onClick={() => { setFolder("all"); setSourceFilter(entry.id); }}>
                <Send /><span className="min-w-0 flex-1 truncate text-left">{entry.name}</span><span className="text-xs tabular-nums">{entry.count}</span>
              </Button>
            ))}
            <Button variant={sourceFilter === "local" ? "secondary" : "ghost"} className="justify-start" aria-pressed={sourceFilter === "local"} onClick={() => { setFolder("all"); setSourceFilter("local"); }}><Folder />Local files<span className="ml-auto text-xs tabular-nums">{catalog.items.filter((item) => !item.remote).length}</span></Button>
          </nav>
          <div className="mt-6 hidden border-t border-border pt-5 text-xs leading-5 text-muted-foreground lg:block">
            <ShieldCheck className="mb-2 size-5 text-primary" />
            Local linking never uploads files. Telegram transfers use internet data.
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() =>
                downloadBlob(
                  new Blob([JSON.stringify(current.current, null, 2)], {
                    type: "application/json",
                  }),
                  "study-catalog.json",
                )
              }
            >
              <Download />
              Export catalog
            </Button>
            <Button variant="ghost" size="sm" onClick={() => importInput.current?.click()}>
              <Upload />
              Import catalog
            </Button>
          </div>
        </aside>
        <main className="min-w-0 px-4 pt-6 pb-28 sm:px-8 sm:pb-6">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl break-words">{title}</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {filtered.length} items · {catalog.folders.length} folders ·{" "}
                {formatBytes(filtered.reduce((sum, item) => sum + item.size, 0))} indexed
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  setParent(folder === "all" || folder === "starred" ? "" : folder);
                  setNewFolder(true);
                }}
              >
                <FolderPlus />
                Create collection
              </Button>
              <Button variant="outline" size="sm" onClick={() => importInput.current?.click()}>
                <Upload />
                Import catalog
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  downloadBlob(
                    new Blob([JSON.stringify(current.current, null, 2)], {
                      type: "application/json",
                    }),
                    "study-catalog.json",
                  )
                }
              >
                <Download />
                Export
              </Button>
            </div>
          </div>
          <section aria-label="Quick library filters" className="mb-6 grid min-w-0 grid-cols-2 gap-3 border-y border-border py-4 sm:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
            <label className="col-span-2 min-w-0 text-xs font-medium sm:col-span-1">Channel
              <select aria-label="Quick channel filter" className={`${field} mt-1`} value={selectedChannel?.id ?? sourceFilter} onChange={(event) => { setFolder("all"); setSourceFilter(event.target.value); }}>
                <option value="all">All sources · {catalog.items.length}</option>
                {channelOptions.map((entry) => <option key={entry.id} value={entry.id}>{entry.name} · {entry.count}</option>)}
                <option value="local">Local files · {catalog.items.filter((item) => !item.remote).length}</option>
                {sourceFilter !== "all" && sourceFilter !== "local" && !selectedChannel && <option value={sourceFilter}>{sourceFilter}</option>}
              </select>
            </label>
            <label className="min-w-0 text-xs font-medium">Media type
              <select aria-label="Quick media filter" className={`${field} mt-1`} value={kind} onChange={(event) => setKind(event.target.value)}><option value="all">All media</option>{Object.entries(labels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
            </label>
            <label className="min-w-0 text-xs font-medium">Date range
              <select aria-label="Quick date range" className={`${field} mt-1`} value={period} onChange={(event) => { void navigate({ search: (prev) => ({ ...prev, range: event.target.value, after, before, page: 1 }) }); }}><option value="all">All time</option><option value="7">Last 7 days</option><option value="30">Last 30 days</option><option value="month">This month</option><option value="custom">Custom dates</option></select>
            </label>
            <Button variant="ghost" size="icon" className="self-end" aria-label="Clear library filters" title="Clear library filters" onClick={resetFilters}><X /></Button>
            {period === "custom" && <>
              <label className="min-w-0 text-xs font-medium">From date<input aria-label="Quick from date" type="date" className={`${field} mt-1`} value={after} onChange={(event) => setAfter(event.target.value)} /></label>
              <label className="min-w-0 text-xs font-medium">To date<input aria-label="Quick to date" type="date" className={`${field} mt-1`} value={before} onChange={(event) => setBefore(event.target.value)} /></label>
            </>}
          </section>
          {sourcesOpen && (
            <section className="mb-6 border-y border-border py-4">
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
                  <Send className="absolute top-3 left-3 size-4 text-muted-foreground" />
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
              {connected && (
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
              )}
            </section>
          )}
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
          {folder !== "all" && (
            <Button variant="ghost" size="sm" className="mb-3" onClick={() => setFolder("all")}>
              <ChevronLeft />
              All files
            </Button>
          )}
          {error && (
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
                <X />
              </Button>
            </div>
          )}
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
                <X />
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
                <X />
              </Button>
            </div>
          )}
          {busy && (
            <p role="status" className="mb-4 flex items-center gap-2 text-sm">
              <LoaderCircle className="size-4 animate-spin" />
              {busy}
            </p>
          )}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  {kind === "all" ? "All files" : labels[kind as keyof typeof labels]}{" "}
                  <span className="text-muted-foreground">{filtered.length}</span>
                  <ChevronDown />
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
          <div className="fixed inset-x-0 bottom-0 z-20 border-t border-border bg-background px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:static sm:mb-5 sm:border-0 sm:p-0">
            <div className="relative mx-auto max-w-2xl sm:mx-0">
              <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
              <input
                className={`${field} pl-9 pr-10`}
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
                  onClick={() => setQuery("")}
                >
                  <X />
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
              {visible.map((item) => (
                <StudyFileEntry
                  key={item.id}
                  item={item}
                  grid={grid}
                  selected={selected.includes(item.id)}
                  offline={offlineIds.includes(item.id)}
                  disabled={Boolean(busy) || uploading}
                  draggable={sort === "custom" && !uploading}
                  canUp={sort === "custom" && filtered[0]?.id !== item.id}
                  canDown={sort === "custom" && filtered.at(-1)?.id !== item.id}
                  onSelect={() =>
                    setSelected(
                      selected.includes(item.id)
                        ? selected.filter((id) => id !== item.id)
                        : [...selected, item.id],
                    )
                  }
                  onOpen={() => void openItem(item)}
                  onPreview={() => void openItem(item, false, false, true)}
                  onDownload={() => void openItem(item, true)}
                  onPrepareForLovable={() => void openItem(item, true, true)}
                  onOrganize={() => setEditItem(item.id)}
                  onStar={() => patchItem(item.id, { starred: !item.starred })}
                  onMove={(direction) =>
                    update({
                      ...current.current,
                      items: reorderItem(
                        current.current.items,
                        item.id,
                        direction,
                        filtered.map((entry) => entry.id),
                      ),
                    })
                  }
                  onRemove={() => {
                    if (
                      window.confirm(
                        "Remove this entry from the app? Original files and Telegram messages stay unchanged.",
                      )
                    )
                      update({
                        ...current.current,
                        items: current.current.items.filter((entry) => entry.id !== item.id),
                      });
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
                    if (sort !== "custom" || uploading || a < 0 || b < 0) return;
                    const next = [...current.current.items];
                    const moved = next.splice(a, 1)[0];
                    if (moved) {
                      next.splice(b, 0, moved);
                      update({ ...current.current, items: next });
                    }
                  }}
                />
              ))}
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
          <p className="mt-6 text-xs leading-5 text-muted-foreground">
            Telegram copies are not permanent guarantees. Keep an independent backup. Offline
            reading needs a local file or an explicitly saved copy. Browser storage can be cleared;
            loading this website from scratch offline is not yet supported. In-app remote previews
            are limited to {formatBytes(PREVIEW_LIMIT)}; larger media can be downloaded directly to
            disk.
          </p>
        </main>
      </div>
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
      <Dialog open={newFolder} onOpenChange={setNewFolder}>
        <DialogContent className="w-[calc(100%-2rem)]">
          <DialogTitle>Create a collection</DialogTitle>
          <DialogDescription>
            Organize your library without moving original files.
          </DialogDescription>
          <form onSubmit={createFolder} className="space-y-4">
            <label className="block text-sm">
              Collection name
              <input
                className={`${field} mt-1`}
                aria-label="Folder name"
                value={folderName}
                onChange={(event) => setFolderName(event.target.value)}
                maxLength={80}
                required
              />
            </label>
            <label className="block text-sm">
              Parent folder
              <select
                className={`${field} mt-1`}
                aria-label="Parent folder"
                value={parent}
                onChange={(event) => setParent(event.target.value)}
              >
                <option value="">Library root</option>
                {catalog.folders.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {folderPath(entry.id)}
                  </option>
                ))}
              </select>
            </label>
            <Button type="submit">
              <FolderPlus />
              Create collection
            </Button>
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
                  onChange={(event) => patchItem(editing.id, { tags: event.target.value })}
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
                  <Send />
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
                        <a
                          href={options.telegramLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setLargeItem(null)}
                        >
                          <Send />
                          Open in Telegram
                        </a>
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
          {(connected || vault) && (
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
                void saveTelegramVault(null)
                  .then(() => setVault(null))
                  .catch(() =>
                    setError(
                      "Could not remove the saved session. Clear this website’s browser storage.",
                    ),
                  );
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
              <ShieldCheck />
              Emergency disconnect
            </Button>
          )}
          {connected ? (
            <div className="space-y-4">
              <p className="text-sm">
                Connected. Your account must have access to each source and permission to write to
                the destination.
              </p>
              {vault ? (
                <p className="text-sm">
                  Login saved encrypted. After refresh, unlock with your local passphrase instead of
                  signing in again.
                </p>
              ) : (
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
                    <ShieldCheck />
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
                      setVault(null);
                      void saveTelegramVault(null).catch((err) => setError(message(err)));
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
                else void login();
              }}
            >
              {authStep === "idle" && !vault && (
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
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={remember}
                      onChange={(event) => setRemember(event.target.checked)}
                    />
                    Remember encrypted session on this browser
                  </label>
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
                      void saveTelegramVault(null)
                        .then(() => setVault(null))
                        .catch((err) => setError(message(err)));
                    }}
                  >
                    Forget saved session
                  </Button>
                </>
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
                restrictions are not bypassed. Saved sessions require your unlock passphrase after
                reload. Browser data deletion removes saved sessions. Telegram can expire or revoke
                a session; lifetime connection is not guaranteed.
              </p>
              <div className="sticky -bottom-6 -mx-6 -mb-6 flex flex-wrap gap-2 border-t border-border bg-background px-6 py-3">
                <Button type="submit" disabled={authStep === "connecting"}>
                  <Send />
                  {authStep === "idle"
                    ? vault
                      ? "Unlock"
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
        />
      )}
    </div>
  );
}
