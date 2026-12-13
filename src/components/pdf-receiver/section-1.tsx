import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight, Download, FileText, FolderInput, FolderOpen, LoaderCircle, RefreshCw, Search, Trash2 } from "lucide-react";

import { formatBytes } from "@/lib/pdf-utils";
import type { Context } from "./context";
import * as Shared from "./shared";

const formatModified = Shared.formatModified;
export function renderSection1(ctx: Context) { return (<section aria-labelledby="library-heading" className="min-w-0">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="font-mono text-[10px] font-semibold uppercase tracking-[0.18em] text-primary">
                  On-device library
                </div>
                <h2 id="library-heading" className="mt-1 text-2xl font-extrabold tracking-[-0.035em]">
                  Your PDFs
                </h2>
              </div>
              {ctx.files.length > 0 && (
                <span className="text-xs text-muted-foreground">
                  {ctx.filteredFiles.length.toLocaleString("en-IN")} of {ctx.files.length.toLocaleString("en-IN")} PDFs
                </span>
              )}
            </div>

            {ctx.folders.length > 0 && (
              <div className="mt-5 space-y-2">
                {ctx.folders.map((folder) => (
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
                          onClick={() => void ctx.handleRescan(folder)}
                          disabled={ctx.scanning}
                          className="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-50"
                          aria-label={`Rescan ${folder.name}`}
                          title="Rescan folder"
                        >
                          <RefreshCw className={`size-3.5 ${ctx.activeFolderId === folder.id ? "animate-spin" : ""}`} />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => ctx.handleUnlink(folder)}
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

            {ctx.files.length > 0 && (
              <div className="mt-6 grid gap-3 sm:grid-cols-[minmax(0,1fr)_170px]">
                <label className="relative block">
                  <span className="sr-only">Search PDFs</span>
                  <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    type="search"
                    value={ctx.search.q}
                    onChange={(event) =>
                      void ctx.navigate({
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
                    value={ctx.sort}
                    onChange={(event) =>
                      void ctx.navigate({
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

            {ctx.scanning && (
              <div role="status" className="mt-6 overflow-hidden rounded-lg border border-primary/20 bg-secondary p-4">
                <div className="flex items-center gap-3 text-sm font-semibold">
                  <LoaderCircle className="size-4 animate-spin text-primary" />
                  Reading folder structure, not uploading PDFs
                </div>
                <div className="mt-2 text-xs text-muted-foreground">
                  {ctx.progress.entries.toLocaleString("en-IN")} entries checked · {ctx.progress.pdfs.toLocaleString("en-IN")} PDFs found
                </div>
                <div className="mt-3 h-1 overflow-hidden rounded-full bg-primary/10">
                  <div className="scan-line h-full w-1/3 rounded-full bg-primary" />
                </div>
              </div>
            )}

            {!ctx.ready ? (
              <div className="mt-6 flex items-center gap-3 rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
                <LoaderCircle className="size-4 animate-spin" />
                Restoring your local library…
              </div>
            ) : ctx.files.length === 0 && !ctx.scanning ? (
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
                  onClick={() => void ctx.handleLinkFolder()}
                  className="mt-6 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground transition hover:bg-primary/90"
                >
                  Choose folder
                  <ArrowRight className="size-4" />
                </button>
              </div>
            ) : ctx.filteredFiles.length === 0 && !ctx.scanning ? (
              <div className="mt-6 rounded-xl border border-border bg-card px-6 py-12 text-center">
                <Search className="mx-auto size-6 text-muted-foreground" />
                <h3 className="mt-4 font-bold">No PDFs match “{ctx.search.q}”</h3>
                <button
                  type="button"
                  onClick={() =>
                    void ctx.navigate({ search: (previous) => ({ ...previous, q: "", page: 1 }) })
                  }
                  className="mt-3 text-sm font-semibold text-primary underline underline-offset-4"
                >
                  Clear search
                </button>
              </div>
            ) : (
              <div className="mt-6 overflow-hidden rounded-xl border border-border bg-card">
                <div className="divide-y divide-border">
                  {ctx.visibleFiles.map((file) => {
                    const openBusy = ctx.busyAction === `${file.id}:open`;
                    const downloadBusy = ctx.busyAction === `${file.id}:download`;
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
                            onClick={() => void ctx.handleFileAction(file, "download")}
                            disabled={ctx.busyAction !== null}
                            className="inline-flex size-9 items-center justify-center rounded-md text-muted-foreground transition hover:bg-secondary hover:text-foreground disabled:opacity-50"
                            aria-label={`Download ${file.name}`}
                            title="Save a local copy"
                          >
                            {downloadBusy ? <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />}
                          </button>
                          <button
                            type="button"
                            onClick={() => void ctx.handleFileAction(file, "open")}
                            disabled={ctx.busyAction !== null}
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

                {ctx.pageCount > 1 && (
                  <div className="flex items-center justify-between gap-4 border-t border-border bg-secondary/30 px-4 py-3">
                    <span className="text-xs text-muted-foreground">
                      Page {ctx.currentPage} of {ctx.pageCount}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={ctx.currentPage <= 1}
                        onClick={() =>
                          void ctx.navigate({
                            search: (previous) => ({ ...previous, page: ctx.currentPage - 1 }),
                          })
                        }
                        className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-card disabled:opacity-40"
                        aria-label="Previous page"
                      >
                        <ChevronLeft className="size-4" />
                      </button>
                      <button
                        type="button"
                        disabled={ctx.currentPage >= ctx.pageCount}
                        onClick={() =>
                          void ctx.navigate({
                            search: (previous) => ({ ...previous, page: ctx.currentPage + 1 }),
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
          </section>); }