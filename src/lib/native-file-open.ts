// Android app (Capacitor) only. A packaged app has no browser tab or built-in PDF
// viewer, so a ready file is written to the app's cache and handed to the phone's
// own apps (Drive PDF viewer, Docs, Files). Nothing is sent over the internet.
export const NATIVE_OPEN_ERROR = "study-native-open-error";
const OPEN_FOLDER = "opened";
/** Copies kept for the phone's viewers; older ones are removed before a new write. */
export const DEVICE_COPIES_KEPT = 3;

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
  const bridge = (window as unknown as { Capacitor?: { isNativePlatform?: () => boolean } })
    .Capacitor;
  return bridge?.isNativePlatform?.() === true;
}

/** A single safe file name: no folders, no control characters, PDFs always end in .pdf. */
export function deviceFileName(name: string, kind: "pdf" | "image"): string {
  const base = (name.split(/[\\/]/).pop() ?? "")
    .replace(/[\u0000-\u001f<>:"|?*]/g, "_")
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

/** Oldest copies to delete so that, with the incoming file, at most `keep` remain. */
export function staleDeviceCopies(
  files: { name: string; mtime: number }[],
  incoming: string,
  keep = DEVICE_COPIES_KEPT,
): string[] {
  const others = files.filter((file) => file.name !== incoming).sort((a, b) => b.mtime - a.mtime);
  return others.slice(Math.max(0, keep - 1)).map((file) => file.name);
}

export async function openOnDevice(
  blob: Blob,
  kind: "pdf" | "image",
  filename: string,
): Promise<void> {
  const [{ Filesystem, Directory }, { FileOpener }, { default: writeBlob }] = await Promise.all([
    import("@capacitor/filesystem"),
    import("@capacitor-community/file-opener"),
    import("capacitor-blob-writer"),
  ]);
  const name = deviceFileName(filename, kind);
  const type = deviceMimeType(name, kind, blob.type);
  let existing: { name: string; mtime: number }[] = [];
  try {
    const listing = await Filesystem.readdir({ path: OPEN_FOLDER, directory: Directory.Cache });
    existing = listing.files.map((file) => ({ name: file.name, mtime: file.mtime }));
  } catch {
    // First open: the folder does not exist yet.
  }
  for (const stale of staleDeviceCopies(existing, name)) {
    await Filesystem.deleteFile({
      path: `${OPEN_FOLDER}/${stale}`,
      directory: Directory.Cache,
    }).catch(() => undefined);
  }
  const filePath = await writeBlob({
    path: `${OPEN_FOLDER}/${name}`,
    directory: Directory.Cache,
    blob: blob.slice(0, blob.size, type),
    fast_mode: true,
    recursive: true,
  });
  await FileOpener.open({ filePath, contentType: type, openWithDefault: true });
}
