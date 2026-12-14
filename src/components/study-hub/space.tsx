

import { ArrowDown, List, Check, Folder, FolderInput, FolderPlus, LayoutGrid, Plus, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";

import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";

import { StudyGlyph } from "@/components/study-glyph";
import { StudyQuickFilters } from "@/components/study-quick-filters";

import { StudySpaceHeading } from "@/components/study-space-heading";

import { parseStudyTags } from "@/lib/study-library";

import { LovableIcon } from "@/components/lovable-icon";

import type { Context } from "./context";
import * as Shared from "./shared";
const field = Shared.field;

const PageHeading = Shared.PageHeading;

export function renderspace(ctx: Context) { return (<>
    <StudySpaceHeading>
    <PageHeading icon="storage" title="My Space" subtitle={`${ctx.spaceCatalogItems.length} files · ${ctx.spaceFolderIds.size} folders`}>
      {ctx.catalog.folders.some((entry) => entry.id === ctx.folder) && <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" aria-label="My Space folder options" title="Folder options"><StudyGlyph name="dots" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => { ctx.setRenameFolder(ctx.folder); ctx.setRenameName(ctx.catalog.folders.find((entry) => entry.id === ctx.folder)?.name ?? ""); ctx.setRenameError(""); }}>Rename folder</DropdownMenuItem><DropdownMenuItem onSelect={() => ctx.startMovingFolder(ctx.folder)}>Move folder…</DropdownMenuItem><DropdownMenuItem onSelect={() => ctx.removeFolder(ctx.folder)}><Trash2 />Remove folder</DropdownMenuItem></DropdownMenuContent></DropdownMenu>}
      <Button variant="outline" size="sm" onClick={() => { ctx.setParent(ctx.spaceParentId); ctx.setNewFolder(true); }}><FolderPlus />New folder</Button><Button size="sm" onClick={() => ctx.filesInput.current?.click()}><Plus />Add files</Button><Button variant="outline" size="sm" onClick={() => { ctx.setSpacePickerSelected([]); ctx.setSpacePickerQuery(""); ctx.setSpacePickerFolder(ctx.spaceParentId); ctx.setSpacePickerOpen(true); }}><Plus />Add from My Library</Button>
    </PageHeading>
    </StudySpaceHeading>
    <StudyQuickFilters activeCount={(ctx.query ? 1 : 0) + (ctx.sort !== "custom" ? 1 : 0) + (ctx.saved === "downloaded" ? 1 : 0)} panelId="my-space-filter-panel" label="Search & filters" sectionLabel="My Space search controls" regionLabel="My Space search and sort" storageKey="study-space-filters-expanded">
    <div className="mb-1 flex flex-wrap items-end gap-3 border-b border-border pb-4">
      <div className="relative min-w-48 max-w-2xl flex-1">
        <Search className="absolute top-3 left-3 size-4 text-muted-foreground" />
        <input ref={ctx.spaceSearch} aria-label="Search My Space" className={`${field} pl-9 pr-10`} placeholder="Search folders and study items" value={ctx.query} onChange={(event) => ctx.setQuery(event.target.value)} />
        {ctx.query && (
          <Button variant="ghost" size="icon" className="absolute top-0.5 right-0.5 size-8" aria-label="Clear My Space search" onMouseDown={(event) => event.preventDefault()} onClick={() => { ctx.setQuery(""); ctx.spaceSearch.current?.focus(); }}>
            <StudyGlyph name="close" />
          </Button>
        )}
      </div>
      <Button variant="outline" size="sm" className="filter-chip" aria-pressed={ctx.saved === "downloaded"} title="Show only files saved in this app" onClick={() => ctx.setSaved(ctx.saved === "downloaded" ? "all" : "downloaded")}><span aria-hidden="true" className="downloaded-dot" />Downloaded<span className="tabular-nums opacity-70">{ctx.spaceCatalogItems.reduce((count, item) => count + (ctx.offlineSet.has(item.id) ? 1 : 0), 0)}</span></Button>
      <DropdownMenu>
        <DropdownMenuTrigger asChild><Button variant="outline" size="sm" aria-label="Sort My Space"><ArrowDown />{{ custom: "My order", name: "Name", newest: "Updated", largest: "Size" }[ctx.sort]}</Button></DropdownMenuTrigger>
        <DropdownMenuContent align="end">{[
          { value: "custom", label: "My order" },
          { value: "newest", label: "Updated" },
          { value: "name", label: "Name" },
          { value: "largest", label: "Size" },
        ].map((option) => <DropdownMenuItem key={option.value} onSelect={() => ctx.setSort(option.value)}>{ctx.sort === option.value && <Check className="size-4" />}{option.label}</DropdownMenuItem>)}</DropdownMenuContent>
      </DropdownMenu>
      <div className="flex border-l border-border pl-1" role="group" aria-label="My Space view">
        <Button variant={ctx.grid ? "secondary" : "ghost"} size="icon" aria-label="My Space grid view" aria-pressed={ctx.grid} onClick={() => ctx.setGrid(true)}><LayoutGrid /></Button>
        <Button variant={!ctx.grid ? "secondary" : "ghost"} size="icon" aria-label="My Space list view" aria-pressed={!ctx.grid} onClick={() => ctx.setGrid(false)}><List /></Button>
      </div>
    </div>
    </StudyQuickFilters>
    {ctx.folderBreadcrumbs("My Space", true, ctx.spaceFolderCountForBreadcrumb)}
    {ctx.spaceTagOptions.length > 0 && <div className="mb-5 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="My Space tags">
      <Button size="sm" variant={ctx.tag ? "outline" : "secondary"} className="shrink-0 rounded-full" aria-pressed={!ctx.tag} onClick={() => ctx.setTag("")}>All</Button>
      {ctx.spaceTagOptions.map((entry) => <Button key={entry} size="sm" variant={ctx.tag === entry ? "secondary" : "outline"} className="shrink-0 rounded-full" aria-pressed={ctx.tag === entry} onClick={() => ctx.setTag(ctx.tag === entry ? "" : entry)}>{entry}</Button>)}
    </div>}
    {ctx.spaceFolders.length > 0 && <section className="mb-7" aria-label="My Space folders">
      <div className="section-heading"><h2>Folders ({ctx.spaceFolders.length})</h2><span>in this location</span></div>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {ctx.spaceFolders.map((entry) => {
          const childFolders = ctx.catalog.folders.filter((child) => child.parentId === entry.id && ctx.spaceFolderIds.has(child.id)).length;
          const itemCount = ctx.spaceCatalogItems.filter((item) => item.folderId === entry.id).length;
          return <article key={entry.id} className="my-space-folder-card flex min-w-0 items-center gap-1 rounded-lg border border-border bg-card p-2">
            <Button variant="ghost" aria-label={`Open folder ${entry.name}`} className="h-auto min-w-0 flex-1 justify-start gap-3 whitespace-normal p-2 text-left hover:bg-transparent" onClick={() => ctx.setFolder(entry.id)}>
              <span className="my-space-folder-icon grid size-11 shrink-0 place-items-center rounded-lg" data-folder-color={entry.color ?? "navy"}><Folder className="size-5" /></span>
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{entry.name}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{entry.createdAt !== undefined && `${new Date(entry.createdAt).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" })} · `}{childFolders} {childFolders === 1 ? "folder" : "folders"}</span></span>
              <span aria-label={`${itemCount} files`} className="shrink-0 rounded-full border border-border px-2.5 py-1 text-xs tabular-nums text-muted-foreground">{itemCount}</span>
            </Button>
            <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-9 shrink-0" aria-label={`Folder actions for ${entry.name}`} title="Folder actions"><StudyGlyph name="dots" className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end"><DropdownMenuItem onSelect={() => { ctx.setRenameFolder(entry.id); ctx.setRenameName(entry.name); ctx.setRenameError(""); }}>Rename folder</DropdownMenuItem><DropdownMenuItem onSelect={() => ctx.startMovingFolder(entry.id)}><FolderInput />Move to…</DropdownMenuItem><DropdownMenuItem onSelect={() => { ctx.setParent(entry.id); ctx.setNewFolder(true); }}><FolderPlus />New subfolder</DropdownMenuItem><DropdownMenuItem onSelect={() => ctx.removeFolder(entry.id)}><Trash2 />Remove folder</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
          </article>;
        })}
      </div>
    </section>}
    {ctx.spaceRootOnly ? (!ctx.ready ? <div className="py-16 text-center text-muted-foreground">Loading your space…</div> : !ctx.spaceFolders.length ? <div className="flex min-h-[30dvh] flex-col items-center justify-center gap-3 py-12 text-center"><LovableIcon name="books" className="size-10 opacity-60" /><h2 className="text-xl font-medium">Your My Space is empty</h2><p className="max-w-sm text-sm text-muted-foreground">Files you add or tag appear here inside folders. A file without a folder goes into General. Your full library stays in My Library.</p><div className="flex flex-wrap justify-center gap-2"><Button variant="outline" size="sm" onClick={() => { ctx.setSpacePickerSelected([]); ctx.setSpacePickerQuery(""); ctx.setSpacePickerFolder(ctx.spaceParentId); ctx.setSpacePickerOpen(true); }}><Plus />Add from My Library</Button><Button size="sm" onClick={() => ctx.filesInput.current?.click()}><Plus />Import new files</Button><Button variant="ghost" size="sm" onClick={() => { ctx.setParent(""); ctx.setNewFolder(true); }}><FolderPlus />New folder</Button></div></div> : null) : <>
    <div className="section-heading"><h2>{ctx.tag ? `Tagged ${ctx.tag}` : ctx.query.trim() ? "Search results" : ctx.folder === "all" ? "Files" : ctx.folder === "starred" ? "Starred files" : "Files in this folder"} ({ctx.spaceItems.length})</h2><span>in this location</span></div>
    {ctx.selectedSpaceItems.length > 0 && <div className="mb-4 flex flex-wrap items-center gap-3 bg-secondary p-3">
      <span className="text-xs font-semibold">{ctx.selectedSpaceItems.length} selected</span>
      <Button variant="outline" size="sm" onClick={() => ctx.startMovingItems(ctx.selectedSpaceItems)}><FolderInput />Move to…</Button>
      <span className="flex items-center gap-2"><input aria-label="Tag for selected files" className={`${field} max-w-40`} placeholder="Tag" value={ctx.bulkTag} maxLength={40} onChange={(event) => ctx.setBulkTag(event.target.value)} /><Button variant="outline" size="sm" disabled={!ctx.bulkTag.trim()} onClick={() => ctx.tagSelected(ctx.selectedSpaceItems)}>Add group tag</Button></span>
      <Button variant="ghost" size="sm" onClick={() => ctx.setSelected([])}>Clear selection</Button>
    </div>}
    <div className="mb-3 flex items-center justify-between border-b border-border pb-3 text-xs text-muted-foreground">
      <label className="flex items-center gap-2"><input type="checkbox" aria-label="Select visible My Space items" checked={ctx.spaceVisible.length > 0 && ctx.spaceVisible.every((item) => ctx.selected.includes(item.id))} onChange={(event) => ctx.setSelected(event.target.checked ? [...new Set([...ctx.selected, ...ctx.spaceVisible.map((item) => item.id)])] : ctx.selected.filter((id) => !ctx.spaceVisible.some((item) => item.id === id)))} />{ctx.spaceItems.length} items</label>
    </div>
    {!ctx.ready ? <div className="py-16 text-center text-muted-foreground">Loading your space…</div> : !ctx.spaceVisible.length ? <div className="flex min-h-[30dvh] flex-col items-center justify-center gap-3 py-12 text-center"><LovableIcon name="books" className="size-10 opacity-60" /><h2 className="text-xl font-medium">{ctx.spaceCatalogItems.length ? ctx.saved === "downloaded" ? "No downloaded files here" : ctx.spaceItems.length ? "No matching study items" : "No files in this folder" : "Your My Space is empty"}</h2><p className="max-w-sm text-sm text-muted-foreground">{ctx.spaceCatalogItems.length ? ctx.saved === "downloaded" ? "Open a PDF’s menu and choose Save offline copy. Downloaded files show a green dot and open without internet." : "Try a different search or open another folder." : "Files you add or tag appear here. Your full library stays in My Library."}</p><div className="flex flex-wrap justify-center gap-2">{ctx.saved === "downloaded" && ctx.spaceCatalogItems.length > 0 && <Button variant="outline" size="sm" onClick={() => ctx.setSaved("all")}>Show all files</Button>}<Button variant="outline" size="sm" onClick={() => { ctx.setSpacePickerSelected([]); ctx.setSpacePickerQuery(""); ctx.setSpacePickerFolder(ctx.spaceParentId); ctx.setSpacePickerOpen(true); }}><Plus />Add from My Library</Button><Button size="sm" onClick={() => ctx.filesInput.current?.click()}><Plus />Import new files</Button><Button variant="ghost" size="sm" onClick={() => { ctx.setParent(ctx.catalog.folders.some((entry) => entry.id === ctx.folder) ? ctx.folder : ""); ctx.setNewFolder(true); }}><FolderPlus />New folder</Button></div></div> : <div className={ctx.grid ? "grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 xl:grid-cols-4" : "min-w-0"}>
      {ctx.spaceVisible.map((item) => <div key={item.id} className="min-w-0">{ctx.renderEntry(item, ctx.grid, ctx.spaceItems)}{parseStudyTags(item.tags).length > 0 && <div aria-label={`Tags for ${item.name}`} className="mt-1 flex flex-wrap gap-1">{parseStudyTags(item.tags).map((itemTag) => <Button key={itemTag} variant="secondary" size="sm" className="h-6 px-2 text-[11px]" onClick={() => ctx.setTag(itemTag)}>{itemTag}</Button>)}</div>}</div>)}
    </div>}
    </>}
  </>); }