
import { type ChangeEvent } from "react";

import { Button } from "@/components/ui/button";

import { StudyGlyph } from "@/components/study-glyph";

import { StudyFileEntry } from "@/components/study-file-entry";

import { getPdfFile, readCatalogFile, saveStudyCatalog, removeOfflineMedia } from "@/lib/local-pdf-store";

import { isNativeApp } from "@/lib/native-file-open";

import { canUpload, moveStudyItems, mergeItems, reorderItem, moveStudyFolder, studyFolderPath, studyFolderTrail, isInMySpace, mergeCatalogs, telegramMessageLink, type StudyItem } from "@/lib/study-library";

import type { Context } from "./context";
import * as Shared from "./shared";
import { forgetDownloads } from "./actions-1";

const message = Shared.message;

export async function uploadQueue(ctx: Context) {
    const client = ctx.bridge.current;
    if (!client || !ctx.connected) {
      ctx.setAuthOpen(true);
      return;
    }
    const items = ctx.current.current.items.filter(
      (item) =>
        (ctx.selected.length ? ctx.selected.includes(item.id) : Boolean(item.localId)) &&
        item.localId &&
        !item.remote,
    );
    if (!items.length) {
      ctx.setError("Select local files without a Telegram copy first.");
      return;
    }
    if (
      !window.confirm(
        `Upload ${items.length} files directly to Telegram? This uses internet data. Keep this tab and laptop awake.`,
      )
    )
      return;
    ctx.setUploading(true);
    ctx.cancelRef.current = false;
    ctx.pauseRef.current = false;
    ctx.setPaused(false);
    ctx.setError("");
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
        if (ctx.cancelRef.current) break;
        if (!canUpload(item.size)) {
          skipped++;
          continue;
        }
        const record = ctx.localFiles.find((entry) => entry.id === item.localId);
        if (!record) {
          skipped++;
          continue;
        }
        const file = await getPdfFile(
          record,
          ctx.localFolders.find((entry) => entry.id === record.rootId),
        );
        const start = performance.now();
        ctx.setTransfer({ name: item.name, fraction: 0, speed: 0, eta: 0 });
        const remote = await client.upload(file, ctx.destination, item.caption, {
          wait: async () => {
            while (ctx.pauseRef.current && !ctx.cancelRef.current)
              await new Promise((resolve) => setTimeout(resolve, 250));
            if (ctx.cancelRef.current)
              throw new Error(
                "Upload stopped. Completed files are retained; the current file will restart on retry.",
              );
          },
          progress: (fraction) => {
            const seconds = Math.max(1, (performance.now() - start) / 1000);
            const speed = (item.size * fraction) / seconds;
            ctx.setTransfer({
              name: item.name,
              fraction,
              speed,
              eta: speed ? (item.size * (1 - fraction)) / speed : 0,
            });
          },
        });
        if (remote) ctx.patchItem(item.id, { remote });
        await saveStudyCatalog(ctx.current.current);
        completed++;
      }
      ctx.setNotice(
        `${completed} files confirmed on Telegram; ${skipped} skipped. Verify your Telegram copies and keep a second backup before deleting originals.`,
      );
    } catch (err) {
      ctx.setError(message(err));
    } finally {
      await wake?.release().catch(() => undefined);
      ctx.setUploading(false);
      ctx.setPaused(false);
      ctx.pauseRef.current = false;
    }
  }
export async function forward(ctx: Context, item: StudyItem) {
    if (!ctx.bridge.current || !ctx.connected) {
      ctx.setAuthOpen(true);
      return;
    }
    ctx.setBusy(`Saving ${item.name} to Telegram…`);
    ctx.setError("");
    try {
      const remote = await ctx.bridge.current.forward(item, ctx.destination);
      if (remote) {
        ctx.update({
          ...ctx.current.current,
          items: mergeItems(ctx.current.current.items, [
            { ...item, id: `tg:${remote.channel}:${remote.messageId}`, remote },
          ]),
        });
        ctx.setNotice("Telegram confirmed a separate copy in your selected destination.");
      }
    } catch (err) {
      ctx.setError(message(err));
    } finally {
      ctx.setBusy("");
    }
  }
export function createFolder(ctx: Context, event: React.FormEvent) {
    event.preventDefault();
    const name = ctx.folderName.trim();
    if (!name) return;
    if (
      ctx.catalog.folders.some(
        (entry) => entry.parentId === ctx.parent && entry.name.toLowerCase() === name.toLowerCase(),
      )
    ) {
      ctx.setError("A folder with that name already exists here.");
      return;
    }
    const id = crypto.randomUUID();
    ctx.update({
      ...ctx.current.current,
      folders: [...ctx.current.current.folders, {
        id,
        name,
        parentId: ctx.parent,
        createdAt: Date.now(),
        ...(ctx.currentPage === "/space" ? { inMySpace: true, color: ctx.folderColor } : {}),
      }],
    });
    ctx.setFolder(id);
    ctx.setNewFolder(false);
    ctx.setFolderName("");
    ctx.setFolderColor("navy");
  }
