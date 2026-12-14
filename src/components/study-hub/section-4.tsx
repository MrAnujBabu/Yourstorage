import { channelDisplayName } from "@/lib/study-library";
import { StudySpreadsheetExport } from "@/components/study-spreadsheet-export";
import { isMediaKind } from "@/lib/value-guards";

import { ArrowDown, List, Check, Folder, FolderPlus, LayoutGrid, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";

import { StudyGlyph } from "@/components/study-glyph";
import { StudyQuickFilters } from "@/components/study-quick-filters";

import { quickLibraryFilterCount } from "@/lib/study-search";

import { formatBytes } from "@/lib/pdf-utils";

import { LovableIcon } from "@/components/lovable-icon";

import type { Context } from "./context";
import * as Shared from "./shared";
const field = Shared.field;
const labels = Shared.labels;

const PageHeading = Shared.PageHeading;

export function renderSection4(ctx: Context) { return (<>
    {ctx.folderBreadcrumbs("My Library")}
    <PageHeading icon="books" title={ctx.folder === "all" && ctx.sourceFilter === "all" ? "My Library" : ctx.title} subtitle={`${ctx.filtered.length} items · ${ctx.catalog.folders.length} folders · ${formatBytes(ctx.filtered.reduce((sum,item) => sum + item.size, 0))} indexed`}>
      {ctx.catalog.folders.some((entry) => entry.id === ctx.folder) && <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="Folder options" title="Folder options"><StudyGlyph name="dots" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => { ctx.setRenameFolder(ctx.folder); ctx.setRenameName(ctx.catalog.folders.find((entry) => entry.id === ctx.folder)?.name ?? ""); ctx.setRenameError(""); }}>Rename folder</DropdownMenuItem><DropdownMenuItem onSelect={() => ctx.startMovingFolder(ctx.folder)}>Move folder…</DropdownMenuItem><DropdownMenuItem onSelect={() => ctx.removeFolder(ctx.folder)}><Trash2 />Remove folder</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}
      <Button variant="outline" size="sm" onClick={() => { ctx.setParent(ctx.catalog.folders.some((entry) => entry.id === ctx.folder) ? ctx.folder : ""); ctx.setNewFolder(true); }}><FolderPlus />New folder</Button>{ctx.importActions}
    </PageHeading>
    <StudyQuickFilters activeCount={quickLibraryFilterCount({ source: ctx.sourceFilter, kind: ctx.kind, range: ctx.period, folder: ctx.folder, tag: ctx.tag, minMB: ctx.minMB, maxMB: ctx.maxMB, saved: ctx.saved })}>{ctx.filters}</StudyQuickFilters>
          {ctx.catalog.folders.length > 0 && (
            <StudyQuickFilters activeCount={0} label="Collection" sectionLabel="Library collection controls" regionLabel="Library collection folders" panelId="library-collection-panel" storageKey="study-library-collection-expanded">
            <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
              {ctx.catalog.folders
                .filter(
                  (entry) =>
                    entry.parentId === (ctx.folder === "all" || ctx.folder === "starred" ? "" : ctx.folder),
                )
                .map((entry) => (
                  <Button
                    key={entry.id}
                    variant="outline"
                    className="h-auto min-w-0 flex-col items-start gap-2 rounded-lg p-3"
                    onClick={() => ctx.setFolder(entry.id)}
                    onDragOver={(event) => event.preventDefault()}
                    onDrop={(event) => {
                      event.preventDefault();
                      const id = event.dataTransfer.getData("text/plain");
                      ctx.patchItem(id, { folderId: entry.id });
                    }}
                  >
                    <span
                      className="grid w-full grid-cols-3 gap-1 rounded-md bg-muted p-2"
                      aria-hidden="true"
                    >
                      {[0, 1, 2].map((index) => {
                        const preview = ctx.catalog.items.filter((item) => item.folderId === entry.id)[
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
                      {ctx.catalog.items.filter((item) => item.folderId === entry.id).length} files
                    </span>
                  </Button>
                ))}
            </div>
            </StudyQuickFilters>
          )}
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" size="sm">
                  {ctx.kind === "all" ? "All files" : (isMediaKind(ctx.kind) ? labels[ctx.kind] : "All types")}{" "}
                  <span className="text-muted-foreground">{ctx.filtered.length}</span>
                  <StudyGlyph name="down" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start">
                {["all", "pdf", "image", "video", "audio", "document"].map((type) => (
                  <DropdownMenuItem key={type} onSelect={() => ctx.setKind(type)}>
                    {ctx.kind === type && <Check className="size-4" />}
                    {type === "all" ? "All files" : (isMediaKind(type) ? labels[type] : "All types")}
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
            <div className="flex items-center gap-1">
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" aria-label="Sort library">
                    <ArrowDown />
                    {{ custom: "My order", name: "Name", newest: "Updated", largest: "Size" }[ctx.sort]}
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {[
                    { value: "custom", label: "My order" },
                    { value: "newest", label: "Updated" },
                    { value: "name", label: "Name" },
                    { value: "largest", label: "Size" },
                  ].map((option) => (
                    <DropdownMenuItem key={option.value} onSelect={() => ctx.setSort(option.value)}>
                      {ctx.sort === option.value && <Check className="size-4" />}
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
                aria-pressed={ctx.advanced}
                onClick={() => ctx.setAdvanced(!ctx.advanced)}
              >
                <LovableIcon name="filter" />
              </Button>
              <div className="flex border-l border-border pl-1" role="group" aria-label="File view">
                <Button
                  variant={ctx.grid ? "secondary" : "ghost"}
                  size="icon"
                  aria-label="Grid view"
                  title="Grid view"
                  aria-pressed={ctx.grid}
                  onClick={() => ctx.setGrid(true)}
                >
                  <LayoutGrid />
                </Button>
                <Button
                  variant={!ctx.grid ? "secondary" : "ghost"}
                  size="icon"
                  aria-label="List view"
                  title="List view"
                  aria-pressed={!ctx.grid}
                  onClick={() => ctx.setGrid(false)}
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
                ref={ctx.librarySearch}
                aria-label="Search library"
                placeholder="Search files"
                value={ctx.query}
                onChange={(event) => ctx.setQuery(event.target.value)}
              />
              {ctx.query && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="absolute top-0.5 right-0.5 size-8"
                  aria-label="Clear search"
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => { ctx.setQuery(""); ctx.librarySearch.current?.focus(); }}
                >
                  <StudyGlyph name="close" />
                </Button>
              )}
            </div>
          </div>
          {ctx.advanced && (
            <div className="mb-4 grid grid-cols-2 gap-3 border-b border-border pb-4 sm:grid-cols-4">
              <label className="text-xs font-semibold">Source channel
                <select aria-label="Filter source channel" className={`${field} mt-1`} value={ctx.selectedChannel?.id ?? ctx.sourceFilter} onChange={(event) => ctx.setSourceFilter(event.target.value)}>
                  <option value="all">All sources</option>
                  <option value="local">Local files</option>
                  {ctx.channelOptions.map((entry) => <option key={entry.id} value={entry.id}>{channelDisplayName(entry)}</option>)}
                  {ctx.sourceFilter !== "all" && ctx.sourceFilter !== "local" && !ctx.selectedChannel && <option value={ctx.sourceFilter}>{ctx.sourceFilter}</option>}
                </select>
              </label>
              {[
                { label: "Min size (MB)", value: ctx.minMB, set: ctx.setMinMB, type: "number" },
                { label: "Max size (MB)", value: ctx.maxMB, set: ctx.setMaxMB, type: "number" },
                { label: "From date", value: ctx.after, set: ctx.setAfter, type: "date" },
                { label: "To date", value: ctx.before, set: ctx.setBefore, type: "date" },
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
                onClick={ctx.resetFilters}
              >
                Reset filters
              </Button>
            </div>
          )}
          {ctx.selected.length > 0 && (
            <div className="mb-4 flex flex-wrap items-center gap-3 bg-secondary p-3">
              <span className="text-xs font-semibold">{ctx.selected.length} selected</span>
              <select
                aria-label="Move selected to folder"
                className={`${field} max-w-52`}
                value=""
                onChange={(event) => {
                  if (!event.target.value) return;
                  const folderId = event.target.value === "unfiled" ? "" : event.target.value;
                  ctx.update({
                    ...ctx.current.current,
                    items: ctx.current.current.items.map((item) =>
                      ctx.selected.includes(item.id) ? { ...item, folderId } : item,
                    ),
                  });
                  ctx.setSelected([]);
                }}
              >
                <option value="">Move to…</option>
                <option value="unfiled">Unfiled</option>
                {ctx.catalog.folders.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {ctx.folderPath(entry.id)}
                  </option>
                ))}
              </select>
              <Button variant="outline" size="sm" onClick={ctx.addSelectionToMySpace}><FolderPlus />Add to My Space</Button>
              <span className="flex items-center gap-2"><input aria-label="Tag for selected files" className={`${field} max-w-40`} placeholder="Tag" value={ctx.bulkTag} maxLength={40} onChange={(event) => ctx.setBulkTag(event.target.value)} /><Button variant="outline" size="sm" disabled={!ctx.bulkTag.trim()} onClick={() => ctx.tagSelected(ctx.selected)}>Add group tag</Button></span>
              <Button variant="ghost" size="sm" onClick={() => ctx.setSelected([])}>
                Clear selection
              </Button>
            </div>
          )}
          <div className="mb-2 flex items-center justify-between border-b border-border pb-3 text-xs text-muted-foreground">
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                aria-label="Select visible items"
                checked={ctx.visible.length > 0 && ctx.visible.every((item) => ctx.selected.includes(item.id))}
                onChange={(event) =>
                  ctx.setSelected(
                    event.target.checked
                      ? [...new Set([...ctx.selected, ...ctx.visible.map((item) => item.id)])]
                      : ctx.selected.filter((id) => !ctx.visible.some((item) => item.id === id)),
                  )
                }
              />
              {ctx.filtered.length} results
            </label>
            <StudySpreadsheetExport ctx={ctx} />
          </div>
          {!ctx.ready ? (
            <div className="py-16 text-center text-muted-foreground">Loading library…</div>
          ) : !ctx.visible.length ? (
            <div className="flex min-h-[40dvh] flex-col items-center justify-center gap-4 py-12 text-center">
              <LovableIcon name="file" className="size-10 opacity-60" />
              <h2 className="text-xl font-medium">
                {!ctx.catalog.items.length ? "No files yet" : ctx.saved === "downloaded" ? "No downloaded files here" : "No matching files"}
              </h2>
              <p className="max-w-sm text-sm text-muted-foreground">
                {!ctx.catalog.items.length
                  ? "Add study files or group them into collections."
                  : ctx.saved === "downloaded"
                    ? "Open a PDF’s menu and choose Save offline copy. Downloaded files show a green dot and open without internet."
                    : "Try another search or filter."}
              </p>
              <div className="flex flex-wrap justify-center gap-2">
                {ctx.saved === "downloaded" && ctx.catalog.items.length > 0 && <Button variant="outline" onClick={() => ctx.setSaved("all")}>Show all files</Button>}
                <Button
                  variant="ghost"
                  onClick={() => {
                    ctx.setParent("");
                    ctx.setNewFolder(true);
                  }}
                >
                  Create collection
                </Button>
                <Button
                  variant="outline"
                  className="rounded-full"
                  onClick={() => ctx.filesInput.current?.click()}
                >
                  <LovableIcon name="upload" />
                  Add files
                </Button>
              </div>
            </div>
          ) : (
            <div
              className={
                ctx.grid ? "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 xl:grid-cols-4" : "min-w-0"
              }
            >
              {ctx.visible.map((item) => ctx.renderEntry(item))}
            </div>
          )}

  </>); }