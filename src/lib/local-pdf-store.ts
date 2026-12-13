import { offlineStorageBudget, readOfflineStorageEstimate } from "./offline-storage-budget";
import { OFFLINE_COPY_LIMIT } from "./offline-preference";
import { isRecord } from "@/lib/value-guards";
import { validatePdfReader, type PdfReaderChoice } from "@/lib/pdf-reader-preference";
import { isPdfName, type PdfFolder, type PdfRecord } from "@/lib/pdf-utils";
import { catalogSchema, emptyCatalog, mediaKind, type StudyCatalog } from "@/lib/study-library";
import { deviceVaultSchema, isDeviceKey, vaultSchema, type DeviceSession, type SessionVault } from "@/lib/session-vault";
import { backupStateSchema, emptyBackupState, type BackupState } from "@/lib/workspace-backup";

const DATABASE_NAME = "pdf-receiver-local";
const STORE_NAME = "library";
const SNAPSHOT_ID = "current";

/** UI-only preference: no catalog, media or login material is stored here. */
export function loadLibraryFiltersExpanded(key = "study-library-filters-expanded"): boolean {
  try {
    return window.localStorage.getItem(key) !== "false";
  } catch {
    return true;
  }
}

export function saveLibraryFiltersExpanded(expanded: boolean, key = "study-library-filters-expanded"): void {
  try {
    window.localStorage.setItem(key, String(expanded));
  } catch {
    // The toggle still works in memory when browser storage is unavailable.
  }
}

export interface ScanProgress {
  entries: number;
  pdfs: number;
}

export interface LibrarySnapshot {
  folders: PdfFolder[];
  files: PdfRecord[];
}

interface StoredSnapshot extends LibrarySnapshot {
  id: typeof SNAPSHOT_ID;
}

type IterableDirectoryHandle = FileSystemDirectoryHandle & {
  values: () => AsyncIterableIterator<FileSystemHandle>;
};

function createLocalId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `local-${Date.now()}`;
}

export function supportsDirectoryPicker(): boolean {
  if (typeof window === "undefined") return false;
  // showDirectoryPicker is rejected by browsers when the app is inside a cross-origin preview frame.
  if (window.self !== window.top) return false;
  return (
    typeof window.showDirectoryPicker ===
    "function"
  );
}

export async function ensureReadPermission(handle: FileSystemHandle): Promise<boolean> {
  const permissionHandle = handle;
  if (!permissionHandle.queryPermission || !permissionHandle.requestPermission) {
    return true;
  }

  const current = await permissionHandle.queryPermission({ mode: "read" });
  if (current === "granted") return true;
  if (current === "denied") return false;
  return (await permissionHandle.requestPermission({ mode: "read" })) === "granted";
}

/**
 * Linked folders the browser will ask about again (typically after a restart).
 * Only reads the permission state; it never shows a prompt.
 */
export async function foldersNeedingAccess(folders: PdfFolder[]): Promise<string[]> {
  const waiting: string[] = [];
  for (const folder of folders) {
    const handle = folder.handle;
    if (!handle?.queryPermission) continue;
    try {
      if ((await handle.queryPermission({ mode: "read" })) === "prompt") waiting.push(folder.id);
    } catch {
      // A handle the browser can no longer describe is left for the open-file error path.
    }
  }
  return waiting;
}

/**
 * Asks the browser for read access to the given folders. Must run from a tap.
 * Returns the folders that still need access, so the user can tap again for them.
 */
export async function regrantFolderAccess(folders: PdfFolder[]): Promise<string[]> {
  const waiting: string[] = [];
  for (const folder of folders) {
    if (!folder.handle) continue;
    try {
      if (!(await ensureReadPermission(folder.handle))) waiting.push(folder.id);
    } catch {
      waiting.push(folder.id);
    }
  }
  return waiting;
}

