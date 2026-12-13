import { webcrypto } from "node:crypto";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createDeviceKey, encryptSession, decryptSession, sealSession, type DeviceSession, type SessionVault } from "@/lib/session-vault";
import type { StudyItem } from "@/lib/study-library";
import type { PdfRecord } from "@/lib/pdf-utils";
import { useStudyWorkspace } from "@/components/study-workspace-context";
import { serializeBackup, type BackupRef, type BackupState } from "@/lib/workspace-backup";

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

describe("Telegram login across refresh", () => {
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

  it("keeps the Telegram dialog closed on load until the user asks for it", async () => {
    state.vault = await encryptSession(
      { apiId: 12345, apiHash: "a".repeat(32), session: "test-session" },
      "test-refresh-passphrase",
    );
    render(<StudyHub />);
    const button = await screen.findByRole("button", { name: "Unlock Telegram" });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(state.restore).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("explicitly saves a PDF without opening a tab and reopens the saved copy after refresh without Telegram", async () => {
    state.items = [{ id: "tg:study:offline", name: "offline-chapter.pdf", kind: "pdf", size: 128,
      date: 1, caption: "", folderId: "", tags: "", notes: "", status: "not-started", starred: false,
      remote: { channel: "biology", messageId: 14, protected: false } }];
    const tab = { opener: null, document: { title: "", body: { textContent: "" } },
      location: { replace: vi.fn() }, closed: false, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:offline-pdf"), revokeObjectURL: vi.fn() });
    await signIn();
    fireEvent.click(screen.getByRole("button", { name: /^Close$/ }));
    fireEvent.keyDown(await screen.findByRole("button", { name: "File actions for offline-chapter.pdf" }), { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: /^Save offline copy$/ }));
    await waitFor(() => expect(state.saveOffline).toHaveBeenCalledOnce());
    expect(window.open).not.toHaveBeenCalled();
    expect(state.preview).toHaveBeenCalledOnce();
    cleanup();
    state.preview.mockClear();
    render(<StudyHub />);
    await screen.findByRole("button", { name: /^Connect Telegram$/ });
    fireEvent.click(await screen.findByRole("button", { name: /^offline-chapter\.pdf$/ }));
    await waitFor(() => expect(tab.location.replace).toHaveBeenCalledWith("blob:offline-pdf"));
    expect(state.readOffline).toHaveBeenCalledWith("tg:study:offline");
    expect(state.preview).not.toHaveBeenCalled();
    cleanup();
  });

  it("rejects an oversized offline PDF before any Telegram read", async () => {
    state.items = [{ id: "tg:study:oversize", name: "oversize.pdf", kind: "pdf", size: 100 * 1024 ** 2 + 1,
      date: 1, caption: "", folderId: "", tags: "", notes: "", status: "not-started", starred: false,
      remote: { channel: "biology", messageId: 14, protected: false } }];
    render(<StudyHub />);
    fireEvent.keyDown(await screen.findByRole("button", { name: "File actions for oversize.pdf" }), { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: /^Save offline copy$/ }));
    expect(await screen.findByText("Offline copies are limited to 100 MB per item. Download larger files to your device.")).toBeInTheDocument();
    expect(state.preview).not.toHaveBeenCalled();
    expect(state.saveOffline).not.toHaveBeenCalled();
  });

  it("reads a saved local PDF before an unavailable session file after refresh", async () => {
    state.localFiles = [{ id: "local-file", rootId: "picked", rootName: "Picked files", name: "local.pdf",
      relativePath: "local.pdf", size: 4, lastModified: 1, source: "session" }];
    state.items = [{ id: "local:local-file", localId: "local-file", name: "local.pdf", kind: "pdf", size: 4,
      date: 1, caption: "", folderId: "", tags: "", notes: "", status: "not-started", starred: false }];
    state.offline.set("local:local-file", new Blob(["%PDF"]));
    const tab = { opener: null, document: { title: "", body: { textContent: "" } },
      location: { replace: vi.fn() }, closed: false, close: vi.fn() };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:local-offline"), revokeObjectURL: vi.fn() });
    render(<StudyHub />);
    fireEvent.click(await screen.findByRole("button", { name: /^local\.pdf$/ }));
    await waitFor(() => expect(tab.location.replace).toHaveBeenCalledWith("blob:local-offline"));
    expect(state.readOffline).toHaveBeenCalledWith("local:local-file");
    expect(state.preview).not.toHaveBeenCalled();
    cleanup();
  });

  it("does not refresh when the current catalog cannot be saved", async () => {
    render(<StudyHub><SettingsView /></StudyHub>);
    const refresh = await screen.findByRole("button", { name: /^Refresh app$/ });
    await waitFor(() => expect(refresh).toBeEnabled());
    state.saveCatalog.mockRejectedValue(new Error("storage full"));
    fireEvent.click(refresh);
    expect(await screen.findByText("Could not save the catalog before refreshing. Please try again.")).toBeInTheDocument();
    expect(refresh).toBeEnabled();
  });

  it("disables refresh while a PDF transfer is active", async () => {
    state.items = [{ id: "tg:study:working", name: "working.pdf", kind: "pdf", size: 128,
      date: 1, caption: "", folderId: "", tags: "", notes: "", status: "not-started", starred: false,
      remote: { channel: "biology", messageId: 14, protected: false } }];
    const key = await createDeviceKey();
    state.deviceSession = { key, vault: await sealSession({ apiId: 12345, apiHash: "a".repeat(32), session: "test-session" }, key) };
    let finish!: (blob: Blob) => void;
    state.preview.mockImplementation(() => new Promise<Blob>((resolve) => { finish = resolve; }));
    function BothViews() { const pages = useStudyWorkspace(); return <>{pages.library}{pages.settings}</>; }
    render(<StudyHub><BothViews /></StudyHub>);
    await screen.findByRole("button", { name: "Telegram connected" });
    fireEvent.click(await screen.findByRole("button", { name: /^working\.pdf$/ }));
    await waitFor(() => expect(state.preview).toHaveBeenCalledOnce());
    expect(screen.getByRole("button", { name: /^Refresh app$/ })).toBeDisabled();
    vi.spyOn(window, "open").mockReturnValue(null);
    await act(async () => finish(new Blob(["%PDF"])));
  });

  it("lists confirmed uploaded PDFs with safe Telegram links from the saved catalog", async () => {
    state.items = [
      {
        id: "local:uploaded-pdf",
        name: "uploaded-chapter.pdf",
        kind: "pdf",
        size: 128,
        date: 1,
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        localId: "local-file-1",
        remote: { channel: "-1001234567890", messageId: 42, protected: false },
      },
      {
        id: "local:saved-message-pdf",
        name: "saved-message.pdf",
        kind: "pdf",
        size: 256,
        date: 2,
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        localId: "local-file-2",
        remote: { channel: "me", messageId: 43, protected: false },
      },
      {
        id: "local:uploaded-video",
        name: "lecture.mp4",
        kind: "video",
        size: 512,
        date: 3,
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        localId: "local-file-3",
        remote: { channel: "-1001234567890", messageId: 44, protected: false },
      },
    ];
    const mountUpload = () => render(<StudyHub><UploadView /></StudyHub>);

    mountUpload();
    const section = await screen.findByRole("region", { name: "Confirmed PDF uploads" });
    expect(await within(section).findByRole("link", { name: "Open uploaded-chapter.pdf in Telegram" })).toHaveAttribute(
      "href",
      "https://t.me/c/1234567890/42",
    );
    expect(await within(section).findByText("saved-message.pdf")).toBeInTheDocument();
    expect(within(section).queryByRole("link", { name: "Open saved-message.pdf in Telegram" })).not.toBeInTheDocument();
    expect(within(section).queryByText("lecture.mp4")).not.toBeInTheDocument();

    cleanup();
    mountUpload();
    const reloadedSection = await screen.findByRole("region", { name: "Confirmed PDF uploads" });
    expect(await within(reloadedSection).findByRole("link", { name: "Open uploaded-chapter.pdf in Telegram" })).toBeInTheDocument();
    expect(reloadedSection).toHaveTextContent(
      "uploaded-chapter.pdf",
    );
  });

  it("reconnects a sealed device login on refresh without opening the sign-in dialog", async () => {
    const key = await createDeviceKey();
    state.deviceSession = {
      key,
      vault: await sealSession(
        { apiId: 12345, apiHash: "a".repeat(32), session: "test-device-session" },
        key,
      ),
    };
    render(<StudyHub />);

    expect(await screen.findByRole("button", { name: "Telegram connected" })).toBeInTheDocument();
    expect(state.restore).toHaveBeenCalledOnce();
    expect(state.login).not.toHaveBeenCalled();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("shows GramJS reconnecting state, then returns to connected", async () => {
    const key = await createDeviceKey();
    state.deviceSession = {
      key,
      vault: await sealSession(
        { apiId: 12345, apiHash: "a".repeat(32), session: "test-device-session" },
        key,
      ),
    };
    render(<StudyHub />);

    await screen.findByRole("button", { name: "Telegram connected" });
    act(() => state.transportState?.("reconnecting"));
    expect(screen.getByRole("button", { name: "Reconnecting Telegram…" })).toBeDisabled();
    act(() => state.transportState?.("connected"));
    expect(screen.getByRole("button", { name: "Telegram connected" })).toBeEnabled();
    expect(state.restore).toHaveBeenCalledOnce();
  });

  it("keeps Channels status consistent and clears the reconnect warning only after a fresh connected event", async () => {
    const warning = "Telegram is reconnecting. Wait for it to recover. Before retrying an upload, forward, or delete, check Telegram to see whether it already completed.";
    const key = await createDeviceKey();
    state.deviceSession = { key, vault: await sealSession({ apiId: 12345, apiHash: "a".repeat(32), session: "test-session" }, key) };
    state.items = [{ id: "tg:study:interrupted", name: "interrupted.pdf", kind: "pdf", size: 128,
      date: 1, caption: "", folderId: "", tags: "", notes: "", status: "not-started", starred: false,
      remote: { channel: "biology", messageId: 14, protected: false } }];
    state.preview.mockImplementation(async () => {
      state.transportState?.("reconnecting");
      throw new Error(warning);
    });
    function BothViews() { const pages = useStudyWorkspace(); return <>{pages.library}{pages.channels}</>; }
    render(<StudyHub><BothViews /></StudyHub>);
    await screen.findByRole("button", { name: "Telegram connected" });
    fireEvent.click(await screen.findByRole("button", { name: /^interrupted\.pdf$/ }));
    expect(await screen.findByText(warning)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reconnecting Telegram…" })).toBeDisabled();
    expect(screen.getByText("Reconnecting Telegram…", { selector: "strong" })).toBeInTheDocument();
    act(() => state.transportState?.("connected"));
    await waitFor(() => expect(screen.queryByText(warning)).not.toBeInTheDocument());
    expect(screen.getByText("Telegram connected", { selector: "strong" })).toBeInTheDocument();
    expect(screen.getByText("Telegram reconnected. Before repeating an upload, forward, or delete, check Telegram to avoid duplicates.")).toBeInTheDocument();
    expect(state.preview).toHaveBeenCalledOnce();
  });

  it("restarts a stalled transport from the saved login after one minute", async () => {
    const key = await createDeviceKey();
    state.deviceSession = {
      key,
      vault: await sealSession(
        { apiId: 12345, apiHash: "a".repeat(32), session: "test-device-session" },
        key,
      ),
    };
    render(<StudyHub />);

    await screen.findByRole("button", { name: "Telegram connected" });
    await waitFor(() => expect(state.transportState).not.toBeNull());
    vi.useFakeTimers();
    act(() => state.transportState?.("reconnecting"));
    try {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(60_000);
      });
    } finally {
      vi.useRealTimers();
    }

    await waitFor(() => expect(state.restore).toHaveBeenCalledTimes(2));
    expect(await screen.findByRole("button", { name: "Telegram connected" })).toBeEnabled();
    expect(state.deviceSession).not.toBeNull();
  });

  it("keeps the device login through a temporary reconnect failure", async () => {
    const key = await createDeviceKey();
    state.deviceSession = {
      key,
      vault: await sealSession(
        { apiId: 12345, apiHash: "a".repeat(32), session: "test-device-session" },
        key,
      ),
    };
    state.restore.mockRejectedValue(new Error("temporary network interruption"));
    render(<StudyHub />);

    expect(await screen.findByRole("button", { name: "Reconnect Telegram" })).toBeInTheDocument();
    expect(state.deviceSession).not.toBeNull();
    expect(state.saveDevice).not.toHaveBeenCalled();
  });

  it("forgets the device login only when Telegram returns its fixed rejection", async () => {
    const key = await createDeviceKey();
    state.deviceSession = {
      key,
      vault: await sealSession(
        { apiId: 12345, apiHash: "a".repeat(32), session: "test-device-session" },
        key,
      ),
    };
    state.restore.mockRejectedValue(
      new Error("Telegram no longer accepts this session. Disconnect and sign in again."),
    );
    render(<StudyHub />);

    await waitFor(() => expect(state.saveDevice).toHaveBeenCalledWith(null));
    expect(state.deviceSession).toBeNull();
  });

  it("uses the device-saved login by default when signing in", async () => {
    render(<StudyHub />);
    const dialog = await openDialog("Connect Telegram");
    expect(within(dialog).getByLabelText("Stay connected on this device")).toBeChecked();
    fireEvent.change(within(dialog).getByLabelText("Telegram API ID"), { target: { value: "12345" } });
    fireEvent.change(within(dialog).getByLabelText("Telegram API Hash"), { target: { value: "a".repeat(32) } });
    fireEvent.change(within(dialog).getByLabelText("Telegram phone number"), { target: { value: "+15555550123" } });
    fireEvent.click(within(dialog).getByRole("button", { name: "Connect" }));

    await screen.findByRole("button", { name: "Telegram connected" });
    expect(state.deviceSession).not.toBeNull();
    expect(state.vault).toBeNull();
    expect(state.saveDevice).toHaveBeenCalledOnce();
  });

  it("backs up only catalog metadata after an explicit tap, with automatic backup off by default", async () => {
    state.items = [{
      id: "tg:study:1", name: "chapter.pdf", kind: "pdf", size: 12, date: 1,
      caption: "chapter notes", folderId: "", tags: "Revision", notes: "study note",
      status: "not-started", starred: false,
    }];
    await signIn(true, false);

    const automatic = screen.getByRole("checkbox", { name: "Automatic catalog backup" });
    expect(automatic).not.toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Back up now" }));
    await waitFor(() => expect(state.saveBackup).toHaveBeenCalledOnce());

    const call = state.saveBackup.mock.calls[0];
    if (!call) throw new Error("Catalog backup was not sent.");
    const backupFile = call[0] as File;
    expect(backupFile.name).toMatch(/^studywithanuj-backup-\d{8}-\d{6}\.json$/);
    expect(backupFile.type).toBe("application/json");
    expect(backupFile.size).toBeGreaterThan(0);
    expect(call[1]).toContain("#studywithanuj_backup");
    expect(state.pruneBackups).toHaveBeenCalledOnce();
    state.saveBackupState.mockClear();
    fireEvent.click(automatic);
    await waitFor(() => expect(state.backupState.auto).toBe(true));
    expect(state.saveBackupState).toHaveBeenCalledOnce();
  });

  it("offers and restores the newest matching catalog backup when the library is empty", async () => {
    const ref: BackupRef = {
      messageId: 77,
      date: Date.UTC(2026, 11, 12),
      name: "studywithanuj-backup-20261212-120000.json",
      size: 120,
    };
    const backupCatalog = {
      version: 1 as const,
      folders: [],
      items: [{
        id: "tg:study:restored", name: "restored.pdf", kind: "pdf" as const, size: 42, date: 2,
        caption: "", folderId: "", tags: "", notes: "", status: "not-started" as const,
        starred: false, inMySpace: true,
      }],
      channels: [],
    };
    state.listBackups.mockResolvedValue([ref]);
    state.readBackup.mockResolvedValue(serializeBackup(backupCatalog, ref.date));
    await signIn(true, false, false);

    fireEvent.click(await screen.findByRole("button", { name: /studywithanuj-backup-20261212/ }));

    expect(await screen.findByText(/Restored 1 catalog entries/)).toBeInTheDocument();
    expect(state.readBackup).toHaveBeenCalledWith(ref.messageId);
  });

  it("opens a Telegram PDF as soon as its bounded download finishes", async () => {
    state.items = [
      {
        id: "tg:study:7",
        name: "chapter.pdf",
        kind: "pdf",
        size: 6,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 7, protected: false },
      },
    ];
    let finishDownload: () => void = () => {
      throw new Error("Telegram file download did not start.");
    };
    state.downloadChunks.mockImplementation(async function* (
      _item: StudyItem,
      onProgress?: (fraction: number) => void,
    ) {
      await new Promise<void>((resolve) => { finishDownload = resolve; });
      onProgress?.(1);
      yield new Uint8Array([37, 80, 68, 70]);
    });
    const tab = {
      opener: window,
      document: { title: "", body: { textContent: "" } },
      location: { replace: vi.fn() },
      closed: false,
      close: vi.fn(),
    };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:telegram-pdf"),
      revokeObjectURL: vi.fn(),
    });
    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));

    const actions = await screen.findByRole("button", { name: "File actions for chapter.pdf" });
    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Download" }));
    await waitFor(() => expect(state.downloadChunks).toHaveBeenCalledOnce());
    expect(window.open).not.toHaveBeenCalled();
    expect(tab.location.replace).not.toHaveBeenCalled();

    finishDownload();

    await waitFor(() => expect(tab.location.replace).toHaveBeenCalledWith("blob:telegram-pdf"));
    expect(screen.queryByTestId("telegram-preview-viewer")).not.toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Download ready" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save file" })).toBeInTheDocument();
    tab.closed = true;
  });

  it("opens a finished PDF in a browser tab only after all bytes arrive", async () => {
    state.items = [{
      id: "tg:study:65", name: "progress.pdf", kind: "pdf", size: 6,
      date: 1, caption: "", folderId: "", tags: "", notes: "", status: "not-started",
      starred: false, remote: { channel: "study", messageId: 65, protected: false },
    }];
    let progress: (fraction: number) => void = () => {};
    let finish: (blob: Blob) => void = () => {};
    state.preview.mockImplementation((_item: StudyItem, report: (fraction: number) => void) => {
      progress = report;
      return new Promise<Blob>((resolve) => { finish = resolve; });
    });
    const tab = {
      opener: window, document: { title: "", body: { textContent: "" } },
      location: { replace: vi.fn() }, closed: false, close: vi.fn(),
    };
    const open = vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:ready-pdf"), revokeObjectURL: vi.fn() });
    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(await screen.findByRole("button", { name: "Open progress.pdf" }));
    await waitFor(() => expect(state.preview).toHaveBeenCalledOnce());
    progress(0.65);
    await waitFor(() => expect(screen.getByRole("progressbar", { name: "Loading progress.pdf" })).toHaveAttribute("aria-valuenow", "65"));
    progress(1);
    await waitFor(() => expect(screen.getByRole("progressbar", { name: "Loading progress.pdf" })).toHaveAttribute("aria-valuenow", "99"));
    expect(open).not.toHaveBeenCalled();
    finish(new Blob(["%PDF-1.7"]));
    await waitFor(() => expect(tab.location.replace).toHaveBeenCalledWith("blob:ready-pdf"));
    expect(screen.queryByRole("progressbar", { name: "Loading progress.pdf" })).not.toBeInTheDocument();
    expect(screen.queryByTestId("telegram-preview-viewer")).not.toBeInTheDocument();
    expect(open).toHaveBeenCalledOnce();
    expect(tab.opener).toBeNull();
    expect(state.preview).toHaveBeenCalledOnce();
    tab.closed = true;
  });

  it("retains ready PDF bytes for a browser Open PDF tap when the automatic tab is blocked", async () => {
    state.items = [{
      id: "tg:study:67", name: "blocked.pdf", kind: "pdf", size: 6,
      date: 1, caption: "", folderId: "", tags: "", notes: "", status: "not-started",
      starred: false, remote: { channel: "study", messageId: 67, protected: false },
    }];
    state.preview.mockResolvedValue(new Blob(["%PDF-1.7"]));
    const tab = {
      opener: window, document: { title: "", body: { textContent: "" } },
      location: { replace: vi.fn() }, closed: false, close: vi.fn(),
    };
    const open = vi.spyOn(window, "open").mockReturnValueOnce(null).mockReturnValue(tab as unknown as Window);
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:blocked-pdf"), revokeObjectURL: vi.fn() });
    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(await screen.findByRole("button", { name: "Open blocked.pdf" }));
    const ready = await screen.findByRole("button", { name: "Open PDF" });
    expect(screen.getByRole("progressbar", { name: "Loading blocked.pdf" })).toHaveAttribute("aria-valuenow", "100");
    expect(screen.queryByTestId("telegram-preview-viewer")).not.toBeInTheDocument();
    fireEvent.click(ready);
    expect(tab.location.replace).toHaveBeenCalledWith("blob:blocked-pdf");
    expect(open).toHaveBeenCalledTimes(2);
    expect(state.preview).toHaveBeenCalledOnce();
    expect(screen.queryByRole("progressbar", { name: "Loading blocked.pdf" })).not.toBeInTheDocument();
    tab.closed = true;
  });

  it("does not open a PDF when opening is canceled before the final bytes arrive", async () => {
    state.items = [{
      id: "tg:study:66", name: "cancel-opening.pdf", kind: "pdf", size: 6,
      date: 1, caption: "", folderId: "", tags: "", notes: "", status: "not-started",
      starred: false, remote: { channel: "study", messageId: 66, protected: false },
    }];
    let finish: (blob: Blob) => void = () => {};
    state.preview.mockImplementation(() => new Promise<Blob>((resolve) => { finish = resolve; }));
    const open = vi.spyOn(window, "open");
    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    fireEvent.click(await screen.findByRole("button", { name: "Open cancel-opening.pdf" }));
    await waitFor(() => expect(state.preview).toHaveBeenCalledOnce());
    fireEvent.click(screen.getByRole("button", { name: "Cancel opening" }));
    finish(new Blob(["%PDF-1.7"]));
    await screen.findByText("Opening canceled. Incomplete data was discarded.");
    expect(open).not.toHaveBeenCalled();
    expect(state.preview.mock.calls[0]?.[2]).toHaveProperty("aborted", true);
  });

  it("opens a Telegram video in the app without opening a tab or saving to the device", async () => {
    state.items = [
      {
        id: "tg:study:10",
        name: "preview-chapter.mp4",
        kind: "video",
        size: 6,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 10, protected: false },
      },
    ];
    state.preview.mockResolvedValue(new Blob(["%PDF-1.7"]));
    const openTab = vi.spyOn(window, "open");

    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const actions = await screen.findByRole("button", {
      name: "File actions for preview-chapter.mp4",
    });
    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Watch video" }));

    expect(await screen.findByTestId("telegram-downloaded-video")).toHaveTextContent(
      "preview-chapter.mp4",
    );
    expect(state.preview).toHaveBeenCalledOnce();
    expect(openTab).not.toHaveBeenCalled();
    expect(screen.queryByRole("region", { name: "Download ready" })).not.toBeInTheDocument();
  });

  it("reuses a Telegram video after closing its reader while the app stays open", async () => {
    state.items = [
      {
        id: "tg:study:57",
        name: "cell-cycle-notes.mp4",
        kind: "video",
        size: 57 * 1024 ** 2,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 57, protected: false },
      },
    ];
    state.preview.mockResolvedValue(new Blob(["%PDF-1.7"]));
    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const actions = await screen.findByRole("button", { name: "File actions for cell-cycle-notes.mp4" });
    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Watch video" }));
    expect(await screen.findByTestId("telegram-downloaded-video")).toHaveTextContent("cell-cycle-notes.mp4");
    fireEvent.click(screen.getByRole("button", { name: "Close reader" }));
    await waitFor(() => expect(screen.queryByTestId("telegram-downloaded-video")).not.toBeInTheDocument());

    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Watch video" }));

    expect(await screen.findByTestId("telegram-downloaded-video")).toHaveTextContent("cell-cycle-notes.mp4");
    expect(state.preview).toHaveBeenCalledOnce();
  });

  it("reopens a Telegram PDF in a browser tab without downloading it again", async () => {
    state.items = [
      {
        id: "tg:study:57-direct",
        name: "cell-cycle-direct.pdf",
        kind: "pdf",
        size: 57 * 1024 ** 2,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 57, protected: false },
      },
    ];
    state.preview.mockResolvedValue(new Blob(["%PDF-1.7"]));
    const tabs = Array.from({ length: 2 }, () => ({
      opener: window, document: { title: "", body: { textContent: "" } },
      location: { replace: vi.fn() }, closed: false, close: vi.fn(),
    }));
    const firstTab = tabs[0];
    const secondTab = tabs[1];
    if (!firstTab || !secondTab) throw new Error("Missing test tabs");
    const openTab = vi.spyOn(window, "open")
      .mockReturnValueOnce(firstTab as unknown as Window)
      .mockReturnValueOnce(secondTab as unknown as Window);
    vi.stubGlobal("URL", { createObjectURL: vi.fn(() => "blob:cached-pdf"), revokeObjectURL: vi.fn() });

    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const openFile = await screen.findByRole("button", { name: "Open cell-cycle-direct.pdf" });
    fireEvent.click(openFile);
    await waitFor(() => expect(firstTab.location.replace).toHaveBeenCalledWith("blob:cached-pdf"));
    firstTab.closed = true;

    fireEvent.click(openFile);
    await waitFor(() => expect(secondTab.location.replace).toHaveBeenCalledWith("blob:cached-pdf"));

    expect(state.preview).toHaveBeenCalledOnce();
    expect(openTab).toHaveBeenCalledTimes(2);
    expect(screen.queryByTestId("telegram-preview-viewer")).not.toBeInTheDocument();
    secondTab.closed = true;
  });

  it("keeps a large Telegram PDF in the app until download completes, then offers Save and Open", async () => {
    state.items = [
      {
        id: "tg:study:9",
        name: "large-chapter.pdf",
        kind: "pdf",
        size: 116 * 1024 ** 2,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 9, protected: false },
      },
    ];
    let finishDownload: () => void = () => {
      throw new Error("Large Telegram download did not start.");
    };
    state.downloadChunks.mockImplementation(async function* (
      _item: StudyItem,
      onProgress?: (fraction: number) => void,
    ) {
      onProgress?.(0.5);
      await new Promise<void>((resolve) => {
        finishDownload = resolve;
      });
      onProgress?.(1);
      yield new Uint8Array([37, 80, 68, 70]);
    });
    const tab = {
      opener: window,
      document: { title: "", body: { textContent: "" } },
      location: { replace: vi.fn() },
      closed: false,
      close: vi.fn(),
    };
    vi.spyOn(window, "open").mockReturnValue(tab as unknown as Window);
    vi.stubGlobal("URL", {
      createObjectURL: vi.fn(() => "blob:large-telegram-pdf"),
      revokeObjectURL: vi.fn(),
    });

    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const actions = await screen.findByRole("button", {
      name: "File actions for large-chapter.pdf",
    });
    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Download" }));
    const largeFileDialog = await screen.findByRole("dialog");
    fireEvent.click(
      within(largeFileDialog).getByRole("button", { name: "Download PDF for Lovable" }),
    );

    await waitFor(() => expect(state.downloadChunks).toHaveBeenCalledOnce());
    expect(window.open).not.toHaveBeenCalled();
    finishDownload();

    const ready = await screen.findByRole("region", { name: "Download ready" });
    expect(within(ready).getByRole("button", { name: "Save PDF" })).toBeInTheDocument();
    const openButton = within(ready).getByRole("button", { name: "Open file" });
    expect(openButton).toBeInTheDocument();
    expect(window.open).not.toHaveBeenCalled();

    fireEvent.click(openButton);
    await waitFor(() =>
      expect(tab.location.replace).toHaveBeenCalledWith("blob:large-telegram-pdf"),
    );
    expect(window.open).toHaveBeenCalledOnce();
  });

  it("cancels a Telegram file download and discards the incomplete file", async () => {
    state.items = [
      {
        id: "tg:study:14",
        name: "chapter.pdf",
        kind: "pdf",
        size: 12 * 1024 ** 2,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 14, protected: false },
      },
    ];
    state.downloadChunks.mockImplementation(async function* (
      _item: StudyItem,
      onProgress?: (fraction: number) => void,
      signal?: AbortSignal,
    ) {
      onProgress?.(0.35);
      await new Promise<void>((resolve) => signal?.addEventListener("abort", () => resolve(), { once: true }));
      if (signal?.aborted) throw new DOMException("Download canceled.", "AbortError");
      yield new Uint8Array([37, 80, 68, 70]);
    });
    vi.spyOn(window, "open").mockReturnValue({
      opener: window,
      document: { title: "", body: { textContent: "" } },
      location: { replace: vi.fn() },
      closed: false,
      close: vi.fn(),
    } as unknown as Window);

    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const actions = await screen.findByRole("button", { name: "File actions for chapter.pdf" });
    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Download" }));
    await waitFor(() => expect(state.downloadChunks).toHaveBeenCalledOnce());
    const cancelButton = screen.getByText("Cancel download").closest("button");
    if (!cancelButton) throw new Error("Cancel download control is not a button.");
    fireEvent.click(cancelButton);

    expect(await screen.findByText("Download canceled. Incomplete data was discarded.")).toBeInTheDocument();
    expect(screen.queryByRole("region", { name: "Download ready" })).not.toBeInTheDocument();
  });

  it("previews a 116 MiB Telegram PDF in app memory without saving a device copy", async () => {
    state.items = [
      {
        id: "tg:study:11",
        name: "large-preview.pdf",
        kind: "pdf",
        size: 116 * 1024 ** 2,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 11, protected: false },
      },
    ];
    let finishPreview: () => void = () => {
      throw new Error("Large preview download did not start.");
    };
    state.downloadChunks.mockImplementation(async function* (
      _item: StudyItem,
      onProgress?: (fraction: number) => void,
    ) {
      onProgress?.(0.5);
      await new Promise<void>((resolve) => {
        finishPreview = resolve;
      });
      onProgress?.(1);
      yield new Uint8Array([37, 80, 68, 70]);
    });
    const openTab = vi.spyOn(window, "open");

    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const actions = await screen.findByRole("button", {
      name: "File actions for large-preview.pdf",
    });
    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Open file" }));
    const largeFileDialog = await screen.findByRole("dialog");
    expect(largeFileDialog).toHaveTextContent("Preview and Download load the whole file into memory");
    fireEvent.click(within(largeFileDialog).getByRole("button", { name: "Preview in app" }));

    await waitFor(() => expect(state.downloadChunks).toHaveBeenCalledOnce());
    expect(openTab).not.toHaveBeenCalled();
    expect(screen.queryByTestId("telegram-preview-viewer")).not.toBeInTheDocument();
    finishPreview();

    expect(await screen.findByTestId("telegram-preview-viewer")).toHaveTextContent(
      "large-preview.pdf",
    );
    expect(openTab).not.toHaveBeenCalled();
    expect(screen.queryByRole("region", { name: "Download ready" })).not.toBeInTheDocument();
  });

  it("opens a Telegram video in the reader when its bounded download finishes", async () => {
    state.items = [
      {
        id: "tg:study:8",
        name: "lecture.mp4",
        kind: "video",
        size: 12,
        date: Date.UTC(2026, 11, 12),
        caption: "",
        folderId: "",
        tags: "",
        notes: "",
        status: "not-started",
        starred: false,
        remote: { channel: "biology", messageId: 8, protected: false },
      },
    ];
    state.downloadChunks.mockImplementation(async function* (
      _item: StudyItem,
      onProgress?: (fraction: number) => void,
    ) {
      onProgress?.(1);
      yield new Uint8Array([0, 0, 0, 24, 102, 116, 121, 112]);
    });
    await signIn();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    const actions = await screen.findByRole("button", { name: "File actions for lecture.mp4" });
    fireEvent.keyDown(actions, { key: "Enter", code: "Enter" });
    fireEvent.click(await screen.findByRole("menuitem", { name: "Download" }));

    expect(await screen.findByTestId("telegram-downloaded-video")).toHaveTextContent("lecture.mp4");
  });

  it("saves an existing login encrypted and restores after refresh without a second sign-in", async () => {
    await signIn();
    fireEvent.change(screen.getByLabelText("Save login passphrase"), {
      target: { value: "test-refresh-passphrase" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save login for refresh" }));
    await waitFor(() => expect(state.vault).not.toBeNull());
    const saved = state.vault;
    if (!saved) throw new Error("Missing encrypted vault");
    expect(JSON.stringify(saved)).not.toContain("test-refresh-passphrase");
    expect(JSON.stringify(saved)).not.toContain("test-session");
    expect(await decryptSession(saved, "test-refresh-passphrase")).toEqual({
      apiId: 12345,
      apiHash: "a".repeat(32),
      session: "test-session",
    });
    cleanup();
    render(<StudyHub />);
    const dialog = await openDialog("Unlock Telegram");
    expect(state.restore).not.toHaveBeenCalled();
    fireEvent.change(within(dialog).getByLabelText("Unlock passphrase"), {
      target: { value: "test-refresh-passphrase" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Unlock" }));
    await screen.findByRole("button", { name: "Telegram connected" });
    expect(state.restore).toHaveBeenCalledOnce();
    expect(state.login).toHaveBeenCalledOnce();
  });

  it("cancels a stalled sign-in and restores an enabled Connect button", async () => {
    state.login.mockImplementation(() => new Promise<void>(() => {}));
    render(<StudyHub />);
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
    fireEvent.click(within(dialog).getByRole("button", { name: "Connect" }));
    expect(await within(dialog).findByRole("button", { name: "Connecting…" })).toBeDisabled();
    fireEvent.click(await within(dialog).findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(state.disconnect).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Connect Telegram" }));
    const reopened = await screen.findByRole("dialog");
    expect(within(reopened).getByRole("button", { name: "Connect" })).toBeEnabled();
  });

  it("does not disconnect the current account if encrypted storage fails", async () => {
    await signIn();
    state.save.mockRejectedValue(new Error("storage unavailable"));
    fireEvent.change(screen.getByLabelText("Save login passphrase"), {
      target: { value: "test-refresh-passphrase" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save login for refresh" }));
    await waitFor(() => expect(state.save).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.getByLabelText("Save login passphrase")).toHaveValue(""));
    expect(state.disconnect).not.toHaveBeenCalled();
    expect(state.vault).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.getByRole("button", { name: "Telegram connected" })).toBeEnabled();
  });

  it("never restores with the wrong passphrase", async () => {
    state.vault = await encryptSession(
      { apiId: 12345, apiHash: "a".repeat(32), session: "test-session" },
      "test-refresh-passphrase",
    );
    render(<StudyHub />);
    const dialog = await openDialog("Unlock Telegram");
    fireEvent.change(within(dialog).getByLabelText("Unlock passphrase"), {
      target: { value: "incorrect-passphrase" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Unlock" }));
    await waitFor(() => expect(within(dialog).getByLabelText("Unlock passphrase")).toHaveValue(""));
    expect(state.restore).not.toHaveBeenCalled();
    expect(state.login).not.toHaveBeenCalled();
    expect(state.vault).not.toBeNull();
  });
});
