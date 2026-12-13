import type { PdfRecord } from "@/lib/pdf-utils";

export const DEFAULT_TELEGRAM_TARGET_BYTES = 2 * 1024 ** 3;

export interface TelegramBatch {
  number: number;
  files: PdfRecord[];
  totalBytes: number;
}

export interface TelegramPlan {
  targetBytes: number;
  arrangedFiles: PdfRecord[];
  batches: TelegramBatch[];
  oversizedFiles: PdfRecord[];
  totalBytes: number;
  sendableBytes: number;
}

function compareNaturally(left: string, right: string): number {
  return left.localeCompare(right, "en", { numeric: true, sensitivity: "base" });
}

export function arrangePdfsForTransfer(files: PdfRecord[]): PdfRecord[] {
  return [...files].toSorted((left, right) => {
    return (
      compareNaturally(left.rootName, right.rootName) ||
      compareNaturally(left.relativePath, right.relativePath)
    );
  });
}

export function createTelegramPlan(
  files: PdfRecord[],
  targetBytes = DEFAULT_TELEGRAM_TARGET_BYTES,
): TelegramPlan {
  if (!Number.isFinite(targetBytes) || targetBytes <= 0) {
    throw new Error("Telegram batch target must be greater than zero.");
  }

  const arrangedFiles = arrangePdfsForTransfer(files);
  const oversizedFiles = arrangedFiles.filter((file) => file.size > targetBytes);
  const sendableFiles = arrangedFiles.filter((file) => file.size <= targetBytes);
  const batches: TelegramBatch[] = [];
  let currentFiles: PdfRecord[] = [];
  let currentBytes = 0;

  function closeBatch(): void {
    if (currentFiles.length === 0) return;
    batches.push({
      number: batches.length + 1,
      files: currentFiles,
      totalBytes: currentBytes,
    });
    currentFiles = [];
    currentBytes = 0;
  }

  for (const file of sendableFiles) {
    if (currentFiles.length > 0 && currentBytes + file.size > targetBytes) {
      closeBatch();
    }
    currentFiles.push(file);
    currentBytes += file.size;
  }
  closeBatch();

  return {
    targetBytes,
    arrangedFiles,
    batches,
    oversizedFiles,
    totalBytes: arrangedFiles.reduce((total, file) => total + file.size, 0),
    sendableBytes: sendableFiles.reduce((total, file) => total + file.size, 0),
  };
}

export function createTelegramManifest(plan: TelegramPlan, createdAt: string) {
  

  return {
    version: 1,
    createdAt,
    status: "planned-not-connected",
    transport: "MTProto",
    targetBytes: plan.targetBytes,
    totalBytes: plan.totalBytes,
    sendableBytes: plan.sendableBytes,
    batches: plan.batches.map((batch) => ({
      number: batch.number,
      totalBytes: batch.totalBytes,
      files: batch.files.map(scopedManifestFile9),
    })),
    oversizedFiles: plan.oversizedFiles.map(scopedManifestFile9),
  };
}

function scopedManifestFile9(file: PdfRecord) {
    return {
      name: file.name,
      rootName: file.rootName,
      relativePath: file.relativePath,
      size: file.size,
      lastModified: file.lastModified,
    };
  }
