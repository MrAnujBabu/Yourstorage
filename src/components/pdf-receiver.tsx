import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronLeft,
  ChevronRight,
  CloudOff,
  Download,
  FileText,
  Files,
  FolderInput,
  FolderOpen,
  HardDrive,
  Laptop,
  ListOrdered,
  LoaderCircle,
  LockKeyhole,
  PackageCheck,
  RefreshCw,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { useNavigate, useSearch } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";

import {
  createSessionPdfLibrary,
  getPdfFile,
  loadLibrary,
  pickPdfFolder,
  saveLibrary,
  scanDirectory,
  supportsDirectoryPicker,
  ensureReadPermission,
  type ScanProgress,
} from "@/lib/local-pdf-store";
import { deliverFile } from "@/lib/deliver-file";
import {
  createTelegramManifest,
  createTelegramPlan,
} from "@/lib/telegram-plan";
import {
  filterAndSortPdfs,
  formatBytes,
  normalizePdfSort,
  type PdfFolder,
  type PdfRecord,
} from "@/lib/pdf-utils";

const PAGE_SIZE = 25;

function readableError(error: unknown): string {
  return error instanceof Error ? error.message : "Something went wrong. Please try again.";
}

function isPickerCancellation(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

function formatModified(timestamp: number): string {
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(timestamp));
}

