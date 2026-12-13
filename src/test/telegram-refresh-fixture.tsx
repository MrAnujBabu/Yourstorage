import { webcrypto } from "node:crypto";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, expect, vi } from "vitest";
import { encryptSession, sealSession, type DeviceSession, type SessionVault } from "@/lib/session-vault";
import type { StudyItem } from "@/lib/study-library";
import type { PdfRecord } from "@/lib/pdf-utils";
import { useStudyWorkspace } from "@/components/study-workspace-context";
import { type BackupState } from "@/lib/workspace-backup";

type MockTransportState = "connected" | "reconnecting" | "broken";

// These tests isolate login storage; navigation is exercised separately in the browser.
vi.mock("@tanstack/react-router", async (original) => ({
  ...(await original<typeof import("@tanstack/react-router")>()),
  useSearch: () => ({ q: "", sort: "custom", page: 1, kind: "all", source: "all", range: "all", after: "", before: "" }),
  useNavigate: () => () => Promise.resolve(),
  useLocation: () => "/",
}));

const state = vi.hoisted(() => ({
  vault: null as SessionVault | null,
  deviceSession: null as DeviceSession | null,
  backupState: { auto: null, lastAt: 0, lastFingerprint: "", lastItems: 0 } as BackupState,
  login: vi.fn(),
  restore: vi.fn(),
  disconnect: vi.fn(),
  save: vi.fn(),
  saveDevice: vi.fn(),
  saveBackupState: vi.fn(),
  saveBackup: vi.fn(),
  listBackups: vi.fn(),
  readBackup: vi.fn(),
  pruneBackups: vi.fn(),
  transportState: null as ((state: MockTransportState) => void) | null,
  items: [] as StudyItem[],
  preview: vi.fn(),
  downloadChunks: vi.fn(),
  offline: new Map<string, Blob>(),
  saveOffline: vi.fn(),
  readOffline: vi.fn(),
  localFiles: [] as PdfRecord[],
  saveCatalog: vi.fn(),
}));
vi.mock("@/lib/local-pdf-store", async (original) => ({
  ...(await original<typeof import("@/lib/local-pdf-store")>()),
  loadStudyCatalog: async () => ({ version: 1, folders: [], items: state.items, channels: [] }),
  loadLibrary: async () => ({ files: state.localFiles, folders: [] }),
  listOfflineMediaIds: async () => [...state.offline.keys()],
  getOfflineMedia: async (id: string) => { state.readOffline(id); return state.offline.get(id) ?? null; },
  saveOfflineMedia: async (id: string, blob: Blob) => { await state.saveOffline(id, blob); state.offline.set(id, blob); },
  removeOfflineMedia: async (id: string) => { state.offline.delete(id); },
  loadTelegramVault: async () => state.vault,
  saveTelegramVault: async (vault: SessionVault | null) => {
    await state.save(vault);
    state.vault = vault;
  },
  loadDeviceSession: async () => state.deviceSession,
  saveDeviceSession: async (deviceSession: DeviceSession | null) => {
    await state.saveDevice(deviceSession);
    state.deviceSession = deviceSession;
  },
  loadBackupState: async () => state.backupState,
  saveBackupState: async (backupState: BackupState) => {
    await state.saveBackupState(backupState);
    state.backupState = backupState;
  },
  requestPersistentStorage: async () => true,
  saveStudyCatalog: async () => state.saveCatalog(),
}));
vi.mock("@/lib/browser-runtime", () => ({ prepareTelegramBrowser() {} }));
vi.mock("@/lib/telegram-bridge", () => ({
  TelegramBridge: class {
    constructor(
      private apiId: number,
      private apiHash: string,
      private session = "test-session",
    ) {}
    login = state.login;
    restore = state.restore;
    disconnect = state.disconnect;
    saveBackup = state.saveBackup;
    listBackups = state.listBackups;
    readBackup = state.readBackup;
    pruneBackups = state.pruneBackups;
    preview = state.preview;
    downloadChunks = state.downloadChunks;
    onConnectionState(callback: (transportState: MockTransportState) => void) {
      state.transportState = callback;
      return () => {
        if (state.transportState === callback) state.transportState = null;
      };
    }
    async destinations() {
      return [{ id: "me", name: "Saved Messages" }];
    }
    encryptedSession(passphrase: string) {
      return encryptSession(
        { apiId: this.apiId, apiHash: this.apiHash, session: this.session },
        passphrase,
      );
    }
    async deviceSession(key: CryptoKey) {
      return sealSession(
        { apiId: this.apiId, apiHash: this.apiHash, session: this.session },
        key,
      );
    }
  },
}));
vi.mock("@/components/study-viewer", () => ({
  StudyViewer: ({ item, onClose }: { item: StudyItem; onClose: () => void }) => (
    <div data-testid={item.kind === "video" ? "telegram-downloaded-video" : "telegram-preview-viewer"}>
      {item.name}
      <button type="button" onClick={onClose}>Close reader</button>
    </div>
  ),
}));
vi.mock("@/components/pdf-receiver", () => ({ PdfReceiver: () => null }));
vi.mock("@/components/study-navigation", () => ({ StudyNavigation: () => null }));
import { StudyHub } from "@/components/study-hub";