export function startMovingFolder(ctx: Context, id: string) {
    const entry = ctx.catalog.folders.find((folderEntry) => folderEntry.id === id);
    if (!entry) return;
    ctx.setMoveItemIds([]);
    ctx.setMoveFolder(id);
    ctx.setMoveParent(entry.parentId);
    ctx.setMoveFolderError("");
  }
export function startMovingItems(ctx: Context, ids: string[]) {
    const moving = ctx.current.current.items.filter((item) => ids.includes(item.id));
    if (!moving.length) return;
    ctx.setMoveFolder("");
    ctx.setMoveItemIds(moving.map((item) => item.id));
    ctx.setMoveParent(moving[0]?.folderId ?? "");
    ctx.setMoveFolderError("");
  }
export function saveFolderMove(ctx: Context, event: React.FormEvent) {
    event.preventDefault();
    try {
      if (ctx.moveFolder) {
        ctx.update(moveStudyFolder(ctx.current.current, ctx.moveFolder, ctx.moveParent));
        ctx.setNotice("Folder moved. Its files and originals were not changed.");
      } else {
        ctx.update(moveStudyItems(ctx.current.current, ctx.moveItemIds, ctx.moveParent));
        ctx.setSelected((ids) => ids.filter((id) => !ctx.moveItemIds.includes(id)));
        ctx.setNotice(`${ctx.moveItemIds.length} ${ctx.moveItemIds.length === 1 ? "file" : "files"} moved. Original files were not changed.`);
      }
      ctx.setMoveFolder("");
      ctx.setMoveItemIds([]);
    } catch (err) {
      ctx.setMoveFolderError(message(err));
    }
  }
export function removeFolder(ctx: Context, id: string) {
    if (
      !window.confirm(
        "Remove this virtual folder? Its items and subfolders will move to the parent. Original files stay unchanged.",
      )
    )
      return;
    const parentId = ctx.catalog.folders.find((entry) => entry.id === id)?.parentId ?? "";
    ctx.update({
      ...ctx.current.current,
      folders: ctx.current.current.folders
        .filter((entry) => entry.id !== id)
        .map((entry) => (entry.parentId === id ? { ...entry, parentId } : entry)),
      items: ctx.current.current.items.map((item) =>
        item.folderId === id ? { ...item, folderId: parentId } : item,
      ),
    });
    ctx.setFolder("all");
  }
export function folderPath(ctx: Context, id: string): string {
    return studyFolderPath(ctx.catalog, id);
  }
export function folderBreadcrumbs(ctx: Context, rootLabel: string, showRoot = false, folderCount?: number) {
    const trail = studyFolderTrail(ctx.catalog, ctx.folder);
    if (!trail.length && !showRoot) return null;
    return <nav aria-label="Folder breadcrumbs" className="mb-4 flex min-w-0 flex-wrap items-center gap-1 text-sm">
      {trail.length ? <Button variant="ghost" size="sm" onClick={() => ctx.setFolder("all")}>{rootLabel}</Button> : <span aria-current="page" className="px-2 py-1 font-medium">{rootLabel}</span>}
      {trail.map((entry, index) => <span key={entry.id} className="inline-flex min-w-0 items-center gap-1">
        <StudyGlyph name="right" className="size-3 shrink-0 text-muted-foreground" />
        {index === trail.length - 1
          ? <span aria-current="page" className="max-w-40 truncate px-2 py-1 font-medium">{entry.name}</span>
          : <Button variant="ghost" size="sm" className="max-w-40 truncate" onClick={() => ctx.setFolder(entry.id)}>{entry.name}</Button>}
      </span>)}
      {folderCount !== undefined && <span className="ml-1 rounded-full bg-secondary px-2 py-1 text-xs text-muted-foreground">{folderCount} {folderCount === 1 ? "folder" : "folders"}</span>}
    </nav>;
  }
export async function importCatalog(ctx: Context, event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    try {
      const saved = await readCatalogFile(file);
      ctx.update(mergeCatalogs(ctx.current.current, saved));
      ctx.setNotice(
        "Catalog imported. Local file permissions and Telegram login must be restored separately.",
      );
    } catch {
      ctx.setError("That file is not a valid study catalog.");
    }
  }
