import { mediaKind } from "@/lib/study-library";
import { withTransferAbort, cancellableChunks } from "@/lib/cancelled-transfer";

import { getPdfFile, saveMediaToDisk, canSaveMediaToDisk, requestMediaSaveHandle, getOfflineMedia, saveOfflineMedia } from "@/lib/local-pdf-store";

import { reserveMediaTab } from "@/lib/open-media-tab";
import { isNativeApp } from "@/lib/native-file-open";
import { OFFLINE_COPY_LIMIT } from "@/lib/offline-preference";

import { PREVIEW_LIMIT, MEMORY_DOWNLOAD_LIMIT, type StudyItem } from "@/lib/study-library";

import type { Context } from "./context";
import * as Shared from "./shared";

const message = Shared.message;

/** Opt-in only: keep a Telegram PDF the user just opened, inside the existing offline copy limits. */
function keepOpenedCopy(ctx: Context, item: StudyItem, blob: Blob) {
    if (!ctx.keepOpened || item.kind !== "pdf" || ctx.offlineSet.has(item.id) || blob.size > OFFLINE_COPY_LIMIT) return;
    void saveOfflineMedia(item.id, blob).then(() => {
      ctx.setOfflineIds((ids) => ids.includes(item.id) ? ids : [...ids, item.id]);
    }).catch(() => {
      ctx.setNotice("Opened, but not kept on this device: the 500 MB offline space is full or storage is unavailable. Remove downloaded files to make room.");
    });
  }

export async function downloadToMemory(ctx: Context, 
    item: StudyItem,
    forLovableChat = false,
    previewInApp = false,
  ) {
    ctx.setLargeItem(null);
    ctx.setNotice("");
    ctx.setPendingDownload(null);
    if (!ctx.connected || !ctx.bridge.current) {
      ctx.setError("Connect Telegram to download this file.");
      return;
    }
    ctx.setError("");
    const controller = new AbortController();
    ctx.downloadControl.current = controller;
    ctx.setDownloadActive(true);
    let lastPercent = -1;
    ctx.setBusy(`Downloading ${item.name}`);
    try {
      const parts: Uint8Array<ArrayBuffer>[] = [];
      let received = 0;
      for await (const chunk of cancellableChunks(ctx.bridge.current.downloadChunks(item, (fraction) => {
        if (controller.signal.aborted) return;
        const percent = Math.round(fraction * 100);
        if (percent === lastPercent) return;
        lastPercent = percent;
        ctx.setBusy(`Downloading ${item.name}: ${percent}%`);
      }, controller.signal), controller.signal)) {
        received += chunk.byteLength;
        // Telegram's real size can exceed the catalog's; never buffer past the limit.
        if (received > MEMORY_DOWNLOAD_LIMIT)
          throw new Error("This file is too large for this browser. Open it in Telegram instead.");
        parts.push(chunk);
      }
      if (controller.signal.aborted) throw new DOMException("Download canceled.", "AbortError");
      const blob = new Blob(parts);
      ctx.mediaMemory.current.put(item.id, blob);
      let opened = false;
      if (previewInApp || (item.remote && (item.kind === "video" || item.kind === "audio"))) {
        ctx.setViewer({ id: item.id, blob });
        opened = true;
      }
      if (!previewInApp)
        ctx.setPendingDownload({ blob, filename: item.name, forLovableChat, item, opened, saved: false });
    } catch (err) {
      if (controller.signal.aborted) ctx.setNotice("Download canceled. Incomplete data was discarded.");
      else ctx.setError(message(err));
    } finally {
      if (ctx.downloadControl.current === controller) {
        ctx.downloadControl.current = null;
        ctx.setDownloadActive(false);
        ctx.setBusy("");
      }
    }
  }