export async function scanDirectory(
  directory: FileSystemDirectoryHandle,
  rootId: string,
  onProgress?: (progress: ScanProgress) => void,
  includeMedia = false,
): Promise<PdfRecord[]> {
  const files: PdfRecord[] = [];
  let entries = 0;

  async function walk(
    currentDirectory: FileSystemDirectoryHandle,
    parentPath: string[],
  ): Promise<void> {
    const iterable = currentDirectory as IterableDirectoryHandle;
    if (typeof iterable.values !== "function") {
      throw new Error("This browser cannot read the selected folder. Add the PDF files instead.");
    }

    for await (const entry of iterable.values()) {
      entries += 1;

      if (entry.kind === "directory") {
        await walk(entry, [...parentPath, entry.name]);
      } else if (includeMedia ? mediaKind(entry.name) !== null : isPdfName(entry.name)) {
        const fileHandle = entry;
        // getFile() exposes local metadata and a disk-backed File. No bytes are sent anywhere.
        const file = await fileHandle.getFile();
        const relativePath = [...parentPath, entry.name].join("/");
        files.push({
          id: `${rootId}:${relativePath}`,
          rootId,
          rootName: directory.name,
          name: entry.name,
          relativePath,
          size: file.size,
          lastModified: file.lastModified,
          source: "directory",
          handle: fileHandle,
        });
      }

      if (entries % 20 === 0) onProgress?.({ entries, pdfs: files.length });
    }
  }

  await walk(directory, []);
  onProgress?.({ entries, pdfs: files.length });
  return files;
}

export async function pickPdfFolder(
  onProgress?: (progress: ScanProgress) => void,
  includeMedia = false,
): Promise<LibrarySnapshot> {
  if (!supportsDirectoryPicker()) {
    throw new Error("Folder linking is not supported in this browser.");
  }

  const picker = window.showDirectoryPicker;
  if (!picker) throw new Error("Folder linking is not supported in this browser.");
  const handle = await picker.call(window, { mode: "read" });
  const rootId = createLocalId();
  const files = await scanDirectory(handle, rootId, onProgress, includeMedia);

  return {
    folders: [
      {
        id: rootId,
        name: handle.name,
        addedAt: Date.now(),
        source: "directory",
        handle,
      },
    ],
    files,
  };
}

export function createSessionPdfLibrary(
  selectedFiles: File[],
  includeMedia = false,
): LibrarySnapshot {
  const pdfFiles = selectedFiles.filter((file) =>
    includeMedia ? mediaKind(file.name, file.type) !== null : isPdfName(file.name),
  );
  if (pdfFiles.length === 0) {
    throw new Error("No PDF files were found in that selection.");
  }

  const firstPath = pdfFiles[0]?.webkitRelativePath ?? "";
  const rootName = firstPath.split("/")[0] || "Selected PDFs";
  const rootId = createLocalId();
  const files = pdfFiles.map((file) => {
    const relativePath = file.webkitRelativePath
      ? file.webkitRelativePath.split("/").slice(1).join("/") || file.name
      : file.name;

    return {
      id: `${rootId}:${relativePath}`,
      rootId,
      rootName,
      name: file.name,
      relativePath,
      size: file.size,
      lastModified: file.lastModified,
      source: "session" as const,
      file,
    };
  });

  return {
    folders: [
      {
        id: rootId,
        name: rootName,
        addedAt: Date.now(),
        source: "session",
      },
    ],
    files,
  };
}

// Separate metadata-only snapshot. Session Files and Telegram tokens never enter it.
export async function loadStudyCatalog(): Promise<StudyCatalog> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database
        .transaction(STORE_NAME, "readonly")
        .objectStore(STORE_NAME)
        .get("study-catalog");
      request.addEventListener("success", () => {
        const parsed = catalogSchema.safeParse(request.result?.catalog);
        resolve(parsed.success ? parsed.data : emptyCatalog());
      });
      request.addEventListener("error", () => reject(new Error("Could not restore study folders.")));
    });
  } finally {
    database.close();
  }
}

export async function saveStudyCatalog(catalog: StudyCatalog): Promise<void> {
  const safe = catalogSchema.parse(catalog);
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      transaction.addEventListener("complete", () => resolve());
      transaction.addEventListener("error", () =>
        reject(new Error("Could not save study folders. Export your catalog as a backup.")));
      transaction.addEventListener("abort", () =>
        reject(new Error("Could not save study folders. Export your catalog as a backup.")));
      transaction.objectStore(STORE_NAME).put({ id: "study-catalog", catalog: safe });
    });
  } finally {
    database.close();
  }
}

export async function readCatalogFile(file: File): Promise<StudyCatalog> {
  if (file.size > 10 * 1024 ** 2) throw new Error("Catalog import must be under 10 MB.");
  return catalogSchema.parse(JSON.parse(await file.text()));
}

/** True where the browser can stream a download straight to a user-chosen file. */
export function canSaveMediaToDisk(): boolean {
  return typeof window !== "undefined" && "showSaveFilePicker" in window;
}

