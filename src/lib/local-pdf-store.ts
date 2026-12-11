import {
  isPdfName,
  type PdfFolder,
  type PdfRecord,
} from "@/lib/pdf-utils";

const DATABASE_NAME = "pdf-receiver-local";
const STORE_NAME = "library";
const SNAPSHOT_ID = "current";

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

type PermissionCapableHandle = FileSystemHandle & {
  queryPermission?: (descriptor: { mode: "read" }) => Promise<PermissionState>;
  requestPermission?: (descriptor: { mode: "read" }) => Promise<PermissionState>;
};

type IterableDirectoryHandle = FileSystemDirectoryHandle & {
  values: () => AsyncIterableIterator<FileSystemHandle>;
};

type DirectoryPicker = (options: {
  mode: "read";
}) => Promise<FileSystemDirectoryHandle>;

function createLocalId(): string {
  return globalThis.crypto?.randomUUID?.() ?? `local-${Date.now()}`;
}

export function supportsDirectoryPicker(): boolean {
  if (typeof window === "undefined") return false;
  return typeof (window as unknown as { showDirectoryPicker?: DirectoryPicker })
    .showDirectoryPicker === "function";
}

export async function ensureReadPermission(
  handle: FileSystemHandle,
): Promise<boolean> {
  const permissionHandle = handle as PermissionCapableHandle;
  if (!permissionHandle.queryPermission || !permissionHandle.requestPermission) {
    return true;
  }

  const current = await permissionHandle.queryPermission({ mode: "read" });
  if (current === "granted") return true;
  if (current === "denied") return false;
  return (await permissionHandle.requestPermission({ mode: "read" })) === "granted";
}

export async function scanDirectory(
  directory: FileSystemDirectoryHandle,
  rootId: string,
  onProgress?: (progress: ScanProgress) => void,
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
        await walk(entry as FileSystemDirectoryHandle, [...parentPath, entry.name]);
      } else if (isPdfName(entry.name)) {
        const fileHandle = entry as FileSystemFileHandle;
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
): Promise<LibrarySnapshot> {
  if (!supportsDirectoryPicker()) {
    throw new Error("Folder linking is not supported in this browser.");
  }

  const picker = (window as unknown as { showDirectoryPicker: DirectoryPicker })
    .showDirectoryPicker;
  const handle = await picker.call(window, { mode: "read" });
  const rootId = createLocalId();
  const files = await scanDirectory(handle, rootId, onProgress);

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

export function createSessionPdfLibrary(selectedFiles: File[]): LibrarySnapshot {
  const pdfFiles = selectedFiles.filter((file) => isPdfName(file.name));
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

export async function getPdfFile(
  record: PdfRecord,
  folder?: PdfFolder,
): Promise<File> {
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
    request.onupgradeneeded = () => {
      const database = request.result;
      if (!database.objectStoreNames.contains(STORE_NAME)) {
        database.createObjectStore(STORE_NAME, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error("Could not open local library storage."));
    request.onblocked = () => reject(new Error("Local library storage is blocked by another tab."));
  });
}

export async function loadLibrary(): Promise<LibrarySnapshot> {
  const database = await openDatabase();
  try {
    return await new Promise<LibrarySnapshot>((resolve, reject) => {
      const transaction = database.transaction(STORE_NAME, "readonly");
      const request = transaction.objectStore(STORE_NAME).get(SNAPSHOT_ID);
      request.onsuccess = () => {
        const snapshot = request.result as StoredSnapshot | undefined;
        resolve({
          folders: snapshot?.folders ?? [],
          files: snapshot?.files ?? [],
        });
      };
      request.onerror = () => reject(request.error ?? new Error("Could not restore the local library."));
    });
  } finally {
    database.close();
  }
}

export async function saveLibrary(
  folders: PdfFolder[],
  files: PdfRecord[],
): Promise<void> {
  const directoryFolders = folders.filter((folder) => folder.source === "directory");
  const directoryIds = new Set(directoryFolders.map((folder) => folder.id));
  const directoryFiles = files
    .filter((file) => file.source === "directory" && directoryIds.has(file.rootId))
    .map((file) => {
      const { file: runtimeFile, ...storableFile } = file;
      void runtimeFile;
      return storableFile;
    });

  const database = await openDatabase();
  try {
    const transaction = database.transaction(STORE_NAME, "readwrite");
    const completed = new Promise<void>((resolve, reject) => {
      transaction.oncomplete = () => resolve();
      transaction.onerror = () =>
        reject(transaction.error ?? new Error("Could not remember the local library."));
      transaction.onabort = () =>
        reject(transaction.error ?? new Error("Could not remember the local library."));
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