export async function openItem(ctx: Context, 
    item: StudyItem,
    download = false,
    forLovableChat = false,
    inAppPreview = false,
    saveOffline = false,
    forceChooser = false,
  ) {
    ctx.setError("");
    ctx.setNotice("");
    if (saveOffline && item.size > PREVIEW_LIMIT) {
      ctx.setError("Offline copies are limited to 100 MB per item. Download larger files to your device.");
      return;
    }
    const diskPicker = canSaveMediaToDisk();
    const useDiskPicker = diskPicker && download && (!item.remote || item.size > PREVIEW_LIMIT);
    const tooLarge = Boolean(item.remote) && item.size > PREVIEW_LIMIT;
    // Decide before reserving a tab, so a large remote file never opens a blank one.
    if (tooLarge && !item.localId && (!download || !diskPicker)) {
      ctx.setLargeItem(item);
      return;
    }
    let saveHandlePromise: Promise<FileSystemFileHandle> | null = null;
    if (useDiskPicker) {
      try {
        // Start the native picker in the original tap, before any async storage/network reads.
        saveHandlePromise = requestMediaSaveHandle(item.name);
      } catch (err) {
        ctx.setError(message(err));
        return;
      }
    }
    if (download) ctx.setPendingDownload(null);
    const deferredPdf = item.kind === "pdf" && !inAppPreview && !useDiskPicker;
    if (deferredPdf) ctx.setPdfOpening({ id: item.id, percent: 0, ready: null });
    const controller = download || deferredPdf ? new AbortController() : null;
    if (controller) {
      ctx.downloadControl.current = controller;
      ctx.setDownloadActive(true);
    }
    let lastPercent = -1;
    const openingProgress = (fraction: number) => {
      if (controller?.signal.aborted || !Number.isFinite(fraction)) return;
      // A provider's 100% callback can precede the final Blob; only ready bytes reach 100.
      const percent = Math.max(0, Math.min(deferredPdf ? 99 : 100, Math.round(fraction * 100)));
      if (percent === lastPercent) return;
      lastPercent = percent;
      if (deferredPdf) ctx.setPdfOpening({ id: item.id, percent, ready: null });
      ctx.setBusy(`${download ? "Downloading" : "Opening"} ${item.name}: ${percent}%`);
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
    ctx.setBusy(`${download ? "Downloading" : "Opening"} ${item.name}`);
    try {
      const saveHandle = saveHandlePromise ? await saveHandlePromise : null;
      if (!saveOffline && !download && !inAppPreview && !deferredPdf && (item.kind === "pdf" || item.kind === "image")) {
        mediaTab = reserveMediaTab(forceChooser);
      }
      let blob: Blob | null = ctx.mediaMemory.current.get(item.id);
      let fromTelegram = false;
      const record = ctx.localFiles.find((file) => file.id === item.localId);
      // A session-picked File can be gone after reload; saved offline bytes take priority.
      // Saved bytes open with no network: check the app's offline store even before its id list loads.
      if (!blob && (ctx.offlineSet.has(item.id) || item.remote)) {
        blob = await getOfflineMedia(item.id).catch(() => null);
        if (blob && !ctx.offlineSet.has(item.id)) ctx.setOfflineIds((ids) => ids.includes(item.id) ? ids : [...ids, item.id]);
      }
      if (!blob && record) {
        try {
          blob = await getPdfFile(
            record,
            ctx.localFolders.find((entry) => entry.id === record.rootId),
          );
        } catch {
          if (!item.remote)
            throw new Error(
              "The local file is unavailable. Reselect its folder; no Telegram copy is recorded.",
            );
        }
      }
      if (!blob && item.remote) {
        if (!ctx.connected || !ctx.bridge.current)
          throw new Error("Connect Telegram to open this remote file.");
        if (tooLarge && (!download || !diskPicker)) {
          mediaTab?.close();
          ctx.setLargeItem(item);
          return;
        }
        if (download && saveHandle) {
          const savedFile = await saveMediaToDisk(
            item.name,
            cancellableChunks(ctx.bridge.current.downloadChunks(item, openingProgress, controller?.signal), controller?.signal),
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
          } else if ((item.kind === "video" || item.kind === "audio")) {
            ctx.setViewer({ id: item.id, blob: savedFile });
            opened = true;
          }
          if (item.remote) {
            ctx.setPendingDownload({
              blob: savedFile,
              filename: item.name,
              forLovableChat,
              item,
              opened,
              saved: true,
            });
          }
          if (!item.remote) {
            ctx.setNotice(forLovableChat
              ? "PDF saved. Attach it in Lovable Chat using Attach files."
              : "Saved to your chosen folder. Keep this file for offline access and reselect it after reload.");
          }
          return;
        } else {
          if (download) {
            const parts: Uint8Array<ArrayBuffer>[] = [];
            let received = 0;
            for await (const chunk of cancellableChunks(ctx.bridge.current.downloadChunks(item, openingProgress, controller?.signal), controller?.signal)) {
              received += chunk.byteLength;
              if (received > MEMORY_DOWNLOAD_LIMIT)
                throw new Error("This file is too large for this browser. Open it in Telegram instead.");
              parts.push(chunk);
            }
            blob = new Blob(parts);
          } else {
            blob = await withTransferAbort(ctx.bridge.current.preview(item, openingProgress, controller?.signal), controller?.signal);
            fromTelegram = true;
          }
        }
      }
      if (!blob) throw new Error("This catalog entry has no available local file or Telegram message. Reselect the file or scan its Telegram channel.");
      if (controller?.signal.aborted) throw new DOMException("Opening canceled.", "AbortError");
      // Correct old Telegram entries only when the downloaded MIME proves they are audio.
      if (item.kind === "document" && mediaKind(item.name, blob.type) === "audio") {
        ctx.patchItem(item.id, { kind: "audio" });
        item = { ...item, kind: "audio" };
      }
      if (saveOffline) {
        await saveOfflineMedia(item.id, blob);
        ctx.setOfflineIds((ids) => ids.includes(item.id) ? ids : [...ids, item.id]);
        ctx.setPdfOpening(null);
        ctx.setNotice("Downloaded. This file now shows a green dot and opens without internet; clearing app storage may remove it.");
        return;
      }
      if (!record) ctx.mediaMemory.current.put(item.id, blob);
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
          } else if (item.remote && (item.kind === "video" || item.kind === "audio")) {
            ctx.setViewer({ id: item.id, blob: savedFile });
            opened = true;
          }
          if (item.remote) {
            ctx.setPendingDownload({
              blob: savedFile,
              filename: item.name,
              forLovableChat,
              item,
              opened,
              saved: true,
            });
          }
          if (!item.remote) {
            ctx.setNotice(forLovableChat
              ? "PDF saved. Attach it in Lovable Chat using Attach files."
              : "Saved to your chosen folder. Keep this file for offline access.");
          }
        } else {
          let opened = false;
          if (deferredPdf) opened = ctx.showReadyPdf(item, blob, forceChooser);
          if (mediaTab && item.remote && (item.kind === "pdf" || item.kind === "image")) {
            try {
              mediaTab.show(blob, item.kind, item.name);
              opened = true;
            } catch {
              mediaTab.close();
              mediaTab = null;
            }
          } else if (item.remote && (item.kind === "video" || item.kind === "audio")) {
            ctx.setViewer({ id: item.id, blob });
            opened = true;
          }
          ctx.setPendingDownload({ blob, filename: item.name, forLovableChat, item, opened, saved: false });
        }
      } else if (deferredPdf) {
        ctx.showReadyPdf(item, blob, forceChooser);
        if (fromTelegram) keepOpenedCopy(ctx, item, blob);
      } else if (mediaTab && (item.kind === "pdf" || item.kind === "image")) {
        mediaTab.show(blob, item.kind, item.name);
        ctx.setNotice("Opened in a new tab.");
      } else ctx.setViewer({ id: item.id, blob });
    } catch (err) {
      mediaTab?.close();
      if (deferredPdf) ctx.setPdfOpening(null);
      if (controller?.signal.aborted) ctx.setNotice(`${download ? "Download" : "Opening"} canceled. Incomplete data was discarded.`);
      else if (!(err instanceof DOMException && err.name === "AbortError")) ctx.setError(message(err));
    } finally {
      if (!controller || ctx.downloadControl.current === controller) {
        if (controller) ctx.downloadControl.current = null;
        if (controller) ctx.setDownloadActive(false);
        ctx.setBusy("");
      }
    }
  }