export function requestMediaSaveHandle(name: string): Promise<FileSystemFileHandle> {
  
  const picker = window.showSaveFilePicker;
  if (!picker)
    throw new Error("This browser cannot choose a save location. Use the save button after the download finishes.");
  return picker.call(window, { suggestedName: name });
}

export async function saveMediaToDisk(
  name: string,
  chunks: AsyncIterable<Uint8Array<ArrayBuffer>>,
  handle?: FileSystemFileHandle,
): Promise<File> {
  const target = handle ?? (await requestMediaSaveHandle(name));
  const writable = await target.createWritable();
  try {
    for await (const chunk of chunks) await writable.write(chunk);
    await writable.close();
    return await target.getFile();
  } catch (error) {
    await writable.abort();
    throw error;
  }
}

export async function loadTelegramVault(): Promise<SessionVault | null> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database
        .transaction(STORE_NAME, "readonly")
        .objectStore(STORE_NAME)
        .get("telegram-vault");
      request.addEventListener("success", () => {
        const safe = vaultSchema.safeParse(request.result?.vault);
        resolve(safe.success ? safe.data : null);
      });
      request.addEventListener("error", () => reject(new Error("Could not read the saved Telegram session.")));
    });
  } finally {
    database.close();
  }
}
export async function saveTelegramVault(vault: SessionVault | null): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      if (vault) store.put({ id: "telegram-vault", vault: vaultSchema.parse(vault) });
      else store.delete("telegram-vault");
      transaction.addEventListener("complete", () => resolve());
      transaction.addEventListener("error", () =>
        reject(new Error("Could not save the encrypted Telegram session.")));
    });
  } finally {
    database.close();
  }
}

async function readRecord(id: string, failure: string): Promise<Record<string, unknown> | undefined> {
  const database = await openDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const request = database.transaction(STORE_NAME, "readonly").objectStore(STORE_NAME).get(id);
      request.addEventListener("success", () => resolve(isRecord(request.result) ? request.result : undefined));
      request.addEventListener("error", () => reject(new Error(failure)));
    });
  } finally {
    database.close();
  }
}
async function writeRecord(
  id: string,
  value: Record<string, unknown> | null,
  failure: string,
): Promise<void> {
  const database = await openDatabase();
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readwrite");
      const store = transaction.objectStore(STORE_NAME);
      if (value) store.put({ ...value, id });
      else store.delete(id);
      transaction.addEventListener("complete", () => resolve());
      transaction.addEventListener("error", () => reject(new Error(failure)));
      transaction.addEventListener("abort", () => reject(new Error(failure)));
    });
  } finally {
    database.close();
  }
}

// "Stay connected on this device": the sealed login and its non-exportable key live
// together in this website's storage, so a refresh can reconnect without asking again.
// The key cannot be read by scripts or copied to another browser or address.
export async function loadDeviceSession(): Promise<DeviceSession | null> {
  const record = await readRecord("telegram-device-session", "Could not read the saved Telegram login.");
  const vault = deviceVaultSchema.safeParse(record?.["vault"]);
  const key = record?.["key"];
  return vault.success && isDeviceKey(key) ? { key, vault: vault.data } : null;
}
export async function saveDeviceSession(session: DeviceSession | null): Promise<void> {
  if (session && !isDeviceKey(session.key))
    throw new Error("This browser cannot keep the login on this device.");
  await writeRecord(
    "telegram-device-session",
    session ? { key: session.key, vault: deviceVaultSchema.parse(session.vault) } : null,
    "Could not save the Telegram login on this device.",
  );
}

/** Backup preferences and the last backup time; kept outside the catalog they describe. */
export async function loadBackupState(): Promise<BackupState> {
  const record = await readRecord("workspace-backup", "Could not read backup settings.");
  const parsed = backupStateSchema.safeParse(record?.["state"]);
  return parsed.success ? parsed.data : emptyBackupState();
}
export async function saveBackupState(state: BackupState): Promise<void> {
  await writeRecord(
    "workspace-backup",
    { state: backupStateSchema.parse(state) },
    "Could not save backup settings.",
  );
}

/** Asks the browser not to clear this website's saved library and login on its own. */
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