export function PdfReceiver() {
  const search = useSearch({ from: "/" });
  const navigate = useNavigate({ from: "/" });
  const folderInputRef = useRef<HTMLInputElement>(null);
  const filesInputRef = useRef<HTMLInputElement>(null);
  const [folders, setFolders] = useState<PdfFolder[]>([]);
  const [files, setFiles] = useState<PdfRecord[]>([]);
  const [ready, setReady] = useState(false);
  const [directorySupport, setDirectorySupport] = useState(false);
  const [scanning, setScanning] = useState(false);
  const [activeFolderId, setActiveFolderId] = useState<string | null>(null);
  const [progress, setProgress] = useState<ScanProgress>({ entries: 0, pdfs: 0 });
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [planEnabled, setPlanEnabled] = useState(false);

  useEffect(() => {
    setDirectorySupport(supportsDirectoryPicker());
    folderInputRef.current?.setAttribute("webkitdirectory", "");
    folderInputRef.current?.setAttribute("directory", "");

    let active = true;
    loadLibrary()
      .then((snapshot) => {
        if (!active) return;
        setFolders(snapshot.folders);
        setFiles(snapshot.files);
      })
      .catch(() => {
        if (active) {
          setNotice("Folder links cannot be remembered in this browser, but local selection still works.");
        }
      })
      .finally(() => {
        if (active) setReady(true);
      });

    return () => {
      active = false;
    };
  }, []);

  const sort = normalizePdfSort(search.sort);
  const filteredFiles = useMemo(
    () => filterAndSortPdfs(files, search.q, sort),
    [files, search.q, sort],
  );
  const totalBytes = useMemo(
    () => files.reduce((total, file) => total + file.size, 0),
    [files],
  );
  const transferPlan = useMemo(
    () => (planEnabled ? createTelegramPlan(files) : null),
    [files, planEnabled],
  );
  const pageCount = Math.max(1, Math.ceil(filteredFiles.length / PAGE_SIZE));
  const requestedPage = Math.max(1, search.page);
  const currentPage = Math.min(requestedPage, pageCount);
  const visibleFiles = filteredFiles.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  async function persistSnapshot(
    nextFolders: PdfFolder[],
    nextFiles: PdfRecord[],
  ): Promise<boolean> {
    try {
      await saveLibrary(nextFolders, nextFiles);
      return true;
    } catch {
      return false;
    }
  }

  async function handleLinkFolder(): Promise<void> {
    setError("");
    setNotice("");
    if (!supportsDirectoryPicker()) {
      folderInputRef.current?.click();
      return;
    }

    setScanning(true);
    setActiveFolderId(null);
    setProgress({ entries: 0, pdfs: 0 });
    try {
      const result = await pickPdfFolder(setProgress);
      const nextFolders = [...folders, ...result.folders];
      const nextFiles = [...files, ...result.files];
      setFolders(nextFolders);
      setFiles(nextFiles);
      const saved = await persistSnapshot(nextFolders, nextFiles);
      setNotice(
        saved
          ? `${result.files.length.toLocaleString("en-IN")} PDFs linked. Nothing was uploaded.`
          : "PDFs are ready for this visit, but this browser could not remember the folder link.",
      );
      void navigate({ search: (previous) => ({ ...previous, page: 1 }) });
    } catch (caughtError) {
      if (!isPickerCancellation(caughtError)) setError(readableError(caughtError));
    } finally {
      setScanning(false);
    }
  }

  function handleSessionSelection(event: ChangeEvent<HTMLInputElement>): void {
    const input = event.currentTarget;
    const selectedFiles = Array.from(input.files ?? []);
    input.value = "";
    setError("");
    setNotice("");

    try {
      const result = createSessionPdfLibrary(selectedFiles);
      setFolders((current) => [...current, ...result.folders]);
      setFiles((current) => [...current, ...result.files]);
      setNotice(
        `${result.files.length.toLocaleString("en-IN")} PDFs ready for this visit. Nothing was uploaded.`,
      );
      void navigate({ search: (previous) => ({ ...previous, page: 1 }) });
    } catch (caughtError) {
      setError(readableError(caughtError));
    }
  }

  async function handleRescan(folder: PdfFolder): Promise<void> {
    if (!folder.handle) return;
    setError("");
    setNotice("");
    setScanning(true);
    setActiveFolderId(folder.id);
    setProgress({ entries: 0, pdfs: 0 });

    try {
      if (!(await ensureReadPermission(folder.handle))) {
        throw new Error("Folder permission was not granted. Your existing files are unchanged.");
      }
      const scannedFiles = await scanDirectory(folder.handle, folder.id, setProgress);
      const nextFiles = [
        ...files.filter((file) => file.rootId !== folder.id),
        ...scannedFiles,
      ];
      setFiles(nextFiles);
      const saved = await persistSnapshot(folders, nextFiles);
      setNotice(
        saved
          ? `${folder.name} is up to date. ${scannedFiles.length.toLocaleString("en-IN")} PDFs found.`
          : "Folder refreshed for this visit, but the changes could not be remembered.",
      );
    } catch (caughtError) {
      setError(readableError(caughtError));
    } finally {
      setScanning(false);
      setActiveFolderId(null);
    }
  }

  function handleUnlink(folder: PdfFolder): void {
    const nextFolders = folders.filter((item) => item.id !== folder.id);
    const nextFiles = files.filter((file) => file.rootId !== folder.id);
    setFolders(nextFolders);
    setFiles(nextFiles);
    if (nextFiles.length === 0) setPlanEnabled(false);
    setError("");
    void persistSnapshot(nextFolders, nextFiles).then(() => {
      setNotice(`${folder.name} was unlinked. No files on your laptop were deleted.`);
    });
  }

  async function handleFileAction(record: PdfRecord, action: "open" | "download") {
    const actionId = `${record.id}:${action}`;
    setBusyAction(actionId);
    setError("");
    try {
      const folder = folders.find((item) => item.id === record.rootId);
      const file = await getPdfFile(record, folder);
      const url = URL.createObjectURL(file);
      const anchor = document.createElement("a");
      anchor.href = url;
      if (action === "download") {
        anchor.download = record.name;
      } else {
        anchor.target = "_blank";
        anchor.rel = "noopener noreferrer";
      }
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (caughtError) {
      setError(readableError(caughtError));
    } finally {
      setBusyAction(null);
    }
  }

  function handleDownloadPlan(): void {
    if (!transferPlan) return;
    const manifest = createTelegramManifest(transferPlan, new Date().toISOString());
    const blob = new Blob([JSON.stringify(manifest, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    setError("");
    void deliverFile(blob, "pdf-receiver-telegram-plan.json")
      .then(() => setNotice("Telegram batch plan downloaded. No PDFs were uploaded."))
      .catch((caughtError) => setError(readableError(caughtError)));
  }

  return (
    <div className="min-h-screen overflow-hidden bg-background text-foreground">
      <header className="border-b border-border/80">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-5 py-5 sm:px-8 lg:px-12">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-bold tracking-[-0.08em] text-primary">PDF/</span>
            <span className="text-sm font-bold tracking-tight">Receiver</span>
          </div>
          <div className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-foreground">
            <span className="size-1.5 rounded-full bg-primary" />
            Local mode
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1440px] px-5 pb-16 sm:px-8 lg:px-12">
        <section className="paper-grid -mx-5 border-b border-border px-5 py-12 sm:-mx-8 sm:px-8 sm:py-16 lg:-mx-12 lg:px-12 lg:py-20">
          <div className="grid items-center gap-10 lg:grid-cols-[minmax(0,1.2fr)_minmax(340px,0.8fr)] lg:gap-16">
            <div>
              <div className="mb-5 flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
                <LockKeyhole className="size-3.5" />
                Private by design · No uploads
              </div>
              <h1 className="max-w-4xl text-[2.75rem] font-black leading-[0.98] tracking-[-0.055em] sm:text-6xl lg:text-[5.25rem]">
                Your biggest PDF folder.
                <span className="mt-2 block text-primary">Ready in seconds.</span>
              </h1>
              <p className="mt-6 max-w-2xl text-base leading-7 text-muted-foreground sm:text-lg">
                Link a folder from this laptop—even one around 40 GB. PDF Receiver reads file names and sizes, while every PDF stays exactly where it is.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => void handleLinkFolder()}
                  disabled={scanning}
                  className="group inline-flex min-h-12 items-center justify-center gap-3 rounded-lg bg-primary px-5 py-3 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-wait disabled:opacity-70"
                >
                  {scanning ? (
                    <LoaderCircle className="size-4 animate-spin" />
                  ) : (
                    <FolderInput className="size-4" />
                  )}
                  {scanning ? "Reading folder…" : "Link PDF folder"}
                  {!scanning && (
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => filesInputRef.current?.click()}
                  disabled={scanning}
                  className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-border bg-card px-5 py-3 text-sm font-bold transition hover:bg-secondary disabled:opacity-60"
                >
                  <Files className="size-4" />
                  Add PDF files
                </button>
              </div>
              <p className="mt-4 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-primary" />
                {ready && !directorySupport
                  ? "This browser supports local file selection for the current visit. Chrome or Edge can also remember folder links."
                  : "Chrome or Edge recommended. Folder access is read-only and can be removed anytime."}
              </p>
            </div>

            <div className="relative overflow-hidden rounded-2xl bg-primary p-6 text-primary-foreground shadow-xl sm:p-8">
              <div className="absolute -right-12 -top-12 size-44 rounded-full border border-primary-foreground/10" />
              <div className="absolute -right-6 -top-6 size-28 rounded-full border border-primary-foreground/10" />
              <div className="relative">
                <div className="flex items-center justify-between gap-4">
                  <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-primary-foreground/65">
                    Internet data used
                  </span>
                  <CloudOff className="size-5 text-primary-foreground/70" />
                </div>
                <div className="mt-5 text-6xl font-black tracking-[-0.06em] sm:text-7xl">0 B</div>
                <p className="mt-2 text-sm text-primary-foreground/70">for local folder import</p>

                <div className="mt-8 space-y-3 border-t border-primary-foreground/15 pt-6">
                  {[
                    { icon: Laptop, label: "Your laptop", detail: "Original PDF folder" },
                    { icon: HardDrive, label: "This browser", detail: "Names + sizes only" },
                    { icon: FileText, label: "Open locally", detail: "No cloud copy" },
                  ].map((step, index) => (
                    <div key={step.label} className="flex items-center gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-foreground/10">
                        <step.icon className="size-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-semibold">{step.label}</div>
                        <div className="text-xs text-primary-foreground/60">{step.detail}</div>
                      </div>
                      {index < 2 && <ArrowRight className="size-3.5 text-primary-foreground/35" />}
                      {index === 2 && <Check className="size-4 text-primary-foreground/75" />}
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        <input
          ref={folderInputRef}
          data-testid="pdf-folder-input"
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="hidden"
          onChange={handleSessionSelection}
        />
        <input
          ref={filesInputRef}
          data-testid="pdf-files-input"
          type="file"
          accept="application/pdf,.pdf"
          multiple
          className="hidden"
          onChange={handleSessionSelection}
        />

        <section aria-label="Library summary" className="grid grid-cols-2 border-b border-border lg:grid-cols-4">
          {[
            { label: "PDFs linked", value: files.length.toLocaleString("en-IN"), icon: FileText },
            { label: "Total local size", value: formatBytes(totalBytes), icon: HardDrive },
            { label: "Folders", value: folders.length.toLocaleString("en-IN"), icon: FolderOpen },
            { label: "Uploaded", value: "0 B", icon: CloudOff },
          ].map((stat) => (
            <div key={stat.label} className="border-r border-border px-4 py-6 last:border-r-0 sm:px-6 lg:py-7">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                <stat.icon className="size-3.5" />
                {stat.label}
              </div>
              <div className="mt-2 truncate text-2xl font-extrabold tracking-[-0.04em] sm:text-3xl">
                {stat.value}
              </div>
            </div>
          ))}
        </section>

        {(notice || error) && (
          <div
            role={error ? "alert" : "status"}
            className={`mt-6 flex items-start gap-3 rounded-lg border px-4 py-3 text-sm leading-6 ${
              error
                ? "border-destructive/30 bg-destructive/5 text-destructive"
                : "border-primary/20 bg-secondary text-secondary-foreground"
            }`}
          >
            {error ? <CloudOff className="mt-1 size-4 shrink-0" /> : <Check className="mt-1 size-4 shrink-0" />}
            <span>{error || notice}</span>
          </div>
        )}

        {transferPlan && (
          <section
            aria-labelledby="transfer-plan-heading"
            className="mt-8 overflow-hidden rounded-2xl border border-primary/20 bg-card"
          >
            <div className="grid gap-6 bg-primary p-5 text-primary-foreground sm:p-6 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-center">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-foreground/65">
                  <PackageCheck className="size-4" />
                  Mediator · Local preparation
                </div>
                <h2 id="transfer-plan-heading" className="mt-3 text-2xl font-extrabold tracking-[-0.035em] sm:text-3xl">
                  {transferPlan.arrangedFiles.length.toLocaleString("en-IN")} PDFs arranged for Telegram.
                </h2>
                <p className="mt-2 max-w-2xl text-sm leading-6 text-primary-foreground/70">
                  Original folder paths and natural chapter order are preserved. This is a send plan only—nothing has connected or uploaded.
                </p>
              </div>
              <div className="flex flex-col gap-2 sm:flex-row lg:justify-end">
                <button
                  type="button"
                  onClick={handleDownloadPlan}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-primary-foreground px-4 py-2.5 text-sm font-bold text-primary transition hover:opacity-90"
                >
                  <Download className="size-4" />
                  Download plan
                </button>
                <button
                  type="button"
                  onClick={() => setPlanEnabled(false)}
                  className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-primary-foreground/20 px-4 py-2.5 text-sm font-semibold text-primary-foreground transition hover:bg-primary-foreground/10"
                >
                  <X className="size-4" />
                  Clear plan
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 border-b border-border lg:grid-cols-4">
              {[
                { label: "Batches", value: transferPlan.batches.length.toLocaleString("en-IN") },
                { label: "Ready to send", value: formatBytes(transferPlan.sendableBytes) },
                { label: "Over target", value: transferPlan.oversizedFiles.length.toLocaleString("en-IN") },
                { label: "Batch target", value: formatBytes(transferPlan.targetBytes) },
              ].map((stat) => (
                <div key={stat.label} className="border-r border-border px-4 py-4 last:border-r-0 sm:px-6">
                  <div className="text-[10px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">
                    {stat.label}
                  </div>
                  <div className="mt-1 text-xl font-extrabold tracking-tight">{stat.value}</div>
                </div>
              ))}
            </div>

            {transferPlan.oversizedFiles.length > 0 && (
              <div role="alert" className="flex items-start gap-3 border-b border-destructive/20 bg-destructive/5 px-5 py-4 text-sm text-destructive sm:px-6">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                <div>
                  <strong className="font-bold">
                    {transferPlan.oversizedFiles.length.toLocaleString("en-IN")} PDFs exceed your {formatBytes(transferPlan.targetBytes)} target.
                  </strong>
                  <div className="mt-1 text-xs leading-5">
                    {transferPlan.oversizedFiles.map((file) => file.relativePath).join(", ")}. Split or reduce these files before the future transfer.
                  </div>
                </div>
              </div>
            )}

            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-sm font-extrabold">Planned send order</h3>
                <span className="font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                  Folder path → natural file order
                </span>
              </div>
              {transferPlan.batches.length > 0 ? (
                <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {transferPlan.batches.map((batch) => (
                    <article key={batch.number} className="rounded-xl border border-border bg-background p-4">
                      <div className="flex items-center justify-between gap-3">
                        <div className="font-mono text-[10px] font-bold uppercase tracking-[0.16em] text-primary">
                          Batch {String(batch.number).padStart(2, "0")}
                        </div>
                        <div className="text-xs font-bold">{formatBytes(batch.totalBytes)}</div>
                      </div>
                      <div className="mt-1 text-[11px] text-muted-foreground">
                        {batch.files.length.toLocaleString("en-IN")} PDFs · send sequentially
                      </div>
                      <ol className="mt-3 space-y-2">
                        {batch.files.slice(0, 4).map((file) => (
                          <li key={file.id} className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 text-xs">
                            <span className="truncate" title={file.relativePath}>{file.relativePath}</span>
                            <span className="text-muted-foreground">{formatBytes(file.size)}</span>
                          </li>
                        ))}
                      </ol>
                      {batch.files.length > 4 && (
                        <div className="mt-3 border-t border-border pt-2 text-[11px] text-muted-foreground">
                          + {(batch.files.length - 4).toLocaleString("en-IN")} more in the downloaded plan
                        </div>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="mt-4 rounded-lg bg-secondary p-4 text-sm text-secondary-foreground">
                  No PDFs fit the current target. Reduce the flagged files, then prepare the plan again.
                </p>
              )}
            </div>
          </section>
        )}

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section aria-labelledby="library-heading" className="min-w-0">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
                  On-device library
                </div>
                <h2 id="library-heading" className="mt-1 text-2xl font-extrabold tracking-[-0.035em]">
                  Your PDFs
                </h2>
              </div>
              {files.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  {filteredFiles.length.toLocaleString("en-IN")} of {files.length.toLocaleString("en-IN")} PDFs
                </span>
              )}
            </div>

            {folders.length > 0 && (
              <div className="mt-5 space-y-2">
                {folders.map((folder) => (
                  <div
                    key={folder.id}
                    className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 rounded-lg border border-border bg-card px-3 py-2.5"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <FolderOpen className="size-4 shrink-0 text-primary" />
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">{folder.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {folder.source === "directory" ? "Folder link remembered" : "Available this visit only"}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      {folder.source === "directory" && (
                        <button
                          type="button"
                          onClick={() => void handleRescan(folder)}
                          disabled={scanning}
                          className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-50"
                          aria-label={`Rescan ${folder.name}`}
                          title="Rescan folder"
                        >
                          <RefreshCw className={`size-3.5 ${activeFolderId === folder.id ? "animate-spin" : ""}`} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleUnlink(folder)}
                        className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-destructive/10 hover:text-destructive"
                        aria-label={`Unlink ${folder.name}`}
                        title="Unlink folder; does not delete files"
                      >
                        <Trash2 className="size-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {files.length > 0 && (
              <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
                <label className="relative block">
                  <span className="sr-only">Search PDFs</span>
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    value={search.q}
                    onChange={(event) =>
                      void navigate({
                        replace: true,
                        search: (previous) => ({
                          ...previous,
                          q: event.target.value,
                          page: 1,
                        }),
                      })
                    }
                    placeholder="Search by file name or folder…"
                    className="h-11 w-full rounded-lg border border-input bg-card pl-10 pr-4 text-sm outline-hidden transition placeholder:text-muted-foreground focus:ring-3 focus:ring-ring/30"
                  />
                </label>
                <label>
                  <span className="sr-only">Sort PDFs</span>
                  <select
                    value={sort}
                    onChange={(event) =>
                      void navigate({
                        search: (previous) => ({
                          ...previous,
                          sort: event.target.value,
                          page: 1,
                        }),
                      })
                    }
                    className="h-11 w-full rounded-lg border border-input bg-card px-3 text-sm font-medium outline-hidden focus:ring-3 focus:ring-ring/30"
                  >
                    <option value="name">Name A–Z</option>
                    <option value="newest">Newest first</option>
                    <option value="largest">Largest first</option>
                  </select>
                </label>
              </div>
            )}

            {scanning && (
              <div role="status" className="mt-6 overflow-hidden rounded-lg border border-primary/20 bg-secondary p-4">
                <div className="flex items-center gap-3 text-sm font-semibold">
                  <LoaderCircle className="size-4 animate-spin text-primary" />
                  Reading folder structure, not uploading PDFs
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {progress.entries.toLocaleString("en-IN")} entries checked · {progress.pdfs.toLocaleString("en-IN")} PDFs found
                </div>
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-primary/10">
                  <div className="scan-line h-full w-1/3 rounded-full bg-primary" />
                </div>
              </div>
            )}

            {!ready ? (
              <div className="mt-6 flex items-center gap-3 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin" />
                Restoring your local library…
              </div>
            ) : files.length === 0 && !scanning ? (
              <div className="mt-6 rounded-2xl border border-dashed border-primary/30 bg-card px-6 py-12 text-center sm:py-16">
                <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-secondary text-primary">
                  <FolderInput className="size-6" />
                </div>
                <h3 className="mt-5 text-xl font-extrabold tracking-tight">Link your first PDF folder</h3>
                <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                  Select the folder where your PDFs already live. Large files are not copied, so there is no 40 GB upload wait.
                </p>
                <button
                  type="button"
                  onClick={() => void handleLinkFolder()}
                  className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition hover:bg-primary/90"
                >
                  Choose folder
                  <ArrowRight className="size-4" />
                </button>
              </div>
            ) : filteredFiles.length === 0 && !scanning ? (
              <div className="mt-6 rounded-xl border border-border bg-card px-6 py-12 text-center">
                <Search className="mx-auto size-6 text-muted-foreground" />
                <h3 className="mt-4 font-bold">No PDFs match “{search.q}”</h3>
                <button
                  type="button"
                  onClick={() =>
                    void navigate({ search: (previous) => ({ ...previous, q: "", page: 1 }) })
                  }
                  className="mt-3 text-sm font-semibold text-primary underline underline-offset-4"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <div className="mt-6 overflow-hidden rounded-xl border border-border bg-card">
                <div className="divide-y divide-border">
                  {visibleFiles.map((file) => {
                    const openBusy = busyAction === `${file.id}:open`;
                    const downloadBusy = busyAction === `${file.id}:download`;
                    return (
                      <article key={file.id} className="group grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 p-4 transition hover:bg-secondary/45 sm:gap-4 sm:px-5">
                        <div className="flex size-10 items-center justify-center rounded-lg bg-secondary text-primary">
                          <FileText className="size-4" />
                        </div>
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-bold" title={file.name}>
                            {file.name}
                          </h3>
                          <p className="mt-1 truncate text-xs text-muted-foreground" title={file.relativePath}>
                            {file.rootName} / {file.relativePath}
                          </p>
                          <div className="mt-1.5 flex items-center gap-2 font-mono text-[10px] uppercase tracking-wide text-muted-foreground">
                            <span>{formatBytes(file.size)}</span>
                            <span aria-hidden="true">·</span>
                            <span>{formatModified(file.lastModified)}</span>
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <button
                            type="button"
                            onClick={() => void handleFileAction(file, "download")}
                            disabled={busyAction !== null}
                            className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-50"
                            aria-label={`Download ${file.name}`}
                            title="Save a local copy"
                          >
                            {downloadBusy ? <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleFileAction(file, "open")}
                            disabled={busyAction !== null}
                            className="inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-background px-2.5 text-xs font-bold transition hover:border-primary/30 hover:bg-secondary disabled:opacity-50 sm:px-3"
                            aria-label={`Open ${file.name}`}
                          >
                            {openBusy ? <LoaderCircle className="size-3.5 animate-spin" /> : <ArrowUpRight className="size-3.5" />}
                            <span className="hidden sm:inline">Open</span>
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>

                {pageCount > 1 && (
                  <div className="flex items-center justify-between gap-4 border-t border-border bg-secondary/30 px-4 py-3">
                    <span className="text-xs text-muted-foreground">
                      Page {currentPage} of {pageCount}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={currentPage <= 1}
                        onClick={() =>
                          void navigate({
                            search: (previous) => ({ ...previous, page: currentPage - 1 }),
                          })
                        }
                        className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-card disabled:opacity-40"
                        aria-label="Previous page"
                      >
                        <ChevronLeft className="size-4" />
                      </button>
                      <button
                        type="button"
                        disabled={currentPage >= pageCount}
                        onClick={() =>
                          void navigate({
                            search: (previous) => ({ ...previous, page: currentPage + 1 }),
                          })
                        }
                        className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-card disabled:opacity-40"
                        aria-label="Next page"
                      >
                        <ChevronRight className="size-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>

          <aside className="space-y-5 lg:sticky lg:top-6">
            <section className="rounded-2xl bg-primary p-6 text-primary-foreground">
              <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-primary-foreground/65">
                <ShieldCheck className="size-4" />
                Local means local
              </div>
              <h2 className="mt-4 text-2xl font-extrabold tracking-[-0.035em]">Your files never leave this laptop.</h2>
              <ul className="mt-5 space-y-4">
                {[
                  "PDFs stay in their original laptop folder.",
                  "Only folder links, names and sizes are remembered.",
                  "Opening a PDF reads it directly from your laptop.",
                ].map((item) => (
                  <li key={item} className="flex items-start gap-3 text-sm leading-6 text-primary-foreground/80">
                    <Check className="mt-1 size-4 shrink-0 text-primary-foreground" />
                    {item}
                  </li>
                ))}
              </ul>
            </section>

            <section className="rounded-2xl border border-border bg-card p-6">
              <div className="flex items-center gap-2 font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
                <Send className="size-4" />
                Future MTProto transfer
              </div>
              <h2 className="mt-4 text-xl font-extrabold tracking-tight">Whole folder. One send queue.</h2>
              <p className="mt-3 text-sm leading-6 text-muted-foreground">
                Prepare every linked PDF around your <strong className="font-bold text-foreground">2 GB target</strong>. The future MTProto sender can process each batch sequentially—no one-by-one selection.
              </p>
              <button
                type="button"
                onClick={() => {
                  setPlanEnabled(true);
                  setError("");
                  setNotice("All linked PDFs were arranged locally. Nothing was uploaded.");
                }}
                disabled={files.length === 0 || planEnabled}
                className="mt-5 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <ListOrdered className="size-4" />
                {planEnabled ? "All PDFs planned" : "Prepare all PDFs"}
              </button>
              <div className="mt-4 rounded-lg bg-secondary p-4 text-xs leading-5 text-secondary-foreground">
                No Telegram connection yet. Standard Bot API remains limited to 50 MB; your custom MTProto setup and any real transfer come later.
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card p-6">
              <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-muted-foreground">
                Good to know
              </div>
              <dl className="mt-4 space-y-4 text-sm">
                <div>
                  <dt className="font-bold">Does unlinking delete PDFs?</dt>
                  <dd className="mt-1 leading-6 text-muted-foreground">Never. It only removes the browser's folder link.</dd>
                </div>
                <div>
                  <dt className="font-bold">Can another device see these?</dt>
                  <dd className="mt-1 leading-6 text-muted-foreground">Not in local mode. That would require a real upload.</dd>
                </div>
              </dl>
            </section>
          </aside>
        </div>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-5 py-6 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-8 lg:px-12">
          <span>PDF Receiver · Read-only local access</span>
          <span className="flex items-center gap-2">
            <LockKeyhole className="size-3.5" />
            No uploads. No cloud copy. No file deletion.
          </span>
        </div>
      </footer>
    </div>
  );
}
