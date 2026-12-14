
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { createDeviceKey, encryptSession, sealSession } from "@/lib/session-vault";
import type { StudyItem } from "@/lib/study-library";

import { useStudyWorkspace } from "@/components/study-workspace-context";
import { serializeBackup, type BackupRef } from "@/lib/workspace-backup";
import { TestStudyHub as StudyHub, state, SettingsView, UploadView, openDialog, signIn } from "./telegram-refresh-fixture";
describe("Telegram login across refresh 1", () => {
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
    vi.stubGlobal("open", vi.fn(() => tab));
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
    vi.stubGlobal("open", vi.fn(() => tab));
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
    
    render(<StudyHub><ScopedBothViews12 /></StudyHub>);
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
    

    scopedMountUpload13();
    const section = await screen.findByRole("region", { name: "Confirmed PDF uploads" });
    expect(await within(section).findByRole("link", { name: "Open uploaded-chapter.pdf in Telegram" })).toHaveAttribute(
      "href",
      "https://t.me/c/1234567890/42",
    );
    expect(await within(section).findByText("saved-message.pdf")).toBeInTheDocument();
    expect(within(section).queryByRole("link", { name: "Open saved-message.pdf in Telegram" })).not.toBeInTheDocument();
    expect(within(section).queryByText("lecture.mp4")).not.toBeInTheDocument();

    cleanup();
    scopedMountUpload13();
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
    await waitFor(() => expect(state.transportState).toBeTypeOf("function"));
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
    
    render(<StudyHub><ScopedBothViews14 /></StudyHub>);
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
    const backupFile: unknown = call[0];
    if (!(backupFile instanceof File)) throw new Error("Missing backup File");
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
    let finishDownload: () => void = scopedFinishDownload15;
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
    vi.stubGlobal("open", vi.fn(() => tab));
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
});
function ScopedBothViews12() { const pages = useStudyWorkspace(); return <>{pages.library}{pages.settings}</>; }
function scopedMountUpload13() { return render(<StudyHub><UploadView /></StudyHub>); }
function ScopedBothViews14() { const pages = useStudyWorkspace(); return <>{pages.library}{pages.channels}</>; }
function scopedFinishDownload15() {
      throw new Error("Telegram file download did not start.");
    }
