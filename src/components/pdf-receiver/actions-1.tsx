

import { type ChangeEvent } from "react";
import { createSessionPdfLibrary, getPdfFile, pickPdfFolder, saveLibrary, scanDirectory, supportsDirectoryPicker, ensureReadPermission } from "@/lib/local-pdf-store";
import { deliverFile } from "@/lib/deliver-file";
import { createTelegramManifest } from "@/lib/telegram-plan";
import { type PdfFolder, type PdfRecord } from "@/lib/pdf-utils";
import type { Context } from "./context";
import * as Shared from "./shared";

const readableError = Shared.readableError;
const isPickerCancellation = Shared.isPickerCancellation;

export async function persistSnapshot(ctx: Context, 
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
export async function handleLinkFolder(ctx: Context): Promise<void> {
    ctx.setError("");
    ctx.setNotice("");
    if (!supportsDirectoryPicker()) {
      ctx.folderInputRef.current?.click();
      return;
    }

    ctx.setScanning(true);
    ctx.setActiveFolderId(null);
    ctx.setProgress({ entries: 0, pdfs: 0 });
    try {
      const result = await pickPdfFolder(ctx.setProgress);
      const nextFolders = [...ctx.folders, ...result.folders];
      const nextFiles = [...ctx.files, ...result.files];
      ctx.setFolders(nextFolders);
      ctx.setFiles(nextFiles);
      const saved = await ctx.persistSnapshot(nextFolders, nextFiles);
      ctx.setNotice(
        saved
          ? `${result.files.length.toLocaleString("en-IN")} PDFs linked. Nothing was uploaded.`
          : "PDFs are ready for this visit, but this browser could not remember the folder link.",
      );
      void ctx.navigate({ search: (previous) => ({ ...previous, page: 1 }) });
    } catch (caughtError) {
      if (!isPickerCancellation(caughtError)) ctx.setError(readableError(caughtError));
    } finally {
      ctx.setScanning(false);
    }
  }
export function handleSessionSelection(ctx: Context, event: ChangeEvent<HTMLInputElement>): void {
    const input = event.currentTarget;
    const selectedFiles = Array.from(input.files ?? []);
    input.value = "";
    ctx.setError("");
    ctx.setNotice("");

    try {
      const result = createSessionPdfLibrary(selectedFiles);
      ctx.setFolders((current) => [...current, ...result.folders]);
      ctx.setFiles((current) => [...current, ...result.files]);
      ctx.setNotice(
        `${result.files.length.toLocaleString("en-IN")} PDFs ready for this visit. Nothing was uploaded.`,
      );
      void ctx.navigate({ search: (previous) => ({ ...previous, page: 1 }) });
    } catch (caughtError) {
      ctx.setError(readableError(caughtError));
    }
  }
export async function handleRescan(ctx: Context, folder: PdfFolder): Promise<void> {
    if (!folder.handle) return;
    ctx.setError("");
    ctx.setNotice("");
    ctx.setScanning(true);
    ctx.setActiveFolderId(folder.id);
    ctx.setProgress({ entries: 0, pdfs: 0 });

    try {
      if (!(await ensureReadPermission(folder.handle))) {
        throw new Error("Folder permission was not granted. Your existing files are unchanged.");
      }
      const scannedFiles = await scanDirectory(folder.handle, folder.id, ctx.setProgress);
      const nextFiles = [
        ...ctx.files.filter((file) => file.rootId !== folder.id),
        ...scannedFiles,
      ];
      ctx.setFiles(nextFiles);
      const saved = await ctx.persistSnapshot(ctx.folders, nextFiles);
      ctx.setNotice(
        saved
          ? `${folder.name} is up to date. ${scannedFiles.length.toLocaleString("en-IN")} PDFs found.`
          : "Folder refreshed for this visit, but the changes could not be remembered.",
      );
    } catch (caughtError) {
      ctx.setError(readableError(caughtError));
    } finally {
      ctx.setScanning(false);
      ctx.setActiveFolderId(null);
    }
  }
export function handleUnlink(ctx: Context, folder: PdfFolder): void {
    const nextFolders = ctx.folders.filter((item) => item.id !== folder.id);
    const nextFiles = ctx.files.filter((file) => file.rootId !== folder.id);
    ctx.setFolders(nextFolders);
    ctx.setFiles(nextFiles);
    if (nextFiles.length === 0) ctx.setPlanEnabled(false);
    ctx.setError("");
    void ctx.persistSnapshot(nextFolders, nextFiles).then(() => {
      ctx.setNotice(`${folder.name} was unlinked. No files on your laptop were deleted.`);
    });
  }
export async function handleFileAction(ctx: Context, record: PdfRecord, action: "open" | "download") {
    const actionId = `${record.id}:${action}`;
    ctx.setBusyAction(actionId);
    ctx.setError("");
    try {
      const folder = ctx.folders.find((item) => item.id === record.rootId);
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
      ctx.setError(readableError(caughtError));
    } finally {
      ctx.setBusyAction(null);
    }
  }
export function handleDownloadPlan(ctx: Context): void {
    if (!ctx.transferPlan) return;
    const manifest = createTelegramManifest(ctx.transferPlan, new Date().toISOString());
    const blob = new Blob([JSON.stringify(manifest, null, 2)], {
      type: "application/json;charset=utf-8",
    });
    ctx.setError("");
    void deliverFile(blob, "pdf-receiver-telegram-plan.json")
      .then(() => ctx.setNotice("Telegram batch plan downloaded. No PDFs were uploaded."))
      .catch((caughtError) => ctx.setError(readableError(caughtError)));
  }