import { channelDisplayName } from "@/lib/study-library";
import { isStudyStatus } from "@/lib/value-guards";
import { renderSection3 } from './section-3';

import { Home, BookOpen, Check, Download, Eye, Folder, FolderInput, FolderPlus, LoaderCircle, Plus, Star, Trash2, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";

import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";

import { StudyNavigation } from "@/components/study-navigation";
import { StudyGlyph } from "@/components/study-glyph";

import { StudyWorkspaceContext } from "@/components/study-workspace-context";
import { EntryBusyContext } from "@/components/study-file-entry";

import { StudyViewer } from "@/components/study-viewer";
import { canSaveMediaToDisk, saveOfflineMedia, removeOfflineMedia } from "@/lib/local-pdf-store";
import { downloadBlob } from "@/lib/deliver-file";

import { TelegramMessageAnchor } from "@/components/telegram-message-anchor";
import { formatBytes } from "@/lib/pdf-utils";
import { channelMatchesSource, PREVIEW_LIMIT, largeMediaOptions, studyFolderTrail, renameStudyFolder, addItemsToMySpace, isInMySpace, retagStudyItem, type StudyFolderColor } from "@/lib/study-library";

import { LovableIcon } from "@/components/lovable-icon";

import { BACKUP_REMINDER_MS } from "@/lib/workspace-backup";

import type { Context } from "./context";
import * as Shared from "./shared";
const field = Shared.field;

const folderColorNames = Shared.folderColorNames;
const message = Shared.message;

export function renderLayout(ctx: Context) {
const { activeItem, viewer } = ctx;
const { pdfOpening, editing, pendingDownload, largeItem } = ctx;
 return (
    <StudyWorkspaceContext.Provider value={{ library: ctx.library, space: ctx.space, channels: ctx.channels, upload: ctx.upload, settings: ctx.settings }}>
    <EntryBusyContext.Provider value={Boolean(ctx.busy) || ctx.uploading}>
      <div className={`files-workspace min-h-screen bg-background text-foreground ${ctx.sidebarHidden ? "workspace-sidebar-hidden" : ""}`}>
      <header className="workspace-header">
        <Button className="sidebar-toggle" variant="ghost" size="icon" aria-label={ctx.sidebarHidden ? "Show navigation sidebar" : "Hide navigation sidebar"} title={ctx.sidebarHidden ? "Show navigation sidebar" : "Hide navigation sidebar"} aria-expanded={!ctx.sidebarHidden} aria-controls="workspace-sidebar" onClick={() => ctx.setSidebarHidden((hidden) => !hidden)}>
          <StudyGlyph name={ctx.sidebarHidden ? "right" : "left"} className="size-5" />
        </Button>
        <div className="workspace-brand"><span className="workspace-brand-icon"><LovableIcon name="cube" className="size-6 !brightness-100" /></span><div><p className="font-semibold">Studywithanuj</p><span className="text-[11px] text-muted-foreground">Personal workspace</span></div></div><div className="flex items-center gap-2">{ctx.connectionControl}<DropdownMenu><DropdownMenuTrigger asChild><Button size="sm" className="px-4">New <StudyGlyph name="down" className="size-3" /></Button></DropdownMenuTrigger><DropdownMenuContent align="end" className="w-56"><DropdownMenuItem onSelect={() => ctx.filesInput.current?.click()}><LovableIcon name="upload" />Add new files</DropdownMenuItem><DropdownMenuItem onSelect={() => { ctx.setParent(""); ctx.setNewFolder(true); }}><FolderPlus />Create new collection</DropdownMenuItem><DropdownMenuItem onSelect={() => void ctx.linkFolder()}><FolderInput />Link local folder</DropdownMenuItem><DropdownMenuItem onSelect={ctx.manageChannels}><LovableIcon name="people" />Import Telegram media</DropdownMenuItem></DropdownMenuContent></DropdownMenu></div></header>
      <div className="workspace-body">
        <aside className="workspace-sidebar" id="workspace-sidebar"><StudyNavigation /><div className="mb-3 mt-8 flex items-center justify-between"><span className="text-[11px] font-medium uppercase text-muted-foreground">My folders</span><Button size="icon" variant="ghost" className="size-7" aria-label="Create folder" title="Create folder" onClick={() => { ctx.setParent(""); ctx.setNewFolder(true); }}><Plus className="size-4" /></Button></div>
          <nav className="flex flex-wrap gap-1 lg:flex-col">
            <Button
              variant={ctx.folder === "all" && ctx.sourceFilter === "all" ? "secondary" : "ghost"}
              className="justify-start"
              onClick={() => { void ctx.navigate({ to: "/", search: (prev) => ({ ...prev, folder: "all", source: "all", page: 1 }) }); }}
            >
              <LovableIcon name="grid" />
              All material <span className="ml-auto text-xs">{ctx.catalog.items.length}</span>
            </Button>
            <Button
              variant={ctx.folder === "starred" ? "secondary" : "ghost"}
              className="justify-start"
              onClick={() => { void ctx.navigate({ to: "/", search: (prev) => ({ ...prev, folder: "starred", page: 1 }) }); }}
            >
              <Star />
              Starred
            </Button>
            {ctx.catalog.folders.map((entry) => {
              const depth = studyFolderTrail(ctx.catalog, entry.id).length - 1;
              const indent = depth > 2 ? "pl-9" : depth === 2 ? "pl-6" : depth === 1 ? "pl-3" : "";
              return <div key={entry.id} className={`flex min-w-0 items-center ${indent}`}>
                <Button
                  variant={ctx.folder === entry.id ? "secondary" : "ghost"}
                  className="min-w-0 flex-1 justify-start"
                onClick={() => { void ctx.navigate({ to: ctx.currentPage === "/space" ? "/space" : "/", search: (prev) => ({ ...prev, folder: entry.id, page: 1 }) }); }}
                  title={ctx.folderPath(entry.id)}
                >
                  <Folder />
                  <span className="truncate">
                    {entry.name}
                  </span>
                </Button>
                <DropdownMenu><DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="size-7" aria-label={`Folder actions for ${entry.name}`} title="Folder actions"><StudyGlyph name="dots" className="size-4" /></Button></DropdownMenuTrigger><DropdownMenuContent align="start"><DropdownMenuItem onSelect={() => { ctx.setRenameFolder(entry.id); ctx.setRenameName(entry.name); ctx.setRenameError(""); }}>Rename folder</DropdownMenuItem><DropdownMenuItem onSelect={() => ctx.startMovingFolder(entry.id)}>Move folder…</DropdownMenuItem><DropdownMenuItem onSelect={() => { ctx.setParent(entry.id); ctx.setNewFolder(true); }}><FolderPlus />New subfolder</DropdownMenuItem><DropdownMenuItem onSelect={() => ctx.removeFolder(entry.id)}><Trash2 />Remove {entry.name}</DropdownMenuItem></DropdownMenuContent></DropdownMenu>
              </div>;
            })}
          </nav>
<div className="mt-7 flex items-center justify-between"><h2 className="text-[11px] font-medium uppercase text-muted-foreground">Sources</h2><Button variant="ghost" size="icon" className="size-7" title="Manage channels" aria-label="Manage channels" onClick={ctx.manageChannels}><Plus className="size-4" /></Button></div>          <nav aria-label="Library channels" className="mt-2 flex max-h-80 flex-col gap-1 overflow-y-auto">
            <Button variant={ctx.sourceFilter === "all" ? "secondary" : "ghost"} className="justify-start" aria-pressed={ctx.sourceFilter === "all"} onClick={() => { void ctx.navigate({ to: "/", search: (prev) => ({ ...prev, folder: "all", source: "all", page: 1 }) }); }}><StudyGlyph name="telegram" />All sources<span className="ml-auto text-xs tabular-nums">{ctx.catalog.items.length}</span></Button>
            {ctx.channelOptions.map((entry) => (
              <Button key={entry.id} variant={channelMatchesSource(entry, ctx.sourceFilter) ? "secondary" : "ghost"} className="min-w-0 justify-start" title={channelDisplayName(entry)} aria-label={`Show channel ${channelDisplayName(entry)}`} aria-pressed={channelMatchesSource(entry, ctx.sourceFilter)} onClick={() => { void ctx.navigate({ to: "/", search: (prev) => ({ ...prev, folder: "all", source: entry.id, page: 1 }) }); }}>
                <StudyGlyph name="telegram" /><span className="min-w-0 flex-1 truncate text-left">{channelDisplayName(entry)}</span><span className="text-xs tabular-nums">{entry.count}</span>
              </Button>
            ))}
            <Button variant={ctx.sourceFilter === "local" ? "secondary" : "ghost"} className="justify-start" aria-pressed={ctx.sourceFilter === "local"} onClick={() => { void ctx.navigate({ to: "/", search: (prev) => ({ ...prev, folder: "all", source: "local", page: 1 }) }); }}><Folder />Local files<span className="ml-auto text-xs tabular-nums">{ctx.catalog.items.filter((item) => !item.remote).length}</span></Button>
          </nav>
<div className="workspace-sidebar-foot"><LovableIcon name="shield" /><span>Local-first · Your files stay yours</span></div></aside>
        <main className="workspace-content">          {ctx.error && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-3 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
            >
              <span className="flex-1 break-words">{ctx.error}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Dismiss error"
                onClick={() => ctx.setError("")}
              >
                <StudyGlyph name="close" />
              </Button>
            </div>
          )}
          {ctx.needAccess.length > 0 && (
            <div role="region" aria-label="Folder access" className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-border bg-secondary p-3 text-sm">
              <span className="min-w-0 flex-1">{ctx.needAccess.length} linked folder{ctx.needAccess.length === 1 ? "" : "s"} need access again in this browser. Files stay on your device.</span>
              <Button size="sm" onClick={() => void ctx.allowFolderAccess()}><FolderInput />Allow access</Button>
            </div>
          )}
          {ctx.reminderDue && (
            <div role="region" aria-label="Backup reminder" className="mb-4 flex flex-wrap items-center gap-3 rounded-md border border-border bg-secondary p-3 text-sm">
              <span className="min-w-0 flex-1">Your library has changes that are not in a backup yet. Export saves folders, tags and notes only, never files or logins.</span>
              <Button variant="outline" size="sm" onClick={ctx.exportCatalog}><Download />Export catalog</Button>
              <Button variant="ghost" size="sm" onClick={() => ctx.rememberBackupState({ ...ctx.backupState, remindAt: Date.now() + BACKUP_REMINDER_MS })}>Later</Button>
            </div>
          )}
          {ctx.busy && !(pdfOpening && ctx.busy.startsWith("Opening")) && (
            <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
              <p role="status" className="flex min-w-0 flex-1 items-center gap-2">
                <LoaderCircle className="size-4 animate-spin" />
                <span>{ctx.busy}</span>
              </p>
              {ctx.downloadActive && <Button variant="outline" size="sm" onClick={() => ctx.downloadControl.current?.abort()}>{ctx.busy.startsWith("Opening") ? "Cancel opening" : "Cancel download"}</Button>}
            </div>
          )}
{ctx.uploading && <div className="workspace-transfer-banner" role="region" aria-label="Active transfer"><Upload className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{ctx.transfer.name}</span><span className="text-xs tabular-nums">{Math.round(ctx.transfer.fraction * 100)}%</span><Button variant="ghost" size="sm" onClick={() => { void ctx.navigate({ to: "/upload" }); }}>View upload</Button></div>}{ctx.children ?? ctx.library}</main>
      </div>
      <StudyNavigation mobile />
          {ctx.notice && (
            <div
              role="status"
              className="fixed right-4 top-[calc(env(safe-area-inset-top)_+_1rem)] left-4 z-50 flex items-center gap-2 rounded-md border border-border bg-background p-2 text-sm shadow-sm sm:left-auto sm:max-w-sm"
            >
              <Check className="mt-0.5 size-4 shrink-0 text-primary" />
              <span className="flex-1">{ctx.notice}</span>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Dismiss notice"
                onClick={() => ctx.setNotice("")}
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
                      ctx.setPendingDownload(null);
                      ctx.setNotice(pendingDownload.forLovableChat
                        ? "Download started. Check browser downloads, then attach it in Lovable Chat using Attach files."
                        : "Download started. Check your browser downloads.");
                    } catch (err) {
                      ctx.setError(message(err));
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
                  <Button size="sm" onClick={ctx.openReadyDownload}>
                    <BookOpen />
                    Open file
                  </Button>
                )}
              <Button
                variant="ghost"
                size="icon"
                aria-label="Dismiss download"
                onClick={() => ctx.setPendingDownload(null)}
              >
                <StudyGlyph name="close" />
              </Button>
            </div>
          )}
      <input
        ref={ctx.filesInput}
        type="file"
        multiple
        accept=".pdf,.png,.jpg,.jpeg,.webp,.gif,.mp4,.webm,.mkv,.mov,.mp3,.m4a,.aac,.ogg,.oga,.opus,.wav,.flac,.doc,.docx,.ppt,.pptx,.txt,.epub"
        hidden
        onChange={(event) => void ctx.addSelection(event)}
      />
      <input
        ref={ctx.folderInput}
        type="file"
        multiple
        hidden
        onChange={(event) => void ctx.addSelection(event)}
      />
      <input
        ref={ctx.importInput}
        type="file"
        accept="application/json,.json"
        hidden
        onChange={(event) => void ctx.importCatalog(event)}
      />
      <Dialog open={ctx.spacePickerOpen} onOpenChange={(open) => { ctx.setSpacePickerOpen(open); if (!open) { ctx.setSpacePickerSelected([]); ctx.setSpacePickerQuery(""); } }}>
        <DialogContent
          className="top-auto bottom-0 flex max-h-[90dvh] w-full translate-y-0 flex-col gap-5 overflow-hidden rounded-t-3xl border-b-0 px-5 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] data-[state=open]:slide-in-from-bottom-8 motion-reduce:animate-none sm:top-1/2 sm:bottom-auto sm:w-[calc(100%-3rem)] sm:-translate-y-1/2 sm:rounded-2xl sm:border-b sm:p-6"
          onOpenAutoFocus={(event) => event.preventDefault()}
        >
          <div aria-hidden="true" className="mx-auto h-1 w-10 shrink-0 rounded-full bg-muted-foreground/30 sm:hidden" />
          <div className="space-y-2 pr-7">
            <DialogTitle>Add to My Space</DialogTitle>
            <DialogDescription>Select files from My Library. Your originals stay unchanged.</DialogDescription>
          </div>
          <label className="block shrink-0 text-sm">Destination folder<select aria-label="My Space destination folder" className={`${field} mt-2 rounded-xl`} value={ctx.spacePickerFolder} onChange={(event) => ctx.setSpacePickerFolder(event.target.value)}>
            <option value="">Keep current folder (General if unfiled)</option>
            {ctx.catalog.folders.map((entry) => <option key={entry.id} value={entry.id}>{ctx.folderPath(entry.id)}</option>)}
          </select></label>
          <label className="block shrink-0 text-sm">Search My Library<input aria-label="Search items to add to My Space" className={`${field} mt-2 rounded-xl`} value={ctx.spacePickerQuery} onChange={(event) => ctx.setSpacePickerQuery(event.target.value)} placeholder="Search files, notes, or channels" /></label>
          <div className="max-h-[35dvh] min-h-24 overflow-y-auto rounded-xl border border-border" aria-label="Library items available to add">
            {ctx.spacePickerCandidates.length ? ctx.spacePickerCandidates.map((item) => <label aria-label={item.name} key={item.id} className="flex cursor-pointer items-center gap-3 border-b border-border p-3 last:border-b-0">
              <input type="checkbox" className="size-4 accent-primary" checked={ctx.spacePickerSelected.includes(item.id)} onChange={(event) => ctx.setSpacePickerSelected((ids) => event.target.checked ? [...new Set([...ids, item.id])] : ids.filter((id) => id !== item.id))} />
              <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium">{item.name}</span><span className="block text-xs text-muted-foreground">{item.kind.toUpperCase()} · {formatBytes(item.size)}{item.remote ? ` · ${item.remote.channel}` : " · Local file"}</span></span>
            </label>) : <p className="p-4 text-sm text-muted-foreground">No library items match your search, or everything is already in My Space.</p>}
          </div>
          <div className="flex shrink-0 justify-end border-t border-border pt-4"><Button className="w-full rounded-full sm:w-auto" disabled={!ctx.spacePickerSelected.length} onClick={ctx.addSelectedToSpace}><Plus />Add {ctx.spacePickerSelected.length} to My Space</Button></div>
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(ctx.renameFolder)} onOpenChange={(open) => { if (!open) ctx.setRenameFolder(""); }}><DialogContent><DialogTitle>Rename folder</DialogTitle><DialogDescription>Only the name in your library changes.</DialogDescription><form className="space-y-4" onSubmit={(event) => { event.preventDefault(); try { ctx.update(renameStudyFolder(ctx.current.current, ctx.renameFolder, ctx.renameName)); ctx.setRenameFolder(""); } catch (err) { ctx.setRenameError(message(err)); } }}><input aria-label="New folder name" className={field} value={ctx.renameName} onChange={(event) => ctx.setRenameName(event.target.value)} maxLength={80} required />{ctx.renameError && <p role="alert" className="text-sm text-destructive">{ctx.renameError}</p>}<Button type="submit">Save name</Button></form></DialogContent></Dialog>
      <Dialog open={Boolean(ctx.moveFolder || ctx.moveItemIds.length)} onOpenChange={(open) => { if (!open) { ctx.setMoveFolder(""); ctx.setMoveItemIds([]); ctx.setMoveFolderError(""); } }}>
        <DialogContent className="max-h-[85dvh] w-[calc(100%_-_2rem)] min-w-0 grid-cols-[minmax(0,1fr)] overflow-y-auto">
          <DialogTitle className="min-w-0 pr-6 leading-snug [overflow-wrap:anywhere]">{ctx.moveFolder ? `Move “${ctx.movingFolderEntry?.name ?? "folder"}” to…` : ctx.movingItemEntries.length === 1 ? `Move “${ctx.movingItemEntries[0]?.name ?? "file"}” to…` : `Move ${ctx.movingItemEntries.length} files to…`}</DialogTitle>
          <DialogDescription>Choose where it should appear. Original files and Telegram posts stay unchanged.</DialogDescription>
          <form className="flex min-h-0 min-w-0 flex-col gap-3" onSubmit={ctx.saveFolderMove}>
            <div className="min-w-0 max-h-[45dvh] space-y-1 overflow-y-auto rounded-md border border-border p-1" role="group" aria-label="Move destination folders">
              <Button type="button" variant={ctx.moveParent === "" ? "secondary" : "ghost"} aria-pressed={ctx.moveParent === ""} className="w-full justify-start gap-3" onClick={() => ctx.setMoveParent("")}>
                <Home className="size-4 text-primary" />Top level ({ctx.currentPage === "/space" ? "My Space" : "My Library"})
              </Button>
              {ctx.moveDestinationFolders.map((entry) => <Button key={entry.id} type="button" variant={ctx.moveParent === entry.id ? "secondary" : "ghost"} aria-pressed={ctx.moveParent === entry.id} className="w-full justify-start gap-3 text-left" onClick={() => ctx.setMoveParent(entry.id)}>
                <Folder className="size-4 shrink-0 text-primary" /><span className="min-w-0 flex-1 truncate">{ctx.folderPath(entry.id)}</span>{ctx.moveParent === entry.id && <Check className="size-4 shrink-0" />}
              </Button>)}
              {!ctx.moveDestinationFolders.length && <p className="p-3 text-sm text-muted-foreground">No other folders are available. Choose the top level.</p>}
            </div>
            {ctx.moveFolderError && <p role="alert" className="text-sm text-destructive">{ctx.moveFolderError}</p>}
            <div className="flex flex-wrap justify-end gap-2"><Button variant="outline" type="button" onClick={() => { ctx.setMoveFolder(""); ctx.setMoveItemIds([]); }}>Cancel</Button><Button type="submit" disabled={ctx.moveTargetUnchanged}>Move here</Button></div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog open={ctx.newFolder} onOpenChange={(open) => { ctx.setNewFolder(open); if (!open) { ctx.setFolderName(""); ctx.setFolderColor("navy"); } }}>
        <DialogContent className="w-[calc(100%-2rem)]">
          <DialogTitle>Create Folder</DialogTitle>
          <DialogDescription>{ctx.currentPage === "/space" ? "Organize My Space without moving original files." : "Organize your library without moving original files."}</DialogDescription>
          <form onSubmit={ctx.createFolder} className="space-y-4">
            {ctx.error && <p role="alert" className="text-sm text-destructive">{ctx.error}</p>}
            <label className="block text-sm">
              <span className="font-semibold uppercase tracking-wide text-muted-foreground">Folder name</span>
              <input
                className={`${field} mt-1`}
                aria-label="Folder name"
                value={ctx.folderName}
                onChange={(event) => ctx.setFolderName(event.target.value)}
                maxLength={80}
                required
              />
            </label>
            {ctx.currentPage === "/space" ? <fieldset className="space-y-2">
              <legend className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Select color</legend>
              <div className="flex flex-wrap gap-3" role="group" aria-label="Select folder color">
                {(["navy", "magenta", "emerald", "teal", "green", "blue"] satisfies StudyFolderColor[]).map((color) => <button key={color} type="button" className="my-space-color-swatch" data-folder-color={color} aria-label={`Choose ${folderColorNames[color]} folder color`} aria-pressed={ctx.folderColor === color} onClick={() => ctx.setFolderColor(color)}>{ctx.folderColor === color && <Check className="size-4" />}</button>)}
              </div>
            </fieldset> : <label className="block text-sm">
              Parent folder
              <select className={`${field} mt-1`} aria-label="Parent folder" value={ctx.parent} onChange={(event) => ctx.setParent(event.target.value)}>
                <option value="">Library root</option>
                {ctx.catalog.folders.map((entry) => <option key={entry.id} value={entry.id}>{ctx.folderPath(entry.id)}</option>)}
              </select>
            </label>}
            {ctx.currentPage === "/space" && <p className="text-sm text-muted-foreground">New folders are created inside {ctx.currentSpaceFolder?.name ?? "My Space"}.</p>}
            <div className="flex flex-wrap gap-2"><Button type="submit"><FolderPlus />Create</Button><Button type="button" variant="outline" onClick={() => ctx.setNewFolder(false)}>Cancel</Button></div>
          </form>
        </DialogContent>
      </Dialog>
      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) ctx.setEditItem(null);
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
                  onChange={(event) => ctx.patchItem(editing.id, { folderId: event.target.value })}
                >
                  <option value="">Unfiled</option>
                  {ctx.catalog.folders.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {ctx.folderPath(entry.id)}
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
                      ...ctx.current.current,
                      items: ctx.current.current.items.map((item) => item.id === editing.id ? retagged : item),
                    };
                    ctx.update(isInMySpace(retagged) && !retagged.folderId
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
                    ctx.patchItem(editing.id, { status: isStudyStatus(event.target.value) ? event.target.value : "not-started" })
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
                  onChange={(event) => ctx.patchItem(editing.id, { notes: event.target.value })}
                />
              </label>
              {editing.remote && (
                <Button
                  variant="outline"
                  disabled={Boolean(ctx.busy) || editing.remote.protected}
                  onClick={() => void ctx.forward(editing)}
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
                    ctx.update({
                      ...ctx.current.current,
                      items: ctx.current.current.items.filter((item) => item.id !== editing.id),
                    });
                    ctx.setEditItem(null);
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
          if (!open) ctx.setLargeItem(null);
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
                          onClick={() => ctx.setLargeItem(null)}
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
                          ctx.setLargeItem(null);
                          void ctx.openItem(largeItem, true, largeItem.kind === "pdf");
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
                            ctx.setLargeItem(null);
                            void ctx.downloadToMemory(largeItem, false, true);
                          }}
                        >
                          <Eye />
                          Preview in app
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => void ctx.downloadToMemory(largeItem, largeItem.kind === "pdf")}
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
        open={ctx.authOpen}
        onOpenChange={(open) => {
          if (!open) ctx.closeAuth();
        }}
      >
        {renderSection3(ctx)}
      </Dialog>
      <Dialog open={ctx.restoreDialogOpen} onOpenChange={ctx.setRestoreDialogOpen}>
        <DialogContent className="max-h-[90dvh] w-[calc(100%-2rem)] overflow-auto">
          <DialogTitle>Restore a library backup</DialogTitle>
          <DialogDescription>
            This restores catalog details from Telegram Saved Messages. It does not contain file
            bytes, restore local folder permissions, or change original Telegram posts.
          </DialogDescription>
          {ctx.availableBackups.length ? (
            <div className="space-y-2">
              {ctx.availableBackups.map((ref) => (
                <Button
                  key={ref.messageId}
                  type="button"
                  variant="outline"
                  className="h-auto w-full justify-between whitespace-normal py-3 text-left"
                  disabled={ctx.backupBusy}
                  onClick={() => void ctx.restoreLibraryBackup(ref)}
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
          offline={ctx.offlineSet.has(activeItem.id)}
          onOffline={() => {
            const task = ctx.offlineSet.has(activeItem.id)
              ? removeOfflineMedia(activeItem.id).then(() =>
                  ctx.setOfflineIds((ids) => ids.filter((id) => id !== activeItem.id)),
                )
              : saveOfflineMedia(activeItem.id, viewer.blob).then(() => {
                  ctx.setOfflineIds((ids) => [...ids, activeItem.id]);
                  ctx.setNotice(
                    "Offline media copy saved in this browser. It uses disk space and may be cleared by the browser.",
                  );
                  return undefined;
                });
            void task.catch((err) => ctx.setError(message(err)));
          }}
          item={activeItem}
          blob={viewer.blob}
          onClose={() => ctx.setViewer(null)}
          onNotes={(notes) => ctx.patchItem(activeItem.id, { notes })}
          onPage={(lastPage) => ctx.patchItem(activeItem.id, { lastPage })}
        />
      )}
    </div>
    </EntryBusyContext.Provider>
    </StudyWorkspaceContext.Provider>
  ); }