import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  ChevronDown,
  ChevronLeft,
  Download,
  FileText,
  Folder,
  FolderInput,
  FolderPlus,
  Image,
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
  Video,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
} from "@/components/ui/dropdown-menu";
import { PdfReceiver } from "@/components/pdf-receiver";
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
  saveStudyCatalog,
  loadTelegramVault,
  saveTelegramVault,
  getOfflineMedia,
  saveOfflineMedia,
  removeOfflineMedia,
  supportsDirectoryPicker,
} from "@/lib/local-pdf-store";
import { downloadBlob } from "@/lib/deliver-file";
import { formatBytes, type PdfFolder, type PdfRecord } from "@/lib/pdf-utils";
import {
  canUpload,
  emptyCatalog,
  filterStudyItems,
  mediaKind,
  mergeItems,
  normalizeChannel,
  PREVIEW_LIMIT,
  reorderItem,
  type StudyCatalog,
  type StudyItem,
} from "@/lib/study-library";
import { LovableIcon } from "@/components/lovable-icon";
import {
  decryptSession,
  encryptSession,
  type SessionVault,
  type TelegramCredentials,
} from "@/lib/session-vault";
import type { TelegramBridge, TelegramDestination } from "@/lib/telegram-bridge";

const field =
  "w-full min-w-0 rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring";