const OFFLINE_CACHE = "study-media-explicit-v1";
function offlineUrl(id: string): string {
  return `${location.origin}/__study_offline/${encodeURIComponent(id)}`;
}
/** List metadata without loading every saved media Blob at startup. */
export async function listOfflineMediaIds(): Promise<string[]> {
  if (typeof caches === "undefined") return [];
  const cache = await caches.open(OFFLINE_CACHE);
  const prefix = `${location.origin}/__study_offline/`;
  return (await cache.keys()).flatMap((request) => {
    if (!request.url.startsWith(prefix)) return [];
    try { return [decodeURIComponent(request.url.slice(prefix.length))]; }
    catch { return []; }
  });
}

export async function clearOfflineMedia(): Promise<void> {
  if (typeof caches !== "undefined") await caches.delete(OFFLINE_CACHE);
}

export async function browserStorageUsage(): Promise<{ usage: number; quota: number }> {
  const estimate = await navigator.storage?.estimate?.();
  return { usage: estimate?.usage ?? 0, quota: estimate?.quota ?? 0 };
}
export async function getOfflineMedia(id: string): Promise<Blob | null> {
  if (typeof caches === "undefined") return null;
  const cache = await caches.open(OFFLINE_CACHE);
  const response = await cache.match(offlineUrl(id));
  return response ? response.blob() : null;
}
/** Metadata only; never load all saved PDF bodies to total storage. */
async function offlineMediaSizes(cache: Cache): Promise<Map<string, number>> {
  const sizes = new Map<string, number>();
  for (const request of await cache.keys()) {
    const response = await cache.match(request);
    const size = Number(response?.headers.get("content-length") ?? 0);
    sizes.set(request.url, Number.isFinite(size) && size > 0 ? size : 0);
  }
  return sizes;
}
export async function offlineStorageStatus() {
  const sizes = await offlineMediaSizes(await caches.open(OFFLINE_CACHE));
  return offlineStorageBudget(await readOfflineStorageEstimate(), [...sizes.values()].reduce((sum, size) => sum + size, 0));
}
let offlineWriteQueue = Promise.resolve();
/** Serialize checks and writes so concurrent saves cannot reuse the same capacity. */
export function saveOfflineMedia(id: string, blob: Blob): Promise<void> {
  const saving = offlineWriteQueue.then(() => saveOfflineMediaNow(id, blob));
  offlineWriteQueue = saving.catch(() => undefined);
  return saving;
}
async function saveOfflineMediaNow(id: string, blob: Blob): Promise<void> {
  if (blob.size > OFFLINE_COPY_LIMIT) throw new Error("Offline browser copies are limited to 100 MB per item. Download larger files to disk.");
  const cache = await caches.open(OFFLINE_CACHE);
  const sizes = await offlineMediaSizes(cache);
  const used = [...sizes.values()].reduce((sum, size) => sum + size, 0);
  const additional = Math.max(0, blob.size - (sizes.get(offlineUrl(id)) ?? 0));
  const status = offlineStorageBudget(await readOfflineStorageEstimate(), used);
  if (status.available !== null && additional > status.available)
    throw new Error("Not enough safe storage for this offline copy. Free space or download to a device folder. Existing copies are unchanged.");
  try {
    await cache.put(offlineUrl(id), new Response(blob, { headers: { "content-type": blob.type, "content-length": String(blob.size) } }));
  } catch (error) {
    if (error instanceof DOMException && error.name === "QuotaExceededError")
      throw new Error("Device storage is full or the app storage limit was reached. Free space or save to a device folder. Existing copies are unchanged.", { cause: error });
    throw error;
  }
}
export async function removeOfflineMedia(id: string): Promise<void> {
  const cache = await caches.open(OFFLINE_CACHE);
  await cache.delete(offlineUrl(id));
}

/** Reads an already-authorized local image without showing a permission prompt. */
export async function getAvailableLocalFile(record: PdfRecord): Promise<File | null> {
  if (record.file) return record.file;
  const handle = record.handle;
  if (!handle?.queryPermission || (await handle.queryPermission({ mode: "read" })) !== "granted") return null;
  return record.handle ? record.handle.getFile() : null;
}

