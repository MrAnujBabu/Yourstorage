import { loadPdfReaderChoice, loadImageReaderChoice } from "@/lib/local-pdf-store";
import { selectedPdfReader, openWithSavedPdfReader } from "@/lib/pdf-reader-preference";
// Android app (Capacitor) only. A packaged app has no browser tab or built-in PDF
// viewer, so a ready file is written to the app's cache and handed to the phone's
// own apps (Drive PDF viewer, Docs, Files). Nothing is sent over the internet.
export const NATIVE_OPEN_ERROR = "study-native-open-error";
const OPEN_FOLDER = "opened";
/** Copies kept for the phone's viewers; older ones are removed before a new write. */
export const DEVICE_COPIES_KEPT = 3;
export const DEVICE_WRITE_CHUNK = 384 * 1024;
let opening = false;

function chunkBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("error", () => reject(new Error("Could not prepare file copy.")));
    reader.addEventListener("load", () => {
      const result = reader.result;
      if (typeof result !== "string" || !result.includes(",")) reject(new Error("Could not prepare file copy."));
      else resolve(result.slice(result.indexOf(",") + 1));
    });
    reader.readAsDataURL(blob);
  });
}

const MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  bmp: "image/bmp",
};

export function isNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const bridge = window
    .Capacitor;
  return bridge?.isNativePlatform?.() === true;
}

/** A single safe file name: no folders, no control characters, PDFs always end in .pdf. */
export function deviceFileName(name: string, kind: "pdf" | "image"): string {
  const base = (name.split(/[\\/]/).pop() ?? "")
    .replace(/[<>:"|?*]/g, "_").split("").map(character => character.charCodeAt(0) < 32 ? "_" : character).join("")
    .replace(/^\.+/, "")
    .trim();
  let safe = base || (kind === "pdf" ? "document.pdf" : "image");
  if (kind === "pdf" && !/\.pdf$/i.test(safe)) safe = `${safe}.pdf`;
  if (safe.length <= 120) return safe;
  const dot = safe.lastIndexOf(".");
  const extension = dot > 0 ? safe.slice(dot) : "";
  return `${safe.slice(0, 120 - extension.length)}${extension}`;
}

export function deviceMimeType(name: string, kind: "pdf" | "image", fallback = ""): string {
  if (kind === "pdf") return "application/pdf";
  const extension = name.split(".").pop()?.toLowerCase() ?? "";
  return MIME[extension] ?? (fallback || "application/octet-stream");
}

/** True when the phone already holds a complete copy of this exact file, so it need not be written again. */
export function reusableDeviceCopy(files: { name: string; size: number }[], incoming: string, size: number): boolean {
  return size > 0 && files.some((file) => file.name === incoming && file.size === size);
}

/** Oldest copies to delete so that, with the incoming file, at most `keep` remain. */
export function staleDeviceCopies(
  files: { name: string; mtime: number }[],
  incoming: string,
  keep = DEVICE_COPIES_KEPT,
): string[] {
  const others = files.filter((file) => file.name !== incoming).toSorted((a, b) => b.mtime - a.mtime);
  return others.slice(Math.max(0, keep - 1)).map((file) => file.name);
}

export async function openOnDevice(
  blob: Blob,
  kind: "pdf" | "image",
  filename: string,
  forceChooser = false,
): Promise<void> {
  if (opening) throw new Error("A file is already opening. Please wait.");
  opening = true;
  try {
  const [{ Filesystem, Directory }, { FileOpener }] = await Promise.all([
    import("@capacitor/filesystem"),
    import("@capacitor-community/file-opener"),
  ]);
  const name = deviceFileName(filename, kind);
  const type = deviceMimeType(name, kind, blob.type);
  let existing: { name: string; mtime: number; size: number }[] = [];
  try {
    const listing = await Filesystem.readdir({ path: OPEN_FOLDER, directory: Directory.Cache });
    existing = listing.files.map((file) => ({ name: file.name, mtime: file.mtime, size: file.size }));
  } catch {
    // First open: the folder does not exist yet.
  }
  for (const stale of staleDeviceCopies(existing, name)) {
    await Filesystem.deleteFile({
      path: `${OPEN_FOLDER}/${stale}`,
      directory: Directory.Cache,
    }).catch(() => undefined);
  }
  const path = `${OPEN_FOLDER}/${name}`;
  // Reopening a downloaded file hands over the copy already on the phone instead of rewriting it.
  if (!reusableDeviceCopy(existing, name, blob.size)) try {
    await Filesystem.writeFile({ path, directory: Directory.Cache, data: "", recursive: true });
    for (let offset = 0; offset < blob.size; offset += DEVICE_WRITE_CHUNK) {
      const data = await chunkBase64(blob.slice(offset, offset + DEVICE_WRITE_CHUNK));
      await Filesystem.appendFile({ path, directory: Directory.Cache, data });
    }
    const stat = await Filesystem.stat({ path, directory: Directory.Cache });
    if (stat.size !== blob.size) throw new Error("Incomplete file copy.");
  } catch {
    await Filesystem.deleteFile({ path, directory: Directory.Cache }).catch(() => undefined);
    throw new Error("Could not copy the file. Check device storage and try again.");
  }
  const { uri } = await Filesystem.getUri({ path, directory: Directory.Cache });
  const reader = selectedPdfReader(kind === "pdf" ? loadPdfReaderChoice() : loadImageReaderChoice(), forceChooser, kind);
  if (reader) await openWithSavedPdfReader(reader, uri, kind, type);
  else await FileOpener.open({ filePath: uri, contentType: type, openWithDefault: !forceChooser });
  } finally {
    opening = false;
  }
}