const icons = { pdf: FileText, image: Image, video: Video, document: BookOpen };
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
  const [catalog, setCatalog] = useState<StudyCatalog>(emptyCatalog);
  const current = useRef(catalog);
  const [localFiles, setLocalFiles] = useState<PdfRecord[]>([]);
  const [localFolders, setLocalFolders] = useState<PdfFolder[]>([]);
  const [ready, setReady] = useState(false);
  const [legacy, setLegacy] = useState(false);
  const [folder, setFolder] = useState("all");
  const [kind, setKind] = useState("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("custom");
  const [minMB, setMinMB] = useState("");
  const [maxMB, setMaxMB] = useState("");
  const [after, setAfter] = useState("");
  const [before, setBefore] = useState("");
  const [advanced, setAdvanced] = useState(false);
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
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
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [vault, setVault] = useState<SessionVault | null>(null);
  const [remember, setRemember] = useState(false);
  const [passphrase, setPassphrase] = useState("");
  const credentials = useRef<TelegramCredentials | null>(null);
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
        if (active) setReady(true);
      });
    return () => {
      active = false;
      cancelRef.current = true;
      scanControl.current?.abort();
      authAnswer.current?.reject(new Error("AUTH_USER_CANCEL"));
      void bridge.current?.disconnect().catch(() => undefined);
    };
  }, []);
  useEffect(() => {
    if (ready) void saveStudyCatalog(catalog).catch((err) => setError(message(err)));
  }, [catalog, ready]);
  useEffect(() => {
    setPage(1);
  }, [query, kind, folder, sort, minMB, maxMB, after, before]);
  const filtered = useMemo(
    () =>
      filterStudyItems(catalog.items, { query, kind, folder, sort, minMB, maxMB, after, before }),
    [catalog.items, query, kind, folder, sort, minMB, maxMB, after, before],
  );
  const pages = Math.max(1, Math.ceil(filtered.length / 25));
  const activePage = Math.min(page, pages);
  const visible = filtered.slice((activePage - 1) * 25, activePage * 25);
  const title =
    folder === "all"
      ? "Files"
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
    setError("");
    setAuthStep("connecting");
    try {
      if (
        !Number.isSafeInteger(Number(apiId)) ||
        Number(apiId) <= 0 ||
        !/^[a-f0-9]{32}$/i.test(apiHash.trim())
      )
        throw new Error("Enter a valid numeric API ID and 32-character API Hash.");
      if (remember && passphrase.length < 12)
        throw new Error("Use an unlock passphrase with at least 12 characters.");
      const { prepareTelegramBrowser } = await import("@/lib/browser-runtime");
      prepareTelegramBrowser();
      const { TelegramBridge } = await import("@/lib/telegram-bridge");
      const client = new TelegramBridge(Number(apiId), apiHash.trim());
      bridge.current = client;
      await client.login(phone, (step) => {
        setAuthStep(step);
        setAnswer("");
        return new Promise((resolve, reject) => {
          authAnswer.current = { resolve, reject };
        });
      });
      credentials.current = {
        apiId: Number(apiId),
        apiHash: apiHash.trim(),
        session: client.session(),
      };
      if (remember) {
        const encrypted = await encryptSession(credentials.current, passphrase);
        await saveTelegramVault(encrypted);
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
          : "Telegram connected for this tab. Reloading requires a new login.",
      );
      try {
        setDestinations(await client.destinations());
      } catch {
        setNotice(
          "Connected. Saved Messages is available; refresh destinations to list your channels.",
        );
      }
    } catch (err) {
      setError(message(err));
      setAuthStep("idle");
      await bridge.current?.disconnect().catch(() => undefined);
      bridge.current = null;
    }
  }
  async function unlock() {
    if (!vault) return;
    setAuthStep("connecting");
    setError("");
    try {
      const saved = await decryptSession(vault, passphrase);
      const { prepareTelegramBrowser } = await import("@/lib/browser-runtime");
      prepareTelegramBrowser();
      const { TelegramBridge } = await import("@/lib/telegram-bridge");
      const client = new TelegramBridge(saved.apiId, saved.apiHash, saved.session);
      bridge.current = client;
      await client.restore();
      credentials.current = saved;
      setConnected(true);
      setAuthOpen(false);
      setPassphrase("");
      setDestinations(await client.destinations());
      setNotice("Saved Telegram session unlocked in this tab.");
    } catch (err) {
      setError(message(err));
      await bridge.current?.disconnect().catch(() => undefined);
      bridge.current = null;
    } finally {
      setAuthStep("idle");
    }
  }
  function closeAuth() {
    authAnswer.current?.reject(new Error("AUTH_USER_CANCEL"));
    authAnswer.current = null;
    setAuthOpen(false);
    setApiHash("");
    setAnswer("");
    setPassphrase("");
    if (!connected) void bridge.current?.disconnect().catch(() => undefined);
  }
  async function scan() {
    if (!bridge.current || !connected) {
      setAuthOpen(true);
      return;
    }
    setError("");
    setBusy("Scanning channel…");
    const controller = new AbortController();
    scanControl.current = controller;
    try {
      const name = normalizeChannel(channel);
      const result = await bridge.current.scan(name, scanOffset, controller.signal, (count) =>
        setBusy(`Scanning: ${count} messages…`),
      );
      update({ ...current.current, items: mergeItems(current.current.items, result.items) });
      setScanOffset(result.nextOffset);
      setScanDone(result.exhausted);
      setNotice(
        `${result.items.length} media items indexed. Only metadata was fetched; opening media uses internet.`,
      );
    } catch (err) {
      setError(message(err));
    } finally {
      setBusy("");
      scanControl.current = null;
    }
  }
  async function openItem(item: StudyItem, download = false) {
    setError("");
    setBusy(`${download ? "Downloading" : "Opening"} ${item.name}`);
    try {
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
        if (download) {
          blob = await saveMediaToDisk(
            item.name,
            bridge.current.downloadChunks(item, (fraction) =>
              setBusy(`Downloading ${item.name}: ${Math.round(fraction * 100)}%`),
            ),
          );
          setNotice(
            "Saved to your chosen folder. Keep this file for offline access and reselect it after reload.",
          );
          download = false;
        } else {
          blob = await bridge.current.preview(item, (fraction) =>
            setBusy(`Opening ${item.name}: ${Math.round(fraction * 100)}%`),
          );
        }
      }
      if (!blob) throw new Error("Reselect the local file, or connect its Telegram source.");
      if (download) {
        downloadBlob(blob, item.name);
        setNotice("Download started. A local copy takes disk space and can be opened offline.");
      } else setViewer({ id: item.id, blob });
    } catch (err) {
      if (!(err instanceof DOMException && err.name === "AbortError")) setError(message(err));
    } finally {
      setBusy("");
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
              {connected ? "Telegram connected" : "Connect Telegram"}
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
              variant={folder === "all" ? "secondary" : "ghost"}
              className="justify-start"
              onClick={() => setFolder("all")}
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
        <main className="min-w-0 px-4 py-6 sm:px-8">
          <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold sm:text-3xl break-words">{title}</h1>
              <p className="mt-2 text-sm text-muted-foreground">
                {catalog.items.length} items · {catalog.folders.length} folders ·{" "}
                {formatBytes(catalog.items.reduce((sum, item) => sum + item.size, 0))} indexed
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
          {sourcesOpen && (
            <section className="mb-6 border-y border-border py-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <div className="relative min-w-0 flex-1">
                  <Send className="absolute top-3 left-3 size-4 text-muted-foreground" />
                  <input
                    aria-label="Telegram channel link"
                    className={`${field} pl-9`}
                    placeholder="Paste a public Telegram channel link"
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
                  onClick={() => void scan()}
                >
                  <Search />
                  {scanOffset ? "Scan next 200" : "Scan channel"}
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
                    className="h-24 min-w-0 flex-col items-start justify-center gap-2 rounded-lg p-4"
                    onClick={() => setFolder(entry.id)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      const id = event.dataTransfer.getData("text/plain");
                      patchItem(id, { folderId: entry.id });
                    }}
                  >
                    <Folder className="text-muted-foreground" />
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
              className="mb-4 flex items-start gap-3 border-l-2 border-primary bg-secondary/50 p-3 text-sm"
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
          {busy && (
            <p role="status" className="mb-4 flex items-center gap-2 text-sm">
              <LoaderCircle className="size-4 animate-spin" />
              {busy}
            </p>
          )}
          <div className="mb-4 flex flex-wrap gap-2">
            {["all", "pdf", "image", "video", "document"].map((type) => (
              <Button
                key={type}
                variant={kind === type ? "default" : "ghost"}
                size="sm"
                onClick={() => setKind(type)}
              >
                {type === "all" ? "All media" : labels[type as keyof typeof labels]}{" "}
                <span className="text-xs opacity-70">
                  {catalog.items.filter((item) => type === "all" || item.kind === type).length}
                </span>
              </Button>
            ))}
          </div>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative min-w-48 flex-1">
              <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
              <input
                className={`${field} pl-9`}
                aria-label="Search library"
                placeholder="Search titles, captions or tags…"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
              />
            </div>
            <select
              aria-label="Sort library"
              className={`${field} w-auto`}
              value={sort}
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="custom">My order</option>
              <option value="name">Name</option>
              <option value="newest">Newest</option>
              <option value="largest">Largest</option>
            </select>
            <Button variant="outline" size="sm" onClick={() => setAdvanced(!advanced)}>
              <LovableIcon name="filter" />
              Filters
            </Button>
          </div>
          {advanced && (
            <div className="mb-4 grid grid-cols-2 gap-3 border-b border-border pb-4 sm:grid-cols-4">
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
                onClick={() => {
                  setMinMB("");
                  setMaxMB("");
                  setAfter("");
                  setBefore("");
                }}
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
            <div className="divide-y divide-border">
              {visible.map((item) => {
                const Icon = icons[item.kind];
                const local = localFiles.some((record) => record.id === item.localId);
                return (
                  <article
                    key={item.id}
                    draggable={sort === "custom" && !uploading}
                    onDragStart={(event) => event.dataTransfer.setData("text/plain", item.id)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      const id = event.dataTransfer.getData("text/plain");
                      const a = current.current.items.findIndex((entry) => entry.id === id);
                      const b = current.current.items.findIndex((entry) => entry.id === item.id);
                      if (sort !== "custom" || a < 0 || b < 0) return;
                      const next = [...current.current.items];
                      const moved = next.splice(a, 1)[0];
                      if (moved) {
                        next.splice(b, 0, moved);
                        update({ ...current.current, items: next });
                      }
                    }}
                    className="group flex flex-wrap items-start gap-3 py-4 sm:flex-nowrap"
                  >
                    <input
                      className="mt-3"
                      type="checkbox"
                      aria-label={`Select ${item.name}`}
                      checked={selected.includes(item.id)}
                      onChange={(event) =>
                        setSelected(
                          event.target.checked
                            ? [...selected, item.id]
                            : selected.filter((id) => id !== item.id),
                        )
                      }
                    />
                    <div
                      className={`flex size-10 shrink-0 items-center justify-center rounded-md ${item.kind === "video" ? "bg-accent/40 text-accent-foreground" : item.kind === "image" ? "bg-secondary text-secondary-foreground" : "bg-primary/10 text-primary"}`}
                    >
                      {item.kind === "pdf" || item.kind === "document" ? (
                        <LovableIcon name="file" className="size-5" />
                      ) : (
                        <Icon className="size-5" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="break-words text-sm font-semibold leading-6">{item.name}</h3>
                      <p
                        className="mt-1 truncate text-xs text-muted-foreground"
                        title={item.caption}
                      >
                        {item.caption || folderPath(item.folderId)}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
                        <span>{formatBytes(item.size)}</span>
                        <span>{new Date(item.date).toLocaleDateString("en-IN")}</span>
                        <span>
                          {item.remote
                            ? local
                              ? "Local + Telegram"
                              : "Telegram source"
                            : local
                              ? "Local file"
                              : "Reselect local file"}
                        </span>
                        {offlineIds.includes(item.id) && (
                          <span className="text-primary">Offline copy</span>
                        )}
                        {item.folderId && (
                          <span className="text-primary">{folderPath(item.folderId)}</span>
                        )}
                        {item.status === "completed" && (
                          <span className="text-primary">Completed</span>
                        )}
                        {item.tags && <span>{item.tags}</span>}
                      </div>
                    </div>
                    <div className="ml-auto flex flex-wrap items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Star ${item.name}`}
                        title="Star"
                        onClick={() => patchItem(item.id, { starred: !item.starred })}
                      >
                        <Star
                          className={
                            item.starred ? "fill-primary text-primary" : "text-muted-foreground"
                          }
                        />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Move ${item.name} up`}
                        title="Move up"
                        disabled={sort !== "custom" || filtered[0]?.id === item.id}
                        onClick={() =>
                          update({
                            ...current.current,
                            items: reorderItem(
                              current.current.items,
                              item.id,
                              -1,
                              filtered.map((entry) => entry.id),
                            ),
                          })
                        }
                      >
                        <ArrowUp />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Move ${item.name} down`}
                        title="Move down"
                        disabled={sort !== "custom" || filtered.at(-1)?.id === item.id}
                        onClick={() =>
                          update({
                            ...current.current,
                            items: reorderItem(
                              current.current.items,
                              item.id,
                              1,
                              filtered.map((entry) => entry.id),
                            ),
                          })
                        }
                      >
                        <ArrowDown />
                      </Button>
                      <Button variant="outline" size="sm" onClick={() => setEditItem(item.id)}>
                        Organize
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={`Download ${item.name}`}
                        title={item.remote ? "Download & open" : "Download"}
                        disabled={Boolean(busy) || uploading}
                        onClick={() => void openItem(item, true)}
                      >
                        <Download />
                      </Button>
                      <Button
                        size="sm"
                        disabled={Boolean(busy) || uploading}
                        onClick={() => void openItem(item)}
                      >
                        {item.kind === "video" ? <Play /> : <BookOpen />}
                        {item.kind === "video" ? "Watch" : "Open"}
                      </Button>
                    </div>
                  </article>
                );
              })}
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
        open={authOpen}
        onOpenChange={(open) => {
          if (!open) closeAuth();
        }}
      >
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-auto">
          <DialogTitle>Telegram connection</DialogTitle>
          <DialogDescription>
            Telegram connects directly; remembered sessions are encrypted in this browser.
          </DialogDescription>
          {connected ? (
            <div className="space-y-4">
              <p className="text-sm">
                Connected. Your account must have access to each source and permission to write to
                the destination.
              </p>
              <Button
                variant="outline"
                disabled={uploading}
                onClick={() => {
                  setBusy("Disconnecting Telegram…");
                  void bridge.current
                    ?.logout()
                    .catch((err) => setError(message(err)))
                    .finally(() => {
                      bridge.current = null;
                      credentials.current = null;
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
                      type="tel"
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
                      Unlock passphrase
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
                    type={authStep === "password" ? "password" : "text"}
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
              <Button type="submit" disabled={authStep === "connecting"}>
                <Send />
                {authStep === "idle" ? (vault ? "Unlock" : "Connect") : "Continue"}
              </Button>
              <p className="text-xs leading-5 text-muted-foreground">
                Use only material you are authorized to access. Protected content and channel
                restrictions are not bypassed. Saved sessions require your unlock passphrase after
                reload. Browser data deletion removes saved sessions.
              </p>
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