export function renderEntry(ctx: Context, item: StudyItem, asGrid = ctx.grid, orderedItems: StudyItem[] = ctx.filtered) {
const { pdfOpening } = ctx;

    return (
                <StudyFileEntry
                  key={item.id}
                  item={item}
                  grid={asGrid}
                  readThumbnail={ctx.readThumbnail}
                  selected={ctx.selected.includes(item.id)}
                  offline={ctx.offlineSet.has(item.id)}
                  // Busy state reaches the open controls through EntryBusyContext, not through every row.
                  disabled={false}
                  {...(pdfOpening?.id === item.id ? {
                    openingPercent: pdfOpening.percent,
                    ...(ctx.downloadActive && !pdfOpening.ready ? { onCancelOpening: () => ctx.downloadControl.current?.abort() } : {}),
                    ...(pdfOpening.ready ? { onOpenReady: () => {
                      if (pdfOpening.ready) ctx.showReadyPdf(item, pdfOpening.ready);
                    } } : {}),
                  } : {})}
                  inMySpace={isInMySpace(item)}
                  draggable={ctx.sort === "custom" && !ctx.uploading}
                  canUp={ctx.sort === "custom" && orderedItems[0]?.id !== item.id}
                  canDown={ctx.sort === "custom" && orderedItems.at(-1)?.id !== item.id}
                  onSelect={() =>
                    ctx.setSelected(
                      ctx.selected.includes(item.id)
                        ? ctx.selected.filter((id) => id !== item.id)
                        : [...ctx.selected, item.id],
                    )
                  }
                  onOpen={() => void ctx.openItem(item)}
                  {...(ctx.ready && isNativeApp() && (item.kind === "pdf" || item.kind === "image") ? { onOpenWith: () => void ctx.openItem(item, false, false, false, false, true) } : {})}
                  onPreview={() => void ctx.openItem(item, false, false, true)}
                  onDownload={() => void ctx.openItem(item, true)}
                  onOffline={() => {
                    if (!ctx.offlineSet.has(item.id)) {
                      void ctx.openItem(item, false, false, false, true);
                      return;
                    }
                    void removeOfflineMedia(item.id).then(() => {
                      ctx.setOfflineIds((ids) => ids.filter((id) => id !== item.id));
                      ctx.setNotice("Offline copy removed. Your catalog and original file are unchanged.");
                    }).catch(() => ctx.setError("Could not remove this offline copy."));
                  }}
                  onPrepareForLovable={() => void ctx.openItem(item, true, true)}
                  onOrganize={() => ctx.setEditItem(item.id)}
                  {...(ctx.currentPage === "/space" ? { onMoveTo: () => ctx.startMovingItems([item.id]) } : {})}
                  onToggleMySpace={() => ctx.toggleMySpace(item.id)}
                  onStar={() => ctx.toggleBookmark(item.id)}
                  onMove={(direction) =>
                    ctx.update({
                      ...ctx.current.current,
                      items: reorderItem(
                        ctx.current.current.items,
                        item.id,
                        direction,
                        orderedItems.map((entry) => entry.id),
                      ),
                    })
                  }
                  onRemove={() => {
                    if (
                      window.confirm(
                        ctx.offlineSet.has(item.id)
                          ? "Remove this entry from the app? Its downloaded copy in this app is removed too. Original files and Telegram messages stay unchanged."
                          : "Remove this entry from the app? Original files and Telegram messages stay unchanged.",
                      )
                    ) {
                      ctx.mediaMemory.current.delete(item.id);
                      forgetDownloads(ctx, [item.id]);
                      if (pdfOpening?.id === item.id) ctx.setPdfOpening(null);
                      ctx.update({
                        ...ctx.current.current,
                        items: ctx.current.current.items.filter((entry) => entry.id !== item.id),
                      });
                    }
                  }}
                  onCopy={() => {
                    const link = telegramMessageLink(item.remote);
                    if (!link) return;
                    void navigator.clipboard
                      .writeText(link)
                      .then(() => ctx.setNotice("Telegram link copied."))
                      .catch(() =>
                        ctx.setError("Could not copy the link. Allow clipboard access and try again."),
                      );
                  }}
                  onDrop={(id) => {
                    const a = ctx.current.current.items.findIndex((entry) => entry.id === id);
                    const b = ctx.current.current.items.findIndex((entry) => entry.id === item.id);
                    if (ctx.sort !== "custom" || ctx.uploading || a < 0 || b < 0 || !orderedItems.some((entry) => entry.id === id) || !orderedItems.some((entry) => entry.id === item.id)) return;
                    const next = [...ctx.current.current.items];
                    const moved = next.splice(a, 1)[0];
                    if (moved) {
                      next.splice(b, 0, moved);
                      ctx.update({ ...ctx.current.current, items: next });
                    }
                  }}
                />
    );
  }