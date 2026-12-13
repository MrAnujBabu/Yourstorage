export type BrowserTransferMode = "read";
declare global {
  interface Window {
    showDirectoryPicker?: (options: { mode: 'read' }) => Promise<FileSystemDirectoryHandle>;
    showSaveFilePicker?: (options: { suggestedName: string }) => Promise<FileSystemFileHandle>;
    Capacitor?: { isNativePlatform?: () => boolean };
  }
  interface FileSystemHandle {
    queryPermission?: (descriptor: { mode: 'read' }) => Promise<PermissionState>;
    requestPermission?: (descriptor: { mode: 'read' }) => Promise<PermissionState>;
  }
  interface FileSystemDirectoryHandle {
    values?: () => AsyncIterableIterator<FileSystemHandle>;
  }
}