export function showReadyPdf(ctx: Context, item: StudyItem, blob: Blob, forceChooser = false): boolean {
    // Native browser PDF tools are intentional; never substitute the in-app reader.
    // If the async open is blocked, retain ready bytes for a fresh user gesture.
    let tab: ReturnType<typeof reserveMediaTab> | null = null;
    try {
      tab = reserveMediaTab(forceChooser);
      tab.show(blob, "pdf", item.name);
      ctx.setPdfOpening(isNativeApp() ? { id: item.id, percent: 100, ready: blob } : null);
      ctx.setNotice(isNativeApp() ? "Choose a PDF reader on your phone. If it does not open, tap Open PDF to retry." : "Opened in a new tab.");
      return true;
    } catch {
      tab?.close();
      ctx.setPdfOpening({ id: item.id, percent: 100, ready: blob });
      return false;
    }
  }
export function openReadyDownload(ctx: Context) {
const { pendingDownload } = ctx;

    const pending = pendingDownload;
    if (!pending) return;
    try {
      if (pending.item.kind === "pdf" || pending.item.kind === "image") {
        const tab = reserveMediaTab();
        tab.show(pending.blob, pending.item.kind, pending.filename);
      } else if ((pending.item.kind === "video" || pending.item.kind === "audio")) {
        ctx.setViewer({ id: pending.item.id, blob: pending.blob });
      }
      ctx.setPendingDownload({ ...pending, opened: true });
    } catch (err) {
      ctx.setError(message(err));
    }
  }