function SettingsView() {
  return <>{useStudyWorkspace().settings}</>;
}

function UploadView() {
  return <>{useStudyWorkspace().upload}</>;
}

async function openDialog(name: "Connect Telegram" | "Unlock Telegram") {
  fireEvent.click(await screen.findByRole("button", { name }));
  return screen.findByRole("dialog");
}

async function signIn(
  showSettings = false,
  reopenConnection = true,
  waitForConnectedButton = true,
) {
  render(showSettings ? <StudyHub><SettingsView /></StudyHub> : <StudyHub />);
  const dialog = await openDialog("Connect Telegram");
  fireEvent.change(within(dialog).getByLabelText("Telegram API ID"), {
    target: { value: "12345" },
  });
  fireEvent.change(within(dialog).getByLabelText("Telegram API Hash"), {
    target: { value: "a".repeat(32) },
  });
  fireEvent.change(within(dialog).getByLabelText("Telegram phone number"), {
    target: { value: "+15555550123" },
  });
  fireEvent.click(within(dialog).getByLabelText("Do not keep this login"));
  fireEvent.click(within(dialog).getByRole("button", { name: "Connect" }));
  if (waitForConnectedButton) {
    await screen.findByRole("button", { name: "Telegram connected" });
    if (reopenConnection) fireEvent.click(screen.getByRole("button", { name: "Telegram connected" }));
  } else {
    await waitFor(() => expect(state.listBackups).toHaveBeenCalledOnce());
  }
}

beforeEach(() => {
    state.vault = null;
    state.deviceSession = null;
    state.backupState = { auto: null, lastAt: 0, lastFingerprint: "", lastItems: 0 };
    vi.clearAllMocks();
    state.downloadChunks.mockReset();
    vi.stubGlobal("crypto", webcrypto);
    vi.stubGlobal("isSecureContext", true);
    state.login.mockResolvedValue(undefined);
    state.restore.mockResolvedValue(undefined);
    state.disconnect.mockResolvedValue(undefined);
    state.save.mockResolvedValue(undefined);
    state.saveDevice.mockResolvedValue(undefined);
    state.saveBackupState.mockResolvedValue(undefined);
    state.saveBackup.mockResolvedValue(42);
    state.listBackups.mockResolvedValue([]);
    state.readBackup.mockResolvedValue("");
    state.pruneBackups.mockResolvedValue(0);
    state.transportState = null;
    state.items = [];
    state.localFiles = [];
    state.saveCatalog.mockResolvedValue(undefined);
    state.offline.clear();
    state.saveOffline.mockResolvedValue(undefined);
    state.preview.mockResolvedValue(new Blob(["%PDF-1.7"]));
  });
afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
  });
function TestStudyHub(props: Parameters<typeof StudyHub>[0]) { return <StudyHub {...props} />; }
export { TestStudyHub, state, SettingsView, UploadView, openDialog, signIn };