export async function getPdfFile(record: PdfRecord, folder?: PdfFolder): Promise<File> {
  if (record.file) return record.file;
  if (!record.handle) {
    throw new Error("This PDF is no longer available. Add it again from your laptop.");
  }
  if (folder?.handle && !(await ensureReadPermission(folder.handle))) {
    throw new Error("Allow folder access to open this PDF. The file still stays on your laptop.");
  }
  return record.handle.getFile();
}

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("This browser cannot remember local folder links."));
      return;
    }

    const request = indexedDB.open(DATABASE_NAME, 1);
    request.addEventListener("upgradeneeded", () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    });
    request.addEventListener("success", () => resolve(request.result));
    request.addEventListener("error", () =>
      reject(request.error ?? new Error("Could not open local library storage.")));
    request.addEventListener("blocked", () => reject(new Error("Local library storage is blocked by another tab.")));
  });
}

export async function loadLibrary(): Promise<LibrarySnapshot> {
  const database = await openDatabase();
  try {
    return await new Promise<LibrarySnapshot>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(SNAPSHOT_ID);
      request.addEventListener("success", () => {
        const raw: unknown = request.result;
        const snapshot = isRecord(raw) ? raw : {};
        resolve({
          folders: Array.isArray(snapshot["folders"]) ? snapshot["folders"].filter(isPdfFolder) : [],
          files: Array.isArray(snapshot["files"]) ? snapshot["files"].filter(isPdfRecord) : [],
        });
      });
      request.addEventListener("error", () =>
        reject(request.error ?? new Error("Could not restore the local library.")));
    });
  } finally {
    database.close();
  }
}

export async function saveLibrary(folders: PdfFolder[], files: PdfRecord[]): Promise<void> {
  const directoryFolders = folders.filter((folder) => folder.source === "directory");
  const directoryIds = new Set(directoryFolders.map((folder) => folder.id));
  const directoryFiles = files
    .filter((file) => file.source === "directory" && directoryIds.has(file.rootId))
    .map((file) => {
      const { file: _runtimeFile, ...storableFile } = file;
      return storableFile;
    });

  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const completed = new Promise<void>((resolve, reject) => {
      transaction.addEventListener("complete", () => resolve());
      transaction.addEventListener("error", () =>
        reject(transaction.error ?? new Error("Could not remember the local library.")));
      transaction.addEventListener("abort", () =>
        reject(transaction.error ?? new Error("Could not remember the local library.")));
    });

    const snapshot: StoredSnapshot = {
      id: SNAPSHOT_ID,
      folders: directoryFolders,
      files: directoryFiles,
    };
    transaction.objectStore(STORE_NAME).put(snapshot);
    await completed;
  } finally {
    database.close();
  }
}

const PDF_READER_KEY = "study-pdf-reader-choice";
export function loadPdfReaderChoice(): PdfReaderChoice | null {
  if (typeof window === "undefined") return null;
  try { return validatePdfReader(JSON.parse(window.localStorage.getItem(PDF_READER_KEY) ?? "null")); }
  catch { return null; }
}
export function savePdfReaderChoice(choice: PdfReaderChoice | null): void {
  if (choice) {
    const valid = validatePdfReader(choice);
    if (!valid) throw new Error("Choose an installed PDF reader.");
    window.localStorage.setItem(PDF_READER_KEY, JSON.stringify(valid));
  } else window.localStorage.removeItem(PDF_READER_KEY);
}

const IMAGE_READER_KEY = "study-image-reader-choice";
export function loadImageReaderChoice(): PdfReaderChoice | null {
  if (typeof window === "undefined") return null;
  try { return validatePdfReader(JSON.parse(window.localStorage.getItem(IMAGE_READER_KEY) ?? "null")); }
  catch { return null; }
}
export function saveImageReaderChoice(choice: PdfReaderChoice | null): void {
  if (choice) {
    const valid = validatePdfReader(choice);
    if (!valid) throw new Error("Choose an installed image viewer.");
    window.localStorage.setItem(IMAGE_READER_KEY, JSON.stringify(valid));
  } else window.localStorage.removeItem(IMAGE_READER_KEY);
}

function isPdfFolder(value: unknown): value is PdfFolder { return isRecord(value) && typeof value["id"] === "string" && typeof value["name"] === "string" && typeof value["addedAt"] === "number" && (value["source"] === "directory" || value["source"] === "session"); }
function isPdfRecord(value: unknown): value is PdfRecord { return isRecord(value) && typeof value["id"] === "string" && typeof value["rootId"] === "string" && typeof value["rootName"] === "string" && typeof value["name"] === "string" && typeof value["relativePath"] === "string" && typeof value["size"] === "number" && typeof value["lastModified"] === "number" && (value["source"] === "directory" || value["source"] === "session"); }
